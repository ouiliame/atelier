// Opening night. Local metres, audience toward +Z. The deck operator is supplied by the cast.
import * as T from 'three'
import {lanternLocal} from './venue.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { head as fallbackHead } from './portraits.js'

const {sin,cos,PI,abs,sqrt,min,max,atan2,hypot,floor}=Math
const tau=2*PI, V=(...p)=>new T.Vector3(...p),Y=V(0,1,0)
const ink=0x191821,coal=0x0d0c11,silver=0xafaeb1,brass=0xc49050,skin=0xcd8c67
const jacket=0x623242,denim=0x242736,piping=0x96555d,linen=0xd9b8a2
const performer={i:26,kind:'cellist',skin,hair:0x382322,hairdo:'bob',fem:true,beard:false,glasses:false,bottom:denim}
let twill
function weave(){
 if(twill)return twill
 const n=128,data=new Uint8Array(n*n*4),rand=random(176)
 const warp=Array.from({length:n},()=>rand()*21)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const u=i%4,v=j%4,d=(floor(i/4)+floor(j/4))%4
  const grain=(d<2?cos(u*PI/2):sin(v*PI/2))*17+warp[i]+warp[j]+(rand()-.5)*22
  const k=(i+n*j)*4
  data[k]=data[k+1]=data[k+2]=176+grain
  data[k+3]=255
 }
 twill=new T.DataTexture(data,n,n)
 twill.name='Cellist • woven twill'
 twill.wrapS=twill.wrapT=T.RepeatWrapping
 twill.magFilter=T.LinearFilter;twill.minFilter=T.LinearMipmapLinearFilter
 twill.generateMipmaps=true;twill.anisotropy=4;twill.needsUpdate=true
 return twill
}
function group(name,p=[0,0,0],parent){
 const o=new T.Group()
 o.name=name;o.position.set(...p);parent?.add(o)
 return o
}
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296

// Bake colour and geometry once per joint and finish, including very small stage fittings.
function batch(name,parent,p){
 const root=group(name,p,parent),buckets=new Map()
 function add(g,color,m='satin'){
  if(!buckets.has(m))buckets.set(m,{xyz:[],normals:[],colors:[],indices:[]})
  const {xyz,normals,colors,indices}=buckets.get(m),offset=xyz.length/3
  const {position,normal}=g.attributes,c=new T.Color(color)
  for(let i=0;i<position.count;i++){
   xyz.push(position.getX(i),position.getY(i),position.getZ(i))
   normals.push(normal.getX(i),normal.getY(i),normal.getZ(i))
   colors.push(c.r,c.g,c.b)
  }
  if(g.index)for(const k of g.index.array)indices.push(k+offset)
  else for(let i=0;i<position.count;i++)indices.push(offset+i)
 }
 function box(p,size,c,m,b=0,rot){
  const g=b?new RoundedBoxGeometry(...size,1,b):new T.BoxGeometry(...size)
  if(rot)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)))
  add(g.translate(...p),c,m)
 }
 function oval(p,r,c,m,rot,n=12){
  const g=new T.SphereGeometry(1,n,max(5,floor(n*.6))).scale(...r)
  if(rot)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)))
  add(g.translate(...p),c,m)
 }
 function rod(a,b,r,c,m,n=10,r2=r){
  const d=V(...b).sub(V(...a))
  const g=new T.CylinderGeometry(r2,r,d.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(Y,d.normalize()))
  add(g.translate(...V(...a).lerp(V(...b),.5).toArray()),c,m)
 }
 function tube(points,r,c,m,n=6,closed=false,res=2){
  const curve=new T.CatmullRomCurve3(points.map(q=>V(...q)),closed)
  add(new T.TubeGeometry(curve,points.length*res,r,n,closed),c,m)
 }
 function ring(p,r,t,c,m,flat=false,n=32){
  const g=new T.TorusGeometry(r,t,6,n)
  if(flat)g.rotateX(-PI/2)
  add(g.translate(...p),c,m)
 }
 function skinMesh(xyz,faces,c,m){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setIndex(faces);g.computeVertexNormals();add(g,c,m)
 }
 function panel(vertices,c,m){skinMesh(vertices.flat(),vertices.length===3?[0,1,2]:[0,1,2,0,2,3],c,m)}
 // Rows are [height, transverse radius, depth radius, forward offset, lateral offset].
 function loft(rows,c,m,wrinkle=0,n=18){
  const xyz=[],indices=[]
  for(let j=0;j<rows.length;j++){
   const [y,x,z,d=0,o=0]=rows[j]
   for(let i=0;i<n;i++){
    const a=i*tau/n,f=wrinkle*sin(j*PI/(rows.length-1))*(.65*sin(4*a+j*2.43)+.35*sin(7*a+j*.5))
    xyz.push(o+(x+f)*sin(a),y,d+(z+f)*cos(a))
    if(j){
     const h=(j-1)*n+i,l=(j-1)*n+(i+1)%n
     indices.push(h,l,h+n,h+n,l,l+n)
    }
   }
  }
  skinMesh(xyz,indices,c,m)
 }
 function finish(){
  for(const [key,b] of buckets){
   const g=new T.BufferGeometry()
   for(const [attr,a] of [['position',b.xyz],['normal',b.normals],['color',b.colors]])g.setAttribute(attr,new T.Float32BufferAttribute(a,3))
   g.setIndex(b.indices)
   const [roughness,metalness]=({satin:[.47,.07],lacquer:[.17,.29],metal:[.3,.8],woven:[.84,0],skin:[.55,0],cloth:[.97,0]})[key]||[.47,.07]
   const opts={vertexColors:true,side:T.DoubleSide,name:name+' · '+key}
   const mat=key==='lit'?new T.MeshBasicMaterial(opts):new T.MeshStandardMaterial({...opts,roughness,metalness})
   if(key==='cloth'){
    const tex=weave(),uv=[]
    const scale=name.startsWith('Sleeve')?.313:1
    for(let i=0;i<b.xyz.length;i+=3){
     const [x,y,z]=[b.xyz[i],b.xyz[i+1]*scale,b.xyz[i+2]]
     uv.push((x+.72*z+y*.17)*16,(y-.17*x+.17*z)*16)
    }
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    mat.map=tex;mat.roughnessMap=tex;mat.bumpMap=tex;mat.bumpScale=.00024
   }
   const mesh=new T.Mesh(g,mat)
   mesh.name=opts.name;mesh.castShadow=mesh.receiveShadow=key!=='lit'
   root.add(mesh)
  }
  buckets.clear()
  return root
 }
 return {root,box,oval,rod,tube,ring,panel,loft,skinMesh,finish}
}

