from shell import *
import studio,tea,lounge,kitchen
rand=random.Random(121)
def services():
 with layer('05 Services'):
  def duct(a,b,z,w,h):
   x,y=a;u,v=b;L=hypot(u-x,v-y);t=atan2(v-y,u-x)
   if L<.1:return
   with group('Duct run',(x,y,z),(0,0,t)):
    box('Rectangular duct',(L/2,0,0),(L,w,h),'iron',.009)
    count=ceil(L/1.985)
    for i in range(count+1):
     q=L*i/count
     box('Joint',(q,0,0),(.025,w+.032,h+.029),'black',.003)
     if i%2:
      for s in (-1,1):rod('Suspension',(q,s*(w/2+.025),-.155),(q,s*(w/2+.025),H-z),.006,'zinc',7)
      box('Trapeze',(q,0,-h/2-.028),(.034,w+.118,.038),'zinc')
     if i%3==1:
      box('Supply diffuser',(q-.48,0,-h/2-.032),(.516,w+.016,.061),'ink')
      for k in range(11):box('Louvre',(q-.682+k*.04,0,-h/2-.069),(.011,w*.86,.019),'black')
  duct((0,8.28),(W,8.28),4.51,.641,.37)
  duct((0,14.24),(20.77,14.24),4.51,.52,.37)
  for x in (3.38,9.62,15.55,20.46,28.35,37.66,45.26):
   duct((x,2 if x>21 else 8.24),(x,(13.48 if x==20.46 else 19.62)),4.514,.327,.268)
  for y in (4.3,9.19,12.78,17.85,19.71):
   for x,x2 in ([(.02,48.98)] if y<13.72 else [(.02,21.44),(27.26,48.98)]):
    rod('Fire main',(x,y,4.886),(x2,y,4.886),.051,'iron')
    for n in range(int((x2-x)/2.5)):
     u=x+.96+2.5*n;rod('Collar',(u,y,4.885),(u+.065,y,4.885),.066,'zinc')
     rod('Sprinkler',(u,y,4.87),(u,y,4.718),.015,'chrome')
     cyl('Deflector',(u,y,4.724),.036,.013,'copper',10)
  for a,b in ((.25,48.7),):
   for t in range(7):
    path('Cable tray • circuit '+str(t+1),[(x,6.24+t*.041,4.256-.019*(i%2)) for i,x in enumerate([a+q*(b-a)/22 for q in range(23)])],.012,'zinc' if t!=2 else 'copper')
   for x in range(1,49):
    box('Cable cleat',(x,6.366,4.203),(.032,.44,.026),'steel')
    for s in (-1,1):rod('Tie',(x,6.37+s*.192,4.21),(x,6.37+s*.192,H),.006,'zinc',7)
  for x,y in [(5.15,10.24),(14.59,16.7),(10.5,16.7),(11.7,10.24)]:
   rod('Desk power pole',(x,y,.014),(x,y,H),.034,'white')
   box('Pole housing',(x,y,.359),(.086,.093,.326),'white',.008)
   box('Pole shoe',(x,y,.024),(.155,.142,.048),'black',.008)
def light(name,p,power,size,color=(1,.732,.487),direction=None,sy=None):
 d=bpy.data.lights.new(name,'AREA' if direction else 'POINT')
 d.energy=power;d.color=color
 o=obj(name,d,p)
 if direction:
  o.rotation_euler=Vector(direction).to_track_quat('-Z','Y').to_euler()
  d.shape='RECTANGLE' if sy else 'DISK';d.size=size
  if sy:d.size_y=sy
 else:d.shadow_soft_size=size
 return o
def globe(x,y,z,r):
 with group('Woven pendant',(x,y,z),unit='woven-pendant'):
  rod('Pendant cord',(0,0,H-z),(0,0,.06),.008,'black')
  cyl('Lampholder',(0,0,.073),.034,.116,'brass')
  ball('Edison lamp',(0,0,0),.057,'bulb')
  # Interleaved, tilted meridians in three gauges on a spherical former.
  for i in range(114):
   a=rand.random()*pi*2;d=rand.uniform(-.98,.98);v=sqrt(1-d*d);c=rand.uniform(-.54,.54);q=sqrt(1-c*c)
   pts=[]
   for j in range(14):
    b=2*pi*j/14
    X,Y,Z=c*v-q*d*sin(b),q*cos(b),c*d+q*v*sin(b)
    pts.append(((cos(a)*X-sin(a)*Y)*r,(cos(a)*Y+sin(a)*X)*r,Z*r))
   path('Cord winding',pts,.00229+(i%3)*.00036,'iron',True,True,2)
  light('Filament',(0,0,-.012),68,.106)
