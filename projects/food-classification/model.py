from pathlib import Path
import torch
from torch import nn
from torchvision.models import EfficientNet_B0_Weights, efficientnet_b0

ROOT = Path(__file__).resolve().parents[2]
PREPROCESS = 'torchvision/EfficientNet_B0_Weights.IMAGENET1K_V1'
WEIGHTS = EfficientNet_B0_Weights.IMAGENET1K_V1

def build(pretrained=False):
    torch.hub.set_dir(str(ROOT / '.cache/torch'))
    model = efficientnet_b0(weights=WEIGHTS if pretrained else None)
    model.requires_grad_(False)
    model.classifier = nn.Linear(1280, 101)
    return model.eval()

def features(model, batch):
    return model.avgpool(model.features(batch)).flatten(1).float()

def transform():
    return WEIGHTS.transforms()

def save_checkpoint(path, state):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix('.tmp')
    torch.save(state, temp)
    temp.replace(path)

def load_checkpoint(path, device='cpu'):
    checkpoint = torch.load(path, map_location=device, weights_only=True)
    if (checkpoint.get('architecture') != 'efficientnet_b0'
            or checkpoint.get('preprocess') != PREPROCESS
            or len(checkpoint.get('labels', [])) != 101
            or len(set(checkpoint['labels'])) != 101
            or checkpoint.get('dataset') != 'food-101'):
        raise ValueError('Checkpoint không khớp kiến trúc, tập nhãn hoặc tiền xử lý Food-101.')
    model = build()
    model.load_state_dict(checkpoint['model'], strict=True)
    return model.to(device).eval(), checkpoint
