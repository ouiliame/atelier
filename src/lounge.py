"""Atelier furnishings. Local +Y points toward windows, -Y is the front of each seat."""
from kit import *
from math import sin, cos, pi, sqrt, exp, radians
from random import Random

def _point(p, c, tilt=0):
    x,y,z = p
    return (x+c[0], y*cos(tilt)-z*sin(tilt)+c[1], z*cos(tilt)+y*sin(tilt)+c[2])

def _upholstery(name,c,size,mat,r=.065,n=(14,12,6),tilt=0,puff=.022,crease=.006,tuft=False):
    """Inflate six stitched panels, round edges, then gather pleats into buttons."""
    halves = [s*.5 for s in size]
    r=min(r,min(halves)*.96)
    w,d,h=halves
    buttons=[]
    if tuft:
        for row in range(3):
            for i in range(8+(row%2)):
                buttons.append(((i-3.5-(row%2)*.5)*.22, (row-1)*.114))
    verts, faces, mapped=[],[],{}
    def index(coords):
        key=tuple(coords)
        if key in mapped:
            return mapped[key]
        u,v,t=[2*coords[i]/n[i]-1 for i in range(3)]
        x,y,z=[val*half for val,half in zip((u,v,t),halves)]
        pitch= [max(-half+r,min(half-r,pos)) for pos,half in zip((x,y,z),halves)]
        normal=[p-a for p,a in zip((x,y,z),pitch)]
        length=sqrt(sum(o*o for o in normal))
        normal=[o/length for o in normal]
        bag=(normal[2]**2*(1-u*u)*(1-v*v)+normal[1]**2*(1-u*u)*(1-t*t)+normal[0]**2*(1-v*v)*(1-t*t))
        b=puff*bag
        b+=crease*(sin(54*x+4*z+sin(12*y))*abs(v)**5+sin(64*y-9*x)*abs(u)**4+sin(42*x+13*y+11*z)*abs(t)**6)*.6
        if tuft and v<-.9:
            for bx,bz in buttons:
                dx,dz=x-bx,z-bz
                if abs(dx)>.23 or abs(dz)>.14:continue
                b-=.029*exp(-((dx/.039)**2+(dz/.033)**2))
                b-=.010*exp(-((abs(dx)*1.04-abs(dz))/.014)**2)*exp(-((dx/.125)**2+(dz/.103)**2))
        mapped[key]=len(verts)
        verts.append(_point(tuple(a+o*(r+b) for a,o in zip(pitch,normal)),c,tilt))
        return mapped[key]
    for k in range(3):
        i,j=(k+1)%3,(k+2)%3
        for sign in (0,1):
            for a in range(n[i]):
                for b in range(n[j]):
                    f=[]
                    for xx,yy in ((a,b),(a+1,b),(a+1,b+1),(a,b+1)):
                        co=[0,0,0]
                        co[k]=n[k]*sign
                        co[i]=xx
                        co[j]=yy
                        f.append(index(co))
                    faces.append(f if sign else f[::-1])
    mesh(name,verts,faces,mat,True)
    for x,z in buttons:
        inset=puff*(1-(x/w)**2)*(1-(z/h)**2)
        ball('Wrapped button',_point((x,-d-inset+.027,z),c,tilt),(.014,.011,.014),mat,n=8)

def _welt(c,size,r,mat,tilt=0,top=True):
    w,d,h=[v*.5-.005 for v in size]
    pts=[]
    for i,(a,b) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        for j in range(6):
            theta=(i+j/5)*pi/2
            pts.append(_point(((w-r)*a+cos(theta)*r,(d-r)*b+sin(theta)*r,(h-r*.65)*(1 if top else -1)),c,tilt))
    path('Piped edge',pts,.0037,mat,closed=True,smooth=False)

