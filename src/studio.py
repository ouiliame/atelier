"""The Atelier shared worktables. Lengths in metres. Chair forward is +Y."""
from kit import *
from math import pi, sin, cos, copysign, atan2, hypot, exp

def _finish():
    material('polyamide','#242429',rough=.33)
    material('seat twill','#303034',rough=.83)
    material('caster tread','#141518',rough=.65)
    material('lift laminate','#414143',rough=.45)
    material('ember','#c44223',rough=.32)
    material('coffee','#301609',rough=.2)
    material('standby','#fa5b23',rough=.22,emit=1.2)
    material('key legends','#c0c5c7',rough=.35,metal=.36)
    material('sky display','#8399cc',rough=.27,emit=.45)
    material('app panel','#dfe5e7',rough=.28,emit=.6)

def _circular(n):
    return [(cos(i*2*pi/n),sin(i*2*pi/n)) for i in range(n)]

def _loft(name,rings,mat,smooth=True):
    """Closed ring sections, counterclockwise looking back down the sweep."""
    n=len(rings[0])
    vs=[v for ring in rings for v in ring]
    fs=[(j+i,j+(i+1)%n,j+(i+1)%n+n,j+i+n) for j in range(0,len(vs)-n,n) for i in range(n)]
    fs += [tuple(reversed(range(n))),tuple(range(len(vs)-n,len(vs)))]
    mesh(name,vs,fs,mat,smooth=smooth)

def _rounded(name,p,size,rad,mat):
    # Separate vertical and plan radii for slim ergonomic surfaces
    x,y,z=p
    a,b,c=[v*.5 for v in size]
    lip=min(.003,rad*.3,c*.45)
    rings=[]
    for dz,d in [(-c,lip),(-c+lip,0),(c-lip,0),(c,lip)]:
        ring=[]
        for j,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
            for i in range(5):
                t=(j+i/4)*pi/2
                ring.append((x+sx*(a-rad)+(rad-d)*cos(t),y+sy*(b-rad)+(rad-d)*sin(t),z+dz))
        rings.append(ring)
    _loft(name,rings,mat)

def _chair_base():
    # Curved cast base with five rounded, tapering ribs
    for i in range(5):
        with group('Spoke %d'%(i+1),rot=(0,0,2*pi*i/5+.19)):
            _loft('Cast star arm',[[(x,a*u,z+b*v) for u,v in _circular(8)] for x,z,a,b in (
                (.012,.155,.035,.029),(.084,.151,.025,.022),(.223,.121,.019,.017),
                (.308,.094,.016,.014),(.336,.083,.015,.013),(.341,.077,.011,.012))],'polyamide')
            cyl('Caster socket',(.328,0,.069),.015,.049,'polyamide',n=10)
            with group('Swivelling caster',(.328,0,0),rot=(0,0,.3+i*.48)):
                rod('Fork',(0,0,.06),(.023,0,.029),.011,'black',n=7)
                for j in (-1,1):
                    cyl('Wheel',(.022,j*.011,.026),.026,.016,'caster tread',n=12,rot=(pi/2,0,0))
                    cyl('Hub',(.022,j*.020,.026),.015,.003,'polyamide',n=10,rot=(pi/2,0,0))
    cyl('Hub collar',(0,0,.151),.049,.068,'polyamide',n=18)
    cyl('Gas spring',(0,0,.203),.036,.18,'black',n=16)
    cyl('Wiper cap',(0,0,.289),.037,.015,'rubber',n=16)
    cyl('Piston',(0,0,.32),.022,.065,'chrome',n=14)
    box('Tilt block',(0,-.02,.377),(.185,.24,.07),'polyamide',.022,seg=2)
    rod('Height spindle',(.045,-.05,.372),(.192,.024,.35),.006,'steel',8)
    _rounded('Release paddle',(.202,.036,.35),(.039,.072,.016),.015,'polyamide')

