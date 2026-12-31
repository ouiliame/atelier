"""Append a linked room scene with the two fully editable performers and both views."""
from kit import bpy, OUT, Vector
import json,struct,os
from mathutils import Quaternion

# Use the actual transform in the animated glTF, including any later restaging.
with (OUT/'Atelier-Animated.glb').open('rb') as source:
    source.seek(12)
    n, kind = struct.unpack('<II',source.read(8))
    assert kind==0x4e4f534a
    data=json.loads(source.read(n))
root=next(x for x in data['nodes'] if x.get('name')=='Atelier_Duel')
info=root['extras']
master=OUT/'Atelier.blend'
bpy.ops.wm.open_mainfile(filepath=os.environ.get("ATELIER_ROOM",str(master)))
if '03 Sword practice' in bpy.data.scenes:
    raise RuntimeError('Already present. Run the room build first for a fresh master.')
main=bpy.data.scenes['01 Daylight']
scene=main.copy()
scene.name='03 Sword practice'
scene.use_fake_user=True
bpy.context.window.scene=scene
scene.render.fps=int(info['fps'])
scene.render.fps_base=1
scene.frame_start=0
scene.frame_end=round(info['duration']*info['fps'])-1
scene.render.resolution_x=1920
scene.render.resolution_y=1080
group=bpy.data.collections.new('19 Sword practice')
scene.collection.children.link(group)
layer=bpy.context.view_layer
layer.active_layer_collection=layer.layer_collection.children[group.name]
before=set(bpy.data.objects)
bpy.ops.preferences.addon_enable(module='io_scene_gltf2')
bpy.ops.import_scene.gltf(filepath=str(OUT/'Sword-Practice.glb'))
pieces=set(bpy.data.objects)-before
for obj in pieces:
    if group not in obj.users_collection:
        group.objects.link(obj)
    for old in list(obj.users_collection):
        if old!=group:old.objects.unlink(obj)
actor=next(obj for obj in pieces if obj.name=='Atelier_Duel')
x,y,z=root['translation']
actor.location=(x,-z,y)
qx,qy,qz,qw=root['rotation']
actor.rotation_mode='QUATERNION'
actor.rotation_quaternion=Quaternion((qw,qx,-qz,qy))
assert not any(ob in set(main.objects) for ob in pieces)
for i,v in enumerate(info['views']):
    lens=bpy.data.cameras.new(v['name'])
    obj=bpy.data.objects.new('Practice • '+v['name'],lens)
    group.objects.link(obj)
    obj.location=Vector(v['pos'])
    look=Vector(v['target'])-obj.location
    obj.rotation_euler=look.to_track_quat('-Z','Y').to_euler()
    lens.lens=36*look.length/(5.30 if i==0 else 4.81)
    lens.display_size=.21
    lens.clip_start=.032
    if i==0:scene.camera=obj
scene.frame_set(round(info['highlight']*info['fps']))
for ob in pieces:
    ob.select_set(False)
layer.objects.active=actor
layer.update()
for name in ['Jacket_Head','Plaid_Head']:
    center=bpy.data.objects[name].matrix_world.translation
    print(name,center)
    assert (center-actor.location).length<3 and 1.1<center.z<1.9
# Each separately moving palm, thumb or finger group must survive import.
motion={data['nodes'][c['target']['node']]['name'] for c in data['animations'][0]['channels'] if c['target']['path']!='weights'}
animated={ob.name for ob in pieces if ob.animation_data and ob.animation_data.action}
assert motion and animated==motion,animated ^ motion
# glTF weight animations are Blender shape-key actions, separate from object actions.
expressions={data['nodes'][c['target']['node']]['name'] for c in data['animations'][0]['channels'] if c['target']['path']=='weights'}
for name in expressions:
    keys=bpy.data.objects[name].data.shape_keys
    assert keys and keys.animation_data and keys.animation_data.action,name
assert all(im.packed_file for im in bpy.data.images if im.source=='FILE')
bpy.context.window.scene=main
bpy.context.preferences.filepaths.save_version=0
dest=master.with_name('.Practice-build.blend')
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
bpy.ops.wm.open_mainfile(filepath=str(dest))
assert len(bpy.data.scenes)==3 and len(bpy.data.actions)>0
assert len(bpy.data.scenes['03 Sword practice'].objects)>len(bpy.data.scenes['01 Daylight'].objects)
os.replace(dest,master)
print('Saved all three scenes.')
