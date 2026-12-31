"""Trace a daylight field for the Atelier interior in glTF metres.
Run after exporting the base room. Glass passes light. Sample the directional
mean and the first diffuse reflection separately so the viewer can animate
direct sunlight without pinning its direction to the bake.
"""
from pathlib import Path
import base64, gzip, struct, json, time
import os,sys,tempfile,subprocess
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.ndimage import gaussian_filter
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
here=Path(__file__).resolve().parent
room=here.parent/'Atelier'
if not room.exists():room=here.parent
with (room/'Atelier.glb').open('rb') as f:
 f.seek(12)
 n,k=struct.unpack('<II',f.read(8))
 g=json.loads(f.read(n))
 f.read(8)
 buf=f.read()
def unpack(ix):
 a=g['accessors'][ix]
 v=g['bufferViews'][a['bufferView']]
 # A glTF position may be interleaved with normals, UVs and tangents.
 dtype=np.dtype({5126:'f',5125:'I',5123:'H',5121:'B'}[a['componentType']])
 channels={'SCALAR':1,'VEC3':3}[a['type']]
 data=np.ndarray(shape=(a['count'],channels),dtype=dtype,buffer=buf,
   offset=v.get('byteOffset',0)+a.get('byteOffset',0),
   strides=(v.get('byteStride',channels*dtype.itemsize),dtype.itemsize))
 if channels==3:
  assert np.allclose(data.min(0),a['min'],atol=1e-5) and np.allclose(data.max(0),a['max'],atol=1e-5)
 return np.ascontiguousarray(data)
verts,faces,colors=[],[],[]
def visit(i,m):
 node=g['nodes'][i]
 if 'matrix' in node:m=m@np.array(node['matrix'],'f').reshape(4,4).T
 for j in node.get('children',[]):visit(j,m)
 if 'mesh' not in node:return
 for p in g['meshes'][node['mesh']]['primitives']:
  mat=g['materials'][p['material']]
  if mat.get('alphaMode')=='BLEND' or mat['name'] in ['moss','green','laurel','bulb','light']:continue
  v=unpack(p['attributes']['POSITION']).reshape(-1,3)@m[:3,:3].T+m[:3,3]
  tri=unpack(p['indices']).reshape(-1,3).astype('i')
  faces.append(tri+sum(map(len,verts)))
  verts.append(v)
  base=mat['pbrMetallicRoughness'].get('baseColorFactor',[.4]*4)
  c={'carpet':[.125,.107,.09],'boards':[.47,.26,.118],'cast':[.34,.32,.28],'brick':[.36,.133,.068],'slab':[.31,.29,.25],'walnut':[.17,.091,.038],'oak':[.43,.27,.14]}.get(mat['name'],base[:3])
  colors.append(np.broadcast_to(np.array(c,'f'),(len(tri),3)))
for i in g['scenes'][0]['nodes']:visit(i,np.eye(4,dtype='f'))
geo=EmbreeScene()
mesh=TriangleMesh(geo,np.concatenate(verts),np.concatenate(faces))
albedo=np.clip(np.concatenate(colors),.025,.85)
X,Y,Z=224,26,96
dims=np.array([X,Y,Z])
size=np.array([49,5.48,20.45],'f')
pts=(np.indices((Z,Y,X),dtype='f').reshape(3,-1)[::-1].T+.5)*size/dims.astype('f')-[0,0,20.45]
pts=np.ascontiguousarray(pts,dtype='f')
N=len(pts)
def directions(n,seed):
 i=np.arange(n,dtype='f')
 y=2*(i+.5)/n-1
 t=i*2.39996323+seed
 r=np.sqrt(1-y*y)
 return np.stack([r*np.cos(t),y,r*np.sin(t)],1)
def blur(v,s):
 return gaussian_filter(v.reshape((Z,Y,X,-1)),(s,s,s,0)).reshape(N,-1)
def trace(n,seed,fn):
 ray=directions(n,seed)
 chunk=4096
 result=[]
 t=time.time()
 jobs=int(os.environ.get("ATELIER_JOBS",8))
 if jobs>1 and len(sys.argv)==1:
  with tempfile.TemporaryDirectory() as cache:
   if seed:np.save(cache+'/prior.npy',D)
   def worker(i):
    subprocess.run([sys.executable,__file__,str(i),cache,str(n)],check=True)
    return np.load(cache+'/'+str(i)+'.npy')
   with ThreadPoolExecutor(max_workers=jobs) as pool:return np.vstack(list(pool.map(worker,range(jobs))))
 rank=0 if jobs==1 else int(sys.argv[1])
 lo=(N*rank)//jobs
 hi=(N*(rank+1))//jobs
 for start in range(lo,hi,chunk):
  origin=pts[start:min(hi,start+chunk)]
  src=origin.repeat(n,axis=0)
  d=np.tile(ray,(len(origin),1))
  o=geo.run(src,d,output=1)
  result.append(fn(n,src,d,o))
  if ((start-lo)//chunk)%5==0:print(start,N,round(time.time()-t,2),flush=True)
 if jobs>1:
  np.save(sys.argv[2]+'/'+str(rank)+'.npy',np.concatenate(result))
  sys.exit(0)
 return np.concatenate(result)
def sky(n,src,d,o):
 dist=np.minimum(o['tfar'],45)
 vis=(o['primID']<0)*(.69+.72*np.maximum(d[:,1],0))
 access=1-np.exp(-dist*2.1)
 return np.column_stack((vis[:,None]*d,vis,access)).reshape(-1,n,5).mean(1)
if len(sys.argv)>1 and sys.argv[3]!='128':
 D=np.load(sys.argv[2]+'/prior.npy')
else:
 D=trace(128,0,sky)
 D[:,:4]=blur(D[:,:4],1.02)
 D[:,4:]=blur(D[:,4:],.51)
def indirect(n,src,d,o):
 hit=o['primID']>=0
 t=np.minimum(o['tfar'],55)
 loc=src+d*(t-.16)[:,None]
 loc[:,2]+=20.45
 ix=np.clip((loc*(dims/size)).astype('i'),0,dims-1)
 field=D[ix[:,0]+X*(ix[:,1]+Y*ix[:,2])]
 normal=o['Ng']
 normal[~hit]=0
 normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1.e-7)
 normal*=np.sign(-(normal*d).sum(1,keepdims=True))
 incoming=np.maximum(.16*field[:,3],field[:,3]+1.78*(normal*field[:,:3]).sum(1))
 col=(incoming*hit)[:,None]*albedo[o['primID']]
 return col.reshape(-1,n,3).mean(1)
B=blur(trace(48,.463,indirect),.83)
print(np.percentile(D,[5,25,50,75,95,99],axis=0),np.percentile(B,[5,25,50,75,95,99],axis=0))
assert np.median(D[:,4])>.5, 'Degenerate interior clearances'
A=np.column_stack((D[:,:3]/(.03+D[:,3:4])*.49+.5,np.sqrt(D[:,3])))
B=np.column_stack((np.sqrt(B*4.),D[:,4]))
data=np.clip(np.rint(np.concatenate([A,B])*255.),0,255).astype('B')
s=base64.b64encode(gzip.compress(data.tobytes(),compresslevel=6,mtime=0)).decode()
out=here.parent/'viewer/field.js'
if not out.parent.exists():out=here/'viewer/field.js'
out.write_text('// Generated by irradiance.py from Atelier.glb\nexport const bounds=['+','.join(map(str,dims))+']\nexport const field="'+s+'"\n')
print(out,len(s))
