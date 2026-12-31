"""Procedural pile, linked rosettes, borders and floor-wear masks for the Atelier."""
import numpy as np,cv2
from math import *
from pathlib import Path
T=Path(__file__).resolve().parent.parent/'Atelier'/'Textures'
if not T.exists():T=T.parent.parent/'Textures'
rng=np.random.default_rng(7699)
def save(name,img):
 cv2.imwrite(str(T/(name+'.jpg')),np.clip(img,0,255).astype('uint8'),[cv2.IMWRITE_JPEG_QUALITY,94])
def noise(h,w,x,y):
 a=rng.standard_normal((y,x),dtype=np.float32)
 return cv2.resize(np.tile(a,(3,3)),(3*w,3*h),interpolation=cv2.INTER_CUBIC)[h:2*h,w:2*w]
def boards():
 # The coating wears unevenly along each plank. Different masks drive specular and base colour.
 base=cv2.imread(str(T/'old_wooden_floor_03_Diffuse.jpg')).astype('float32')
 h,w=base.shape[:2]
 t=(noise(h,w,55,19)*.51+noise(h,w,160,34)*.58+noise(h,w,355,133)*.3+noise(h,w,430,245)*.22+noise(h,w,950,520)*.27)
 wear=np.clip((t-1.08)*4.1,0,.9)
 fac=1-wear*.9
 save('Boards_Diffuse',(base*[1.34,1.18,1.04]+[6,14,18])*fac[:,:,None])
 save('Boards_nor_gl',cv2.imread(str(T/'old_wooden_floor_03_nor_gl.jpg')))
 save('Boards_Rough',81+wear*124+noise(h,w,380,108)*13)
def carpet():
 W=1800;H=2200
 I=np.zeros((H,W,3),np.uint8)
 def color(k):
  return tuple(bytes.fromhex(['831e2b','e6cf97','252739','ab623e','c99a58','697164','f7e8c7','511c29','ae3031'][k])[::-1])
 def line(pts,w,c):
  cv2.polylines(I,[np.int32(pts)],False,color(c),w,cv2.LINE_AA)
 def ring(x,y,r,c):cv2.circle(I,(round(x),round(y)),int(r),color(c),-1,cv2.LINE_AA)
 def flower(x,y,r,d,col=1,angle=0):
  ring(x,y,r*.83,2)
  for i in range(d):
   a=i*2*pi/d+angle
   for v,b,k in [(.73,.318,7),(.71,.29,col),(.66,.179,3),(.78,.085,6)]:
    ring(x+cos(a)*r*v,y+sin(a)*r*v,r*b,k)
  for k,c in enumerate([2,4,1,7]):ring(x,y,(.45-k*.1)*r,c)
 def leaf(x,y,a,r,c):
  def shape(sc):
   return np.int32([(x+cos(a)*r*t-sin(a)*r*v*sc,y+sin(a)*r*t+cos(a)*r*v*sc) for t,v in ((0,0),(.21,-.21),(.64,-.19),(1,0),(.65,.17),(.3,.22))])
  for s,k in [(1,2),(.75,c)]:cv2.fillPoly(I,[shape(s)],color(k))
  line([(x,y),(x+cos(a)*r*.67,y+sin(a)*r*.67)],2,4)
 I[:]=color(0)
 for j in range(-1,12):
  for i in range(-1,10):
   x=900+200*(i-4)+100*(j%2);y=1100+187*(j-5)
   for s in (-1,1):
    p=[(x+s*(100*t-43*sin(2*pi*t)),y+187*t) for t in np.linspace(0,1,30)]
    line(p,8,2);line(p,4,4)
    for t in (6,11,16,21):leaf(*p[t],pi/2+s*(1 if t%2 else -1),34,5 if t%2 else 1)
   flower(x,y,48,8,(4 if j%2 else 1),pi/8);flower(x+100,y,22,5,6,.35)
   for a in range(0,360,45):
    t=radians(a);leaf(x+49*cos(t),y+49*sin(t),t,29 if a%90==0 else 19,1)
 for d,w,c in [(0,15,0),(15,6,4),(21,6,2),(27,41,1),(68,7,7),(75,11,4),(86,8,2),(94,114,1),(208,7,2),(215,14,4),(229,8,7),(237,35,1),(272,8,2),(280,6,4)]:
  for j in range(d,d+w):cv2.rectangle(I,(j,j),(W-1-j,H-1-j),color(c))
 for dx,dy,L in [(1,0,W),(0,1,H)]:
  for d,n in [(48,39),(150,100),(254,42)]:
   for t in np.linspace(d,L-d,round((L-2*d)/n)+1):
    for f in (d,(H if dx else W)-d):
     x=dx*t+dy*f;y=dy*t+dx*f
     flower(x,y,43 if d==150 else 13,8 if d==150 else 6,0 if round(t/n)%2 else 2)
     if d==150:
      for s in (-1,1):
       leaf(x+dx*29+dy*10*s,y+dy*29+dx*10*s,atan2(dy,dx)+s*1,39,5)
 for x in (151,W-151):
  for y in (151,H-151):flower(x,y,55,8,0)
 y,x=np.indices((H,W),dtype=np.float32)
 m=noise(H,W,450,510)
 weave=5*np.sin(x*3.0)+6*np.cos(y*2.7)+m*6+noise(H,W,97,88)*4+rng.normal(0,7,x.shape)
 save('Isfahan_Diffuse',I.astype('float32')+weave[:,:,None])
 save('Isfahan_nor_gl',np.stack([np.full_like(x,248),128+np.sin(y*2.7)*34+m*15,128+np.cos(x*3)*33-m*11],axis=2))
if __name__=='__main__':boards();carpet()

def felt():
 h=w=1536
 y,x=np.indices((h,w),dtype=np.float32)
 m=noise(h,w,554,645)*8+noise(h,w,198,196)*3+noise(h,w,5,5)*2+np.sin((x+y/3)*2.09439)*6+np.cos(x*3.14159)*5+rng.standard_normal((h,w))*6.6
 save('Felt_Diffuse',np.stack((m+75,m+77,m+78),2))
 save('Felt_nor_gl',cv2.imread(str(T/'dirty_carpet_nor_gl.jpg')))
 save('Felt_Rough',np.clip(202+m,0,255))
if __name__=='__main__':felt()
