"""Atelier coffee bar and fabrication bench. All dimensions in metres."""
from kit import *
import math as m
import random

PI = m.pi
TAU = m.tau
rand = random.Random(7701)


def turned(name, xyz, section, surface, n=20):
    """Closed shells use a profile from the outside base to the inside base."""
    x, y, z = xyz
    verts = [(x + r*m.cos(TAU*k/n), y + r*m.sin(TAU*k/n), z+h)
             for r,h in section for k in range(n)]
    faces = [(i*n+k, i*n+(k+1)%n, (i+1)*n+(k+1)%n, (i+1)*n+k)
             for i in range(len(section)-1) for k in range(n)]
    faces.extend([tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))])
    M(name, verts, faces, surface)


def cup(x,y,z,surface,handle=True):
    turned('Cup' if handle else 'Tumbler',(x,y,z),[(.029,0),(.033,.003),(.04,.086),
            (.038,.089),(.036,.087),(.03,.009)],surface,14)
    if handle:
        S('Handle',[(x+r,y,z+h) for r,h in ((.037,.068),(.056,.07),
           (.066,.056),(.058,.032),(.033,.022))],.0045,surface)


def tray(x,y,z,w,d,h,surface):
    B('Base', (x,y,z+.005), (w,d,.01), surface, .003)
    for s in [-1,1]:
        B('Side rail',(x+s*(w-.01)/2,y,z+h/2),(.01,d,h),surface,.002)
        B('End rail',(x,y+s*(d-.01)/2,z+h/2),(w-.02,.01,h),surface,.002)


def B(name, p, dims, mat, bevel=0, rot=(0,0,0)):
    box(name,p,dims,mat,b=bevel,rot=rot,seg=2)

def M(name,v,f,surface):
    mesh(name,v,f,surface,smooth=True)

def S(name,v,r,surface):
    path(name,v,r,surface,res=3)

def finishes():
    material('Espresso','#4b332b',rough=.18)
    material('Portland','#4a4c4c',rough=.35,metal=.35)
    material('Shot silk','#d2aca8',rough=.67,texture='fabric')
    material('Orchid','#ecc4df',rough=.47)
    material('Buds','#b34572')
    material('Leaf green','#648534')
    material('Mint PLA','#91ddab')
    material('Amber','#d99843')
    material('Tomato','#b74024')
    material('LCD','#64bdff',emit=2)
    material('Indicator','#51ec58',emit=1.5)
    material('Tea tin','#54768e',metal=.4)


def cupboard(y,w,mat='white'):
    with group('Cabinet',(0,y,0)):
        B('Recessed plinth',(.295,0,.05),(.53,w,.10),'Portland')
        B('Case',(.311,0,.489),(.596,w-.002,.778),'white',.003)
        B('Drawer face',(.621,0,.796),(.024,w-.005,.159),mat,.003)
        rod('Drawer pull',(.662,-.125,.794),(.662,.125,.794),.006,'steel')
        for hand in [-1,1]:
            rod('Mount',(.63,hand*.09,.794),(.662,hand*.09,.794),.006,'steel')
            B('Shaker slab',(.621,hand*w/4,.408),(.024,w/2-.005,.607),mat,.003)
            rod('Pull',(.662,hand*.047,.536),(.662,hand*.047,.692),.006,'steel')
            for h in (.562,.667):
                rod('Mount',(.63,hand*.047,h),(.662,hand*.047,h),.006,'steel')