def illumination():
 with layer('06 Lighting'):
  for y in (2.04,5.367,11.79,19.614):
   for x0,x1 in ([(20.35,33.48)] if y<6 else [(20.2,32.69),(34.78,48.7)] if y<12 else [(.18,20.75),(34.66,48.6)]):
    with group('Track',(x0,y,4.176)):
     length=x1-x0
     box('Power rail',(length/2,0,0),(length,.045,.06),'black',.005)
     n=round(length/.838)
     for j in range(n):
      x=(j+.5)*length/n
      if j%3==0:rod('Aircraft wire',(x,0,0),(x,0,1.25),.006,'iron',6)
      cyl('Socket',(x,0,-.092),.036,.147,'black',12)
      cyl('Spotlight',(x,0,-.158),.055,.094,'black',16,b=.005)
      cyl('Lens',(x,0,-.208),.048,.012,'bulb',16)
      if j%2==0:light('Track wash',(x,0,-.237),31,.34,direction=(0,.72 if y>18 else -1.03 if y<3 else .11,-1))
  for y in (6.2,11.81,16.1):
   for x in (2.52,6.89,11.87,16.99,39.44,44.69):
    if x>30 and y<9:continue
    with group('High bay',(x,y,3.96),unit='high-bay'):
     rod('Wire',(0,0,.281),(0,0,H-3.96),.008,'black')
     cyl('Driver',(0,0,.248),.072,.197,'iron',16)
     vs=[(cos(j*pi/14)*r,sin(j*pi/14)*r,z) for r,z in [(.217,0),(.216,.026),(.157,.173),(.119,.201),(.075,.217)] for j in range(28)]
     mesh('Pressed aluminium',vs,[(k*28+i,k*28+(i+1)%28,k*28+(i+1)%28+28,k*28+i+28) for i in range(28) for k in range(4)],'zinc',True)
     cyl('Opal glass',(0,0,.008),.212,.015,'light',28)
     light('Downlight',(0,0,-.02),127,.432,(1,.861,.699),(0,0,-1))
  for x in (23.54,26.05,28.43):globe(x,3.5,3.28,.486)
  with group('Marquee',(23.48,10.91,3.231),unit='marquee'):
   rod('Drop',(0,0,0),(0,0,2.22),.009,'black')
   for i,rot in enumerate(((0,.89,.55),(0,-.81,.5),(0,-.09,2.18))):
    with group('Brass bar',(0,0,.077*i),rot):
     box('Bar',(0,0,0),(1.574,.064,.074),'brass',.006)
     for j in range(11):
      for s in (-1,1):
       x=(j-5)*.14
       cyl('Lampholder',(x,0,.052*s),.019,.057,'brass',10)
       ball('Globe',(x,0,.099*s),.036,'bulb',10)
   light('Island glow',(0,0,-.26),99,.44)
  for x,y in [(32.07,.552),(46.61,20.11),(48.47,18.13),(38.87,20.017),(34.67,20.03)]:
   light('Reading light',(x,y,1.53),32,.14)
  for x,y in [(7,9),(15,10),(23,9),(29,4),(38,11),(45,15),(4,16),(18,17),(30,11),(41,7)]:
   light('Bounce',(x,y,3.79),183,4.38,(1,.832,.637),(0,0,1))
  for x,y,vec,w in [(.1,10,(1,0,-.15),17),(48.9,14,(-1,0,-.15),11),(26.86,.07,(0,1,-.2),11),(24.2,13.65,(0,-1,-.2),4.9),(21.49,16.9,(-1,0,-.2),4.9)]:
   light('Skylight',(x,y,2.37),w*56,w,(.602,.761,1),vec,2.16)
