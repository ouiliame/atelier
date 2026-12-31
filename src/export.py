"""Bake spline cross sections and batch draw calls while retaining each module pivot."""
from kit import *
from credit import CREDIT
from collections import defaultdict
from mathutils import Matrix
import numpy as np,json,struct,cv2,functools
bpy.ops.wm.open_mainfile(filepath=str(OUT/'Atelier.blend'))
rec=json.loads((OUT/'Materials.json').read_text())
deps=bpy.context.evaluated_depsgraph_get()
B=np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1.]],float)
def data(seq,attr,n,typ=np.float32):
 a=np.empty(len(seq)*n,typ);seq.foreach_get(attr,a);return a.reshape((-1,n))
@functools.lru_cache(maxsize=None)
def unpack(m):
 if not len(m.polygons):return None
 name=m.materials[0].name
 m.calc_loop_triangles();ids=data(m.loop_triangles,'loops',3,np.int32).ravel()
 xyz=data(m.vertices,'co',3)[data(m.loops,'vertex_index',1,np.int32).ravel()]
 norm=data(m.corner_normals,'vector',3)
 if not len(norm):return None
 tex=rec[name]['tex']
 if tex:
  if m.uv_layers.active:
   uv=data(m.uv_layers.active.data,'uv',2)
  else:uv=xyz[:,[0,2]].copy()/library[tex][1]
  uv[:,1]=1-uv[:,1]
  a=np.hstack((xyz,norm,uv))
 else:a=np.hstack((xyz,norm))
 a=np.ascontiguousarray(a)
 _,sel,idx=np.unique(a.view('V'+str(a.itemsize*a.shape[1])).ravel(),return_index=True,return_inverse=True)
 return name,a[sel],idx[ids]
parts=defaultdict(list);modules={};tree=defaultdict(list);extra={}
lookup={'Chesterfield · garnet':'chesterfield','Charcoal two-seater':'sofa','Ochre sling ':'sling-chair','Rose dining chair ':'barrel-chair','Swivel 01':'office-chair','Tea table':'tea-table','Bean lounge ':'beanbag','Leather club chair ':'club-chair','Coffee island':'island','Thermal brewer':'coffee-brewer','Butcher block table · paired':'refectory-table','Walnut banquet':'banquet-table','Smoked oak low table':'salon-table','Bar stool':'bar-stool','Stoneware service':'tea-service','Dragon tree':'dragon-tree','Gathered round ':'round-cushion','Quilted floor pad ':'quilted-cushion'}
for o in bpy.data.objects:
 if o.type=='EMPTY':
  if o.get('module'):modules.setdefault(o['module'],o)
  for prefix,slug in lookup.items():
   if o.name.startswith(prefix):extra.setdefault(slug,o)
 if o.parent:tree[o.parent].append(o)
def descend(o):
 if o.type in ('MESH','CURVE'):yield o
 for p in tree[o]:yield from descend(p)
def tangent_frame(A,K):
 # Export orthogonal tangents, including the sign of mirrored texture islands.
 # Poles without a usable UV derivative receive a stable perpendicular axis.
 tri=K.reshape(-1,3);a,b,c=A[tri.T].astype('float64')
 edge1,edge2=b-a,c-a
 det=edge1[:,6]*edge2[:,7]-edge1[:,7]*edge2[:,6]
 scale=np.divide(1.,det,out=np.zeros_like(det),where=np.abs(det)>1e-11)[:,None]
 dx=(edge1[:,:3]*edge2[:,7:8]-edge2[:,:3]*edge1[:,7:8])*scale
 dy=(edge2[:,:3]*edge1[:,6:7]-edge1[:,:3]*edge2[:,6:7])*scale
 n=A[:,3:6].astype('float64');n/=np.linalg.norm(n,axis=1,keepdims=True)
 U=np.zeros_like(n);V=U.copy()
 for i in range(3):
  np.add.at(U,tri[:,i],dx);np.add.at(V,tri[:,i],dy)
 U-=n*(U*n).sum(1,keepdims=True)
 bad=np.linalg.norm(U,axis=1)<1.e-7
 U[bad]=np.cross(n[bad],np.eye(3)[abs(n[bad]).argmin(axis=1)])
 U/=np.linalg.norm(U,axis=1,keepdims=True)
 hand=np.where(np.sum(np.cross(n,U)*V,axis=1)<0,-1,1)
 return np.column_stack([A,U,hand]).astype('float32')
