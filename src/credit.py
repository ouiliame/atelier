"""Add portable credit metadata to these GLBs without re-encoding any mesh."""
from pathlib import Path
from struct import unpack_from, pack
import json

ROOT = Path(__file__).resolve().parents[1]
CREDIT = ('The Atelier SF, © 2026 William Chen. Original assets CC BY 4.0 '
          'https://creativecommons.org/licenses/by/4.0/ . Third-party content '
          'and venue branding excluded. https://github.com/ouiliame/atelier')

def annotate(path):
    data = path.read_bytes()
    assert data[:4] == b'glTF'
    end = 20 + unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:end])
    if doc['asset'].get('copyright') == CREDIT:
        return
    if 'copyright' in doc['asset']:
        raise ValueError(f'Credit already present in {path}')
    doc['asset']['copyright'] = CREDIT
    header = json.dumps(doc, ensure_ascii=False, separators=(',',':')).encode()
    header += b' ' * (-len(header) % 4)
    size = 20 + len(header) + len(data) - end
    path.write_bytes(data[:8] + pack('<II', size, len(header)) + b'JSON' + header + data[end:])

if __name__ == '__main__':
    models = ROOT/'Atelier'
    for name in ('Atelier', 'Sword-Practice', 'Vegan-Snacks'):
        annotate(models/(name+'.glb'))
    for slug in json.loads((models/'Catalog.json').read_text()):
        annotate(models/'Modules'/(slug+'.glb'))
    for name in ('Pianist','Painter','Designer','Maker','Guest'):
        annotate(models/'Residents'/(name+'.glb'))