def _couch():
    with group('Chesterfield · garnet',(4.97,3.48,.002),(0,0,-pi/2)):
        mat='garnet'
        for x in (-1.025,1.025):
            for y in (-.345,.345):
                box('Ebonized foot',(x,y,.069),(.066,.064,.138),'walnut',.006)
                box('Ferrule',(x,y,.012),(.067,.065,.021),'brass',.002)
        box('Seat rail',(0,0,.227),(2.16,.87,.201),mat,.027)
        box('Shadow reveal',(0,0,.134),(2.13,.84,.018),'wine',.004)
        box('Back shell',(0,.368,.538),(2.16,.166,.588),mat,.033)
        _upholstery('Diamond tufting',(0,.265,.620),(1.931,.139,.435),mat,.046,(108,4,30),-.068,.014,.002,True)
        for s in (-1,1):
            box('Padded arm',(s*1.008,-.030,.538),(.145,.817,.591),mat,.027)
            path('Arm welt',[(s*.937,y,.795) for y in (-.425,.301)],.003,'wine',smooth=False)
            pos=(s*.466,-.107,.392)
            size=(.932,.665,.154)
            _upholstery('Velvet seat',pos,size,mat,.046,(26,18,6),0,.014,.0035)
            _welt(pos,size,.045,'cord')
            xx=s*.818
            cyl('Bolster',(xx,-.108,.582),.110,.61,mat,n=32,rot=(pi/2,0,0),b=.022)
            for end in (-1,1):
                yy=-.108+end*.301
                path('Circular piping',[(xx+.101*cos(i*pi/16),yy,.582+.101*sin(i*pi/16)) for i in range(32)],.0035,'cord',True,False)
                ball('End cap',(xx,yy,.582),(.088,.018,.088),mat,n=14)
                ball('Bolster button',(xx,yy+end*.017,.582),(.012,.006,.012),'wine',n=8)

def _sofa():
    with group('Charcoal two-seater',(2.97,5.65,.001),(0,0,-.03)):
        m='coal'
        for s in (-1,1):
            for j in (-1,1):
                rod('Tapered steel leg',(s*.777,j*.339,0),(s*.745,j*.321,.279),.018,'black')
                cyl('Glide',(s*.777,j*.339,.006),.023,.012,'rubber',n=10)
            box('Platform rail',(0,s*.321,.218),(1.52,.031,.051),'black',.004)
            box('Side deck',(s*.745,0,.218),(.032,.676,.051),'black',.004)
            box('Birch shell',(s*.821,.022,.534),(.022,.775,.318),'oak',.01,(0,s*.086,0))
            for y in (-.28,.26):
                rod('Shell stay',(s*.789,y,.213),(s*.839,y,.673),.013,'black',10)
            _upholstery('Folded arm',(s*.745,.028,.578),(.191,.798,.434),m,.085,(6,16,10),0,.012,.009)
            p=(s*.370,-.092,.331)
            dims=(.767,.744,.205)
            _upholstery('Down seat',p,dims,m,.083,(25,21,8),-.057,.031,.010)
            _welt(p,dims,.076,'charcoal cord',-.057)
            _upholstery('Slouched back',(s*.344,.294,.624),(.72,.24,.510),m,.108,(25,8,16),-.191,.041,.013)
        box('Slat base',(0,.005,.243),(1.538,.767,.023),'walnut',.01)
        box('Upholstered back',(0,.405,.539),(1.62,.115,.54),m,.05,(-.096,0,0))