def _seat():
    # Bucket seat with a shallow hip depression and waterfall front
    def power(t):
        return copysign(abs(t)**.57,t)
    footprint=[(power(x),power(y)) for x,y in _circular(24)]
    def layer(a,h):
        return [(.246*x*a*(1+.06*y),.235*y*a+.017,h+.025*(x*a)**2-.021*max(0,y*a)**5) for x,y in footprint]
    _loft('Moulded shell',[layer(a,h) for a,h in ((.52,.379),(.91,.39),(.993,.41),(.995,.425))],'polyamide')
    _loft('Contoured cushion',[layer(a,h) for a,h in ((.93,.414),(1,.424),(1,.447),(.96,.464),(.82,.473),(.55,.47),(.21,.466))],'seat twill')
    for i in (-1,1):
        with group('Armrest',pos=(.264*i,0,0)):
            path('Return',[(-.085*i,-.087,.40),(-.035*i,-.087,.377),(0,-.087,.401),(0,-.087,.515)],.015,'polyamide',res=2)
            box('Arm slider',(0,-.087,.548),(.029,.048,.164),'black',.005,seg=1)
            box('Detent',(.015*i,-.087,.585),(.006,.021,.022),'steel',.002,seg=1)
            _rounded('Elbow pad',(0,-.022,.644),(.073,.25,.031),.028,'rubber')

def _back():
    # One function drives the weave, ribs and perimeter so the mesh stays tensioned.
    def point(u,t):
        width=.213+.025*t-.013*sin(pi*t)
        arc=.057-.028*t
        lumbar=.042*exp(-((t-.29)/.24)**2)
        return (u*width,-.255-.081*t+lumbar+arc*u*u,.455+t*.526+.03*u*u*(1-t)-.018*u*u*t)
    nx=10
    nt=12
    vs=[point(i/nx*2-1,j/nt) for j in range(nt+1) for i in range(nx+1)]
    uv=[(i/nx,j/nt) for j in range(nt+1) for i in range(nx+1)]
    fs=[(k,k+nx+1,k+nx+2,k+1) for j in range(nt) for i in range(nx) for k in (j*(nx+1)+i,)]
    mesh('Tensioned weave',vs,fs,'mesh',smooth=True,uv=uv)
    circle=_circular(8)
    for u in (-1,1):
        rows=[]
        for j in range(nt+1):
            t=j/nt
            x,y,z=point(u,t)
            rows.append([(x+.014*a,y+(.013+.012*(1-t))*b,z+.012*(t-.5)) for a,b in circle])
        _loft('Flex stile',rows,'polyamide')
    for t in (0,1):
        rows=[]
        for i in range(nx+1):
            u=i/nx*2-1
            x,y,z=point(u,t)
            rows.append([(x+.008*u,y+.014*a,z+(.012 if t else .024)*b) for a,b in circle])
        _loft('Arched rail',rows,'polyamide')
    rows=[]
    for i in range(nx+1):
        u=i/nx*2-1
        x,y,z=point(u,.275)
        rows.append([(x,y-.017+.016*a,z+(.039-.013*u*u)*b) for a,b in circle])
    _loft('Adjustable lumbar band',rows,'polyamide')
    for s in (-1,1):
        path('Lumbar suspension',[(s*.056,-.109,.392),(s*.082,-.248,.345),(s*.094,-.288,.39),(s*.107,-.264,.6)],.014,'polyamide',res=2)

def chair():
    _finish()
    _chair_base()
    _seat()
    _back()

def _riser(height=.112):
    with group('Desktop lift'):
        _rounded('Lift base',(0,0,.009),(.755,.47,.018),.034,'polyamide')
        _rounded('Lift surface',(0,.021,height-.011),(.827,.525,.022),.066,'lift laminate')
        _rounded('Keyboard shelf',(0,-.226,height-.082),(.774,.251,.016),.041,'lift laminate')
        for i in (-1,1):
            for j in (-1,1):
                h=height-.046
                box('Scissor strut',(i*(.303+j*.011),0,(height-.004)*.5),(.019,hypot(.352,h),.028),'black',.003,rot=(j*atan2(h,.352),0,0),seg=1)
            cyl('Pivot cap',(.33*i,0,(height-.004)/2),.015,.012,'steel',n=10,rot=(0,pi/2,0))
            box('Shelf tab',(i*.323,-.175,height-.047),(.041,.082,.068),'polyamide',.006,seg=1)