function lantern(parent){
 const stand=batch('Lantern · telescoping stand',parent,[lanternLocal[0],0,lanternLocal[2]])
 stand.rod([0,0,0],[0,.232,0],.021,ink)
 for(let i=0;i<3;i++){
  const x=.33*cos(i*tau/3),z=.33*sin(i*tau/3)
  stand.rod([0,.22,0],[x,0,z],.013,ink)
  stand.rod([0,.04,0],[x*.67,.078,z*.67],.006,ink)
 }
 stand.rod([0,.22,0],[0,2.49,0],.013,ink,'metal',10,.008)
 for(let i=0;i<3;i++)stand.rod([0,.51+i*.74,0],[0,.55+i*.74,0],.018,coal)
 stand.finish()
 // Six intersecting grids of folded red paper. The centre of each cell
 // projects forward of the ribs to form a separate luminous pyramid.
 const o=batch('Vermilion · folded diffuser',parent,lanternLocal),rand=random(537)
 o.root.rotation.set(.58,.71,.66)
 const n=13
 for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
  function sample(i,j,depth=0){
   const x=2*i/n-1,y=2*j/n-1,p=[0,0,0]
   p[axis]=sign;p[(axis+1)%3]=x*sign;p[(axis+2)%3]=y
   const r=(.432+depth)/(1+x**4+y**4)**.25
   return p.map(c=>c*r)
  }
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const corners=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]]
   const rim=corners.map(q=>sample(...q))
   const inset=corners.map(([u,v])=>sample(.88*u+.12*(i+.5),.88*v+.12*(j+.5),.009))
   const tip=sample(i+.5,j+.5,.031)
   const q=1-.43*(abs(i-6)+abs(j-6))/12+.13*rand()
   for(let k=0;k<4;k++){
    const l=(k+1)%4,a=q*[.73,1.12,.98,.84][k]
    o.panel([rim[k],rim[l],inset[l],inset[k]],new T.Color(.45,.004,.009),'lit')
    o.panel([inset[k],inset[l],tip],new T.Color(5.4*a,.54*a**5,.26*a**5),'lit')
   }
  }
 }
 o.finish()
}