def _sling(number,location,angle):
    with group('Ochre sling '+str(number),location,(0,0,radians(angle))):
        m='ochre'
        for s in (-1,1):
            x=s*.386
            for j in (-1,1):
                box('Glide',(x,j*.359,.014),(.023,.056,.018),'rubber',.004)
            box('Sled foot',(x,.004,.025),(.021,.774,.026),'black',.004)
            for y,t in ((-.368,-.32),(.372,.301)):
                rod('Blackened steel',(x,y,.026),(x,t,.536),.012,'black',10)
            box('Arm rest',(x,-.006,.543),(.031,.653,.020),'black',.005,(.043,0,0))
            for y in (-.307,.280):
                ball('Brass fastener',(x+s*.015,y,.542+.043*y),(.003,.006,.006),'brass',n=8)
            path('Sling stay',[(x,-.326,.309),(x,.012,.235),(x,.184,.282),(x,.344,.582)],.011,'black',res=3)
        for y,z in ((-.297,.286),(.215,.279),(.36,.586)):
            rod('Web support',(-.385,y,z),(.385,y,z),.012,'black',10)
        box('Saddle',(0,-.051,.286),(.689,.64,.061),'umber',.027,(-.162,0,0))
        box('Saddle back',(0,.289,.493),(.688,.053,.457),'umber',.023,(-.44,0,0))
        p=(0,-.085,.353)
        size=(.723,.606,.173)
        _upholstery('Aniline leather seat',p,size,m,.076,(22,16,7),-.152,.035,.007)
        _welt(p,size,.074,'ochre cord',-.152)
        _upholstery('Lumbar roll',(0,.176,.458),(.695,.161,.227),m,.078,(21,7,8),-.415,.023,.005)
        _upholstery('Head roll',(0,.287,.653),(.704,.169,.245),m,.079,(21,7,8),-.417,.034,.007)
        for s in (-1,1):
            pts=[]
            for i in range(18):
                a=2*pi*i/18
                pts.append(_point((s*.322,.071*cos(a),.106*sin(a)),(0,.287,.653),-.417))
            path('Leather seam',pts,.0034,'ochre cord',True,False)

def _lathe(name,p,profile,m,n=24):
    vs,fs=[],[]
    for z,r in profile:
        for i in range(n):
            a=i*2*pi/n
            vs.append((p[0]+r*cos(a),p[1]+r*sin(a),p[2]+z))
    for j in range(len(profile)-1):
        for i in range(n):
            a=j*n+i
            b=j*n+(i+1)%n
            fs.append((a,b,b+n,a+n))
    fs.extend([tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))])
    mesh(name,vs,fs,m,True)

def _lounge():
    with group('Salon · cinema seating'):
        box('Tabriz carpet',(2.96,3.56,.007),(3.84,4.68,.014),'rug',.004)
        _couch()
        _sofa()
        _sling(1,(1.476,1.816,.014),133)
        _sling(2,(1.42,5.118,.014),41)
        with group('Smoked oak low table',(2.99,3.49,.014)):
            box('Recessed plinth',(0,0,.041),(.59,.594,.082),'black',.004)
            box('Veneered pedestal',(0,0,.198),(.718,.721,.289),'walnut',.006)
            box('Undercut',(0,0,.344),(.669,.669,.032),'black',.003)
            box('Chamfered top',(0,0,.38),(1.108,1.119,.047),'walnut',.009)
        with group('Turned drinks table',(4.738,1.974,.014)):
            _lathe('Cast base',(0,0,0),[(0,.173),(.011,.173),(.023,.155),(.028,.141),(.038,.140),(.049,.110),(.066,.081),(.104,.042),(.127,.046),(.151,.031),(.251,.021),(.274,.041),(.29,.045),(.321,.027),(.356,.033),(.371,.024),(.448,.018),(.498,.034),(.52,.086)],'black')
            cyl('Gallery top',(0,0,.525),.217,.02,'black',n=36,b=.005)
        with group('Floor lamp',(1.43,5.948,0)):
            cyl('Disc foot',(0,0,.024),.164,.048,'black',n=24,b=.01)
            cyl('Stem',(0,0,.744),.016,1.426,'black',n=12)
            cyl('Socket',(0,0,1.401),.036,.128,'brass',n=12)
            cyl('Linen shade',(0,0,1.522),.179,.265,'shade',n=36,b=.003)
            for z in (1.395,1.65):
                cyl('Binding',(0,0,z),.181,.009,'paper',n=36)
            path('Cord',[(.11,0,.016),(.299,.066,.009),(.281,.236,.009),(.172,.463,.065)],.004,'rubber')
            box('Foot switch',(.281,.236,.009),(.053,.068,.018),'rubber',.007)

