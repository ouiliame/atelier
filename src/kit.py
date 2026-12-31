"""Shared metre-based object, finish and spline library for Blender."""
import bpy,bmesh,os,random
from contextlib import contextmanager
from math import *
from mathutils import Vector
from pathlib import Path
BASE=Path(__file__).resolve().parent.parent
OUT=BASE/'Atelier' if (BASE/'Atelier').exists() else BASE
TEX=OUT/'Textures'
parents=[];collections=[];cache={};mats={};images={};records={};ZERO=(0,0,0)
def linear(rgb):
 return tuple(((a/255+.055)/1.055)**2.4 if a>10 else a/(255*12.92) for a in bytes.fromhex(rgb.strip('#')))
def texnode(nt,key,col,y):
 p=TEX/(key+'.jpg')
 if key not in images:
  im=bpy.data.images.load(str(p))
  if not col:im.colorspace_settings.name='Non-Color'
  images[key]=im
 node=nt.nodes.new('ShaderNodeTexImage');node.image=images[key];node.location=(-720,y);node.label=key
 return node.outputs['Color']
# Map, tile in metres, normal strength. Textiles use a dyed base with a separate weave.
library={'brick':('brick_wall_006',2.86,.95),'lime':('whitewashed_brick',2.22,.94),'cast':('wood_textured_concrete',2.58,.72),
 'slab':('concrete_wall_007',2.6,.78),'floor':('Boards',1.65,.67),'oak':('oak_veneer_01',1.52,.53),
 'walnut':('american_walnut_veneer',1.34,.42),'carpet':('Felt',1.82,.57),
 'fabric':('denim_fabric',.245,.41),'leather':('leather_red_02',.54,.57),'rug':('Isfahan',1,.42)}
def material(key,color,rough=.5,metal=0,emit=0,texture=None,alpha=1.0):
 if key in mats:return key
 m=bpy.data.materials.new(key);m.use_nodes=True
 nt=m.node_tree;p=nt.nodes.get('Principled BSDF');v=p.inputs
 col=linear(color);m.diffuse_color=(*col,alpha);v['Base Color'].default_value=(*col,1)
 v['Metallic'].default_value=metal;v['Roughness'].default_value=rough
 if emit:v['Emission Color'].default_value=(*col,1);v['Emission Strength'].default_value=emit
 if alpha<1:
  v['Alpha'].default_value=alpha;m.surface_render_method='DITHERED'
 m['finish']=texture or '';m['coverage']=alpha
 records[key]=dict(rgb=col,metal=metal,rough=rough,emit=emit,alpha=alpha,tex=texture)
 if texture:
  tex,scale,strength=library[texture]
  if texture not in ('fabric','leather'):
   diff=texnode(nt,tex+'_Diffuse',True,380)
   nt.links.new(diff,v['Base Color'])
   if texture in ('carpet','walnut','cast','slab','brick','lime','oak'):
    mix=nt.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;mix.inputs[2].default_value=(*col,1);mix.location=(-330,460)
    nt.links.new(diff,mix.inputs[1]);nt.links.new(mix.outputs[0],v['Base Color'])
  if texture in ('fabric','rug'):v['Sheen Weight'].default_value=.077 if key!='swag' else .008
  nm=nt.nodes.new('ShaderNodeNormalMap');nm.location=(-320,-290);nm.inputs['Strength'].default_value=strength
  nt.links.new(texnode(nt,tex+'_nor_gl',False,-295),nm.inputs['Color']);nt.links.new(nm.outputs['Normal'],v['Normal'])
  if (TEX/(tex+'_Rough.jpg')).exists():
   mul=nt.nodes.new('ShaderNodeMath');mul.operation='MULTIPLY_ADD';mul.inputs[1].default_value=.44;mul.inputs[2].default_value=rough-.235;mul.location=(-335,65)
   nt.links.new(texnode(nt,tex+'_Rough',False,45),mul.inputs[0]);nt.links.new(mul.outputs[0],v['Roughness'])
 mats[key]=m
 return key
