"""Inside faces and structural axes traced from the Suite 700 leasing diagram."""
from kit import *
W,D,H=49.,20.45,5.44
AX=(5.12,10.65,16.2,21.63,27.22,32.86,38.35,43.86)
AY=(7.,13.53)
void=(21.55,27.1,13.73)
guides=[]
rooms=[]
def floors():
 with layer('01 Floors'):
  for x,y,w,h in [(0,0,W,13.73),(0,13.73,21.55,D-13.73),(27.1,13.73,W-27.1,D-13.73)]:
   box('Tongue and groove',(x+w/2,y+h/2,-.115),(w,h,.23),'boards',.001)
  for x,y,w,h in [(0,4.77,19.12,D-4.77),(34.1,11.14,8.73,9.31),(0,0,8.7,3.14),(33.77,0,2.72,7.27),(46.22,4.76,2.78,4.63)]:
   box('Loop pile • binding',(x+w/2,y+h/2,.005),(w,h,.01),'carpet',.004)
   path('Carpet selvedge',[(x,y,.01),(x+w,y,.01),(x+w,y+h,.01),(x,y+h,.01)],.009,'ink',True,False)
def arch(name,z,w,lift,y,mat,r):
 path(name,[(w/2*t,y,z+lift*sqrt(max(0,1-t*t))) for t in [-1,-.987,-.96,-.91,-.83,-.71,-.57,-.36,0,.36,.57,.71,.83,.91,.96,.987,1]],r,mat,False,True,4)
def band(name,outer,inner,y1,y2,mat):
 vs=[];fs=[]
 for i,(o,p) in enumerate(zip(outer,inner)):
  vs.extend([(p[0],y1,p[1]),(p[0],y2,p[1]),(o[0],y2,o[1]),(o[0],y1,o[1])])
  if i:
   for j in range(4):fs.append((4*i-4+j,4*i-4+(j+1)%4,4*i+(j+1)%4,4*i+j))
 fs.extend([(0,3,2,1),tuple(range(len(vs)-4,len(vs)))])
 return mesh(name,vs,fs,mat)
def radiator(w=.89):
 with group('Convector',(0,.154,.32)):
  box('Enamel casing',(0,0,0),(w,.197,.502),'iron',.018)
  box('Plenum',(0,-.004,.222),(w-.025,.186,.089),'black',.006)
  for i in range(19):
   box('Grille',((i-9)*(w-.075)/19,.013,.271),(.015,.135,.011),'zinc',.002,seg=1)
  for a in (-1,1):
   rod('Feed',(a*w*.382,0,-.32),(a*w*.382,0,-.182),.023,'black')
def window(w,bottom,top,tex,grid=False,heater=True):
 # Face opens toward local +Y. Arc profile and trim share the same spring line.
 r=w*.5;rise=r*(.39 if grid else .88);base=top-rise
 X=[-cos(pi*i/24)*r for i in range(25)]
 arc=[(x,base+rise*sqrt(max(0,1-(x/r)**2))) for x in X]
 band('Arch soffit',[(x,H) for x in X],arc,-.32,0,tex)
 band('Bent head',arc,[(x*.91,z-.09) for x,z in arc],-.156,.031,'black')
 band('Soldier arch',[(x,z+.18) for x,z in arc],arc,-.016,.012,tex)
 arch('Outer reveal',base-.025,w,rise,.035,'iron',.039)
 arch('Sash radius',base-.109,w-.15,rise,-.052,'black',.027)
 vs=[(-r,-.104,bottom),(r,-.104,bottom)]+[(x,-.104,z) for x,z in arc[::-1]]
 mesh('Daylight pane',vs,[tuple(range(len(vs)))],'glass')
 box('Brick apron',(0,-.16,bottom/2),(w,.32,bottom),tex)
 for a in (-1,1):
  box('Jamb',(a*(r-.039),-.043,(bottom+base)/2),(.095,.174,base-bottom+.042),'black',.009)
  box('Bead',(a*(r-.104),-.046,(bottom+base)/2),(.032,.079,base-bottom),'iron',.005)
 box('Stone sill',(0,-.04,bottom),(w+.14,.33,.108),'black',.009)
 box('Sill nosing',(0,.114,bottom-.031),(w+.2,.068,.067),'iron',.006)
 for z in ([bottom+.58,bottom+1.19,bottom+1.81,base-.14] if grid else [bottom+1.02]):
  box('Meeting rail',(0,-.046,z),(w-.105,.069,.048 if grid else .068),'black',.004)
  if not grid:box('Catch',(0,-.002,z+.036),(.085,.029,.027),'brass',.003)
 if grid:
  for a in (-1,1):box('Muntin',(a*w*.167,-.053,(bottom+top-.13)/2),(.028,.051,top-bottom-.13),'black',.002)
  box('Roller blind',(0,.042,top-.045),(w+.08,.09,.89),'ink',.012)
 if heater:radiator()