function stage(parent){
 lantern(parent)
 const b=batch('Deck · controller and trestle',parent)
 const {box,rod,ring,tube,oval}=b
 box([0,.918,.459],[1.69,.054,.586],0xc48651,'satin',.005)
 for(const s of [-1,1]){
  for(const z of [.209,.708]){
   box([s*.80,.455,z],[.062,.882,.06],0xb1afa9,'metal',.005)
   box([s*.80,.027,z],[.066,.024,.066],ink)
  }
  box([s*.80,.148,.459],[.055,.036,.498],silver,'metal')
  box([s*.80,.905,.459],[.064,.081,.586],silver,'metal')
  box([0,.872,.454+s*.237],[1.56,.056,.035],0xa66a43)
 }
 box([0,.983,.45],[1.035,.072,.433],ink,'satin',.016)
 box([0,1.02,.45],[1.01,.008,.41],coal)
 for(const s of [-1,1]){
  const x=s*.30
  rod([x,1.02,.445],[x,1.039,.445],.122,silver,'metal',40)
  rod([x,1.039,.445],[x,1.045,.445],.118,0x383339,'satin',40)
  for(const r of [.113,.084,.050,.044])ring([x,1.046,.445],r,.0015,r===.084?0x59d9fc:ink,r===.084?'lit':'metal',true,48)
  rod([x,1.044,.445],[x,1.047,.445],.04,coal,'lacquer',32)
  box([x+s*.066,1.047,.445],[.023,.002,.004],0xf5d272,'lit')
  for(let k=0;k<8;k++){
   box([x+(k%4-1.5)*.042,1.029,.278+.033*floor(k/4)],[.038,.01,.028],[0x5dcece,0xff9e53,0x5b72bb,0xfa574a][(k+s+1)%4],'lit')
  }
  for(let i=0;i<4;i++)for(let j=0;j<5;j++){
   const h=s*(.023+i*.038),z=.621-j*.047
   rod([h,1.023,z],[h,1.045,z],.012,0x545056,'metal')
   box([h,1.046,z],[.002,.002,.012],j===2?0xff8450:silver,'lit')
  }
  for(const h of [.047,.102,.465]){
   const z=h>.2?.466:.33
   box([s*h,1.025,z],[.009,.003,.138],0x44414d)
   box([s*h,1.036,z+.032*sin(h*140*s)],[.036,.018,.019],0x736d70,'metal')
  }
  for(let i=0;i<9;i++)rod([s*(.048+i*.045),.984,.664],[s*(.048+i*.045),.984,.677],.009,i%3?0x626267:0x372c2d,'metal')
  // Coil and loose leads down the audience side.
  for(let i=0;i<3;i++){
   const h=(.093+i*.135)*s
   rod([h,.984,.669],[h,.984,.732],.011,ink)
   tube([[h,.984,.729],[h+.06*s,.961,.783],[h+.157*s,.76,.797],[s*(.54+i*.14),.118,.734-i*.12],[s*(.68+i*.15),.026,.732-i*.11],[s*1.12,.023,.29],[s*1.14,.022,-.34],[s*1.66,.02,-.55]],.0046,coal,'satin',5, false,4)
  }
 }
 // Folded phone stand, over-ear headphones and the blue-capped bottle.
 box([-.621,1.008,.586],[.154,.092,.022],ink,'satin',.009,[.46,0,0])
 box([-.621,1.01,.602],[.151,.081,.01],0x928f9e,'metal',.004,[.46,0,0])
 for(let k=0;k<3;k++)oval([-.672+.017*k,1.025,.618],[.006,.006,.005],coal)
 rod([-.715,.946,.682],[-.715,1.118,.682],.032,0x21517c,'lacquer',22)
 for(const y of [.954,.959,1.108,1.119])ring([-.715,y,.682],.032,.0016,0x9d9fd2,'metal',true)
 rod([-.715,1.118,.682],[-.715,1.16,.682],.0325,0x36b2de,'satin',22)
 for(const s of [-1,1]){
  oval([.628+.062*s,.985,.486],[.029,.039,.055],ink)
  oval([.628+.082*s,.988,.486],[.018,.038,.048],0x47424e,'metal')
 }
 tube([[.54,.987,.486],[.529,.983,.35],[.604,.98,.287],[.706,.98,.31],[.733,.978,.387],[.716,.987,.486]],.013,ink)
 b.finish()
 for(const s of [-1,1]){
  const a=batch('PA · reflex cabinet',parent,[s<0?-2.68:1.77,.015,-.38])
  a.root.rotation.y=-s*.18
  for(const [y,h] of [[.288,.576],[1.046,.814]]){
   const w=h*.66
   a.box([0,y,0],[w+.058,h,.43],ink,'satin',.027)
   a.box([0,y,.216],[w+.024,h-.049,.012],coal,'satin',.006)
   for(let i=0;i<2;i++){
    const cy=y+(i?.246:-.145)*h,r=w*(i?.194:.382)
    a.rod([0,cy,.222],[0,cy,.237],r,0x211e25,'satin',28)
    a.ring([0,cy,.239],r,.011,0x363339)
    a.ring([0,cy,.232],r*.86,.014,coal)
    a.oval([0,cy,.235],[r*.42,r*.42,.03],ink)
   }
   for(const edge of [-1,1]){
    a.box([0,y+edge*(h/2-.028),.244],[w+.029,.018,.062],ink)
    a.box([edge*(w/2+.008),y,.244],[.018,h-.049,.062],ink)
   }
   for(let k=-20;k<=20;k++)a.box([k*w/40,y,.268],[.003,h-.053,.003],0x29262d)
   a.box([0,y-.437*h,.273],[.054,.022,.006],0x807a74,'metal')
  }
  a.rod([0,.55,0],[0,.66,0],.028,coal)
  a.finish()
 }
 const f=batch('Floor monitor and record crate',parent)
 f.box([-2.37,.151,.65],[.45,.246,.303],ink,'satin',.019,[-.31,.18,0])
 f.box([-2.395,.196,.505],[.417,.215,.022],coal,'satin',.01,[-.31,.18,0])
 f.box([-2.345,.111,.797],[.187,.084,.011],0x38343b,'satin',.005,[-.31,.18,0])
 for(let k=-2;k<=2;k++){
  f.oval([-2.345+.033*k,.111,.806-.006*k],[.011,.011,.013],k===2?0x761f1b:coal)
 }
 f.tube([[-2.378,.111,.813],[-2.38,.108,.881],[-2.364,.023,.965],[-2.13,.021,.864],[-2.13,.021,.07],[-2.61,.023,-.666],[-2.68,.14,-.63]],.0055,ink)
 f.tube([[-1.55,.021,-.53],[-2.144,.021,-.629],[-2.65,.016,-.71],[-2.61,.202,-.597]],.0055,coal)
 // A low condenser on a weighted desk stand, turned in toward the instrument.
 f.rod([-.993,.015,.462],[-.993,.033,.462],.067,ink,'metal',22)
 f.rod([-.993,.033,.462],[-.993,.27,.462],.007,ink)
 f.rod([-.952,.248,.475],[-1.032,.293,.447],.018,ink)
 f.rod([-1.022,.288,.45],[-1.072,.316,.433],.031,0x45424a,'metal',18)
 f.oval([-1.071,.316,.433],[.024,.031,.031],0x39353a,'woven')
 f.tube([[-.952,.248,.475],[-.929,.228,.478],[-.934,.037,.448],[-1.07,.023,.361],[-1.09,.023,-.29],[-.669,.02,-.601]],.0038,ink)
 f.box([-.789,.176,-.221],[.382,.32,.453],0x633d2b,'satin',.009)
 for(let i=0;i<6;i++)f.box([-.79,.19,.027+i*.014],[.321,.323,.012],[ink,0x7f2923,0xd2a261,0x69443d,0x3c4452,0xab6756][i],'satin',.004,[-.21,0,0])
 f.rod([-.79,.188,.112],[-.79,.188,.121],.11,0x442437,'satin',30)
 f.rod([-.79,.188,.122],[-.79,.188,.124],.04,0xd79a55,'satin',24)
 f.finish()
}