def pack(objects,pivot):
 acc=defaultdict(list);I=np.linalg.inv(np.array(pivot))
 for o in objects:
  raw=unpack(o.data) if o.type=='MESH' else unpack(o.evaluated_get(deps).data) if o.evaluated_get(deps).type=='MESH' else None
  if o.type=='CURVE' and raw is None:
   e=o.evaluated_get(deps);tmp=e.to_mesh();raw=unpack.__wrapped__(tmp);e.to_mesh_clear()
  if raw is None:continue
  name,points,idx=raw;coords=points.copy()
  a=B@I@np.array(o.matrix_world);r=a[:3,:3]
  coords[:,:3]=coords[:,:3]@r.T+a[:3,3]
  coords[:,3:6]=coords[:,3:6]@np.linalg.inv(r)
  acc[name].append((coords,idx))
 result=[]
 for name,items in sorted(acc.items()):
  buf=[];indices=[];base=0
  for coords,idx in items:
   buf.append(coords);indices.append(idx+base);base+=len(coords)
  A=np.concatenate(buf);K=np.concatenate(indices).reshape(-1,3)
  norm=np.linalg.norm(A[:,3:6],axis=1);mask=norm>1e-6
  A[mask,3:6]/=norm[mask,None];A[~mask,3:6]=(0,1,0)
  k=A[K,:3];nz=np.sum(np.cross(k[:,1]-k[:,0],k[:,2]-k[:,0])**2,axis=1)>1.e-23
  K=K[nz].ravel()
  if not len(K):continue
  sel,K=np.unique(K,return_inverse=True);A=A[sel]
  assert np.isfinite(A).all(),name
  if A.shape[1]==8:A=tangent_frame(A,K)
  result.append((name,A,K))
 return result
@functools.lru_cache(None)
def pixels(tex,kind):
 base,scale,amt=library[tex];p=TEX/(base+'_'+kind+'.jpg')
 if not p.exists():return None
 img=cv2.imread(str(p));size=2048 if tex in ('brick','floor','rug','lime') and kind=='Diffuse' else 1024 if tex in ('brick','floor','rug','lime','slab','cast') else 512
 if img.shape[:2]!=(size,size):img=cv2.resize(img,(size,size),interpolation=cv2.INTER_AREA)
 if kind=='Rough':
  value={'floor':.35,'brick':.73,'lime':.75,'slab':.81,'cast':.74,'oak':.41,'walnut':.48,'carpet':.92}.get(tex,.6)
  img[:,:,1]=np.clip(img[:,:,1]*.44+(value-.235)*255,0,255);img[:,:,2]=0;img[:,:,0]=255
 return cv2.imencode('.jpg',img,[cv2.IMWRITE_JPEG_QUALITY,87])[1].tobytes()
def align(z,ch=b'\0'):return z+ch*((-len(z))%4)
class GLB:
 def __init__(self):
  self.doc={'asset':{'version':'2.0','generator':'Atelier • modular architectural study','copyright':CREDIT},'scene':0,'scenes':[{'nodes':[]}],**{k:[] for k in ('nodes','meshes','materials','accessors','bufferViews','textures','images')}}
  self.bin=bytearray();self.mats={};self.maps={};self.reuse={}
 def add(self,k,v):
  self.doc[k].append(v);return len(self.doc[k])-1
 def view(self,b,**kwargs):
  id=self.add('bufferViews',dict(buffer=0,byteOffset=len(self.bin),byteLength=len(b),**kwargs));self.bin.extend(align(b));return id
 def texture(self,tex,kind):
  if (tex,kind) not in self.maps:
   b=pixels(tex,kind)
   if b is None:return None
   im=self.add('images',dict(bufferView=self.view(b),mimeType='image/jpeg',name=tex+' • '+kind))
   self.maps[tex,kind]=self.add('textures',{'source':im})
  return self.maps[tex,kind]
 def finish(self,name):
  if name in self.mats:return self.mats[name]
  r=rec[name];tex=r['tex'];p=dict(baseColorFactor=[*r['rgb'],r['alpha']],metallicFactor=r['metal'],roughnessFactor=r['rough'])
  m=dict(name=name,pbrMetallicRoughness=p,doubleSided=True)
  if r['alpha']<1:m['alphaMode']='BLEND'
  if r['emit']:m['emissiveFactor']=[a*min(1,r['emit']) for a in r['rgb']]
  if tex:
   if tex not in ('fabric','leather'):
    p['baseColorTexture']=dict(index=self.texture(tex,'Diffuse'))
   m['normalTexture']=dict(index=self.texture(tex,'nor_gl'),scale=library[tex][2])
   if tex not in ('fabric','leather','rug'):
    idx=self.texture(tex,'Rough')
    if idx is not None:p['metallicRoughnessTexture']=dict(index=idx);p['roughnessFactor']=1
  self.mats[name]=self.add('materials',m);return self.mats[name]
 def geo(self,blocks,name,share=None):
  if share and share in self.reuse:return self.reuse[share]
  prim=[]
  for k,A,K in blocks:
   stride=A.shape[1]*4;v=self.view(A.astype('<f4').tobytes(),target=34962,byteStride=stride)
   at={}
   for typ,sz,off in [('POSITION',3,0),('NORMAL',3,12),('TEXCOORD_0',2,24),('TANGENT',4,32)]:
    if off>=stride:continue
    kw=dict(min=A[:,:3].min(0).tolist(),max=A[:,:3].max(0).tolist()) if not off else {}
    at[typ]=self.add('accessors',dict(bufferView=v,byteOffset=off,componentType=5126,count=len(A),type='VEC'+str(sz),**kw))
   low=len(A)<65535;i=self.view(K.astype('<u2' if low else '<u4').tobytes(),target=34963)
   idx=self.add('accessors',dict(bufferView=i,componentType=5123 if low else 5125,count=K.size,type='SCALAR'))
   prim.append(dict(attributes=at,indices=idx,material=self.finish(k)))
  if not prim:return None
  q=self.add('meshes',dict(name=name,primitives=prim))
  if share:self.reuse[share]=q
  return q
 def node(self,n,mesh=None,parent=None,matrix=None):
  v=dict(name=n)
  if mesh is not None:v['mesh']=mesh
  if matrix is not None and not np.allclose(matrix,np.eye(4)):v['matrix']=(B@np.array(matrix)@B.T).T.ravel().tolist()
  k=self.add('nodes',v)
  if parent is None:self.doc['scenes'][0]['nodes'].append(k)
  else:self.doc['nodes'][parent].setdefault('children',[]).append(k)
  return k
 def save(self,p):
  if not self.doc['images']:self.doc.pop('images');self.doc.pop('textures')
  self.doc['buffers']=[{'byteLength':len(self.bin)}]
  head=align(json.dumps(self.doc,ensure_ascii=False,separators=(',',':')).encode(),b' ')
  p.write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(head)+len(self.bin),len(head),0x4e4f534a)+head+struct.pack('<I4s',len(self.bin),b'BIN\0')+self.bin)
  print(p.name,p.stat().st_size,flush=True)
