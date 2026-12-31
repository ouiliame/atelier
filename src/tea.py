"""Tea lounge. Origin at the carpet corner. Window wall at X=6.15."""
from kit import *
import lounge

def _pillow(index,loc,angle):
    with group('Quilted floor pad '+str(index),loc,(0,0,angle)):
        # Top is tied down to the bottom at a grid of four knots.
        v,f=[],[]
        n=16
        for k in (0,1):
            for j in range(n+1):
                for i in range(n+1):
                    u,w=i*2/n-1,j*2/n-1
                    x=.283*u*(1-.061*w**8)
                    y=.277*w*(1-.061*u**8)
                    knot=exp(-(((abs(u)-.378)/.145)**2+((abs(w)-.378)/.152)**2))
                    side=max(abs(u),abs(w))
                    fold=.004*sin(20*u-2*w+index)*cos(20*w+2*u)
                    z=(.101+.029*(1-u*u)*(1-w*w)-.039*side**9-.045*knot+fold) if k else .005+.025*side**10
                    v.append((x,y,z))
                    if i*j:
                        a=len(v)-1
                        quad=(a-n-2,a-n-1,a,a-1)
                        f.append(quad if k else quad[::-1])
        layer=(n+1)**2
        outline=list(range(n))+[n+i*(n+1) for i in range(n)]+[layer-1-i for i in range(n)]+[(n-i)*(n+1) for i in range(n)]
        for a,b in zip(outline,outline[1:]+outline[:1]):
            f.append((a,b,b+layer,a+layer))
        mesh('Ivory cotton channels',v,f,'linen',True)
        path('Welt',[(v[a][0],v[a][1],.051+v[a+layer][2]*.12) for a in outline[::2]],.0036,'paper',True,False)

def _round(index,loc,angle,tilt=0):
    with group('Gathered round '+str(index),loc,(tilt,0,angle)):
        v,f=[],[]
        n=48
        for layer,(r,z) in enumerate(((.024,.018),(.132,.003),(.173,.021),(.185,.048),(.175,.078),(.135,.093),(.064,.081),(.025,.049))):
            for j in range(n):
                a=2*pi*j/n+.02*layer
                u=cos(18*a+.15*layer)
                rad=r+.008*u*r/.185
                v.append((rad*cos(a),rad*sin(a),z+.006*sin(18*a+.15*layer)))
                if layer:
                    start=(layer-1)*n+j
                    nxt=(layer-1)*n+(j+1)%n
                    f.append((start,nxt,nxt+n,start+n))
        f.extend([tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))])
        mesh('Pleated velvet',v,f,'velvet',True)
        ball('Covered button',(0,0,.054),(.022,.022,.01),'garnet',n=10)
        path('Braided rim',[(.182*cos(a*pi/16),.182*sin(a*pi/16),.047) for a in range(32)],.005,'garnet',True,False)

def _bean(index,loc,angle):
    """A soft chair shell with a low saddle, pinched side seams and gathered back."""
    with group('Bean lounge '+str(index),loc,(0,0,angle)):
        profile=[(-.46,.046),(-.532,.134),(-.479,.24),(-.381,.301),(-.23,.283),(-.062,.232),
                 (.063,.241),(.188,.373),(.256,.605),(.317,.718),(.447,.74),(.518,.634),
                 (.507,.35),(.463,.121),(.373,.033),(.145,.012),(-.22,.012)]
        contour=[]
        for i in range(len(profile)):
            for j in range(3):
                t=j/3
                def interpolate(k):
                    a,b,c,d=[profile[(i+l)%len(profile)][k] for l in (-1,0,1,2)]
                    return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3)
                contour.append((interpolate(0),interpolate(1)))
        v,f=[],[]
        count=len(contour)
        for i in range(35):
            a=(i-17)/17
            s=abs(a)
            for j,(y,z) in enumerate(contour):
                x=.48*a*(1-.065*cos(5*y+.5))
                # Rolls toward each side and slightly compressed under the sitter.
                side=s**12
                wrinkle=(.008*sin(31*x+7*y+12*z)+.005*cos(48*y+14*x+6*z)+.006*sin(63*x-18*z))
                bump=.077*exp(-((s-.72)/.32)**2)*exp(-((y+.039)/.36)**2)
                if 7<=j<=29:
                    dz=bump+wrinkle
                    dy=wrinkle*.7-.047*s*s
                else:
                    dy=wrinkle
                    dz=wrinkle*.7
                v.append((x+wrinkle*s*.4,y*(1-.18*side)+dy,z*(1-.225*side)+.065*side+dz))
                if i:
                    n=(i-1)*count+j
                    p=(i-1)*count+(j+1)%count
                    f.append((n,n+count,p+count,p))
        # Roll back from the concave silhouette into shallow, sewn side panels.
        for s in (0,1):
            outline=list(range(34*s*count,(34*s+1)*count))
            mid=len(v)
            v.append(((2*s-1)*.468,.259,.168))
            for j,n in enumerate(outline):
                face=(n,outline[(j+1)%count],mid)
                f.append(face if not s else face[::-1])
            path('Top stitch',[v[n] for n in outline],.0031,'seam',True,False)
        mesh('Creased black leather',v,f,'onyx',True)
        # Toss pillows sit against the angled rise of the chair.
        if index==1:
            lounge._upholstery('Linen cushion',(0,.105,.474),(.525,.157,.498),'linen',.07,(14,6,14),-.401,.047,.008)
            _round(9,(.04,-.083,.403),.118,1.09)
        else:
            _round(10,(-.045,.015,.346),-.08,.806)

