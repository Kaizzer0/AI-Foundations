"""Build the optional demo summary from recorded grader and Food-101 results."""
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
GRADING = re.compile(r'END GRADING \[([\d.]+)/([\d.]+) points \+ ([\d.]+)/([\d.]+) extra credit\]')

def grader(module):
    logs = sorted((ROOT / 'logs' / module).glob('*grader-all.log'), reverse=True)
    for path in logs:
        contents = path.read_text(encoding='utf-8', errors='replace')
        result = GRADING.search(contents)
        if result:
            score, total, extra, extra_total = map(float, result.groups())
            parts = [line for line in contents.splitlines() if line.startswith('----- END PART')]
            basic_passes = 0
            for line in parts:
                points = re.search(r', ([\d.]+)/([\d.]+) points', line)
                if '-basic ' in line and points and float(points[1]) == float(points[2]):
                    basic_passes += 1
            return dict(score=score, total=total, extra=extra, extraTotal=extra_total,
                        basic=basic_passes,
                        hidden=sum('hidden test ungraded' in line for line in parts))
    return None

def main():
    metrics = ROOT / 'models/food101/metrics.json'
    food = None
    if metrics.is_file():
        state = json.loads(metrics.read_text(encoding='utf-8'))
        if 'test' in state['splits']:
            food = dict(epoch=state['epoch'], top1=state['splits']['test']['metrics']['top1'])
    summary = dict(food=food, route=grader('route-planning'), logic=grader('logic'))
    destination = ROOT / 'assets/test-summary.json'
    destination.parent.mkdir(parents=True, exist_ok=True)
    temp = destination.with_suffix('.tmp')
    temp.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')
    temp.replace(destination)
    print(destination.relative_to(ROOT))

if __name__ == '__main__':
    main()