def _runner(length,width,h,drop,m):
    """Drape around the 24 mm radius edge, gathering slack into a catenary hem."""
    v,f,uv=[],[],[]
    rows=[]
    for i in range(6,-1,-1):
        rows.append((-length/2-.024,h-.024-drop*i/6,i/6))
    for i in range(1,5):
        a=i*pi/8
        rows.append((-length/2-.024*cos(a),h-.024+.024*sin(a),0))
    for i in range(1,25):
        rows.append((-length/2+length*i/25,h,0))
    rows.extend([(-y,z,t) for y,z,t in rows[:11][::-1]])
    stations=24
    for j,(y,z,q) in enumerate(rows):
        for i in range(stations+1):
            u=i/stations
            x=(u-.5)*width
            crease=.4+.3*sin(19*u+sin(6*y))+.3*sin(32*u+y)
            yy=y+(1 if y>0 else -1)*q*(.009+crease*.022)
            xx=x*(1-.13*q*q)+.01*sin(y*2.9)+.01*sin(q*3)
            zz=z+(.004*crease+.002*sin(y*10+u*6))*(1-q)-.112*q*q*(1-(2*u-1)**2)
            v.append((xx,yy,zz))
            uv.append((u,j/8))
            idx=len(v)-1
            if i and j:
                f.append((idx-stations-2,idx-stations-1,idx,idx-1))
    mesh('Burgundy runner',v,f,m,True,uv)
    for k in (0,stations):
        path('Sewn selvedge',v[k::stations+1],.0018,'cord',smooth=False)
    for edge in (v[:stations+1],v[-stations-1:]):
        path('Turned hem',edge,.0025,'cord',smooth=False)

def _petals(origin,seed,amount=6,scale=1):
    """Slender olive sprays interleaved with five-petal, ivory-colored flowers."""
    rng=Random(seed)
    leaves,flowers=([],[]),([],[])
    def leaf(store,base,tip,radius,side):
        v,f=store
        a=len(v)
        for t,w in ((0,0),(.39,.9),(.7,.76),(1,0)):
            for i in ((0,) if w==0 else (-1,0,1)):
                p=[b+t*(e-b) for b,e in zip(base,tip)]
                p[0]+=side[0]*w*radius*i
                p[1]+=side[1]*w*radius*i
                p[2]+=w*radius*(.3+.36*abs(i))
                v.append(tuple(p))
        for poly in ((0,2,1),(0,3,2),(1,2,5,4),(2,3,6,5),(4,5,7),(5,6,7)):
            f.append(tuple(a+i for i in reversed(poly)))
    for i in range(amount):
        angle=i*2.4+seed
        dx,dy=cos(angle),sin(angle)
        length=rng.uniform(.09,.22)*scale
        end=(origin[0]+dx*length,origin[1]+dy*length,origin[2]+scale*rng.uniform(.124,.36))
        root=(origin[0]+dx*.011,origin[1]+dy*.011,origin[2]-.026)
        rod('Flower stem',root,end,.002,'green',n=5)
        for j in range(4):
            t=(j+.67)*.21
            start=tuple(a+(b-a)*t for a,b in zip(root,end))
            a=angle+(-1 if j%2 else 1)*rng.uniform(.48,1.4)
            radius=rng.uniform(.048,.095)*scale
            tip=(start[0]+radius*cos(a),start[1]+radius*sin(a),start[2]+rng.uniform(-.015,.06))
            leaf(leaves,start,tip,.02*scale,(-sin(a),cos(a)))
        if i%4==0: continue
        for j in range(5):
            a=j*2*pi/5+angle
            radius=rng.uniform(.025,.035)*scale
            tip=(end[0]+radius*cos(a),end[1]+radius*sin(a),end[2]+rng.uniform(.007,.027)*scale)
            leaf(flowers,end,tip,.014*scale,(-sin(a),cos(a)))
        ball('Pollen',(end[0],end[1],end[2]+.005),.008*scale,'ochre',n=6)
    mesh('Olive leaves',leaves[0],leaves[1],'olive',True)
    mesh('Porcelain petals',flowers[0],flowers[1],'paper',True)

