"""Extract fixed float32 features, train the head, resume and evaluate Food-101."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
import random
from time import perf_counter

import numpy as np
from PIL import Image
import torch
from torch import nn
from torchvision.transforms import functional as TF

from model import ROOT, PREPROCESS, build, features, load_checkpoint, save_checkpoint, transform
from prepare import SEED, atomic_json

def extract_split(data, rows, split, work, signature, device, batch_size, workers):
    feature_file = work / f'{split}-features.npy'
    progress_file = work / f'{split}-progress.json'
    size = len(rows)
    start_at = 0
    if progress_file.exists():
        progress = json.loads(progress_file.read_text())
        if progress['signature'] != signature:
            raise ValueError('Feature cache was created with a different data selection or transform.')
        start_at = progress['rows']
        print(f'{split}: resuming at {start_at} / {size}', flush=True)
    if start_at == size:
        return np.load(feature_file, mmap_mode='r+')

    matrix = np.lib.format.open_memmap(feature_file, mode='r+' if start_at else 'w+', dtype=np.float32, shape=(size, 1280))
    model = build(pretrained=True).to(device, memory_format=torch.channels_last)
    preprocess = transform()
    mean = torch.tensor(preprocess.mean, device=device).view(1, 3, 1, 1)
    std = torch.tensor(preprocess.std, device=device).view(1, 3, 1, 1)
    def image_tensor(record):
        with Image.open(data / 'images' / (record['id'] + '.jpg')) as pic:
            pic = TF.resize(pic.convert('RGB'), preprocess.resize_size, preprocess.interpolation, antialias=True)
            return TF.pil_to_tensor(TF.center_crop(pic, preprocess.crop_size))

    began = perf_counter()
    with ThreadPoolExecutor(max_workers=workers) as pool, torch.inference_mode():
        for offset in range(start_at, size, batch_size):
            block = rows[offset:offset + batch_size]
            batch = torch.stack(list(pool.map(image_tensor, block))).to(device, dtype=torch.float32, memory_format=torch.channels_last)
            block_features = features(model, (batch / 255.0 - mean) / std).cpu()
            end = offset + len(block)
            matrix[offset:end] = block_features.numpy()
            if (offset // batch_size + 1) % 25 == 0 or end == size:
                matrix.flush()
                atomic_json(progress_file, dict(signature=signature, rows=end))
                seconds = perf_counter() - began
                print(f'{split}: {end} / {size} float32 vectors ({(end - start_at) / seconds:.1f} images/s)', flush=True)
    return matrix

def measure(model, x, y, batch_size, device):
    confusion = torch.zeros(101, 101, dtype=torch.long)
    matches = top5 = 0
    loss = 0.0
    model.eval()
    with torch.inference_mode():
        for offset in range(0, len(x), batch_size):
            logits = model(x[offset:offset + batch_size].to(device))
            target = y[offset:offset + batch_size].to(device)
            loss += nn.functional.cross_entropy(logits, target, reduction='sum').item()
            ranks = logits.topk(5).indices
            matches += (ranks[:, 0] == target).sum().item()
            top5 += (ranks == target[:, None]).any(dim=1).sum().item()
            confusion += torch.bincount((target * 101 + ranks[:, 0]).cpu(), minlength=101**2).reshape(101, 101)
    support = confusion.sum(1)
    predicted = confusion.sum(0)
    tp = confusion.diag()
    precision = tp / predicted.clamp_min(1)
    recall = tp / support.clamp_min(1)
    f1 = 2 * tp / (support + predicted).clamp_min(1)
    metrics = dict(samples=len(x), top1=matches / len(x), top5=top5 / len(x), macro_f1=f1.mean().item(),
                   precision=precision.mean().item(), recall=recall.mean().item(), loss=loss / len(x))
    return metrics, confusion.tolist(), list(zip(precision.tolist(), recall.tolist(), f1.tolist(), support.tolist()))

def selected_rows(manifest, per_class):
    all_rows = manifest['splits']
    if not per_class:
        return all_rows
    subset = {}
    for split, rows in all_rows.items():
        randomized = rows.copy()
        random.Random(SEED).shuffle(randomized)
        counts = dict.fromkeys(manifest['labels'], 0)
        subset[split] = []
        for row in randomized:
            if counts[row['label']] < per_class:
                counts[row['label']] += 1
                subset[split].append(row)
    return subset

def train_head(args, datasets, labels, manifest_hash, device):
    model = build(pretrained=True)
    head = model.classifier.to(device)
    optimizer = torch.optim.AdamW(head.parameters(), lr=args.lr, weight_decay=args.weight_decay)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=args.epochs)
    config = dict(epochs=args.epochs, batch=args.batch, lr=args.lr, weight_decay=args.weight_decay,
                  per_class=args.per_class, seed=SEED, optimizer='AdamW', scheduler='CosineAnnealingLR')
    last_path = args.out / 'last.pt'
    history = []
    best_loss = float('inf')
    start = 1
    if args.resume:
        last = torch.load(last_path, map_location='cpu', weights_only=True)
        if last['manifest_sha256'] != manifest_hash or last['config'] != config or last['labels'] != labels:
            raise ValueError('Resume requires the same manifest, labels and training configuration.')
        model.load_state_dict(last['model'], strict=True)
        optimizer.load_state_dict(last['optimizer'])
        scheduler.load_state_dict(last['scheduler'])
        history, best_loss, start = last['history'], last['best_loss'], last['epoch'] + 1
        print(f'Resuming classifier from epoch {start}', flush=True)
    elif last_path.exists():
        raise ValueError('Output already has a checkpoint. Use --resume or a different --out.')

    x, y = datasets['train']
    for epoch in range(start, min(args.epochs, args.stop_after or args.epochs) + 1):
        began = perf_counter()
        head.train()
        order = torch.randperm(len(x), generator=torch.Generator().manual_seed(SEED + epoch))
        for indices in order.split(args.batch):
            optimizer.zero_grad(set_to_none=True)
            logits = head(x[indices].to(device))
            loss = nn.functional.cross_entropy(logits, y[indices].to(device))
            loss.backward()
            optimizer.step()
        scheduler.step()
        train_metrics = measure(head, *datasets['train'], args.batch, device)[0]
        val_metrics = measure(head, *datasets['val'], args.batch, device)[0]
        history.append(dict(epoch=epoch, batches=len(order.split(args.batch)), seconds=perf_counter() - began,
                            train=train_metrics, val=val_metrics))
        improved = val_metrics['loss'] < best_loss
        best_loss = min(best_loss, val_metrics['loss'])
        state = dict(
            architecture='efficientnet_b0', dataset='food-101', preprocess=PREPROCESS, labels=labels,
            origin='local_subset' if args.per_class else 'local_full', manifest_sha256=manifest_hash,
            config=config, model={k: v.detach().cpu() for k, v in model.state_dict().items()},
            optimizer=optimizer.state_dict(), scheduler=scheduler.state_dict(), epoch=epoch, history=history,
            best_loss=best_loss,
        )
        # Publish best first. Repeating a partially saved epoch is deterministic.
        if improved:
            save_checkpoint(args.out / 'best.pt', state)
        save_checkpoint(last_path, state)
        atomic_json(args.out / 'history.json', history)
        print(json.dumps(history[-1]), flush=True)
    print(f'Classifier parameters: {sum(p.numel() for p in head.parameters())}; total: {sum(p.numel() for p in model.parameters())}', flush=True)

def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--data', type=Path, default=ROOT / 'datasets/food-101')
    cli.add_argument('--manifest', type=Path, default=ROOT / 'datasets/food101-manifest.json')
    cli.add_argument('--out', type=Path, default=ROOT / 'models/food101')
    cli.add_argument('--device', choices=['auto', 'cpu', 'cuda'], default='auto')
    cli.add_argument('--epochs', type=int, default=30)
    cli.add_argument('--batch', type=int, default=512)
    cli.add_argument('--feature-batch', type=int, default=64)
    cli.add_argument('--workers', type=int, default=8)
    cli.add_argument('--lr', type=float, default=0.003)
    cli.add_argument('--weight-decay', type=float, default=0.01)
    cli.add_argument('--per-class', type=int)
    cli.add_argument('--resume', action='store_true')
    cli.add_argument('--stop-after', type=int)
    cli.add_argument('--evaluate-only', action='store_true')
    cli.add_argument('--final-test', action='store_true')
    args = cli.parse_args()
    if min(args.epochs, args.batch, args.feature_batch, args.workers) < 1 or (args.per_class is not None and args.per_class < 1):
        cli.error('Epochs and sample/batch sizes must be positive.')
    torch.manual_seed(SEED)
    torch.set_num_threads(3)
    device = torch.device(('cuda' if torch.cuda.is_available() else 'cpu') if args.device == 'auto' else args.device)
    print(f'torch={torch.__version__} device={device} preprocess={PREPROCESS}', flush=True)
    manifest_bytes = args.manifest.read_bytes()
    manifest_hash = sha256(manifest_bytes).hexdigest()
    manifest = json.loads(manifest_bytes)
    labels = manifest['labels']
    label_index = {label: index for index, label in enumerate(labels)}
    rows_by_split = selected_rows(manifest, args.per_class)
    signature = sha256(f'{manifest_hash}:{args.per_class}:{PREPROCESS}'.encode()).hexdigest()
    args.out.mkdir(parents=True, exist_ok=True)
    datasets = {}
    def load_split(split):
        rows = rows_by_split[split]
        matrix = extract_split(args.data, rows, split, args.out, signature, device, args.feature_batch, args.workers)
        datasets[split] = (torch.from_numpy(matrix), torch.tensor([label_index[row['label']] for row in rows]))

    if not args.evaluate_only:
        load_split('train')
        load_split('val')
        train_head(args, datasets, labels, manifest_hash, device)
        if args.stop_after and args.stop_after < args.epochs:
            return

    model, checkpoint = load_checkpoint(args.out / 'best.pt', device)
    if checkpoint['manifest_sha256'] != manifest_hash or checkpoint['config']['per_class'] != args.per_class:
        raise ValueError('Evaluation selection does not match checkpoint.')
    results = dict(origin=checkpoint['origin'], epoch=checkpoint['epoch'], labels=labels, splits={})
    for split in ('val', 'test') if args.final_test else ('val',):
        if split not in datasets:
            load_split(split)
        metrics, confusion, classification = measure(model.classifier, *datasets[split], args.batch, device)
        results['splits'][split] = dict(
            metrics=metrics, confusion=confusion,
            classification=[dict(label=label, precision=p, recall=r, f1=f1, samples=n)
                            for label, (p, r, f1, n) in zip(labels, classification)],
        )
        print(f'{split}: {json.dumps(metrics)}', flush=True)
    atomic_json(args.out / 'metrics.json', results)

if __name__ == '__main__':
    main()