function instrument(parent){
 const b=batch('Midnight blue cello',parent,[0,.015,.563]),{rod,tube,box,oval}=b
 const blue=0x154256,ebony=0x151116
 rod([0,.008,0],[0,.28,0],.005,silver,'metal')
 rod([0,0,0],[0,.021,0],.012,ink)
 // Arched soundboard, ribs, edge binding and inner purfling share a swept outline.
 const half=[[0,.255],[.084,.261],[.176,.288],[.221,.361],[.222,.421],[.193,.484],[.153,.533],[.166,.553],[.131,.561],[.111,.588],[.104,.641],[.118,.701],[.141,.721],[.163,.724],[.151,.743],[.176,.796],[.176,.856],[.154,.925],[.103,.971],[.043,.989],[0,.991]]
 const shape=new T.CatmullRomCurve3([...half,...half.slice(1,-1).reverse().map(([x,y])=>[-x,y])].map(([x,y])=>V(x,y,0)),true)
 const n=176,outline=shape.getPoints(n).slice(0,-1)
 const xyz=[],faces=[]
 let j=0
 for(const [s,z] of [[0,-.078],[.94,-.071],[1,-.062],[1,.063],[.993,.067],[.918,.075],[.72,.092],[.48,.105],[.27,.11],[0,.114]]){
  for(let i=0;i<n;i++){
   const q=outline[i],k=j*n+i,l=j*n+(i+1)%n
   // Each transverse section follows the waist without folding over itself
   // as the outline turns back on either side of a corner block.
   const relief=Math.pow(max(0,1-((q.y-.623)/.368)**6),.42)
   const rib=z>0?.065:-.062
   xyz.push(q.x*s,q.y,rib+relief*(z-rib))
   if(j)faces.push(k-n,l-n,k,l-n,l,k)
  }
  j++
 }
 b.skinMesh(xyz,faces,blue,'lacquer')
 for(const [s,z,c,r] of [[1,.065,0x275c70,.003],[.963,.072,ebony,.0016],[.948,.074,0x57828a,.001],[1,-.062,0x163244,.003]])tube(outline.map(q=>[q.x*s,q.y,z]),r,c,'satin',5,true,1)
 // Sound holes follow the raised top on both sides of the bridge.
 for(const s of [-1,1]){
  const f=[[.056,.716],[.069,.701],[.067,.668],[.064,.623],[.074,.588],[.097,.561],[.103,.54],[.094,.535]].map(([x,y],i)=>[x*s,y,[.11,.103,.101,.102,.099,.094,.102,.104][i]])
  tube(f,.005,coal)
  for(const p of [f[0],f.at(-1)])oval(p,[.009,.011,.004],coal)
  rod([.054*s,.637,.099],[.078*s,.634,.098],.0022,coal)
  rod([.033*s,.617,.102],[.024*s,.659,.153],.0056,0xcc925e)
  rod([.025*s,.613,.113],[.041*s,.614,.108],.004,0xe6bf80)
 }
 tube([[-.042,.648,.137],[0,.648,.158],[.042,.648,.137]],.007,0xd1a469)
 rod([0,.875,.033],[0,1.295,.039],.033,0x7a3b1d,'lacquer',14,.018)
 // Stepped ebony fingerboard and tailpiece.
 b.loft([[.709,.039,.009,.136],[.806,.037,.009,.129],[1.01,.026,.008,.097],[1.279,.018,.006,.06]],ebony,'satin')
 b.loft([[.248,.011,.01,.074],[.341,.014,.017,.099],[.442,.031,.016,.117],[.467,.032,.009,.125],[.47,.028,.003,.125]],ebony,'lacquer')
 rod([0,1.27,.043],[0,1.368,.013],.022,0x452a23)
 for(let i=0;i<4;i++){
  const a=i-1.5,s=i%2===0?-1:1,y=1.286+.022*i
  tube([[a*.014,.447,.139],[a*.017,.65,.164-.005*a*a],[a*.009,1.269,.068],[0,y,.052]],.00083,silver,'metal',5)
  oval([a*.014,.458,.145],[.004,.005,.006],silver,'metal')
  rod([0,y,.028],[.047*s,y,.028],.005,ebony)
  oval([.049*s,y,.027],[.011,.012,.017],ebony)
 }
 oval([0,1.378,.018],[.023,.03,.033],0x341d1d,'lacquer')
 for(const s of [-1,1])tube(Array.from({length:30},(_,i)=>[s*(.016+.0004*i),1.378+(.026-.0007*i)*sin(i*.4),.018+(.026-.0007*i)*cos(i*.4)]),.0038,0x533023)
 b.finish()
 const bow=batch('Pernambuco bow and frog',b.root)
 bow.tube([[-.064,0,.022],[.061,0,.019],[.33,0,.014],[.559,0,.018],[.643,0,.024]],.0043,0x8b4427,'lacquer')
 bow.rod([-.067,0,.022],[.044,0,.022],.006,coal)
 bow.rod([-.081,0,.022],[-.067,0,.022],.006,silver,'metal')
 bow.box([-.026,0,.013],[.042,.014,.022],ebony)
 bow.box([.311,0,0],[.654,.009,.0024],0xead4ac)
 bow.rod([.641,0,.024],[.635,0,0],.005,0x9d6747)
 bow.oval([-.026,0,.027],[.003,.003,.002],silver,'metal')
 // A flexed grip is fixed directly to the moving frog.
 bow.oval([-.019,.028,.009],[.044,.023,.026],skin,'skin',[0,.3,.096],18)
 bow.oval([-.042,.036,-.005],[.026,.023,.026],skin,'skin',[0,.52,0],16)
 for(let i=0;i<4;i++){
  const x=.012-i*.017,d=i===3?.005:0
  const tip=[x+.004,-.009+d,.027]
  bow.tube([[x,.036,.017],[x+.006,.023,.034],[x+.008,.004+d,.038],tip],.008,skin,'skin',8,false,3)
  bow.oval(tip,[.0076,.0079,.0079],skin,'skin')
  bow.oval([x+.008,.001+d,.045],[.0042,.006,.0012],0xdeb19a,'skin',[.37,.13,0])
 }
 bow.tube([[-.038,.021,-.005],[-.024,.006,-.003],[-.006,-.005,.008],[.006,.002,.017]],.0098,skin,'skin',8)
 bow.finish()
 const hand=batch('Left hand · fingerboard',b.root)
 hand.oval([.071,-.024,-.012],[.04,.036,.025],skin,'skin',[.17,.58,-.59],18)
 hand.oval([.094,-.046,-.025],[.03,.031,.028],skin,'skin')
 hand.tube([[.07,-.033,-.017],[.049,-.031,-.039],[.021,-.026,-.043],[.011,-.018,-.041]],.011,skin,'skin')
 const fingers=[]
 for(let i=0;i<4;i++){
  const y=.025-.017*i
  const finger=batch('Cellist · fingertip '+i,hand.root,[.064,y-.024,-.003])
  const end=[-.068+i*.004,.024,.009]
  finger.tube([[.006,0,0],[-.017,.019,.024],[-.046,.026,.029],end],.0077,skin,'skin',8,false,3)
  finger.oval(end,[.0076,.0077,.0076],skin,'skin')
  finger.oval([end[0]-.002,.024,.018],[.0052,.0047,.0017],0xe0aa8d,'skin',[0,-.72,0])
  fingers.push(finger.finish())
 }
 hand.finish()
 return {cello:b.root,bow:bow.root,hand:hand.root,fingers}
}