def brewer():
    with group('Thermal brewer',(.326,.30,.915)):
        B('Base',(0,0,.022),(.394,.23,.025),'steel',.007)
        for x in [-.15,.15]:
            for y in [-.093,.093]:
                cyl('Rubber foot',(x,y,.005),.012,.01,'rubber',10)
        B('Column',(-.1,0,.235),(.193,.22,.418),'steel',.012)
        B('Polished hood',(0,0,.498),(.405,.238,.11),'steel',.012)
        B('Control panel',(.201,0,.496),(.014,.224,.098),'black',.006)
        B('Readout',(.209,.022,.514),(.003,.071,.019),'LCD',.001)
        for i in range(3):
            cyl('Button',(.211,-.014+i*.038,.48),.009,.009,
                ['black','LCD','Portland'][i],12,(0,PI/2,0))
        rod('Spigot',(.211,-.077,.50),(.241,-.077,.5),.009,'chrome')
        rod('Spout',(.241,-.077,.50),(.241,-.077,.443),.008,'chrome')
        B('Lever',(.239,-.077,.506),(.042,.024,.022),'Tomato',.004)
        turned('Brew basket',(.106,0,.368),[(.044,0),(.06,.008),(.083,.065),(.084,.077)],'rubber')
        rod('Basket grip',(.15,0,.391),(.268,0,.402),.012,'rubber')
        turned('Thermal pot',(.105,0,.034),[(.066,0),(.076,.018),(.073,.027),(.073,.261),
               (.069,.27),(.05,.27),(.05,.253)],'chrome',32)
        for z,h,r in ((.046,.021,.076),(.069,.006,.074),(.304,.023,.074),(.319,.012,.049)):
            cyl('Insulation',(.105,0,z),r,h,'rubber',28,b=.002)
        S('Handle',[(.105,-.066,.294),(.105,-.107,.276),(.105,-.109,.19),
                    (.105,-.103,.152),(.105,-.07,.151)],.011,'rubber')
        B('Badge',(.18,0,.264),(.002,.065,.022),'brass',.001)
        S('Power lead',[(-.186,0,.083),(-.25,-.093,.02),(-.275,.025,.014),(-.281,.195,.103)],.004,'rubber')
    with group('Airpot',(.319,.648,.915)):
        turned('Jug',(0,0,0),[(.084,0),(.092,.029),(.092,.288),(.081,.32)],'steel')
        cyl('Foot',(0,0,.019),.096,.038,'rubber',24,b=.004)
        cyl('Cap',(0,0,.317),.089,.049,'rubber',24,b=.008)
        B('Pourer',(.09,0,.312),(.083,.04,.034),'rubber',.006)
        S('Bail',[(0,-.093,.292),(0,-.114,.393),(0,0,.403),(0,.114,.393),(0,.093,.292)],.007,'black')
    for i in range(2):
        with group('Trivet',(.56,.363+i*.18,.917),(0,0,.26+i*.4)):
            cyl('Foot',(0,0,.002),.073,.006,'rubber',8)
            for j in range(-4,5):
                span=(.065**2-(.014*j)**2)**.5
                B('Grid',(.014*j,0,.005),(.002,2*span,.004),'Portland')
                B('Grid',(0,.014*j,.005),(2*span,.002,.004),'Portland')


def sink():
    # A full opening in the stone exposes the drains, centre web and basin walls.
    with group('Double sink',(.36,2.41,.915)):
        for sign in (-1,1):
            y=sign*.244
            B('Bowl bottom',(0,y,-.19),(.445,.487,.024),'steel',.01)
            for s in (-1,1):
                B('Bowl side',(s*.216,y,-.096),(.014,.485,.188),'steel',.006)
                B('Bowl end',(0,y+s*.236,-.096),(.422,.014,.188),'steel',.006)
                B('End lip',(0,y+s*.239,0),(.45,.014,.006),'steel',.002)
            cyl('Strainer',(0,y,-.173),.047,.012,'chrome',22,b=.002)
            cyl('Drain',(0,y,-.166),.029,.002,'Portland',22)
        for s in (-1,1):
            B('Long lip',(s*.221,0,0),(.016,.994,.006),'steel',.002)
        cyl('Tap base',(-.26,0,.046),.027,.095,'chrome',24,b=.003)
        S('Gooseneck',[(-.26,0,.079),(-.26,0,.239),(-.236,0,.318),
            (-.132,0,.358),(-.052,0,.337),(-.026,0,.255)],.013,'chrome')
        cyl('Aerator',(-.026,0,.232),.018,.067,'chrome',18,b=.002)
        cyl('Flex joint',(-.026,0,.263),.0185,.005,'rubber',18)
        rod('Mixer',(-.26,0,.066),(-.26,.047,.066),.019,'chrome')
        rod('Lever',(-.26,.047,.066),(-.203,.047,.151),.006,'chrome')
        for i,surf in enumerate(('Tea tin','Amber')):
            y=.322+i*.095
            turned('Soap dispenser',(-.258,y,0),[(.031,0),(.035,.007),(.035,.11),
                (.014,.13),(.014,.153)],surf,16)
            cyl('Pump',(-.258,y,.16),.012,.029,'black',12)
            B('Spout',(-.24,y,.176),(.052,.013,.009),'black',.003)
    with group('Dish rack',(.32,3.225,.915)):
        tray(0,0,0,.399,.488,.065,'steel')
        for i in range(13):
            y=(i-6)*.034
            rod('Rack tine',(-.19,y,.043),(.19,y,.043),.003,'chrome',8)
        for i in range(3):
            for j in range(2):
                with group('Draining',(.026+j*.097,.124-i*.132,.132),(PI,0,0)):
                    cup(0,0,0,'Espresso',False)
        B('Bread board',(-.118,0,.172),(.022,.334,.272),'oak',.009,(0,-.176,0))
    # Waved, doubled-over tea towel on the draining board.
    with group('Cotton towel',(.581,3.327,.915),(0,0,-.095)):
        v=[]
        f=[]
        for j in range(19):
            t=j/18
            for i in range(9):
                a=i/8
                x=-.056+.12*a+.011*m.sin(7*t+2*a)
                y=-.174+.305*t+.012*m.sin(7*a)
                z=.013+.012*m.sin(27*a+4*t)+.013*m.cos(7*t)**2+.002*m.sin(47*t)
                v.append((x,y,z))
                k=len(v)-1
                if i and j: f.append((k-10,k-9,k,k-1))
        M('Woven folds',v,f,'Shot silk')