def leafball(x,y,h,kind=0):
 with group('Parlour palm' if kind==1 else 'Ficus',(x,y,0),unit='palm' if kind==1 else 'ficus'):
  r=.18 if kind==1 else .21
  kitchen.turned('Glazed pot',(0,0,0),[(r*.74,0),(r*.8,.02),(r,.32),(r,.362),(r*.91,.362),(r*.88,.323)],'ceramic' if kind==1 else 'black')
  cyl('Compost',(0,0,.338),r*.9,.015,'soil')
  piles=[([],[]) for _ in range(3)]
  for i in range(17 if kind else 12):
   a=i*2.4;u=Vector((cos(a),sin(a),0));v=Vector((-sin(a),cos(a),0));z=Vector((0,0,1))
   reach=rand.uniform(.12,.374);tip=rand.uniform(.56,1.)*(h-.3);base=Vector((cos(a)*.053,sin(a)*.053,.323))
   def pt(t):return base+u*reach*t**1.6+z*tip*t+v*sin(t*6)*.035
   path('Stem',[pt(t/5) for t in range(6)],.006 if kind else .011,'green' if kind else 'bark')
   for j in range(23 if kind else 17):
    t=1-j/(33 if kind else 24);start=pt(t);ang=a+j*2.38+rand.uniform(-.18,.18)
    e=Vector((cos(ang),sin(ang),0));f=Vector((-sin(ang),cos(ang),rand.uniform(-.7,.7)))
    width=rand.uniform(.014,.029) if kind else rand.uniform(.043,.073);length=rand.uniform(.185,.34) if kind else rand.uniform(.13,.235)
    vs,fs=piles[rand.randrange(3)];offset=len(vs);rise=rand.uniform(.15,1.01)
    for k in range(6):
     t=k/5;pos=start+length*(e*t+z*(t*rise-t*t*.74))
     for s in (-1,0,1):vs.append(pos+width*(sin(pi*t)**.78+.006)*(f*s+z*.223*abs(s)))
     if k:
      for a0 in (0,1):
       p=offset+3*k+a0;fs.append((p-3,p,p+1,p-2))
  for (vs,fs),color in zip(piles,['laurel','moss','green']):mesh('Leaves',vs,fs,color,True)
def planting():
 with layer('13 Planting'):
  for x,y,h,k in [(28.14,.69,2.38,0),(21.16,2.59,2.02,1),(19.378,7.075,2.06,1),(20.96,12.93,1.98,0),(15.66,13.42,1.69,0),(32.32,7.56,1.7,0),(43.6,19.95,1.75,1),(47.7,19.95,1.96,1),(48.37,17.23,1.56,1),(44.02,10.18,1.64,0),(35.93,9.17,1.56,0),(.82,17.54,1.95,0)]:
   leafball(x,y,h,k)
  with group('Dragon tree',(28.39,6.317,0),unit='dragon-tree'):
   box('Saucer',(0,0,.02),(.514,.514,.038),'ink',.015)
   kitchen.turned('Fluted terra cotta',(0,0,.035),[(.215,0),(.311,.39),(.33,.39),(.33,.427),(.305,.43),(.303,.389)],'fawn',4)
   box('Soil',(0,0,.423),(.407,.407,.011),'soil',rot=(0,0,pi/4))
   for i in range(64):
    a=rand.random()*tau;r=rand.random()*.18
    ball('Gravel',(r*cos(a),r*sin(a),.436),rand.uniform(.009,.028),'bark' if i%2 else 'slab',7)
   for i,pts in enumerate([[(0,0,.41),(.113,0,1),(.062,.016,2.14),(.262,-.078,2.53),(.38,.03,3.23),(.23,0,3.77)],[(0,.073,.412),(-.106,.061,.78),(-.365,.102,1.91),(-.169,.185,2.36),(-.24,.192,2.78)],[(-.163,.172,2.32),(-.091,.2,2.56),(-.066,.234,3.03),(-.163,.162,3.25)],[(.111,-.002,2.31),(.044,-.203,2.66),(.022,-.272,2.78)]]):
    branch=path('Cane',pts,.038,'oak',res=7)
    for j,p in enumerate(branch.data.splines[0].bezier_points):p.radius=(1-.78*j/(len(pts)-1))*(1 if i<2 else .46)
    x,y,z=pts[-1]
    for j in range(16):
     a=j*2.4;d=rand.uniform(.1,.33);h=rand.uniform(.002,.352)
     path('Blade',[(x,y,z),(x+d*.56*cos(a),y+d*.56*sin(a),z+.032),(x+d*cos(a),y+d*sin(a),z-h)],.008,'moss',res=5).data.splines[0].bezier_points[-1].radius=.07