function portrait(parent){
 const skull=fallbackHead('plaid')
 for(const m of [...skull.children]){
  if(/frame|lens/.test(m.name)){skull.remove(m);m.geometry.dispose();m.material.dispose();continue}
  m.name='Cellist · '+m.name.split(' / ').at(-1)
 }
 skull.name='Cellist · portrait';parent.add(skull)
 const b=batch('Curls and beard',skull),rand=random(717)
 for(let i=0;i<96;i++){
  const a=1.02+rand()*4.24,t=rand(),h=.095-.17*t,f=.75+.25*sin(t*PI)
  const x=.103*sin(a)*f,z=.117*cos(a)*f-.016
  const shade=[0x352423,0x241c1c,0x2a201e,0x392924][i%4]
  b.oval([x,h,z],[.025,.037,.027],shade,'woven',[.2,0,.4*sin(a)],8)
  b.tube(Array.from({length:9},(_,j)=>[x+.015*sin(.91*j+i)+.014*sin(a),h+.021-.006*j,z+.014*cos(.9*j+i)+.018*cos(a)]),.0054,shade,'woven',5,false,1)
 }
 for(const s of [-1,1]){
  b.tube([[.074*s,-.005,.019],[.064*s,-.052,.039],[.043*s,-.086,.068],[.021*s,-.098,.077],[0,-.102,.082]],.019,0x372521)
  b.tube([[.004*s,-.044,.088],[.022*s,-.051,.083],[.033*s,-.077,.078],[.016*s,-.089,.083]],.0085,0x382721)
 }
 for(let i=0;i<59;i++){
  const x=(rand()-.5)*.116,z=.091-.041*(x/.058)**2,h=-.11+abs(x)*.52
  b.tube([[x,h+.027,z-.005],[x,h+.017,z+.007],[x-.002,h-.013*rand(),z]],.0044,i%3?0x32221d:0x46312b,'satin',5,false,1)
 }
 b.finish()
 return skull
}

