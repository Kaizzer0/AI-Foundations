"""Keep only image pixels from the Food-101 figures in the supplied report."""
from pathlib import Path
from PIL import Image
from prepare import atomic_json

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'assets/sample-images'
GROUPS = [
    ('image2.jpg', 'Hình 1.1', [
        ('pizza', (0, 0, 420, 260)), ('pho', (440, 0, 860, 260)), ('ramen', (880, 0, 1300, 260)),
        ('sushi', (0, 310, 420, 570)), ('sashimi', (440, 310, 860, 570)), ('waffles', (880, 310, 1300, 570)),
    ]),
    ('image5.jpg', 'Hình 1.4', [
        ('chocolate_mousse', (87, 112, 473, 498)), ('huevos_rancheros', (567, 122, 1114, 487)),
        ('seaweed_salad', (1143, 112, 1657, 498)), ('macaroni_and_cheese', (87, 616, 473, 1001)),
        ('ravioli', (647, 616, 1033, 1001)), ('bruschetta', (1207, 616, 1593, 1001)),
    ]),
]

if __name__ == '__main__':
    samples = []
    for source, figure, boxes in GROUPS:
        with Image.open(ROOT / 'assets/report' / source) as image:
            for label, box in boxes:
                if box[2] > image.width or box[3] > image.height:
                    raise ValueError(f'Crop outside source {source}: {image.size}')
                target = OUTPUT / f'{label}.jpg'
                image.crop(box).convert('RGB').save(target, quality=94)
                samples.append(dict(id=label, label=label, figure=figure, url=f'/assets-local/sample-images/{label}.jpg'))
    atomic_json(OUTPUT / 'samples.json', samples)
    print(f'Prepared {len(samples)} sample image crops.')