def swag(a,b,drop,width,mat,lamp=False):
 a,b=Vector(a),Vector(b);u=(b-a).normalized();v=Vector((-u.y,u.x,0));z=Vector((0,0,1))
 def pt(t):return a.lerp(b,t)-z*drop*4*t*(1-t)
 verts=[];faces=[]
 for i in range(65):
  t=i/64
  for j in range(25):
   s=j/24
   verts.append(pt(t)+(s-.5)*width*z*(.5+.62*sin(pi*t))+v*(.036*sin(s*9*pi+.29*cos(3*t))+.006*sin(s*19*pi+t*9)))
   if i and j:
    k=i*25+j;faces.append((k-26,k-25,k,k-1))
 mesh('Gathered voile',verts,faces,mat,True)
 for s in (-1,1):
  pts=[verts[i*25+(24 if s==1 else 0)] for i in range(0,65,4)]
  path('Rolled hem',pts,.009,mat,res=4)
 if lamp:
  path('Festoon',[pt(j/12)-z*.099 for j in range(13)],.005,'brass')
  for j in range(59):ball('Fairy light',pt(j/58)-z*.11-v*.047,.011,'bulb',7)
def fabric():
 with layer('14 Drapery'):
  for a,b in zip((.17,5.12,10.65),(5.12,10.65,16.2)):swag((a,20.06,4.37),(b,20.06,4.37),.516,.412,'swag')
  with group('Silks',(42.75,14.95,0),unit='tea-silks'):
   for i,(a,b) in enumerate([((-.6,5.28,4.66),(6.02,-1.1,4.54)),((5.94,5.29,4.46),(-5.37,-4.52,4.765)),((5.92,5.23,4.02),(.87,-1.35,4.533))]):
    swag(a,b,.953-i*.064,.32,'velvet',i==0)
def desks():
 with layer('08 Workstations'):
  for i,(x,y,v,a) in enumerate([(2.95,10.24,0,0),(6.95,10.24,0,0),(10.98,10.24,0,0),(15,10.24,1,0),(2.94,16.7,0,0),(6.95,16.7,2,0),(10.98,16.7,1,0),(15,16.7,2,0)]):
   with group('Bench %02d'%(i+1),(x,y,.011),(0,0,a),unit=['workstation','workstation-equipped','workstation-risers'][v]):studio.desk(v)
  for x,y in [(2.45,6.55),(8.12,6.55),(13.41,6.55)]:
   with group('Solo bench',(x,y,.011),unit='solo-bench'):
    box('Top',(0,0,.716),(2.34,.78,.039),'walnut',.005)
    for i in (-1,1):
     for j in (-1,1):box('Leg',(1.086*i,.324*j,.348),(.045,.045,.696),'black',.003)
     with group('Chair',(i*.555,.637,0),(0,0,pi)):studio.chair()
  for x,y,a in [(2.39,1.34,0),(6.61,1.47,0),(35.02,1.25,pi/2),(35.02,3.68,pi/2),(35.02,6.098,pi/2),(47.83,5.9,pi/2),(47.83,8.31,pi/2)]:
   with group('Huddle table',(x,y,.012),(0,0,a),unit='meeting-table'):
    box('Work surface',(0,0,.734),(1.52,.704,.034),'walnut',.008)
    for q in (-1,1):
     box('Leg',(.607*q,0,.362),(.069,.096,.708),'black',.006)
     box('Foot',(.607*q,0,.022),(.089,.625,.044),'black',.003)
    with group('Chair',(0,.595,0),(0,0,pi)):studio.chair()