def palette():
 for k,c,r,t in [('brick','#dbebf5',.73,'brick'),('lime','#fff3eb',.75,'lime'),('cast','#ffffff',.74,'cast'),('slab','#faf6f4',.81,'slab'),('boards','#ffffff',.35,'floor'),('oak','#ffefdf',.41,'oak'),('walnut','#a39994',.48,'walnut'),('carpet','#ffffff',.92,'carpet'),('rug','#ffffff',.87,'rug'),('velvet','#800d29',.68,'fabric'),('onyx','#242126',.36,'leather'),('linen','#ebe1ca',.88,'fabric'),('swag','#181922',.82,'fabric')]:material(k,c,r,texture=t)
 for k,c,r,m in [('steel','#bac0c2',.28,.83),('chrome','#d1d4d7',.13,.96),('mirror','#fcfbfa',.025,1),('brass','#d8a66a',.23,.82),('black','#222124',.4,.38),('rubber','#171619',.72,0),('white','#ece9e1',.48,0),('paper','#fffdf3',.81,0),('ceramic','#f5efe1',.17,0),('screen','#10151c',.17,.24),('green','#42603a',.49,0),('stone','#151416',.125,.18),('ink','#29282b',.76,0),('iron','#343334',.53,.44),('snow','#fdfbf6',.69,0),('zinc','#83888c',.48,.67),('bark','#9e805f',.84,0),('soil','#302317',.95,0),('moss','#788853',.47,0),('laurel','#24422a',.36,0),('copper','#985936',.51,.18),('fawn','#bf9165',.7,0),('pollen','#efc456',.53,0)]:material(k,c,r,m)
 for k,c,a in [('glass','#a3bfd8',.13),('frost','#b1babc',.75),('mesh','#161619',.63)]:material(k,c,.18 if k=='glass' else .61,alpha=a)
 for k,c,l in [('bulb','#ffcd8c',12),('light','#ffe1b3',5),('pearl','#ffedca',2),('sign','#83ffd2',2)]:material(k,c,.3,emit=l)
def obj(name,data,pos=ZERO,rot=ZERO):
 o=bpy.data.objects.new(name,data);(collections[-1] if collections else bpy.context.scene.collection).objects.link(o)
 if parents:o.parent=parents[-1]
 o.location=pos;o.rotation_euler=rot
 return o
@contextmanager
def group(name,pos=ZERO,rot=ZERO,unit=None):
 o=obj(name,None,pos,rot);o.empty_display_size=.09
 if unit:o['module']=unit
 parents.append(o)
 try:yield o
 finally:parents.pop()
@contextmanager
def layer(name):
 c=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(c);collections.append(c)
 with group(name) as p:
  p['layer']=True
  yield p
 collections.pop()
def mesh(name,verts,faces,mat,smooth=False,uv=None,pos=ZERO,rot=ZERO,b=0,seg=3,key=None,shift=(0,0,0)):
 if key and key in cache:return obj(name,cache[key],pos,rot)
 d=bpy.data.meshes.new(name);d.from_pydata(verts,[],faces);d.materials.append(mats[mat]);d.update()
 tex=records[mat]['tex']
 if uv is not None or tex:
  u=d.uv_layers.new(name='UVMap').data
  if uv is not None:
   for i,l in enumerate(d.loops):u[i].uv=uv[l.vertex_index]
  else:
   sc=library[tex][1]
   for f in d.polygons:
    a=max(range(3),key=lambda i:abs(f.normal[i]))
    x,y=[(1,2),(0,2),(0,1)][a]
    if tex in ('oak','walnut','floor') and abs(max(p[y] for p in verts)-min(p[y] for p in verts))>abs(max(p[x] for p in verts)-min(p[x] for p in verts)) and tex!='floor':x,y=y,x
    if tex=='rug':
     sx,sy=[max(.001,max(p[i] for p in verts)-min(p[i] for p in verts)) for i in (x,y)]
    for i in f.loop_indices:
     p=verts[d.loops[i].vertex_index]
     s,t=(p[x]+shift[x])/sc,(p[y]+shift[y])/sc
     if tex=='rug':s,t=p[x]/sx+.5,p[y]/sy+.5
     elif tex in ('oak','walnut'):s,t=t,s
     u[i].uv=(s,t)
 if b>0:
  bm=bmesh.new();bm.from_mesh(d)
  edges=[e for e in bm.edges if e.calc_face_angle(0)>.48]
  res=bmesh.ops.bevel(bm,geom=edges,offset=b,segments=seg,profile=.5,affect='EDGES',clamp_overlap=True)
  for f in res['faces']:f.smooth=True
  bm.to_mesh(d);bm.free()
 if smooth:
  for f in d.polygons:
   if smooth is True or len(f.vertices)<=4:f.use_smooth=True
 if key:cache[key]=d
 return obj(name,d,pos,rot)
