"""Food-101 inference with a locally verified checkpoint."""
from functools import lru_cache
from hashlib import sha256
from io import BytesIO
import json
import os
from pickle import UnpicklingError
from pathlib import Path
import sys
from time import perf_counter

from PIL import Image, ImageOps, UnidentifiedImageError

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'projects/food-classification'
sys.path.insert(0, str(WORK))
MAX_BYTES = 8 * 1024 * 1024
MAX_PIXELS = 16_000_000
SAMPLES = ROOT / 'assets/sample-images'
REFERENCE = {
    'val': dict(samples=15150, top1=.6907, top5=.8915, macro_f1=.6894, loss=1.2230),
    'test': dict(samples=25250, top1=.7368, top5=.9273, macro_f1=.7354, loss=.9606),
}

def samples():
    index = SAMPLES / 'samples.json'
    return json.loads(index.read_text(encoding='utf-8')) if index.is_file() else []

@lru_cache(maxsize=1)
def known_labels(manifest_path, modified):
    manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    return {row['sha256']: row['label'] for split in manifest['splits'].values() for row in split}

def checkpoint_path():
    configured = os.getenv('FOOD_CHECKPOINT')
    if configured:
        candidate = Path(configured)
        return candidate if candidate.is_absolute() else ROOT / candidate
    full = ROOT / 'models/food101/best.pt'
    subset = ROOT / 'models/food101-demo/best.pt'
    # Only switch from a subset automatically after the complete local validation run.
    if full.is_file() and (full.parent / 'metrics.json').is_file():
        return full
    return subset if subset.is_file() else full

@lru_cache(maxsize=1)
def model_for(path, modification):
    import torch
    import model

    # CPU keeps online inference independent of a concurrent CUDA feature extraction.
    torch.set_num_threads(min(torch.get_num_threads(), 4))
    network, checkpoint = model.load_checkpoint(path)
    return network, checkpoint, model.transform()

def status():
    checkpoint = checkpoint_path()
    if not checkpoint.is_file():
        return dict(ready=False, model='EfficientNet-B0', message='Chưa có checkpoint Food-101.')
    try:
        _, state, _ = model_for(checkpoint, checkpoint.stat().st_mtime_ns)
    except (OSError, ValueError, RuntimeError, ImportError, UnpicklingError, KeyError):
        return dict(ready=False, model='EfficientNet-B0', message='Checkpoint hoặc môi trường PyTorch không hợp lệ.')
    return dict(ready=True, model='EfficientNet-B0', labels=101, epoch=state['epoch'], origin=state['origin'],
                message='Mô hình đã sẵn sàng.')

def metrics():
    checkpoint = checkpoint_path()
    report = checkpoint.parent / 'metrics.json'
    history = checkpoint.parent / 'history.json'
    return dict(
        reference=REFERENCE, reference_epoch=26, status=status(),
        actual=json.loads(report.read_text(encoding='utf-8')) if report.exists() else None,
        history=json.loads(history.read_text(encoding='utf-8')) if history.exists() else [],
        report_curve='/assets-local/report/image4.png',
    )

def predict(image_bytes=None, sample_id=None):
    if (image_bytes is None) == (sample_id is None):
        raise ValueError('Chọn một ảnh mẫu hoặc tải lên một ảnh.')
    label = None
    if sample_id is not None:
        sample = next((row for row in samples() if row['id'] == sample_id), None)
        if sample is None:
            raise ValueError('Không tìm thấy ảnh mẫu.')
        image_bytes = (SAMPLES / f'{sample["id"]}.jpg').read_bytes()
        label = sample['label']
    if len(image_bytes) > MAX_BYTES:
        raise OverflowError('Kích thước tối đa là 8 MB.')
    try:
        with Image.open(BytesIO(image_bytes)) as source:
            if source.width * source.height > MAX_PIXELS:
                raise OverflowError('Ảnh vượt quá giới hạn 16 megapixel.')
            if source.format not in {'JPEG', 'PNG', 'WEBP'}:
                raise ValueError('Chỉ hỗ trợ ảnh JPEG, PNG và WebP.')
            image = ImageOps.exif_transpose(source).convert('RGB')
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as error:
        raise ValueError('Không đọc được ảnh JPEG, PNG hoặc WebP.') from error

    manifest = ROOT / 'datasets/food101-manifest.json'
    if label is None and manifest.is_file():
        label = known_labels(manifest, manifest.stat().st_mtime_ns).get(sha256(image_bytes).hexdigest())

    checkpoint = checkpoint_path()
    if not checkpoint.is_file():
        raise FileNotFoundError('Chưa có checkpoint Food-101.')
    network, state, preprocessing = model_for(checkpoint, checkpoint.stat().st_mtime_ns)
    import torch

    started = perf_counter()
    with torch.inference_mode():
        logits = network(preprocessing(image).unsqueeze(0))[0]
        scores, indexes = logits.softmax(dim=0).topk(5)
    elapsed = (perf_counter() - started) * 1000
    prediction = [dict(label=state['labels'][index], score=score) for score, index in zip(scores.tolist(), indexes.tolist())]
    return dict(top5=prediction, true_label=label, inference_ms=elapsed, model='EfficientNet-B0',
                labels=101, epoch=state['epoch'], origin=state['origin'])