def spaces():
 with layer('09 Kitchen'):
  with group('Kitchen',(21.55,13.73,0),(0,0,-pi/2),unit='kitchen'):kitchen.build()
  with group('Print workshop',(21.55,17.85,0),(0,0,pi/2),unit='maker-station'):kitchen.maker()
  with group('Kegerator',(21.55,15.51,0),(0,0,pi/2),unit='taps'):kitchen.taps()
 with layer('10 Salon'):
  with group('Salon',(33.36,6.5,0),(0,0,pi),unit='salon'):lounge.build()
 with layer('11 Tea lounge'):
  with group('Tea lounge',(42.75,14.95,0),unit='tea-lounge'):tea.build()
 with layer('12 Events'):
  for x,y in [(38.87,20.017),(34.67,20.03)]:
   with group('Floor light',(x,y,0),unit='floor-lamp'):
    cyl('Base',(0,0,.026),.178,.046,'black',24,b=.006);cyl('Stem',(0,0,.76),.016,1.52,'brass')
    cyl('Shade',(0,0,1.57),.181,.278,'shade',36,b=.009)
  for x,y,c in [(38.28,10.79,'linen'),(41.14,11.37,'velvet'),(44.68,10.84,'velvet'),(34.99,11.04,'linen')]:
   with group('Cocktail table',(x,y,0),unit='cocktail-'+c):
    vs=[];fs=[]
    for i in range(17):
     t=i/16
     for j in range(128):
      a=tau*j/128;r=.409+.026*cos(tau*t)-.031*t+.026*sin(24*a+t*1.23)*(1-t)**.5
      vs.append((r*cos(a),r*sin(a),.013+1.069*t+.007*cos(a*15)*(1-t)))
      if i:
       h=(i-1)*128+j;k=(i-1)*128+(j+1)%128;fs.append((h,k,k+128,h+128))
    mesh('Pleated linen',vs,fs,c,True)
    cyl('Round top',(0,0,1.084),.411,.042,c,64,b=.016)
    if c=='velvet':
     cyl('Tinsel pot',(0,0,1.17),.081,.128,'copper',b=.009)
     for i in range(14):
      a=i*2.4;ball('Poinsettia',(.074*cos(a),.074*sin(a),1.29+.028*sin(a*3)),(.105,.04,.012),'Tomato',10,(0,-.58,a))
  for x,y,l,w,h in [(39.41,15.81,2.22,.51,.279),(48.16,11.837,.791,2.91,.74),(47.14,11.836,.45,2.1,.452)]:
   with group('Slab bench',(x,y,.012)):
    box('Timber top',(0,0,h-.043),(l,w,.086),'oak' if h<.5 else 'walnut',.009)
    for s in (-1,1):box('Trestle',(s*l*.36,0,h/2-.043) if l>w else (0,s*w*.36,h/2-.043),(.06,w*.88,h-.086) if l>w else (l*.84,.06,h-.086),'black',.005)
  with group('Welcome desk',(40.16,10.46,0),unit='event-desk'):
   box('Cloth',(0,0,.434),(1.852,.632,.865),'velvet',.016)
   for j in range(48):cyl('Fold',(-.91+j*.0386,.32,.431),.019,.851,'velvet',8)
   box('Top',(0,0,.872),(1.89,.682,.035),'velvet',.009)
   for x in (-.38,-.09):box('Card',(x,.053,1.015),(.173,.017,.245),'paper',.003,(.113,0,0))

def wall_controls():
 # Pick the actual stud wall at each centreline. Keep controls parented to
 # it, so they move and hide with the partition and never attach to a door.
 walls=bpy.data.collections.get('07 Partitions')
 if not walls:return
 bpy.context.view_layer.update()
 panels=[o for o in walls.objects if o.name.startswith('Painted stud wall')]
 for x,y,side in [(27.39,9.24,-1),(29.08,9.24,-1),(32.84,11.75,-1),(18.49,3.16,1)]:
  for panel in panels:
   p=panel.matrix_world.inverted() @ Vector((x,y,1.17))
   if abs(p.y)>.001 or abs(p.x)+.065>panel.dimensions.x/2:continue
   p.y=side*panel.dimensions.y/2
   collections.append(walls);parents.append(panel)
   try:
    with group('Wall controls',p,(0,0,pi if side<0 else 0)):
     box('Gasket',(0,.0005,0),(.115,.003,.112),'zinc',.0013)
     box('Two-gang plate',(0,.0046,0),(.118,.007,.115),'white',.0032)
     for s in (-1,1):
      a=.023*s
      box('Reveal',(a,.008,0),(.034,.002,.068),'iron',.0009)
      box('Bezel',(a,.009,0),(.031,.003,.065),'white',.0013)
      for k in (-1,1):
       cyl('Screw',(a,.0082,k*.048),.0028,.0015,'steel',14,(pi/2,0,0))
       box('Slot',(a,.009,k*.048),(.0045,.00035,.00065),'iron',rot=(0,.15*s*k,0))
     box('Rocker',(.023,.011,0),(.028,.006,.062),'white',.0017,(.084,0,0))
     box('Dimmer rocker',(-.018,.011,0),(.019,.006,.062),'white',.0017,(-.084,0,0))
     box('Track',(-.033,.0106,0),(.004,.001,.054),'ink')
     box('Slider',(-.033,.013,.011),(.009,.006,.011),'white',.0015)
     for j in range(3):box('Grip',(-.033,.016,.008+j*.003),(.006,.0007,.0008),'zinc')
   finally:
    parents.pop();collections.pop()
   break