def window_run():
    with group('Window counter'):
        for start,end in ((.04,.91),(.91,1.8),(4.17,4.89)):
            cupboard((start+end)/2,end-start)
        B('Sink apron',(.618,2.416,.771),(.03,1.23,.212),'white',.004)
        B('Sink base',(.32,2.415,.103),(.61,1.23,.042),'white',.003)
        for y in (1.815,3.017):
            B('Upright',(.32,y,.488),(.61,.022,.77),'white',.002)
        for i in range(5):
            y=1.979+i*.207
            h=[.287,.338,.244,.298,.273][i]
            mat=['white','Tea tin','white','Amber','paper'][i]
            if i in [1,3]:
                B('Box',(.433,y,.124+h*.5),(.282,.17,h),mat,.003)
            else:
                turned('Refill',(.467,y,.124),[(.062,0),(.079,.012),(.078,h-.09),(.037,h-.043),(.037,h)],mat)
                cyl('Refill lid',(.467,y,.123+h),.041,.023,'Tea tin',16)
        for i in range(2):
            y=3.318+i*.569
            B('Dishwasher',(.327,y,.467),(.613,.562,.824),'steel',.009)
            B('Kick',(.615,y,.075),(.034,.557,.087),'Portland',.005)
            B('Latch',(.634,y,.788),(.009,.138,.036),'rubber',.003)
            B('Edge pull',(.65,y,.804),(.046,.151,.017),'chrome',.005)
        for start,end in ((.04,1.925),(2.895,4.866)):
            B('Granite',(.349,(start+end)*.5,.895),(.67,end-start,.04),'stone',.003)
        for start,end in ((.014,.139),(.581,.684)):
            B('Granite lip',((start+end)/2,2.41,.895),(end-start,.97,.04),'stone',.002)
        B('Back splash',(.037,2.455,.975),(.023,4.826,.12),'stone',.002)
        brewer()
        sink()
        for i in range(3):
            tray(.21,1.031+i*.244,.915,.31,.225,.072,'rubber')
            for j in range(6):
                B('Tea sachet',(.131+j*.031,1.031+i*.244, .996),(.025,.122,.139),
                  ['Amber','Tomato','Tea tin','Leaf green'][rand.randrange(4)],.004,(.06,-.15,0))
        with group('Snack stand',(.29,4.334,.915)):
            for j in range(2):
                x=.122-.195*j
                tray(x,0,.134*j,.202,.67,.061,'black')
                for i in range(8):
                    y=(i-3.5)*.079
                    B('Packet',(x,y,.077+.134*j),(.134,.067,.034),
                       rand.choice(['Amber','Tomato','Tea tin','Leaf green','Mint PLA']),.013,
                       (0,-.544,rand.uniform(-.15,.15)))
            for s in (-1,1):
                B('Support',(-.085,s*.293,.07),(.169,.014,.14),'black',.003)
        B('Menu stand',(.192,4.771,.926),(.074,.196,.022),'oak',.003)
        B('Menu',(.171,4.771,1.045),(.006,.18,.243),'paper',.002,(0,-.156,0))


