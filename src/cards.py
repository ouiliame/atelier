"""Each card is an independent import of the GLB it links to."""
from kit import *
import sys,json
from mathutils import Matrix
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES';s.cycles.samples=10;s.cycles.use_denoising=True;s.cycles.max_bounces=4;s.render.resolution_percentage=100
s.render.resolution_x=584;s.render.resolution_y=438;s.render.use_persistent_data=True
s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=91
s.world=bpy.data.worlds.new('Softbox');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.68,.71,.8,1)
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=.37
for a,b,E,sz in [(-3,2,550,4),(2,-4,321,3),(-1,-1,205,5)]:
 p=Vector((a,b,4));d=bpy.data.lights.new('Box','AREA');d.energy=E;d.size=sz;d.color=(1,.905,.812)
 obj('Main',d,p,(-p).to_track_quat('-Z','Y').to_euler())
material('Porcelain','#efede8',.9);box('Floor',(0,0,-.01),(120,120,.019),'Porcelain')
d=bpy.data.cameras.new('Module');d.type='ORTHO';cam=obj('Object portrait',d);s.camera=cam
cat=json.loads((OUT/'Catalog.json').read_text());thumb=OUT/'Thumbnails';thumb.mkdir(exist_ok=True)
for key in sys.argv[1:] or cat:
 path=thumb/(key+'.jpg')
 if path.exists() and len(sys.argv)==1:continue
 start=set(bpy.data.objects)
 bpy.ops.import_scene.gltf(filepath=str(OUT/cat[key]['file']))
 add=set(bpy.data.objects)-start
 bpy.context.view_layer.update()
 corners=[o.matrix_world@Vector(v) for o in add if o.type=='MESH' for v in o.bound_box]
 lo=Vector([min(p[i] for p in corners) for i in range(3)]);hi=Vector([max(p[i] for p in corners) for i in range(3)])
 L=hi-lo
 assert abs(lo.z)<.002,(key,lo)
 assert max(abs(a-b) for a,b in zip((L.x,L.z,L.y),cat[key]['dimensions_xyz_m']))<.002
 a=.62;b=-1;h=.61
 if key in ['arched-window','factory-window','taps','office-chair','maker-station','event-desk']:b=1
 if key in ['salon','kitchen','tea-lounge','island','refectory-table','banquet-table']:a=1;b=-.66;h=.956
 if key in ['kitchen']:b=-.783
 if key in ['chesterfield','bar-stool','coffee-brewer']:a=-1;b=-.55
 if key in ['bar-stool','coffee-brewer']:a=1
 if key in ['projector-screen']:a=-1;b=-.391
 if key in ['beanbag','club-chair','sling-chair','barrel-chair']:a=.42;b=-1
 if key in ['tea-silks','tea-table','tea-service']:h=1.011
 fac=1.93/max(L)
 for o in add:
  if not o.parent:o.matrix_world=Matrix.Scale(fac,4)@o.matrix_world
 vec=Vector((a,b,h)).normalized();rot=(-vec).to_track_quat('-Z','Y');cam.rotation_euler=rot.to_euler()
 p=[rot.inverted()@(v*fac) for v in corners]
 center=Vector([(max(v[i] for v in p)+min(v[i] for v in p))*.5 for i in range(3)])
 cam.location=vec*6+rot@center
 d.ortho_scale=1.105*max((max(v[i] for v in p)-min(v[i] for v in p))*k for i,k in enumerate([1,4/3]))
 s.render.filepath=str(path);bpy.ops.render.render(write_still=True)
 print('PASS',key,flush=True)
 for o in add:bpy.data.objects.remove(o,do_unlink=True)
