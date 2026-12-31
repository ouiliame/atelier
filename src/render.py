from kit import *
import sys,time,json
bpy.ops.wm.open_mainfile(filepath=str(OUT/'Atelier.blend'));s=bpy.data.scenes["02 Blue hour" if os.getenv("DUSK") else "01 Daylight"]
try:
 p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='METAL';p.get_devices()
 for dev in p.devices:dev.use=dev.type=='METAL';print(dev.name,dev.use)
 s.cycles.device='GPU' if any(d.use for d in p.devices) else 'CPU'
except Exception as e:print(e)
if os.getenv('CPU'):s.cycles.device='CPU'
s.render.use_persistent_data=True;s.cycles.samples=int(sys.argv[2]);s.render.resolution_x=int(sys.argv[1]);s.render.resolution_y=int(sys.argv[1])*5//8
s.render.use_stamp_filename=False
views=json.loads((OUT/'Views.json').read_text())
selected=sys.argv[3:] or [Path(v['file']).stem for v in views]
by_name={Path(v['file']).stem:v for v in views}
assert all(k in by_name for k in selected),list(by_name)
for k in selected:
 v=by_name[k];s.camera=bpy.data.objects['View • '+v['name']]
 folder=OUT/'Previews' if s.render.resolution_x>=1280 else OUT.parent/'work'
 s.render.filepath=str(folder/(k+('-dusk' if os.getenv('DUSK') else '')+'.jpg'))
 bpy.ops.render.render(write_still=True,scene=s.name)