def wall(name,origin,angle,length,windows=(),mat='brick',width=1.326,sill=1.005,top=3.58,grid=False):
 with group(name,origin,(0,0,angle)):
  end=0
  for i,x in enumerate([*windows,length+width/2]):
   run=x-width/2-end
   if run>.003:box('Masonry pier',(end+run/2,-.16,H/2),(run,.32,H),mat,.001)
   if i<len(windows):
    with group('Arched bay %02d'%(i+1),(x,0,0),unit='factory-window' if grid else 'arched-window'):
     window(width,sill,top,mat,grid,not grid)
   end=x+width/2
  box('Base rail',(length/2,.018,.072),(length,.045,.144),'iron',.005)
  path('Surface conduit',[(0,.055,.26),(length,.055,.26)],.013,'black',smooth=False)
  for x in [i*2.04+.69 for i in range(int(length/2))]:
   box('Utility outlet',(x,.061,.26),(.138,.057,.097),'iron',.006)
   for a in (-1,1):box('Socket',(x+.03*a,.094,.26),(.04,.009,.055),'white',.004)
 def pt(t):return (origin[0]+t*cos(angle),origin[1]+t*sin(angle),.045)
 guides.append((name,[pt(0),pt(length)]))
def facade():
 with layer('02 Facade'):
  wall('West • studio',(0,D,0),-pi/2,D,(1.61,3.45,5.28,8.15,10.,11.84,14.49,16.31,18.13))
  wall('South • dining',(0,0,0),0,W,(20.84,24.65,30.21,35.62),'lime',1.477)
  wall('East • Mission',(W,0,0),pi/2,D,(1.43,3.34,5.22,8,9.95,11.86,14.49,16.4,18.37))
  wall('North • studio',(21.55,D,0),pi,21.55)
  wall('North • event floor',(W,D,0),pi,W-27.1)
  wall('Recess • maker bench',(21.55,13.73,0),pi/2,D-13.73,(1.63,3.51,5.38),'brick',1.56,1.086,3.92,True)
  wall('Recess • kitchen',(27.1,13.73,0),pi,5.55,(1.73,4.19),'brick',2.047,1.12,4.02,True)
  wall('Recess • north return',(27.1,D,0),-pi/2,D-13.73)
def pier(x,y,a,finish):
 with group('Pilaster',(x,y,0),(0,0,a)):
  box('Return',(0,.091,H/2),(.48,.2,H),finish,.008)
  box('Lower boot',(0,.193,1.655),(.557,.227,3.31),'iron',.014)
  for u in (-.13,.13):rod('Riser',(u,.318,.32),(u,.318,H-.4),.026,'black')
  for h in (.41,2.81,4.595):box('Strap',(0,.331,h),(.38,.032,.023),'zinc')