def _club(index,pos,angle):
    with group('Leather club chair '+str(index),pos,(0,0,angle)):
        for x in (-1,1):
            for y in (-1,1):
                rod('Splayed foot',(x*.318,y*.295,.003),(x*.276,y*.26,.203),.025,'walnut',n=8)
            box('Arm rest',(x*.325,.004,.44),(.085,.662,.266),'onyx',.035)
        box('Chair rail',(0,0,.246),(.724,.68,.168),'onyx',.036)
        lounge._upholstery('Seat',(0,-.062,.373),(.576,.6,.135),'onyx',.057,(14,12,5),-.065,.02,.006)
        lounge._upholstery('Back',(0,.256,.587),(.717,.164,.529),'onyx',.079,(18,5,13),-.096,.033,.008)
        for x in (-.169,0,.169):
            for z in (.555,.744):
                ball('Stud',(x,.162+(z-.587)*.097,z),(.015,.018,.015),'black',n=8)

def _console():
    with group('Teak media console',(2.697,5.15,0)):
        for i in (-1,1):
            for j in (-1,1):
                rod('Tapered legs',(i*.768,j*.182,.007),(i*.713,j*.14,.146),.022,'black',n=10)
            box('Bent side',(i*.841,0,.316),(.054,.452,.365),'teak',.021)
            box('Dividing gable',(i*.273,0,.306),(.021,.443,.329),'teak',.007)
            box('Speaker',(i*.532,-.18,.31),(.48,.057,.253),'mesh',.026)
            for j in (-1,1):
                cyl('Driver',(i*.534+.098*j,-.158,.31),.088,.04,'rubber',n=18,rot=(pi/2,0,0))
        box('Backboard',(0,.203,.306),(1.698,.024,.326),'teak',.005)
        box('Top',(0,0,.484),(1.733,.467,.055),'teak',.019)
        box('Lower shelf',(0,0,.143),(1.729,.456,.046),'teak',.017)
        for i in range(2):
            box('Flush drawer',(0,-.217,.238+i*.147),(.522,.018,.145),'teak',.004)
            box('Pull',(0,-.235,.279+i*.147),(.142,.023,.012),'brass',.003)
        box('Display riser',(0,.04,.536),(1.257,.154,.042),'walnut',.004)
        for i in range(7):
            x=(i-3)*.177
            box('Ceramic votive',(x,.044,.601),(.096,.09,.086),'ceramic',.008)
            cyl('Votive cup',(x,.044,.648),.035,.01,'brass',n=10)
            cyl('Wick',(x,.044,.656),.002,.015,'black',n=6)
        lounge._lathe('Tea tin',(.74,-.062,.513),[(0,.054),(.012,.063),(.113,.061),(.127,.054),(.131,.064),(.147,.065),(.152,.059)],'iron',n=18)

def _lamp(pos,index):
    with group('Tea lamp '+str(index),pos):
        lounge._lathe('Iron lamp base',(0,0,0),[(0,.152),(.022,.152),(.03,.14),(.046,.093),(.058,.052),(.11,.021),(.124,.018)],'black',n=20)
        cyl('Standard',(0,0,.712),.014,1.21,'black',n=12)
        lounge._lathe('Neck',(0,0,1.262),[(0,.014),(.012,.026),(.021,.023),(.041,.045),(.059,.049),(.093,.024),(.11,.022),(.127,.037),(.148,.038)],'black',n=18)
        cyl('Drum shade',(0,0,1.535),.179,.244,'tea shade',n=32,b=.004)
        for z in (1.419,1.648):
            cyl('Fabric rim',(0,0,z),.181,.009,'linen',n=24)
        ball('Finial',(0,0,1.671),.018,'brass',n=10)
        path('Lamp flex',[(0,.115,.013),(.13,.194,.01),(.264,.223,.009),(.35,.193,.016)],.004,'rubber')

