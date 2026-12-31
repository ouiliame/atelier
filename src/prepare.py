"""Prepare an editable Blender scene for sharing. Run on a copy of the master.

The adjacent Textures directory replaces duplicate packed maps. Zstandard
repacking removes a saved home directory in the Blender file browser settings.
The relative texture links must resolve when this file moves with its directory.
"""
import bpy
import subprocess
from pathlib import Path
target = Path(__file__).resolve().parent.parent / 'Atelier' / 'Atelier.blend'
bpy.ops.wm.open_mainfile(filepath=str(target))
bpy.context.preferences.filepaths.save_version = 0
for image in bpy.data.images:
    if image.source != 'FILE' or not image.filepath:
        continue
    name = Path(image.filepath).name
    if not (target.parent / 'Textures' / name).is_file():
        raise FileNotFoundError(name)
    image.filepath = '//Textures/' + name
    for packed in image.packed_files:
        packed.filepath = image.filepath
    if image.packed_file:
        image.unpack(method='REMOVE')
    assert not image.packed_file
bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)
raw = subprocess.check_output(['zstd', '-dc', target])
home = bytes(Path.home())
if len(home) > 3:
    raw = raw.replace(home + b'\0', b'//'.ljust(len(home) + 1, b'\0'))
assert b'/Users/' not in raw and b'/home/' not in raw
packed = subprocess.check_output(['zstd', '-q', '-c', '-3'], input=raw)
tmp = target.with_suffix('.share.blend')
tmp.write_bytes(packed)
bpy.ops.wm.open_mainfile(filepath=str(tmp))
for image in bpy.data.images:
    if image.source == 'FILE' and not image.packed_file:
        assert Path(bpy.path.abspath(image.filepath)).is_file(), image.name
assert len(bpy.data.objects) > 100 and '01 Daylight' in bpy.data.scenes
tmp.replace(target)
