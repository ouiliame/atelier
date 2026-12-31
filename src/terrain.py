"""Polar mesh around 965 Mission from the Fly for Fog terrain cache.
Input: USGS and other public terrain via Mapzen, https://registry.opendata.aws/terrain-tiles/ .
"""
from pathlib import Path
import numpy as np, json, sys, base64, re
root=Path(__file__).resolve().parents[1]
if len(sys.argv)!=2:raise SystemExit('Pass a directory with meta.json and height.bin')
src=Path(sys.argv[1])
m=json.loads((src/'meta.json').read_text())
h=m['elevation']
dem=np.fromfile(src/'height.bin',dtype='<i2').reshape((h['height'],h['width']))*h['unit']
lat,lon=json.loads(re.search(r'origin\s*=\s*(\[.*?\])',(root/'viewer/sf-data.js').read_text()).group(1))
zoom=2**m['zoom']
tile=m['tiles']
grid=40075016.686/zoom*np.cos(np.radians(lat))/256
ix=((lon+180)/360*zoom-tile['x0'])*256
iy=((1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*zoom-tile['y0'])*256
n=768
radius=np.round(8+12100*np.linspace(0,1,89)**1.65).astype(int)
theta=np.arange(n)*(2*np.pi/n)
x=np.rint(ix+radius[:,None]*np.sin(theta)/grid).astype(int)
y=np.rint(iy-radius[:,None]*np.cos(theta)/grid).astype(int)
inside=(x>=0)&(x<dem.shape[1])&(y>=0)&(y<dem.shape[0])
raster=np.zeros_like(x,dtype='<u2')
raster[inside]=np.rint(np.maximum(0,dem[y[inside],x[inside]])*10)
assert raster.max()>2000
content='// USGS and other public DEM data via Mapzen Terrain Tiles. See src/terrain.py.\nexport const radii='+json.dumps(radius.tolist())+'\nexport const ranges="'+base64.b64encode(raster.tobytes()).decode()+'"\n'
(root/'viewer/hills.js').write_text(content)
print('ground',dem[round(iy),round(ix)],'peak',raster.max()/10)