def _lantern(y):
    with group('Tea light',(0,y,.773)):
        for z in (.008,.155):
            box('Rim',(0,0,z),(.114,.114,.015),'brass',.002,seg=1)
        for s in (-1,1):
            for t in (-1,1):
                rod('Post',(s*.052,t*.052,.012),(s*.052,t*.052,.149),.004,'brass',n=6)
                rod('Crown',(s*.052,t*.052,.156),(0,0,.195),.004,'brass',n=6)
        cyl('Wax candle',(0,0,.055),.034,.079,'ceramic',n=12)
        cyl('Wick',(0,0,.098),.0015,.008,'black',n=6)
        path('Handle',[(.021*cos(i*pi/7),0,.208+.021*sin(i*pi/7)) for i in range(14)],.0024,'brass',True,False)

def _maple():
    with group('Butcher block table · paired',(7.27,3.85,0)):
        for side in (-1,1):
            with group('Maple table',(0,.921*side,0)):
                box('Block top',(0,0,.742),(.938,1.838,.052),'oak',.006)
                for s in (-1,1):
                    box('Apron',(s*.41,0,.689),(.041,1.78,.061),'black',.003,seg=1)
                    box('End support',(0,.869*s,.69),(.807,.046,.059),'black',.003,seg=1)
                    for t in (-1,1):
                        x,y=s*.418,t*.864
                        box('Powder coated leg',(x,y,.364),(.058,.058,.706),'black',.004,seg=1)
                        cyl('Leveling foot',(x,y,.009),.025,.018,'rubber',n=8)
                for s in (-1,1):
                    with group('Bench',(s*.714,.009*s,0),(0,0,.012*s*side)):
                        box('Maple seat',(0,0,.434),(.386,1.695,.051),'oak',.005)
                        for end in (-1,1):
                            y=.811*end
                            for t in (-1,1):
                                box('Stainless post',(.167*t,y,.223),(.035,.052,.383),'steel',.003,seg=1)
                            box('Sled',(0,y,.020),(.368,.052,.035),'steel',.003,seg=1)
                            box('Strap',(0,y,.43),(.392,.055,.053),'steel',.002,seg=1)
                        box('Rail',(0,0,.402),(.046,1.602,.035),'steel',.003,seg=1)
        _runner(3.683,.438,.777,.327,'wine')
        _lathe('Thrown stoneware',(0,.026,.778),[(0,.06),(.021,.064),(.13,.084),(.174,.073),(.211,.046),(.241,.045),(.251,.051),(.254,.046),(.247,.04),(.21,.04)],'ceramic',n=24)
        _petals((0,.026,1.025),3,9)
        for y in (-1.151,.864):
            _lantern(y)
        _lathe('Bud vase',(0,-.916,.778),[(0,.031),(.036,.047),(.069,.042),(.085,.019),(.132,.017),(.134,.021)],'ceramic',n=16)
        _petals((0,-.916,.91),6,4,.68)

def _barrelchair(side,y,num):
    x=side*(.641+.024*sin(num))
    with group('Rose dining chair '+str(num),(x,y,.001),(0,0,-side*pi*.5+.047*sin(num))):
        for i in (-1,1):
            for j in (-1,1):
                rod('Taper leg',(.216*i,.201*j,0),(.172*i,.146*j,.424),.013,'black',n=8)
            rod('Back stay',(.194*i,.151,.358),(.207*i,.156,.741),.012,'black',n=8)
            rod('Socket',(.193*i,.154,.653),(.199*i,.156,.688),.015,'brass',n=8)
        box('Seat pan',(0,0,.388),(.391,.378,.035),'black',.014,seg=2)
        _upholstery('Upholstered seat',(0,0,.451),(.486,.462,.116),'rose',.057,(10,9,4),-.032,.009,.003)
        # Bent, stuffed horseshoe back with rounded terminals.
        vs,fs=[],[]
        sections=[(-1.73,.045),(-1.69,.56),(-1.63,.88)]+[((i-9)*1.55/9,1.0) for i in range(19)]+[(1.63,.88),(1.69,.56),(1.73,.045)]
        for k,(a,t) in enumerate(sections):
            for j in range(10):
                b=j*pi/5
                v=.051*t*cos(b)
                vs.append(((.227+v)*sin(a),(.22+v)*cos(a)+.019,.714+.026*cos(a)+.081*t*sin(b)))
                if k:
                    j0=(k-1)*10+j
                    j1=(k-1)*10+(j+1)%10
                    fs.append((j0,j1,j1+10,j0+10))
        mesh('Curved velvet back',vs,fs,'rose',True)