def structure():
 with layer('03 Structure'):
  for x in AX:
   for y in AY:
    if 21<x<28 and y>13:continue
    with group('Concrete column',(x,y,0),unit='column'):
     box('Board marked shaft',(0,0,H/2),(.562,.572,H),'cast',.022,seg=2)
     box('Top plate',(0,0,H-.399),(.751,.766,.38),'slab',.017)
     box('Shoe',(0,0,.04),(.59,.599,.08),'slab',.008)
     if x<17 and (x<13 or y<9):
      box('Canvas wrap',(0,0,1.36),(.632,.652,1.245),'linen',.078,seg=5)
      for z in (.786,1.92):box('Taped edge',(0,0,z),(.636,.657,.033),'linen',.012)
     if 15<x<34:
      box('Surface box',(.285,0,1.063),(.091,.275,.122),'steel',.012)
      for i in (-1,0,1):box('Receptacle',(.335,.078*i,1.06),(.012,.049,.077),'ink',.003)
      path('Power drop',[(.304,-.042,H-.52),(.304,-.042,1.07)],.011,'zinc',smooth=False)
  for x in (5.12,10.65,16.2,32.86,38.35,43.86):
   pier(x,D,pi,'brick')
  for x in (22.77,27.22,32.86):pier(x,0,0,'lime')
  for x,a in ((0,-pi/2),(W,pi/2)):
   for y in AY:pier(x,y,a,'brick')
def roof():
 with layer('04 Ceiling'):
  for x,y,w,h in [(0,0,W,13.73),(0,13.73,21.55,D-13.73),(27.1,13.73,W-27.1,D-13.73)]:
   box('Concrete soffit',(x+w/2,y+h/2,H+.11),(w,h,.22),'slab')
  for x in AX:
   l=D if x<21 or x>28 else 13.73
   box('Transfer girder',(x,l/2,H-.226),(.48,l,.454),'cast',.018)
  for i in range(1,13):
   y=i*D/12-.17
   for x1,x2 in ([(0,W)] if y<13.73 else [(0,21.55),(27.1,W)]):
    box('Formed rib',((x1+x2)/2,y,H-.162),(x2-x1,.225,.33),'slab',.009)
def partition(p,q,doors=(),col='ink',h=3.24,glass=False,thick=.135):
 x,y=p;u,v=q;ang=atan2(v-y,u-x);length=hypot(u-x,v-y)
 with group('Glazed wall' if glass else 'Partition',(x,y,0),(0,0,ang)):
  cur=0;dz=2.272
  for i,a in enumerate([*doors,length+.492]):
   width=a-.492-cur;mid=cur+width/2
   if width>.005:
    if glass:
     box('Head enclosure',(mid,0,(h+dz)/2),(width,thick,h-dz),col,.005)
     cnt=max(1,round(width/1.35))
     for k in range(cnt):
      xc=cur+width*(k+.5)/cnt
      box('Full glass',(xc,0,dz/2),(width/cnt,.024,dz),'glass')
      box('Privacy film',(xc,.015,1.21),(width/cnt-.01,.003,.985),'frost')
      box('Aluminium channel',(xc-width/cnt/2,0,dz/2),(.034,.066,dz),'white',.002)
    else:box('Painted stud wall',(mid,0,h/2),(width,thick,h),col,.004)
    box('Skirt',(mid,0,.061),(width,thick+.023,.122),'white' if glass else col,.004)
   cur=a+.492
   if i<len(doors):
    box('Header',(a,0,(h+dz)/2),(.985,thick,h-dz),col,.003)
    for s in (-1,1):box('Frame',(a+s*.469,0,dz/2),(.052,thick+.025,dz),'white' if glass else 'black',.002)
    box('Door leaf',(a,0,dz/2),(.88,.067,dz-.023),'oak' if glass else 'ink',.004)
    for s in (-1,1):
     cyl('Rosette',(a+.347,.042*s,1.01),.047,.03,'chrome',rot=(pi/2,0,0))
     rod('Handle',(a+.36,.081*s,1.018),(a+.229,.081*s,1.018),.015,'steel')
     rod('Latch',(a+.346,.033*s,1.018),(a+.346,.085*s,1.018),.016,'chrome')
 guides.append(('Partition',[(x,y,.045),(u,v,.045)]))