def box(name,pos,size,mat,b=0,rot=ZERO,seg=3):
 x,y,z=[i/2 for i in size];b=min(b,min(x,y,z)*.96)
 s=tuple(pos) if records[mat]['tex'] in ('brick','lime','slab','cast','floor') else ZERO
 key=('b',tuple(size),mat,b,seg,s)
 if key in cache:return obj(name,cache[key],pos,rot)
 verts=[(a*x,c*y,d*z) for d in (-1,1) for a,c in ((-1,-1),(1,-1),(1,1),(-1,1))]
 return mesh(name,verts,[(3,2,1,0),(4,5,6,7)]+[(j,(j+1)%4,(j+1)%4+4,j+4) for j in range(4)],mat,pos=pos,rot=rot,b=b,seg=seg,key=key,shift=s)
def cyl(name,pos,r,h,mat,n=24,rot=ZERO,b=0):
 key=('c',r,round(h,6),mat,n,b)
 if key in cache:return obj(name,cache[key],pos,rot)
 vs=[(r*cos(2*pi*i/n),r*sin(2*pi*i/n),z*h*.5) for z in (-1,1) for i in range(n)]
 fs=[list(range(n))[::-1],list(range(n,n*2))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 return mesh(name,vs,fs,mat,'side',pos=pos,rot=rot,key=key,b=min(b,.48*h,.95*r),seg=2)
def rod(name,a,b,r,mat,n=12):
 a=Vector(a);b=Vector(b);d=b-a
 if d.length<1e-7:return
 return cyl(name,(a+b)/2,r,d.length,mat,n,d.to_track_quat('Z','Y').to_euler())
def ball(name,pos,r,mat,n=16,rot=ZERO):
 if isinstance(r,(float,int)):r=(r,r,r)
 key=('s',tuple(r),mat,n)
 if key in cache:return obj(name,cache[key],pos,rot)
 x,y,z=r;m=max(n//2,4)
 vs=[(x*cos(t*2*pi/n)*sin(pi*j/m),y*sin(t*2*pi/n)*sin(pi*j/m),z*cos(pi*j/m)) for j in range(1,m) for t in range(n)]+[(0,0,z),(0,0,-z)]
 fs=[];k=n*(m-2)
 for i in range(n):
  h=(i+1)%n;fs.extend([(len(vs)-2,i,h),(len(vs)-1,k+h,k+i)])
  for j in range(m-2):fs.append(tuple(t+j*n for t in (i,i+n,h+n,h)))
 return mesh(name,vs,fs,mat,True,pos=pos,rot=rot,key=key)
def path(name,points,r,mat,closed=False,smooth=True,res=3):
 pts=list(points);d=bpy.data.curves.new(name,'CURVE');d.dimensions='3D';d.resolution_u=res;d.bevel_depth=r;d.bevel_resolution=1 if r>=.009 else 0;d.use_fill_caps=True
 s=d.splines.new('BEZIER' if smooth else 'POLY');s.use_cyclic_u=closed;seq=s.bezier_points if smooth else s.points;seq.add(len(pts)-1)
 for q,v in zip(seq,pts):
  if smooth:q.co=v;q.handle_left_type='AUTO';q.handle_right_type='AUTO'
  else:q.co=(*v,1)
 d.materials.append(mats[mat])
 return obj(name,d)