def _monitor(lift=0.):
    with group('Articulated monitor'):
        cyl('Clamp',(0,.209,.023),.061,.046,'black',n=18)
        cyl('Post',(0,.209,.215),.018,.404,'black',n=16)
        cyl('Pivot',(0,.209,.291),.028,.079,'polyamide',n=14)
        for a,b in (((0,.209,.29),(-.14,.147,.29)),((-.14,.147,.29),(0,.073,.336))):
            rod('Link',a,b,.021,'black',10)
            cyl('Joint',b,.027,.063,'polyamide',n=12)
        box('VESA bracket',(0,.051,.33),(.115,.038,.138),'black',.008,seg=1)
        box('Housing',(0,.024,.34),(.586,.041,.344),'polyamide',.009,seg=2)
        box('Display',(0,.002,.344),(.569,.004,.316),'screen',.001,seg=1)
        box('Power light',(.272,-.0001,.176),(.005,.001,.002),'standby')
        lead = [(-.078,.041,.256),(-.078,.115,.182),(-.028,.21,.23),(-.019,.227,.067),(.038,.26,.011)]
        if lift:
            lead += [(.061,.285,.008),(.118,.355,-.062),(.188,.375,-lift+.01),(.277,.413,-lift+.003)]
        else:
            lead += [(.183,.319,.005),(.377,.376,.003)]
        path('Display cable',lead,.0036,'rubber')
        # The keyboard and mouse ride the lower tray when the monitor is raised.
        deck=-.074 if lift else 0.
        _rounded('Keyboard',(0,-.2,deck+.009),(.365,.13,.018),.009,'black')
        for i in range(5):
            box('Key row',(0,-.242+i*.021,deck+.019),(.347,.018,.006),'polyamide',.002,seg=1)
        ball('Mouse',(.26,-.19,deck+.027),(.034,.057,.028),'rubber',n=12)
        path('Scroll seam',[(.26,-.241,deck+.04),(.26,-.223,deck+.05),(.26,-.193,deck+.055)],.001,'black',res=2)

def _laptop():
    with group('Notebook computer'):
        _rounded('Aluminium case',(0,0,.007),(.33,.222,.014),.013,'key legends')
        _rounded('Keyboard recess',(0,.033,.014),(.29,.107,.002),.006,'rubber')
        box('Touchpad',(0,-.062,.014),(.125,.078,.001),'steel')
        for i in range(5):
            box('Chiclet row',(0,.072-i*.019,.016),(.281,.016,.002),'lift laminate')
        for i in range(14):
            box('Key gap',(-.13+i*.02,.034,.017),(.002,.095,.001),'rubber')
        with group('Display hinge',pos=(0,.101,.012),rot=(-.29,0,0)):
            box('Lid',(0,0,.107),(.33,.008,.214),'steel',.003,seg=2)
            box('Bezel',(0,-.0045,.108),(.324,.002,.207),'rubber')
            box('Backlight',(0,-.006,.111),(.314,.001,.19),'sky display')
            box('Window',(.017,-.0067,.108),(.221,.0005,.145),'app panel')
            box('Sidebar',(-.073,-.007,.108),(.041,.0004,.145),'key legends')
            for i,width in enumerate((.106,.13,.092,.114,.054)):
                box('Editor line',(-.038+width*.5,-.007,.156-i*.009),(width,.0005,.002),'sky display')
            cyl('Camera',(0,-.006,.209),.0017,.001,'screen',n=8,rot=(pi/2,0,0))

def _mug(glaze):
    rings=[[(a*r,b*r,z) for a,b in _circular(20)] for r,z in (
        (.032,0),(.038,.004),(.042,.013),(.043,.092),(.042,.094),(.039,.094),(.038,.091),(.037,.013))]
    _loft('Stoneware',rings,glaze)
    path('Handle',[(.04,0,.077),(.064,0,.079),(.073,0,.06),(.068,0,.037),(.04,0,.022)],.0058,glaze)
    cyl('Coffee',(0,0,.078),.038,.003,'coffee',n=20)

def _power():
    box('Strip',(0,0,.022),(.26,.061,.044),'polyamide',.007,seg=2)
    for i in range(4):
        x=-.094+.053*i
        cyl('Socket',(x,0,.044),.019,.002,'rubber',n=12)
        for j in (-1,1):
            box('Slot',(x+.006*j,.002,.045),(.003,.009,.001),'black')
    box('Switch',(.099,0,.044),(.018,.025,.004),'ember',.002,seg=1)
    box('Indicator',(.099,0,.047),(.002,.009,.002),'standby')
    path('Cord',[(.127,0,.016),(.184,.022,.007),(.24,.085,.006),(.32,.06,.005),(.341,0,.002)],.004,'rubber')

