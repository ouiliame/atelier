from details import *
import time,json,sys
def setup():
 bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
 sc.name='01 Daylight';sc.unit_settings.system='METRIC'
 sc.render.engine='CYCLES';sc.render.resolution_percentage=100;sc.render.resolution_x=1920;sc.render.resolution_y=1200
 sc.cycles.samples=96;sc.cycles.use_denoising=True;sc.cycles.max_bounces=8;sc.cycles.diffuse_bounces=4;sc.cycles.glossy_bounces=4;sc.cycles.transparent_max_bounces=14;sc.cycles.sample_clamp_indirect=5.
 sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=96
 sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.165
 sc.world=bpy.data.worlds.new('Daylight • city');sc.world.use_nodes=True
 nt=sc.world.node_tree;bg=nt.nodes.get('Background')
 env=nt.nodes.new('ShaderNodeTexEnvironment');env.image=bpy.data.images.load(str(TEX/'homecoming_center_rooftop_4k.hdr'));env.location=(-465,100)
 bg.inputs['Strength'].default_value=3.84;nt.links.new(env.outputs[0],bg.inputs[0])
 d=bpy.data.lights.new('Late sun','SUN');d.energy=26;d.angle=.042;d.color=(1,.813,.596)
 with layer('00 Sun'):
  obj('Late sun',d,(1,1,10),Vector((1,.427,-.374)).to_track_quat('-Z','Y').to_euler())
 palette();return sc
views=[
 ('The salon',(27.571,5.874,1.418),(30.721,2.488,1.405),19,'Salon'),
 ('Tea lounge',(42.42,13.75,1.405),(46.067,17.942,1.53),20,'Tea'),
 ('Studio',(19.02,8.31,1.555),(4.5,12.07,1.574),25,'Studio'),
 ('Kitchen',(19.14,7.622,1.68),(24.481,11.969,1.56),21,'Kitchen'),
 ('Commons',(29.031,3.355,1.54),(21.05,8.097,1.585),21,'Commons'),
 ('Workshop',(18.45,16.5,1.326),(21.13,17.637,1.168),23,'Workshop'),
 ('Dining room',(22.381,7.486,1.588),(26.64,2.101,1.68),21,'Dining'),
 ('At the window',(1.041,12.383,1.422),(12.93,10.63,1.493),24,'West'),
 ('Lounge seating',(32.824,4.615,1.24),(28.52,2.887,1.008),24,'Sofa'),
 ('East hall',(39.01,11.99,1.59),(43.23,17.72,1.65),23,'Events'),
]
def cameras(sc):
 data=[]
 with layer('16 Cameras'):
  for i,(name,p,t,l,f) in enumerate(views):
   d=bpy.data.cameras.new(name);d.lens=l;d.clip_start=.032;d.display_size=.365;d.passepartout_alpha=1
   cam=obj('View • '+name,d,p,(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler())
   if i==0:sc.camera=cam
   data.append(dict(name=name,pos=p,target=t,lens=l,file='Previews/'+f+'.jpg'))
 (OUT/'Views.json').write_text(json.dumps(data,indent=2))
def trace():
 with layer('17 Plan splines') as o:
  c=collections[-1];c.hide_render=True;c.hide_viewport=True
  for name,pts in guides:path(name,pts,.009,'brass',smooth=False)
  for x in AX:path('Structural axis',[(x,0,.06),(x,D,.06)],.004,'zinc',smooth=False)
  for y in AY:path('Structural axis',[(0,y,.06),(W,y,.06)],.004,'zinc',smooth=False)
 with layer('18 Camera paths') as o:
  c=collections[-1];c.hide_render=True;c.hide_viewport=True
  path('Walk • west to east',[(1.25,8.14,1.59),(10.,8.14,1.58),(18.1,8.13,1.61),(21.54,9.27,1.59),(24.71,8.16,1.62),(27.1,6.02,1.64),(30.205,6.55,1.6),(32.26,8.25,1.6),(34.,9.7,1.61),(37.01,12.58,1.61),(42.15,14.48,1.6),(45.59,15.74,1.6)],.017,'brass',res=20)
def save(sc):
 bpy.context.view_layer.update()
 for sp in bpy.context.screen.areas if bpy.context.screen else []:
  if sp.type=='VIEW_3D':
   v=sp.spaces.active;v.region_3d.view_perspective='CAMERA';v.overlay.show_overlays=False;v.clip_end=500;v.shading.color_type='MATERIAL';v.shading.show_cavity=True
 bpy.context.preferences.filepaths.save_version=0
 for im in bpy.data.images:
  if im.source=='FILE':
   im.pack();im.filepath='//Textures/'+Path(im.filepath).name
 bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Atelier.blend'),compress=True)
if __name__=='__main__':
 start=time.time();sc=setup()
 for f in [floors,facade,structure,partitions,roof,services,illumination,fabric,spaces,planting,desks,lived_in,trace]:
  f();print(round(time.time()-start,1),f.__name__,len(bpy.data.objects),flush=True)
 cameras(sc)
 sc.camera=bpy.data.objects['View • Dining room']
 sc.world.name='City • afternoon'
 twilight=sc.copy();twilight.use_fake_user=True;twilight.name='02 Blue hour';twilight.camera=bpy.data.objects['View • Tea lounge']
 twilight.view_layers[0].layer_collection.children['00 Sun'].exclude=True
 twilight.world=sc.world.copy();twilight.world.name='City • dusk'
 nt=twilight.world.node_tree;sky=nt.nodes.get('Background');sky.inputs['Strength'].default_value=1.01
 filt=nt.nodes.new('ShaderNodeMixRGB');filt.blend_type='MULTIPLY';filt.location=(-190,70);filt.inputs[0].default_value=1;filt.inputs[2].default_value=(.183,.345,.971,1)
 img=next(n for n in nt.nodes if n.type=='TEX_ENVIRONMENT');img.location=(-551,50)
 nt.links.new(img.outputs[0],filt.inputs[1]);nt.links.new(filt.outputs[0],sky.inputs[0]);twilight.view_settings.exposure=.084
 save(sc)
 (OUT/'Materials.json').write_text(json.dumps(records,indent=2))
