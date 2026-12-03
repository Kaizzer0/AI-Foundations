"""Verify, extract and split the official Food-101 archive."""
import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from hashlib import file_digest, sha256
from io import BytesIO
import json
from pathlib import Path
import random
import tarfile

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SEED = 2026
ARCHIVE_MD5 = '85eeb15f3717b99a5da872d97d918f87'

def atomic_json(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + '.tmp')
    temp.write_text(json.dumps(content, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    temp.replace(path)

def extract(archive, directory):
    with archive.open('rb') as handle:
        if file_digest(handle, 'md5').hexdigest() != ARCHIVE_MD5:
            raise ValueError('Food-101 archive MD5 differs from TorchVision v0.23.0.')
    print('Official archive MD5 verified', flush=True)
    with tarfile.open(archive, 'r|gz') as tar:
        count = 0
        for member in tar:
            if not member.isfile():
                continue
            tar.extract(member, directory, filter='data')
            count += 1
            if count % 5000 == 0:
                print(f'Extracted {count} files', flush=True)

def image_record(directory, image_id):
    path = directory / 'images' / (image_id + '.jpg')
    content = path.read_bytes()
    with Image.open(BytesIO(content)) as image:
        image.load()
        width, height, mode = image.width, image.height, image.mode
    return dict(id=image_id, label=image_id.split('/')[0], sha256=sha256(content).hexdigest(),
                width=width, height=height, mode=mode)

def inspect(directory, workers):
    metadata = directory / 'meta'
    train = (metadata / 'train.txt').read_text().split()
    test = (metadata / 'test.txt').read_text().split()
    labels = sorted((metadata / 'classes.txt').read_text().split())
    official = set(train) | set(test)
    found = {f.relative_to(directory / 'images').with_suffix('').as_posix() for f in (directory / 'images').glob('*/*.jpg')}
    if len(official) != 101000 or found != official or len(labels) != 101 or len(set(train) & set(test)):
        raise ValueError(f'Metadata mismatch: {len(found)} files, {len(official)} unique official IDs.')

    records = {}
    errors = []
    def inspect_one(image_id):
        try:
            return image_record(directory, image_id)
        except (OSError, ValueError) as error:
            return image_id, str(error)

    with ThreadPoolExecutor(max_workers=workers) as workers_pool:
        for index, result in enumerate(workers_pool.map(inspect_one, sorted(official)), start=1):
            if isinstance(result, tuple):
                errors.append(result)
            else:
                records[result['id']] = result
            if index % 5000 == 0:
                print(f'Decoded and hashed {index} / {len(official)}', flush=True)
    if errors:
        atomic_json(ROOT / 'logs/food-classification/broken-images.json', errors)
        raise ValueError(f'{len(errors)} images could not be decoded.')

    grouped = defaultdict(list)
    for record in records.values():
        grouped[record['sha256']].append(record)
    test_ids = set(test)
    excluded = {}
    by_label = defaultdict(list)
    for digest, group in grouped.items():
        test_member = any(record['id'] in test_ids for record in group)
        conflict = len({record['label'] for record in group}) > 1
        eligible = []
        for record in group:
            if record['id'] in test_ids:
                continue
            if test_member or conflict:
                excluded[record['id']] = dict(sha256=digest, reason='matches_test' if test_member else 'label_conflict')
            else:
                eligible.append(record)
        if eligible:
            by_label[eligible[0]['label']].append(eligible)

    randomizer = random.Random(SEED)
    splits = {'train': [], 'val': [], 'test': [records[image_id] for image_id in test]}
    for label in labels:
        groups = by_label[label]
        randomizer.shuffle(groups)
        target = round(sum(map(len, groups)) * 0.2)
        count = 0
        for group in groups:
            split = 'val' if count + len(group) <= target else 'train'
            splits[split].extend(group)
            if split == 'val':
                count += len(group)

    hash_sets = {split: {r['sha256'] for r in rows} for split, rows in splits.items()}
    overlap = sum(len(hash_sets[a] & hash_sets[b]) for a, b in [('train', 'val'), ('train', 'test'), ('val', 'test')])
    if overlap:
        raise ValueError('Cross-split hash overlap.')
    summary = dict(
        seed=SEED, actual_images=len(records), labels=len(labels), decoded_images=len(records), broken_images=errors,
        modes=dict(Counter(row['mode'] for row in records.values())),
        exact_duplicate_groups=sum(len(group) > 1 for group in grouped.values()),
        conflicting_label_hashes=sum(len({r['label'] for r in group}) > 1 for group in grouped.values()),
        excluded=excluded, counts={split: len(rows) for split, rows in splits.items()}, hash_overlap=overlap,
    )
    return dict(labels=labels, seed=SEED, splits=splits, summary=summary)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data', type=Path, default=ROOT / 'datasets/food-101')
    parser.add_argument('--archive', type=Path, default=ROOT / 'datasets/food-101.tar.gz')
    parser.add_argument('--manifest', type=Path, default=ROOT / 'datasets/food101-manifest.json')
    parser.add_argument('--workers', type=int, default=8)
    args = parser.parse_args()
    if args.manifest.exists():
        summary = json.loads(args.manifest.read_text(encoding='utf-8'))['summary']
        print('Using existing manifest:', json.dumps(summary, ensure_ascii=False), flush=True)
        return
    marker = args.data / '.complete-extraction'
    if not marker.exists() and args.archive.is_file():
        default_directory = args.archive.parent / 'food-101'
        if args.data.resolve() != default_directory.resolve():
            parser.error('Archive extraction expects --data to resolve to food-101 next to the archive.')
        extract(args.archive, args.archive.parent)
        marker.touch()
    if not args.data.is_dir():
        parser.error('Food-101 directory missing.')
    result = inspect(args.data, args.workers)
    atomic_json(args.manifest, result)
    atomic_json(ROOT / 'logs/food-classification/dataset-audit.json', result['summary'])
    print(json.dumps(result['summary'], indent=2, ensure_ascii=False), flush=True)

if __name__ == '__main__':
    main()