def _table():
    with group('Tea table',(3.152,2.664,.014)):
        for x in (-1,1):
            for y in (-1,1):
                box('Recessed leg',(x*.579,y*.521,.129),(.085,.085,.258),'walnut',.006)
            box('End rail',(x*.579,0,.227),(.064,.991,.066),'walnut',.004)
            box('Long rail',(0,x*.521,.227),(1.11,.064,.066),'walnut',.004)
        box('Veneered top',(0,0,.288),(1.427,1.28,.067),'walnut',.008)
        with group('Stoneware service',(.021,.027,.323),(0,0,.203)):
            box('Tea tray',(0,0,.013),(.398,.298,.025),'oak',.005)
            for x in (-1,1):
                box('Raised lip',(x*.193,0,.03),(.01,.296,.018),'oak',.004,seg=1)
            for i in range(17):
                box('Drain slot',(-.165+i*.02,0,.026),(.004,.238,.002),'walnut')
            with group('Cast iron kettle',(-.071,.031,.028)):
                lounge._lathe('Hammered pot',(0,0,0),[(0,.055),(.009,.065),(.045,.093),(.076,.084),(.093,.068),(.097,.054),(.101,.051)],'bronze glaze',n=28)
                cyl('Lid',(0,0,.104),.057,.012,'brass',n=24,b=.003)
                ball('Knob',(0,0,.119),(.017,.017,.012),'black',n=10)
                path('Bail',[(.072*cos(j*pi/12),0,.081+.115*sin(j*pi/12)) for j in range(13)],.005,'black',smooth=False)
                path('Spout',[(-.055,-.041,.042),(-.094,-.059,.062),(-.117,-.076,.098)],.015,'bronze glaze')
                cyl('Spout lip',(-.117,-.076,.1),.012,.005,'black',n=10)
            for x in (.057,.139):
                for y in (-.068,.021):
                    lounge._lathe('Glazed cup',(x,y,.028),[(0,.019),(.006,.024),(.017,.031),(.042,.035),(.044,.03),(.014,.023),(.01,.02)],'bronze glaze',n=16)
                    cyl('Tea',(x,y,.056),.026,.003,'tea',n=16)
        lounge._lathe('Candle',(0,.364,.323),[(0,.042),(.095,.042),(.103,.038)],'ceramic',n=18)
        cyl('Wick',(0,.364,.433),.002,.016,'black',n=6)

def build():
    material('garnet','#823241',rough=.6,texture='fabric')
    material('tea shade','#ffe9cf',rough=.71,emit=1.48)
    material('teak','#b25f32',rough=.43,texture='oak')
    material('bronze glaze','#926439',rough=.34,metal=.56)
    material('seam','#3e393a',rough=.52)
    material('tea','#5b310f',rough=.1)
    box('Woven medallion rug',(3.15,2.65,.007),(4.05,3.61,.014),'rug',.004)
    _table()
    _console()
    _lamp((3.86,5.16,0),1)
    _lamp((5.72,3.18,0),2)
    _bean(1,(1.627,1.172,.015),2.33)
    _bean(2,(4.691,1.26,.015),-2.316)
    _club(1,(.858,3.977,.003),.681)
    _club(2,(4.745,4.154,.006),-.627)
    with group('Scattered cushions'):
        for i,(x,y,a) in enumerate([
            (1.607,2.32,-.18),(1.504,3.097,.227),
            (2.013,3.893,-.36),(2.773,3.841,.168),(3.529,3.822,.328),
            (4.661,3.275,-.33),(4.71,2.386,.112),
            (3.6,1.396,-.28),(2.703,1.168,.13)]):
            _pillow(i+1,(x,y,.014),a)
        for i,(x,y,z) in enumerate([
            (1.161,2.076,.01),(.877,2.814,.005),(1.531,3.113,.128),
            (3.998,4.128,.014),(3.42,1.13,.105),(2.141,1.884,.014),
            (4.856,2.862,.014)]):
            _round(i+1,(x,y,z),i*.92)