def shelves():
    with group('Service counter',(0,5.55,0),(0,0,-PI/2)):
        cupboard(.354,.68)
        cupboard(1.08,.76)
        cupboard(1.794,.66)
        B('Counter',(.349,1.072,.895),(.67,2.118,.04),'stone',.003)
        B('Back splash',(.037,1.072,.975),(.023,2.118,.12),'stone',.002)
    with group('Open shelving',(.93,5.35,1.433)):
        for i in range(3):
            z=i*.327
            B('Folded stainless shelf',(0,.023,z),(1.71,.332,.029),'steel',.003)
            B('Lip',(0,-.142,z+.018),(1.71,.008,.038),'steel',.002)
            for x in (-.79,0,.79):
                B('Cleat',(x,.167,z-.098),(.024,.016,.16),'steel',.003)
                rod('Bracket',(x,.166,z-.164),(x,-.092,z-.015),.006,'steel',8)
        for j in range(6):
            cup(-.761+.116*j,-.036,.015,'ceramic')
            cup(-.759+.115*j,.077,.015,'ceramic')
        for j in range(14):
            cup(-.738+.111*j,-.045,.342,'glass',False)
        for x,r,n in ((.102,.105,9),(.395,.086,5),(.656,.102,7),(-.378,.12,2)):
            for i in range(n):
                turned('Saucer',(x,.015,.016+i*.014+(0 if x>0 else .654)),
                    [(.55*r,0),(.63*r,.001),(r,.018),(r,.023),(.57*r,.008)],'ceramic',16)
        for i in range(3):
            x=.29+i*.144
            cyl('Tin',(x,.011,.741),.056,.145,'Portland' if i==1 else 'steel',16,b=.002)
            cyl('Lid',(x,.011,.816),.057,.014,'oak',16,b=.002)
    with group('Microwave',(1.267,5.223,.915)):
        B('Body',(0,0,.148),(.492,.397,.285),'Portland',.012)
        B('Door',(0,-.201,.15),(.489,.019,.264),'black',.008)
        B('Viewing panel',(-.037,-.212,.15),(.336,.008,.177),'stone',.007)
        B('Pull',(0,-.216,.035),(.478,.017,.041),'steel',.005)
        B('Display',(.184,-.217,.231),(.045,.002,.013),'Indicator')
        for j in range(4):
            for k in range(3):
                B('Touchpad',(.163+.021*k,-.212,.167-j*.026),(.017,.002,.017),'Portland')
    with group('Steel vacuum jug',(1.935,5.207,.915)):
        cyl('Jug',(0,0,.17),.109,.339,'steel',18,b=.01)
        cyl('Stopper',(0,0,.344),.106,.032,'rubber',18,b=.008)
        S('Handle',[(.097,0,.277),(.144,0,.26),(.151,0,.111),(.104,0,.096)],.012,'black')