def _walnut():
    with group('Walnut banquet',(10.10,3.85,0)):
        box('Dining top',(0,0,.744),(1.016,3.995,.048),'walnut',.007)
        for i in (-1,1):
            box('Apron',(i*.381,0,.686),(.041,3.51,.069),'black',.004,seg=1)
            box('Splay foot',(0,i*1.65,.03),(.918,.073,.055),'black',.005)
            for side in (-1,1):
                box('Trestle',(0,i*1.65+side*.037,.381),(.055,.072,.924),'black',.004,(0,side*.777,0),seg=1)
            for n,y in enumerate((-1.168,-.395,.385,1.153)):
                _barrelchair(i,y,1+n+(4 if i==1 else 0))
        _runner(4.0,.327,.777,.258,'wine')
        _lathe('Ceramic bud vase',(.01,.059,.78),[(0,.056),(.116,.046),(.159,.027),(.205,.022),(.209,.028)],'ceramic',n=16)
        _petals((.01,.059,.983),5,6,.93)
        _lantern(-.42)

def _accents():
    with group('Reflecting panel',(0.762,6.232,0),(0,0,.082)):
        box('Obsidian surround',(0,0,.969),(.623,.136,1.932),'black',.009)
        box('Mirror',(0,-.071,1.036),(.525,.008,1.543),'mirror',.003)
        box('Tray',(0,-.118,.131),(.617,.277,.252),'black',.004)
        box('Inset',(0,-.121,.256),(.558,.237,.013),'walnut',.003)
        box('Hood',(0,-.072,1.867),(.609,.18,.094),'black',.008)
        rng=Random(61)
        for i in range(15):
            r=rng.uniform(.016,.029)
            ball('Polished pebble',(-.24+i*.034,rng.uniform(-.208,-.113),.266+r*.63),(r,r*.82,r*.72),('ceramic','brass','paper')[i%3],n=8)
    with group('Leaning whiteboard',(11.738,4.305,0),(0,0,-pi/2)):
        a=-.119
        for name,offset,dims,mat in [
            ('Frame',(0,0,0),(1.259,.032,2.071),'steel'),
            ('Writing surface',(0,-.017,0),(1.227,.009,2.041),'white'),
            ('Marker ledge',(0,-.049,-.826),(.442,.079,.018),'steel')]:
            box(name,_point(offset,(0,0,1.03),a),dims,mat,.004,(a,0,0))
        for i,m in enumerate(('black','garnet')):
            cyl('Dry erase marker',_point((-.115+i*.19,-.059,-.806),(0,0,1.03),a),.01,.12,m,n=8,rot=(0,pi/2,0))

def build():
    for key,color,rough,tex in [
        ('garnet','#823241',.6,'fabric'),
        ('wine','#74162c',.59,'fabric'),
        ('cord','#9d4857',.7,None),
        ('coal','#2c2b30',.81,'fabric'),
        ('charcoal cord','#343438',.81,None),
        ('ochre','#bd8437',.35,'leather'),
        ('umber','#734729',.46,'leather'),
        ('ochre cord','#8f5b2d',.45,None),
        ('olive','#638254',.6,None),
        ('rose','#9f5655',.66,'fabric')]:
        material(key,color,rough=rough,texture=tex)
    material('shade','#ffeacd',rough=.74,emit=.58)
    _lounge()
    with group('Refectory'):
        _maple()
        _walnut()
    _accents()