def run():
 full=GLB();out=OUT/'Modules';out.mkdir(exist_ok=True)
 catalog={};elements={}
 layers=sorted((o for o in bpy.data.objects if o.get('layer') and o.name[:2].isdigit() and 1<=int(o.name[:2])<=15),key=lambda o:o.name)
 for layer in layers:
  entry=full.node(layer.name);others=[]
  for ch in tree[layer]:
   slug=ch.get('module')
   if not slug:
    # Keep each outer wall separate so the near elevation can drop out when orbiting.
    if layer.name.startswith('02 ') and ch.type=='EMPTY':
     pieces=pack(descend(ch),ch.matrix_world);key=full.geo(pieces,ch.name)
     full.node(ch.name,key,entry,ch.matrix_world)
    elif layer.name.startswith('03 ') and ch.name.startswith('Pilaster'):
     x,y,_=ch.location;side='West' if x==0 else 'East' if x>=48.99 else 'South' if y==0 else 'North'
     key=full.geo(pack(descend(ch),ch.matrix_world),ch.name)
     full.node(side+' • '+ch.name,key,entry,ch.matrix_world)
    else:others.extend(descend(ch))
    continue
   # The same column family may carry linen, a surface box, both, or neither.
   # Do not instance columns across different material or fitting layouts.
   share=slug if slug.startswith(('workstation','solo-bench','meeting-table','high-bay')) else None
   if slug=='column':share=(slug,tuple(sorted(ob.data.materials[0].name for ob in descend(ch))))
   if not share or share not in full.reuse:
    blocks=pack(descend(ch),ch.matrix_world);elements.setdefault(slug,blocks)
   key=full.geo(blocks,ch.name,share);full.node(ch.name,key,entry,ch.matrix_world)
  if others:
   blk=pack(others,layer.matrix_world);key=full.geo(blk,layer.name);full.node('Fixed • '+layer.name[3:],key,entry)
  print(layer.name,len(full.bin),flush=True)
 full.save(OUT/'Atelier.glb')
 for slug,o in {**modules,**extra}.items():
  g=GLB();parts=elements[slug] if slug in elements else pack(descend(o),o.matrix_world)
  corners=np.concatenate([a[:,:3] for k,a,i in parts])
  lo,hi=corners.min(0),corners.max(0);pivot=(lo+hi)/2;pivot[1]=lo[1]
  for _,a,_ in parts:a[:,:3]-=pivot
  g.node(slug,g.geo(parts,slug));g.save(out/(slug+'.glb'))
  catalog[slug]=dict(file='Modules/'+slug+'.glb',source=o.name,dimensions_xyz_m=[round(float(x),4) for x in hi-lo],triangles=sum(len(i)//3 for k,a,i in parts))
 (OUT/'Catalog.json').write_text(json.dumps(catalog,indent=2))
if __name__=='__main__':run()