def refrigeration():
    with group('Cold storage',(2.854,5.124,0)):
        B('Case',(0,0,1.13),(1.383,.737,2.016),'steel',.018)
        B('Dark reveal',(0,-.374,1.17),(1.359,.021,1.602),'rubber',.005)
        B('Compressor trim',(0,-.405,2.054),(1.381,.077,.172),'steel',.009)
        B('Louvre backing',(0,-.389,.241),(1.371,.052,.252),'black',.006)
        for i in range(7):
            B('Louvre slat',(0,-.412,.135+.034*i),(1.346,.03,.018),'steel',.003,(.199,0,0))
        for s in (-1,1):
            B('Door',(.345*s,-.407,1.164),(.677,.058,1.562),'steel',.009)
            B('Grip recess',(.106*s,-.437,1.23),(.134,.004,.384),'Portland',.001)
            S('Handle',[(.059*s,-.439,1.04),(.059*s,-.488,1.07),
                        (.059*s,-.488,1.39),(.059*s,-.439,1.42)],.014,'black')
            for q in (-1,1):
                cyl('Foot',(.625*s,q*.298,.062),.036,.124,'Portland',12)
        B('Notice',(-.396,-.44,1.287),(.21,.003,.273),'paper',.001,(0,.036,0))
        B('Notice label',(-.396,-.442,1.315),(.159,.002,.081),'Buds',0,(0,.036,0))
        with group('Trailing vine',(-.553,-.233,2.14)):
            cyl('Cachepot',(0,0,.102),.11,.203,'ceramic',16,b=.01)
            for i in range(4):
                x=.054*(i-2)
                dy=.016*i
                S('Vine',[(0,0,.19),(x,-.117,.286),(x,-.246-dy,.113),
                    (x-.04,-.27-dy,-.35),(x+.02,-.266-dy,-.544+.111*i)],.004,'green')
                for j in range(10-i):
                    t=j*.078
                    ball('Leaf',(x+.039*(-1)**j-.021,-.286-dy,.218-t),
                         (.04,.015,.072),'green' if j%3 else 'Leaf green',8,(.32,(-1)**j*.73,0))
    with group('Glazed cooler',(3.968,5.119,0)):
        B('Back',(0,.323,1.11),(.759,.089,1.834),'white',.007)
        B('Base',(0,0,.161),(.759,.758,.26),'Portland',.012)
        B('Head',(0,0,2.053),(.759,.758,.172),'steel',.008)
        for s in (-1,1):
            B('Case',(s*.365,0,1.126),(.035,.758,1.675),'steel',.006)
            B('Gasket',(s*.338,-.377,1.126),(.04,.026,1.675),'black',.005)
        B('Glazing',(0,-.376,1.126),(.657,.022,1.675),'glass',.001)
        rod('Pull',(-.316,-.406,1.185),(-.316,-.406,1.553),.013,'black')
        for j in range(5):
            z=.307+.31*j
            B('Shelf',(0,-.014,z),(.68,.619,.017),'steel',.002)
            for i in range(5):
                x=(i-2)*.119
                cyl('Can',(x,-.208,z+.08),.042,.14,['Tea tin','Mint PLA','white','Tomato','Amber'][(i//3+j)%5],12)
                cyl('Rim',(x,-.208,z+.149),.04,.005,'steel',12)


def stool():
    # Horseshoe sled base and rolled upholstered back, opening towards -X.
    pts=[(-.19,-.226,.018)]+[(.226*m.cos(i*PI/20),.226*m.sin(i*PI/20),.018)
           for i in range(-10,11)]+[(-.19,.226,.018)]
    path('Sled base',pts,.012,'black',smooth=False)
    for x in (-.19,.109):
        for s in (-1,1):
            y=s*(.226 if x<0 else .198)
            rod('Leg',(x,y,.016),(x,y,.591),.011,'black')
    rod('Footrest',(-.19,-.226,.191),(-.19,.226,.191),.011,'black')
    cyl('Seat pan',(0,0,.595),.25,.047,'black',32,b=.01)
    cyl('Leather cushion',(0,0,.644),.239,.069,'onyx',32,b=.022)
    verts=[]; faces=[]
    section=[(.225,.594),(.245,.588),(.261,.603),(.274,.84),
             (.269,.859),(.252,.864),(.235,.857),(.228,.839),(.209,.667)]
    angles=[-2.144+4.288*i/36 for i in range(37)]
    n=len(section)
    for j,t in enumerate(angles):
        for i,(r,h) in enumerate(section):
            verts.append((r*m.cos(t),r*m.sin(t),h))
            if j:
                a=(j-1)*n+i
                b=(j-1)*n+(i+1)%n
                faces.append((a,a+n,b+n,b))
    faces.extend([tuple(range(n)),tuple(reversed(range(36*n,37*n)))])
    M('Curved backrest',verts,faces,'onyx')
    path('Piping',[(.257*m.cos(t),.257*m.sin(t),.863) for t in angles],.002,'Portland',smooth=False)


def orchid():
    B('Planter',(0,0,.061),(.144,.247,.125),'ceramic',.023)
    B('Soil',(0,0,.124),(.131,.235,.007),'Espresso',.003)
    for sign in (-1,1):
        for i in range(5):
            t=i*TAU/5
            ball('Basal leaf',(.079*m.cos(t),sign*.057+.079*m.sin(t),.162+.011*i),
                 (.108,.038,.009),'Leaf green' if i%2 else 'green',10,(0,-.21,t))
        S('Flower stalk',[(0,sign*.061,.108),(.01,sign*.053,.47),(.028,sign*.112,.65),
           (.065,sign*.221,.643),(.092,sign*.306,.557)],.004,'green')
        rod('Stake',(0,sign*.064,.12),(0,sign*.064,.589),.003,'Espresso')
        for j in range(5):
            t=j/4
            with group('Blossom',(.026+.066*t,sign*(.098+t*.196),.655+.037*m.sin(PI*t)-.087*t),
                       (0,-.24,sign*(j%2)*.71)):
                for i in range(5):
                    a=i*TAU/5
                    ball('Petal',(.011,.021*m.cos(a),.021*m.sin(a)),(.006,.026,.017),'Orchid',8,(a,0,0))
                ball('Throat',(.018,0,0),(.011,.013,.013),'Buds',8)


def island():
    with group('Coffee island',(2.82,1.93,0)):
        B('Quartz',(0,0,.94),(1.14,3.28,.036),'stone',.004)
        B('Toe kick',(-.13,0,.079),(.742,3.19,.158),'Portland',.004)
        B('Case',(-.131,0,.52),(.784,3.19,.81),'white',.005)
        for i in range(4):
            y=(i-1.5)*.79
            B('Panel',(-.531,y,.515),(.027,.785,.823),'white',.003)
            if i!=1:
                B('Poster',(-.547,y,.674),(.003,.275,.317),'paper',.001)
                B('Header',(-.549,y,.799),(.002,.255,.041),['Buds','white','Tea tin','Amber'][i])
                for k in range(3):
                    B('Panel',(-.549,y+.078*(k-1),.713),(.002,.064,.063),
                       ['Tea tin','Portland','Shot silk'][k])
        for s in (-1,1):
            B('End panel',(0,s*1.615,.46),(1.106,.039,.92),'white',.003)
            B('Receptacle',(.129,s*1.638,.703),(.087,.009,.122),'ceramic',.003)
            for x in (.115,.143):
                for z in (.68,.73):
                    B('Outlet',(x,s*1.644,z),(.005,.002,.017),'Portland')
        for i in range(3):
            with group('Bar stool',(.716,(i-1)*1.023,0),(0,0,[.042,-.046,.023][i])):
                stool()
        with group('Orchid',(.092,-1.105,.958)):
            orchid()
        turned('Footed dish',(.085,.834,.958),[(.071,0),(.082,.008),(.071,.048),
               (.144,.085),(.146,.09),(.135,.093),(.055,.051)],'rubber',24)
        for i in range(3):
            t=i*TAU/3
            ball('Citrus',(.085+.047*m.cos(t),.834+.047*m.sin(t),1.054),.037,'Amber',10)
        B('Tissue box',(-.055,.106,1.028),(.217,.15,.14),'oak',.004)
        B('Opening',(-.055,.106,1.099),(.108,.036,.001),'Espresso')
        for i in range(3):
            B('Tissue',(-.054,.107+i*.006,1.128),(.079,.002,.073),'paper',0,(i*.37,.124*i,0))
        B('Card base',(.237,1.296,.965),(.075,.143,.014),'oak',.003)
        B('Card',(.237,1.296,1.071),(.004,.131,.2),'paper',.001,(0,-.097,0))
        turned('Vase',(-.141,-.466,.958),[(.049,0),(.075,.047),(.07,.094),
               (.033,.136),(.037,.159),(.032,.161),(.026,.143)],'ceramic')
        for i in range(5):
            a=TAU*i/5
            p=(-.141+.092*m.cos(a),-.466+.092*m.sin(a),1.226+.045*(i%3))
            rod('Stem',(-.141,-.466,1.066),p,.002,'green',7)
            ball('Sprig',p,(.018,.024,.044),'green' if i%2 else 'Shot silk',8,(.47,.3,a))


def build():
    finishes()
    rand.seed(7701)
    window_run()
    shelves()
    refrigeration()
    island()


def printer_3d():
    with group('FDM enclosure',(-1.287,.49,.799)):
        # Open front and side panes show the print bed and tool head.
        B('Plinth',(0,0,.031),(.403,.414,.061),'Portland',.007)
        B('Top rail',(0,0,.434),(.403,.414,.082),'Portland',.006)
        B('Motor cover',(0,-.183,.231),(.392,.049,.36),'black',.003)
        B('Lid',(0,0,.478),(.369,.381,.008),'glass',.002)
        for s in (-1,1):
            B('Side light',(s*.195,0,.221),(.007,.344,.354),'glass',.001)
            for t in (-1,1):
                B('Corner extrusion',(s*.184,t*.188,.227),(.035,.037,.36),'Portland',.003)
                cyl('Levelling foot',(s*.178,t*.179,.005),.018,.01,'rubber',12)
            cyl('Lead screw',(s*.144,.128,.225),.005,.345,'chrome',12)
            rod('Bed guide',(s*.151,-.118,.325),(s*.151,.137,.325),.005,'chrome')
        B('Bed carrier',(0,0,.276),(.317,.305,.035),'black',.007)
        B('Build plate',(0,0,.298),(.291,.278,.009),'brass',.001)
        B('Surface',(0,0,.304),(.248,.248,.004),'Portland')
        turned('Sample part',(0,0,.306),[(.044,0),(.04,.006),(.028,.008),(.026,.019),
               (.039,.031),(.041,.042),(.035,.045),(.034,.036),(.023,.019)],'Mint PLA',24)
        rod('Gantry',(-.177,.006,.379),(.177,.006,.379),.009,'steel')
        B('Toolhead',(-.071,.016,.361),(.072,.079,.063),'white',.009)
        cyl('Fan',(-.071,.057,.364),.021,.009,'black',14,(PI/2,0,0))
        cyl('Nozzle',(-.071,.019,.324),.004,.015,'brass',10)
        B('LED strip',(.173,0,.38),(.009,.235,.013),'LCD',.002)
        with group('Hinged glass',(.188,.208,.227),(0,0,-1.31)):
            B('Clear door',(-.182,0,0),(.36,.006,.351),'glass')
            for s in (-1,1):
                B('Stile',(-.182+.18*s,0,0),(.009,.012,.36),'black')
                B('Rail',(-.182,0,.177*s),(.36,.012,.01),'black')
            B('Latch',(-.345,.014,0),(.018,.024,.05),'Portland',.004)
        B('Control pad',(.107,.209,.444),(.171,.042,.058),'black',.005,(-.21,0,0))
        B('Readout',(.134,.232,.449),(.079,.002,.044),'screen',0,(-.21,0,0))
        cyl('Dial',(.052,.235,.449),.021,.011,'steel',16,(PI/2-.21,0,0))
    with group('Filament changer',(-1.287,.487,1.281)):
        B('Drive housing',(0,0,.051),(.376,.295,.099),'black',.011)
        for k in range(4):
            x=(k-1.5)*.089
            cyl('Spool',(x,-.017,.124),.091,.072,['white','black','Mint PLA','paper'][k],24,(0,PI/2,0))
            for s in (-1,1):
                cyl('Flange',(x+s*.037,-.017,.124),.098,.004,'Portland',24,(0,PI/2,0))
            B('Feeder',(x,.097,.114),(.056,.061,.044),'Portland',.004)
            B('Status',(x,.128,.113),(.011,.004,.006),'Indicator')
        B('Lid',(0,-.004,.169),(.377,.284,.154),'glass',.021)
        for x in [-.174,.174]:
            S('Cover edge',[(x,-.147,.099),(x,-.13,.218),(x,-.068,.244),
                             (x,.094,.232),(x,.135,.172),(x,.14,.084)],.005,'Portland')
        S('Feed tube',[(0,-.145,.061),(.087,-.182,.057),(.109,-.231,-.096),(.065,-.188,-.174)],
          .004,'white')


def paper_printer():
    with group('Office printer',(-.674,.504,.799)):
        B('Lower tray',(0,0,.039),(.497,.354,.078),'Portland',.008)
        B('Casing',(0,0,.133),(.501,.361,.146),'ceramic',.01)
        B('Control strip',(.174,.183,.141),(.103,.012,.073),'black',.003)
        B('Status',(.192,.19,.136),(.014,.003,.011),'LCD')
        B('Feed slot',(0,.186,.062),(.341,.023,.021),'black',.003)
        B('Output tray',(0,.234,.034),(.289,.17,.034),'white',.005)
        B('Paper',(0,.229,.054),(.212,.162,.004),'paper')
        B('Scanner bed',(0,0,.216),(.501,.36,.028),'black',.007)
        B('Cover',(.007,.005,.243),(.44,.31,.026),'white',.006)
        B('Upper tray',(.009,-.008,.265),(.416,.24,.025),'white',.006,(.068,0,0))


def maker():
    finishes()
    rand.seed(7700)
    with group('Maker workbench',(-.362,.619,0)):
        B('Butcher block',(0,0,.769),(2.552,.904,.06),'oak',.006)
        for s in (-1,1):
            B('Apron',(0,s*.419,.711),(2.543,.052,.055),'black',.003)
            B('Side rail',(1.241*s,0,.711),(.048,.79,.054),'black',.003)
            for q in (-1,1):
                B('Square tube',(s*1.235,q*.407,.344),(.042,.042,.686),'black',.003)
                cyl('Adjuster',(s*1.235,q*.407,.017),.027,.034,'rubber',10)
        for k in (0,1):
            x=.214+k*.482
            with group('Tool chest',(x,.046,0)):
                B('Frame',(0,0,.354),(.464,.687,.659),'Portland',.008)
                for j in range(4):
                    z=.121+j*.156
                    B('Drawer',(0,.351,z),(.452,.034,.146),'black',.005)
                    S('Bail pull',[(-.07,.367,z+.024),(-.055,.392,z+.011),
                                  (0,.397,z),(.055,.392,z+.011),(.07,.367,z+.024)],.006,'steel')
    with group('Locking cabinet',(1.293,.486,0)):
        B('Cabinet',(0,0,.76),(.681,.617,1.51),'Portland',.01)
        B('Shadow gap',(0,.31,.76),(.644,.007,1.448),'black')
        B('Door',(0,.323,.76),(.636,.023,1.441),'Portland',.005)
        B('Keypad',(0,.352,.827),(.138,.052,.085),'black',.007)
        for i in range(4):
            for j in range(3):
                B('Key',(-.05+i*.017,.379,.848-j*.019),(.011,.004,.012),'white')
        B('Latch',(.039,.388,.827),(.045,.04,.021),'rubber',.003)
    printer_3d()
    paper_printer()
    with group('Stationery',(0,0,.799)):
        B('Closed laptop',(.602,.812,.014),(.365,.248,.027),'Portland',.009,(0,0,-.14))
        B('Lid',(.602,.812,.03),(.365,.248,.008),'black',.003,(0,0,-.14))
        for x,y in [(-.633,.891),(.527,.438)]:
            for j in range(7):
                with group('Sheet',(x+rand.uniform(-.07,.07),y+rand.uniform(-.025,.025),j*.001+.001),
                           (0,0,rand.uniform(-.56,.56))):
                    B('Page',(0,0,0),(.188,.132,.0006),'paper')
                    B('Rule',(0,-.042,.0004),(.149,.009,.0001),'Tea tin' if j%2 else 'black')
                    for k in range(3):
                        B('Type',(0,-.012+k*.01,.0004),(.121,.002,.0001),'Portland')
        for j in range(3):
            tray(-.035,.475,.039*j,.353,.261,.034,'black')
        B('Stapler base',(-.053,.786,.007),(.14,.044,.014),'black',.004,(0,0,-.34))
        B('Stapler lever',(-.054,.786,.034),(.138,.043,.031),'Tomato',.009,(0,.154,-.34))
        with group('Tool holder',(.286,.545,0)):
            turned('Caddy',(0,0,0),[(.05,0),(.051,.104),(.048,.105),(.046,.004)],'Portland',16)
            for j in range(10):
                x,y=(rand.uniform(-.034,.034) for i in range(2))
                rod('Pencil',(0,0,.01),(x*1.55,y*1.55,rand.uniform(.139,.191)),.004,
                    ['Amber','black','Tomato','Tea tin'][j%4],8)
        for i in range(4):
            B('Notepad',(.283,.788,.007+i*.012),(.117,.176,.012),'paper' if i<3 else 'Amber',.002)
    with group('Filament storage',(-1.13,.521,0)):
        tray(0,0,0,.467,.464,.19,'Portland')
        for k in range(4):
            x=(k-1.5)*.101
            cyl('Reel',(x,0,.132),.1,.074,['black','white','Tomato','Amber'][k],18,(0,PI/2,0))
            for s in (-1,1):
                cyl('Flange',(x+s*.038,0,.132),.109,.005,'black',18,(0,PI/2,0))


def taps():
    finishes()
    with group('Twin taps',(0,.36,0)):
        B('Keg cooler',(0,0,.42),(.669,.637,.826),'Portland',.02)
        B('Gasket',(0,.319,.417),(.656,.013,.805),'rubber',.006)
        B('Door',(0,.336,.417),(.648,.034,.798),'black',.014)
        B('Badge',(-.239,.354,.748),(.083,.003,.024),'steel',.001)
        B('Counter',(0,0,.844),(.684,.673,.035),'black',.014)
        turned('Tower',(0,-.11,.861),[(.067,0),(.067,.013),(.041,.019),
              (.041,.272),(.046,.278),(.046,.287)],'chrome',24)
        B('Drip pan',(0,.018,.864),(.294,.137,.009),'steel',.004)
        for i in range(11):
            B('Slot',((i-5)*.024,.018,.869),(.009,.111,.002),'black')
        for s in (-1,1):
            x=.086*s
            rod('Manifold',(0,-.11,1.088),(x,-.11,1.088),.019,'chrome')
            rod('Valve',(x,-.11,1.088),(x,.017,1.088),.017,'chrome')
            S('Nozzle',[(x,.008,1.088),(x,.034,1.079),(x,.045,1.044)],.009,'chrome')
            cyl('Valve cap',(x,0,1.118),.014,.064,'chrome',16)
            turned('Handle',(x,0,1.144),[(.012,0),(.016,.009),(.011,.022),
                (.026,.048),(.021,.069),(.012,.077),(.016,.101)],'brass',16)
            B('Tap marker',(x,0,1.296),(.118,.036,.103),'oak',.004)
            B('Chalk face',(x,.019,1.296),(.099,.002,.082),'black',.001)
        with group('Table frame',(.076,.207,.862),(.121,0,.064)):
            B('Mount',(0,0,.119),(.264,.023,.235),'brass',.008)
            B('Mat',(0,.014,.119),(.229,.005,.199),'paper',.001)
            B('Card',(0,.017,.119),(.196,.003,.156),'Mint PLA')
            for s in (-1,1):
                B('Rail',(0,.016,.119+s*.106),(.26,.014,.009),'brass',.004)
                B('Rail',(s*.122,.016,.119),(.009,.014,.225),'brass',.004)
                for q in (-1,1):
                    ball('Corner',(s*.115,.016,.119+q*.099),(.023,.012,.023),'brass',10)
