import sys
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
NS = {
    'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
    'm': 'http://schemas.openxmlformats.org/officeDocument/2006/math',
    'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
}

def paragraph(node):
    words = {f'{{{NS[p]}}}t' for p in ('m', 'w')}
    return ''.join(element.text or '' for element in node.iter() if element.tag in words)

def main():
    sys.stdout.reconfigure(encoding='utf-8')
    with ZipFile(ROOT / 'reports/Bao_cao_tong_ket_AI.docx') as report:
        relationships = {r.get('Id'): r.get('Target') for r in ET.fromstring(report.read('word/_rels/document.xml.rels'))}
        document = ET.fromstring(report.read('word/document.xml'))
        for element in document.find('w:body', NS):
            if element.tag.endswith('}tbl'):
                for row in element.findall('w:tr', NS):
                    print(' | '.join(paragraph(cell) for cell in row.findall('w:tc', NS)))
            else:
                content = paragraph(element)
                for image in element.findall('.//a:blip', NS):
                    source = relationships[image.get(f'{{{NS["r"]}}}embed')]
                    print(f'[Image: {source}]')
                    output = ROOT / 'assets/report' / Path(source).name
                    output.parent.mkdir(exist_ok=True)
                    output.write_bytes(report.read(f'word/{source}'))
                if content.strip():
                    print(content)

if __name__ == '__main__':
    main()