def lived_in():
 wall_controls()
 with layer('15 Details'):
  with group('AV • projector',(30.66,3.13,3.84),unit='projector'):
   box('Cabinet',(0,0,0),(.317,.38,.132),'white',.023)
   cyl('Lens',(.156,-.087,0),.051,.065,'black',24,(0,pi/2,0))
   cyl('Objective',(.19,-.087,0),.036,.008,'glass',24,(0,pi/2,0))
   for i in range(13):box('Vent',(.056-i*.013,-.191,0),(.005,.004,.066),'black')
   cyl('Mount',(0,0,.802),.019,1.534,'steel')
   path('HDMI lead',[(-.166,.09,.012),(-.21,.1,-.024),(-.18,.06,.161),(-.05,.028,.24),(-.022,.015,1.406)],.005,'rubber')
  with group('Kitchen canopy',(24.18,12.98,4.042)):
   box('Extraction hood',(0,0,0),(2.27,1.1,.433),'iron',.022)
   box('Intake',(0,0,-.216),(1.998,.892,.044),'black',.006)
   for i in range(24):box('Baffle',(-.95+i*.082,0,-.244),(.021,.829,.031),'zinc',.003)
   box('Rise',(0,0,.693),(1.036,.728,1.123),'iron',.016)
   for j in (-1,1):rod('Stay',(j*.893,-.309,0),(j*.893,-.309,1.385),.009,'steel')
  for x,y in [(16.2,13.53),(16.2,7.),(21.63,7.)]:
   with group('Dried vine',(x,y,0),unit='garland'):
    v=[]
    for i in range(117):
     t=i/116;a=t*6.65+.48;r=.351+.041*cos(4*a+pi);z=1.46+1.704*t
     v.append((r*cos(a),r*sin(a),z))
     if i%2:
      for s in (-1,1):
       q=a+.156*s
       ball('Dried leaf',((r+.029)*cos(q),(r+.029)*sin(q),z+rand.uniform(-.082,.064)),(.055,.021,.009),'wine' if i%3 else 'umber',8,(.347,.588,q+1.29))
    path('Twine',v[::4],.009,'bark')
  with group('Extinguisher',(16.2,6.60,.97),unit='extinguisher'):
   cyl('Tank',(0,0,0),.089,.48,'Tomato',24,b=.036)
   cyl('Valve',(0,0,.255),.031,.069,'steel',12)
   box('Trigger',(.051,0,.298),(.176,.043,.026),'black',.008)
   box('Inspection tag',(0,-.09,.018),(.105,.009,.199),'paper',.003)
   path('Hose',[(0,-.015,.258),(-.12,-.021,.221),(-.128,-.021,-.012),(-.11,-.03,-.18)],.012,'rubber')
  with group('Wall utilities',(43.86,20.046,1.481)):
   box('Supply panel',(0,0,0),(.387,.146,.72),'black',.01)
   for j in range(5):
    box('Faceplate',(.362+.21*j,.339,-.413),(.092,.046,.093),'steel',.006)
    cyl('Jack',(.362+.21*j,.307,-.413),.025,.031,'black',14,(pi/2,0,0))
   for i in range(4):
    path('Coiled lead',[(.119*sin(t*pi/12),-.153+i*.012,-.705+.314*cos(t*pi/12)) for t in range(24)],.008,'black',True,True,2)
   path('Line cord',[(.093,-.101,-.259),(.098,-.147,-.716),(.109,-.137,-.865),(.199,-.126,-.81),(.37,.301,-.43)],.008,'black')
  for x,y in [(18.28,18.916),(17.34,19.44)]:
   with group('Mobile board',(x,y,.012),(0,0,.051)):
    for i in (-1,1):
     box('Foot',(i*.496,0,.052),(.044,.488,.055),'iron',.008)
     box('Rail',(i*.496,0,.903),(.04,.041,1.756),'zinc',.004)
    box('Dry erase',(0,0,1.156),(1.01,.034,1.33),'ceramic',.008)
    box('Tray',(0,-.066,.516),(.65,.13,.017),'zinc',.003)