def _cabinet():
    box('Pedestal',(0,0,.317),(.404,.53,.58),'black',.008,seg=2)
    box('Recessed foot',(0,0,.018),(.364,.5,.036),'rubber')
    for z,h in ((.19,.314),(.415,.124),(.542,.124)):
        box('Drawer',(0,-.27,z),(.392,.018,h),'polyamide',.004,seg=1)
        box('Inset pull',(0,-.28,z+h/2-.026),(.138,.008,.016),'rubber',.003,seg=1)
    cyl('Barrel lock',(.143,-.28,.566),.01,.008,'steel',n=12,rot=(pi/2,0,0))

def desk(variant=0):
    """Six places, three per long side. Shared, equipped or sit-stand."""
    _finish()
    variant=variant%3
    width=3.45
    pitch=width/3
    with group('Bench frame'):
        box('Walnut worktop',(0,0,.723),(width,1.52,.034),'walnut',.005,seg=2)
        for side in (-1,1):
            box('Apron',(0,.725*side,.681),(3.37,.039,.05),'black',.003,seg=1)
            box('End bar',(1.689*side,0,.681),(.045,1.48,.05),'black',.003,seg=1)
            for j in (-1,1):
                box('Post',(1.689*side,.719*j,.338),(.045,.045,.65),'black',.003,seg=1)
                box('Glide',(1.689*side,.719*j,.008),(.044,.044,.016),'rubber',.003,seg=1)
        box('Cable raceway',(0,0,.655),(3.08,.186,.104),'black',.008,seg=1)
        for x in (-1.192,-.502,.548,1.238):
            cyl('Cable port',(x,0,.7415),.031,.003,'black',n=16)
            cyl('Grommet',(x,0,.743),.023,.001,'caster tread',n=16)
    # The viewer reads the chrome piston centres, so its occupants and
    # computers follow these same pivots after re-export. Armrest noses
    # stay outside the apron and the caster wheels tuck under the top.
    for j,side in enumerate((-1,1)):
        for k,col in enumerate((-1,0,1)):
            fixed=variant==1 and side<0 and col==1
            distance=.968 if fixed else .924
            with group('Swivel %02d'%(3*j+k+1),(col*pitch,side*distance,0),(0,0,pi if side>0 else 0)):
                chair()
    # Keep the centre bays free for writing and portable computers.
    for i,(sign,side) in enumerate(((-1,-1),(1,-1),(-1,1),(1,1))):
        x=pitch*sign
        if variant==1 and i==1:
            x+=.104  # offset reach of the two seated desktop typists
        r=pi if side>0 else 0
        with group('Place %02d'%(i+1),(x,side*.376,.74),(0,0,r)):
            if variant==1:
                if i==0:
                    _riser(.138)
                    with group('Study',(-.05,-.042,.138),(0,0,-.14)):
                        _laptop()
                    with group('Cup',(.532,-.188,0)):
                        _mug('ember')
                    path('USB-C',[(.116,-.027,.146),(.268,-.018,.144),(.394,.042,.142),(.425,.071,.128),(.469,.218,.006),(.386,.293,.005),(.359,.376,.002)],.0025,'white')
                elif i==1:
                    _monitor()
                elif i==2:
                    _riser(.273)
                else:
                    _riser()
            if variant==2:
                lift=(.124,.114,.114,.197)[i]
                _riser(lift)
                if i==3:
                    with group('Monitor mount',(.036,-.037,lift)):
                        _monitor(lift)
    with group('Utilities',pos=(0,0,.74)):
        with group('Power dock',(-.843,0,0)):
            _power()
        if variant==0:
            with group('Power dock',(.897,0,0)):
                _power()
            path('Loose lead',[(.547,0,.002),(.48,-.074,.007),(.565,-.158,.004),(.757,-.203,.008),(.807,-.138,.013),(.74,-.093,.006)],.003,'rubber')
            box('Plug',(.729,-.092,.007),(.038,.016,.014),'black',.003,seg=1)
        if variant==1:
            with group('Cup',(.203,.442,0),rot=(0,0,1.2)):
                _mug('ceramic')
            with group('Sketchbook',(.125,-.41,0),(0,0,.18)):
                box('Cover',(0,0,.014),(.18,.239,.026),'green',.004,seg=2)
                box('Pages',(.003,0,.014),(.176,.236,.021),'paper')
                rod('Pencil',(-.062,-.059,.031),(.044,.083,.031),.004,'oak',n=6)
    if variant:
        with group('Mobile file',(pitch/2,-.39,0)):
            _cabinet()