function sleeve(parent,lower){
 const b=batch(lower?'Sleeve • fitted cuff':'Sleeve • set-in shoulder',parent)
 // Wrinkles bunch at the elbow. Cuffs taper tightly around the wrists.
 const rows=lower?[[0,.056],[.048,.065],[.105,.062],[.14,.066],[.19,.063],
  [.24,.068],[.287,.061],[.315,.065],[.363,.059],[.42,.062],[.51,.057],[.63,.055],
  [.725,.051],[.774,.053],[.804,.048],[.835,.05],[.868,.047],[.93,.046],[.947,.044],[.953,.034]]:
 [[-.16,.005],[-.13,.051],[-.05,.067],[.04,.076],[.135,.078],[.19,.076],[.24,.072],[.33,.07],
  [.42,.069],[.5,.065],[.57,.067],[.596,.063],[.639,.067],[.68,.066],[.708,.063],
  [.746,.066],[.78,.061],[.82,.067],[.86,.06],[.9,.064],[.946,.062],[1,.06],[1.09,.045],[1.15,.001]]
 b.loft(rows.map(([h,r])=>[h,r,r*.957]),jacket,'cloth',.0034,28)
 b.tube(rows.map(([h,r])=>[r*.937+.0016,h,r*.356]),.0012,0x784350,'cloth',5)
 if(lower){
  b.loft([[.9,.037,.034],[.958,.042,.039],[.985,.042,.039],[.989,.028,.027]],linen,'cloth')
  b.rod([0,.9,0],[0,1.037,0],.034,skin,'skin',18,.026)
  for(let j=0;j<3;j++)b.oval([.042+.002*j,.903-.042*j,.019],[.0034,.014,.0044],brass,'metal')
 }
 return b.finish()
}
function coat(player){
 const b=batch('Cellist • tailored jacket',player,[0,.528,-.085])
 // Derive the facing, notch, opening and piping from the same torso section.
 const cut=[[-.047,.183,.145],[.002,.19,.151],[.046,.19,.142],[.064,.184,.138],
  [.079,.187,.137],[.104,.172,.134],[.126,.165,.128],[.154,.152,.119],[.167,.158,.119],
  [.185,.152,.116],[.216,.15,.117],[.246,.151,.118],[.279,.162,.124],[.312,.171,.131],
  [.353,.178,.141],[.387,.182,.143],[.411,.189,.141],[.45,.201,.131],[.477,.209,.122],
  [.502,.203,.112],[.529,.163,.101],[.556,.108,.082],[.567,.075,.063],[.569,.053,.051]]
 const row=cut.map(([y,x,z])=>[y,x,z,.243*y])
 b.loft(row,jacket,'cloth',.0041,38)
 b.loft([[.514,.066,.062,.123],[.558,.053,.052,.136],[.611,.046,.047,.145,-.005],
  [.675,.049,.052,.159,-.021],[.72,.053,.054,.17,-.024]],skin,'skin',.0004,24)
 const pt=(i,x,off=.008)=>{
  const [y,w,r,d]=row[i]
  return [x,y,d+r*sqrt(max(0,1-(x/w)**2))+off]
 }
 for(const s of [-1,1]){
  const edge=[],lapel=[],blouse=[],lapelFaces=[],trim=[]
  for(let i=0;i<22;i++){
   const h=row[i][0]
   const open=max(0,h-.237)*.218
   const x=s*(.006+open+(h<.109?.031*(.109-h)/.156:0))
   edge.push(pt(i,x,.011))
   if(h<.216)continue
   const w=s*(open+max(0,.084*sin((h-.216)*8.08)))
   const k=lapel.length/3
   blouse.push(...pt(i,0,.007),...pt(i,x,.009))
   lapel.push(...pt(i,x,.012),...pt(i,w,.012))
   if(h>.24)trim.push(pt(i,w,.014))
   if(k)lapelFaces.push(k-2,k-1,k,k,k-1,k+1)
  }
  b.skinMesh(lapel,lapelFaces,0x763848,'cloth')
  b.skinMesh(blouse,lapelFaces,linen,'cloth')
  b.tube(trim,.0013,piping,'satin')
  b.tube(edge,.0021,0x482832,'cloth')
  b.panel([pt(21,s*.048,.025),pt(20,s*.124,.018),pt(19,s*.11,.022),pt(17,s*.081,.024)],0x7f4050,'cloth')
  b.tube([pt(4,.076*s),pt(6,.099*s),pt(8,.116*s)],.004,piping,'cloth')
  b.tube([pt(15,.144*s,.005),pt(12,.125*s,.004),pt(9,.111*s,.006),pt(5,.132*s,.006)],.0016,piping,'cloth')
  b.tube([pt(21,.051*s,.021),pt(19,.046*s,.017),pt(17,.036*s,.016),pt(16,0,.019)],.0014,brass,'metal')
 }
 b.oval(pt(16,0,.019),[.008,.012,.004],brass,'metal')
 for(let i of [5,8,11])b.oval(pt(i,.008,.015),[.008,.008,.004],0xcca165,'metal')
 b.finish()
 return b
}