def partitions():
 with layer('07 Partitions'):
  partition((0,3.16),(8.79,3.16),(3.82,5.47),'white',glass=True)
  partition((4.52,0),(4.52,3.16),col='white',glass=True)
  partition((8.79,0),(8.79,3.16),col='white')
  partition((8.79,3.16),(20.05,3.16),(8.91,10.49),'white')
  partition((20.05,0),(20.05,3.16))
  partition((27.10,9.24),(27.10,13.73),col='white',h=4.76)
  partition((27.10,9.24),(30.77,9.24),(2.73,),h=3.54)
  partition((30.77,9.24),(32.84,11.45),h=3.54)
  partition((32.84,11.45),(32.84,D),(1.09,2.86,4.28),h=3.54)
  partition((32.84,13.73),(27.1,13.73),h=3.54)
  partition((32.84,16.05),(27.1,16.05),(3.75,),h=3.54)
  partition((34.36,14.02),(34.36,D),(2.,4.66),h=3.54)
  partition((34.36,14.02),(36.87,14.02),h=3.54)
  partition((36.87,14.02),(36.87,D),h=3.54)
  partition((33.65,0),(33.65,7.34),(.97,3.46,6.26),'white',glass=True)
  partition((33.65,7.34),(36.62,7.34),col='white',glass=True)
  for y in (2.48,4.91):partition((33.65,y),(36.62,y),col='white')
  partition((36.62,0),(36.62,9.57),(5.08,))
  partition((36.62,9.57),(43.55,9.57),(3.39,),h=3.72)
  partition((43.55,0),(43.55,9.57),(3.96,),h=3.72)
  partition((36.62,3.62),(43.55,3.62),(1.3,4.63))
  partition((38.04,6.87),(43.55,6.87),(1.47,4.03),h=3.72)
  partition((40.84,3.62),(40.84,6.87))
  partition((46.17,4.69),(46.17,9.54),(1.58,3.56),glass=True)
  for y in (4.69,7.11,9.54):partition((46.17,y),(W,y),glass=True)
  partition((43.55,4.69),(46.17,4.69),(.85,))
  with group('Projection screen',(33.46,3.15,0),unit='projector-screen'):
   box('Screen',(0,0,2.295),(.035,3.65,2.121),'black',.008)
   box('Projection cloth',(-.021,0,2.302),(.009,3.55,2.0),'snow')
   rod('Roll',(0,-1.956,3.38),(0,1.956,3.38),.073,'black')
   for y in (-1.76,1.76):rod('Tie',(0,y,3.41),(0,y,H),.008,'iron')
  for x,y,a in [(19.28,3.32,0),(40.01,9.68,0),(32.91,12.58,-pi/2),(30.02,9.11,pi)]:
   with group('Egress sign',(x,y,2.56),(0,0,a)):
    box('Case',(0,0,0),(.388,.086,.199),'white',.012)
    for i,lines in enumerate([[(0,0),(1,0),(0,0),(0,2),(1,2),(0,2),(0,1),(.8,1)],[(0,0),(1,2),(.5,1),(0,2),(1,0)],[(.5,0),(.5,2)],[(.5,0),(.5,2),(0,2),(1,2)]]):
     path('Exit',[(.15-.053*u-i*.079,.052,.053*v-.053) for u,v in lines],.007,'sign',smooth=False)
  for x,y,w in [(37.8,9.656,.83),(39.08,9.656,.55)]:
   box('Pier glass frame',(x,y,1.19),(w,.038,1.81),'brass',.014)
   box('Looking glass',(x,y+.026,1.19),(w-.052,.009,1.75),'mirror',.002)