function musician(parent,head){
 const player=group('Cellist',[-1.54,0,-.023],parent)
 player.rotation.y=.165
 const {cello,bow,hand,fingers}=instrument(player)
 const legs=batch('Jeans, shoes and bench',player)
 legs.box([0,.241,-.092],[.442,.449,.389],0x4e3330,'satin',.013)
 legs.box([0,.465,-.084],[.461,.074,.421],0x30242a,'satin',.024)
 for(const s of [-1,1]){
  const x=.277*s,z=.302-.051*s
  const thigh=V(x,.528,z).sub(V(.094*s,.535,-.075))
  const g=batch('Seated fold',player,[s*.094,.535,-.075])
  g.root.quaternion.setFromUnitVectors(Y,thigh.clone().normalize())
  g.loft([[0,.124],[.15,.122],[.33,.113],[.52,.104],[.76,.092],[.85,.101],[.98,.096],[1.12,.074],[1.19,.001]].map(([h,r])=>[h*thigh.length(),r,r]),denim,'cloth',.004)
  g.finish()
  legs.loft([[.076,.054,.061],[.111,.08,.083],[.135,.061,.064],[.158,.079,.066],[.188,.066,.066],[.227,.07,.071],[.342,.077,.083],[.413,.087,.082],[.443,.079,.077],[.47,.088,.089],[.53,.086,.092],[.59,.061,.061],[.618,.003,.003]].map(([h,w,d])=>[h,w,d,z+.075*(.53-h),x+.04*s*(.53-h)]),denim,'cloth',.004)
  const shoe=batch('Leather trainer',player,[x+.019*s,0,z+.049])
  shoe.root.rotation.y=s*.41
  shoe.loft([[.015,.059,.135,.056],[.019,.069,.148,.058],[.042,.069,.149,.059],[.045,.066,.141,.051]],0xc5bdb0)
  shoe.loft([[.044,.067,.144,.054],[.063,.066,.14,.053],[.08,.063,.121,.033],[.102,.062,.103,.01],[.143,.057,.065,-.01]],ink)
  for(let i=0;i<5;i++)shoe.rod([-.036,.084+.009*i,.149-.019*i],[.036,.084+.009*i,.143-.019*i],.0035,0x726777)
  shoe.finish()
 }
 legs.finish()
 const body=coat(player)
 const face=head?.({...performer})||portrait(body.root)
 body.root.add(face)
 face.position.set(-.031,.722,.177)
 const arms=[-1,1].map(s=>({s,upper:sleeve(player,false),lower:sleeve(player,true)}))
 function segment(part,from,to){
  const d=to.clone().sub(from)
  part.position.copy(from);part.scale.y=d.length()
  part.quaternion.setFromUnitVectors(Y,d.normalize())
 }
 function locate(o,p){return V(...p).applyQuaternion(o.quaternion).add(o.position)}
 function pose(t){
  const beat=t*3.39+.61*sin(t*1.67)+.26*sin(t*4.23)
  const sway=sin(beat*.5),stroke=sin(beat)
  const breath=sin(1.59*t)
  body.root.rotation.set(.036+.027*sin(beat+.8)+.017*breath,.052+.062*sway-.031*stroke,.023*sway)
  body.root.position.x=.013*sin(t*1.242+.48)
  face.perform?.(t)
  face.rotation.set(.344+.083*cos(beat+.42)+.039*breath,.122+.156*sin(t*1.32),-.08+.051*sway)
  cello.rotation.set(-.329+.009*sin(beat),-.048,-.143+.014*sway)
  // Both hands are instrument-space constraints, so the bow cannot drift
  // off the strings while the player rocks and changes bow direction.
  // Tangent to the bridge crown. Contact moves from one inner string to
  // the other, always inside the hair ribbon, even through a bow reversal.
  const crossing=Math.tanh(2.3*sin(beat*.42))
  const y=.704+.013*cos(t*2.47),u=(y-.65)/.619
  const bridge=.164-.005*.25
  const z=bridge+(.068-bridge)*u+.0012
  const spacing=.017-.008*u
  const roll=.246*crossing
  bow.rotation.set(0,roll,.011-.035*crossing+.023*sin(beat*.71))
  bow.position.set(.5*spacing*crossing,y,z)
  bow.position.add(V(-.282-.178*stroke,0,0).applyQuaternion(bow.quaternion))
  const h=1.109+.032*sin(beat*.7)+.012*cos(t*4.25)+.002*sin(t*32)
  hand.position.set(0,h,.068+(1.269-h)*.156)
  const lead=1.5+1.49*sin(beat*.84+.22*sin(t*2.61))
  fingers.forEach((o,i)=>{
   const pressure=1-T.MathUtils.smoothstep(abs(i-lead),.34,1.08)
   o.rotation.y=.165*(1-pressure)-.022+.024*sin(t*13+i)
   o.rotation.x=.027*sin(t*4.2+i)
  })
  for(const {s,upper,lower} of arms){
   const shoulder=locate(body.root,[s*.174,.475,.114])
   const wrist=locate(cello,(s<0?locate(bow,[-.044,.042,-.008]):locate(hand,[.09,-.047,-.02])).toArray())
   const d=wrist.clone().sub(shoulder),len=d.length()
   d.divideScalar(len)
   const pole=V(s*.82,s<0?-.88:-1.06,-.4)
   pole.addScaledVector(d,-d.dot(pole)).normalize()
   const mid=.5*(len+(.334**2-.292**2)/len)
   const elbow=shoulder.clone().addScaledVector(d,mid).addScaledVector(pole,sqrt(max(.0004,.334**2-mid**2)))
   segment(upper,shoulder,elbow);segment(lower,elbow,wrist)
  }
 }
 return pose
}

export function concert(head){
 const root=group('Opening · controller and cello')
 stage(root)
 const pose=musician(root,head)
 pose(0)
 return {root,pose}
}
