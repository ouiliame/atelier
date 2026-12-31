// The Atelier cast. One indexed, vertex-dyed skinned mesh per person. The
// torso and limb cuts follow the neutral skeleton in metres. Shoulder, elbow,
// finger, spine and leg blends are evaluated once when assembling the wardrobe.
import {armature,torsoPose,plant,reach} from './skeleton.js'
import {sculpt} from './heads.js'
import * as T from 'three'
const {cos,sin,sqrt,PI,abs,min,max,pow,exp}=Math,TAU=PI*2
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const sat=t=>min(1,max(0,t)), bell=(x,r)=>exp(-x*x/(r*r))
const color=x=>new T.Color(x)
const pick=(a,i)=>a[((i%a.length)+a.length)%a.length]
let cloth
function fabric(){
 if(cloth)return cloth
 // Four atlas bands share a linear weave and roughness map. Keep the first
 // band neutral so bare skin and small accessories never inherit a fabric.
 const n=512,px=new Uint8Array(n*n*4),relief=new Uint8Array(n*n*4)
 let seed=4311
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=TAU*i/n,y=TAU*j/n,band=j>>7
  const thread=.52*sin(x*91+.92*cos(y*72))+.48*cos(y*84+sin(x*63))
  const knit=cos(x*39+.87*cos(y*72))+.45*sin(x*78)
  const melange=sin(x*7+3.8*cos(y*10))*cos(x*21-y*27)+.62*cos(y*64+sin(x*8))
  const twill=cos(x*48+y*112+.27*sin(y*20))
  const grain=band===2?knit:band===3?twill:thread
  const a=band?.901+.035*melange+.048*grain+.122*noise():1
  const k=4*(j*n+i)
  px[k]=px[k+1]=px[k+2]=255*sat(a)
  relief[k]=band?128+34*grain+42*noise():128
  relief[k+1]=band?231+12*grain:168
  px[k+3]=relief[k+3]=255
 }
 function atlas(data,name){
  const map=new T.DataTexture(data,n,n)
  map.name='Atelier cast · '+name
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
 }
 const map=atlas(px,'cotton'),bumpMap=atlas(relief,'weave')
 cloth=new T.MeshStandardMaterial({name:'Atelier cast · dyed surfaces',vertexColors:true,map,
   roughness:.966,roughnessMap:bumpMap,bumpMap,bumpScale:.00084,side:T.DoubleSide})
 return cloth
}
function model(rig){
 const pos=[],indices=[],uv=[],colors=[],joint=[],weight=[]
 const bind=rig?.skin(pos,joint,weight)
 let active,label
 function bone(name){
  label=name
  active=rig?.parts[name]
  return active
 }
 function digit(number,path,build){
  return rig.digit(active,number,path,build)
 }
 function grid(nx,ny,point,dye,{closed=true,flip=false,pattern=0,repeat=1}={}){
  const C=typeof dye==='function'?null:color(dye)
  const size=closed?nx:nx+1,base=pos.length/3
  for(let j=0;j<=ny;j++){
   const v=j/ny
   for(let i=0;i<size;i++){
    const u=i/nx,p=point(u,v,i,j),k=base+j*size+i
    const [x,y,z]=p
    const c=C||dye(x,y,z,u,v)
    if(bind)bind(active,x,y,z,label.startsWith('Grip'))
    else pos.push(x,y,z)
    colors.push(c.r,c.g,c.b)
    uv.push(u*repeat,(pattern+.08+.845*v)*.25)
    if(j>0&&(closed||i<nx)){
     const l=base+j*size+(i+1)%size
     if(flip)indices.push(k-size,k,l-size,l-size,k,l)
     else indices.push(k-size,l-size,k,k,l-size,l)
    }
   }
  }
 }
 function sphere(p,r,c,n=9){
  grid(n,Math.ceil(n*.6),(u,v)=>{
   const a=TAU*u,b=(v-.5)*3.136
   return [p[0]+r[0]*sin(a)*cos(b),p[1]+r[1]*sin(b),p[2]+r[2]*cos(a)*cos(b)]
  },c)
 }
 function cord(points,r,c,n=5){
  const a=points.map(p=>V(...p))
  let X=V(1,0,0)
  const basis=a.map((p,i)=>{
   const d=a[min(i+1,a.length-1)].clone().sub(a[max(0,i-1)]).normalize()
   if(abs(d.dot(X))>.95)X=V(0,0,1)
   const b=V().crossVectors(d,X).normalize()
   X=V().crossVectors(b,d).normalize()
   return [X,b]
  })
  grid(n,a.length-1,(u,v,i,j)=>{
   const q=Array.isArray(r)?r[j]:r
   return a[j].clone().addScaledVector(basis[j][0],q*cos(u*TAU)).addScaledVector(basis[j][1],q*sin(u*TAU)).toArray()
  },c)
 }
 function loft(rows,c,n=16,wrinkle=0,pattern=0){
  const cloth=wrinkle>0&&pattern>0
  const name=label,body=name==='Chest',sleeve=name.startsWith('Lower sleeve'),pants=name.startsWith('Shin')
  const phase=(active?.index||0)*2.43
  // Gather fabric at the waist, the crease of the elbow, and where the
  // trouser leg breaks over the shoe. Long pull lines run into short folds.
  const compression=y=>body?bell(y-.107,.084)+.38*bell(y-.38,.078):sleeve?
    bell(y-.014,.091)+.62*bell(y-.193,.041):pants?.89*bell(y,.067)+.85*bell(y-.354,.051):.42
  const fold=(a,y)=>{
   const turn=a+phase+.7*sin(9*y)
   const bias=115*y+3.2*sin(turn)+1.3*cos(a*3+4*y)
   return (.41*sin(bias)+.19*cos(bias*1.75)+.35*sin(84*y+5*cos(a-.9)+phase))*compression(y)+
    .35*cos(7*a+9*y+sin(turn*2))+.19*sin(13*a-7*y+sin(11*y+phase))
  }
  // Extra cross sections track diagonal folds between the measured profiles.
  const rings=[]
  for(const [i,row] of rows.entries()){
   const prev=rows[i-1]
   if(prev&&cloth){
    const steps=Math.ceil((row[0]-prev[0])/(compression(row[0])>.34?.014:.029))
    for(let k=1;k<steps;k++)rings.push(Array.from({length:5},(_,j)=>(prev[j]||0)*(1-k/steps)+(row[j]||0)*k/steps))
   }
   rings.push(row)
  }
  const C=cloth?color(c):null
  grid(n,rings.length-1,(u,v,i,j)=>{
   const [y,x,z,d=0,e=0]=rings[j],a=TAU*u
   const w=wrinkle*fold(a,y)*sat(v*11)*sat((1-v)*11)
   const back=body?bell(y-.41,.22)*sat(-cos(a)):0
   // Slightly flattened back, a shallow centre trough between the scapulae.
   const fit=body?.009*back*bell(sin(a),.25)+.009*sat(cos(a))*bell(y-.351,.057)*bell(abs(sin(a))-.37,.34):0
   return [(x+w)*sin(a)+e,y,d+(z+w)*cos(a)+fit]
  },cloth?(x,y,z,u,v)=>{
    const a=TAU*u
    const crease=fold(a,y)
    let ao=1+.19*min(0,crease)-.14*bell(v-.013,.032)
    if(body)ao-=.31*bell(y-.365,.124)*pow(abs(sin(a)),8)+.19*bell(y-.531,.021)
    if(sleeve)ao-=.17*bell(y+.206,.094)*sat(-sin(a+phase))
    if(pants)ao-=.23*bell(y+.344,.081)+.13*bell(y-.399,.024)
    return C.clone().multiplyScalar(ao)
   }:c,{pattern,repeat:body?3:1})
 }
 function finish(name,material=null){
  const g=new T.BufferGeometry()
  for(const [key,data,n] of [['position',pos,3],['uv',uv,2],['color',colors,3],['skinWeight',weight,4]])
   g.setAttribute(key,new T.Float32BufferAttribute(data,n))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joint,4));g.setIndex(indices)
  g.computeVertexNormals()
  if(material){
   g.deleteAttribute('skinIndex');g.deleteAttribute('skinWeight')
   const hair=new T.Mesh(g,material);hair.name=name;hair.receiveShadow=true;return hair
  }
  const mesh=new T.SkinnedMesh(g,fabric());mesh.name=name
  mesh.add(rig.hips);mesh.bind(new T.Skeleton(rig.bones))
  mesh.castShadow=mesh.receiveShadow=true
  mesh.boundingSphere=new T.Sphere(V(0,.93,0),1.23)
  mesh.boundingBox=new T.Box3(V(-.96,-.055,-.65),V(.96,2.08,.96))
  return mesh
 }
 return {bone,digit,grid,sphere,cord,loft,finish,height:rig?.h}
}
const looks=[
// garment, trousers, footwear, accent, sleeve, neckline, textile
 [0x8e392c,0x29282e,0x34241f,0xdabc74,'long','crew',1],
 [0x344555,0xbaa484,0x663b26,0xf0e2c7,'rolled','layer',1],
 [0xe8d8ba,0x365471,0xf1e5d0,0x182230,'short','crew',2],
 [0x323234,0x201d25,0x171618,0xe5c388,'long','turtle',1],
 [0x6b8078,0xceb995,0xece5db,0xe0c895,'rolled','shirt',1],
 [0x6e3143,0x252637,0x29222b,0xeec276,'short','crew',1],
 [0x95785b,0x35343b,0x5a3d2a,0xeee2d8,'long','layer',3],
 [0xe6d6bf,0x151c23,0x272125,0xe4ad67,'long','shirt',1],
 [0x2c544a,0x212427,0xc8b69c,0xd2af6a,'long','turtle',1],
 [0x3a3a43,0x475b76,0xf1ede3,0xb7a184,'short','crew',1],
 [0xb27546,0x303741,0x2c211b,0xf4ddc6,'rolled','layer',1],
 [0x5877a2,0x26262c,0xede4da,0xd0c1a8,'long','shirt',3]
]
const skinPalette=[0x9e6449,0xd59a70,0xe2b18d,0x74422f,0xc58460,0xe8ba98,0xbc7e5b,0x905338,0xe1a67c]
const hairPalette=[0x241a17,0x19181a,0x68412d,0x362620,0x201b18,0x3b2d29,0x9c7954,0x191415,0x9c8375,0x533024]
function appearance(i,kind){
 const s=i%12,fem=[0,2,3,5,7,8,10].includes(s)
 let [top,bottom,shoe,trim,sleeve,cut,pattern]=pick(looks,i+Math.floor(i/12)*5)
 const evening=['host','party','dance','dj'].includes(kind)
 const dress=evening&&fem&&[0,3,5,10].includes(s)
 if(dress){
  top=pick([0x681d32,0x282129,0x763945,0x183c46],i+Math.floor(i/12))
  bottom=0x282329;shoe=0x211f21;trim=0xddaf76
  cut=s===3?'turtle':'crew';sleeve=s===5?'short':'long';pattern=1
 }else if(evening&&kind==='dj'){
  top=0x242227;bottom=0x292931;trim=0x867461;sleeve='long';cut='crew';pattern=1
 }
 const skin=pick(skinPalette,i*7+Math.floor(i/4)),hair=pick(hairPalette,i*3+Math.floor(i/3))
 const frame=(fem?.921:1.022)+.078*sin(i*4.733)
 const height=(fem?1.673:1.793)+.072*sin(i*7.14+1)
 return {i,kind,fem,dress,top,bottom,shoe,trim,sleeve,cut,pattern,skin,hair,frame,height,
   hairdo:pick(fem?['bun','bob','waves','tail','lob','pixie']:['crop','curls','side','cap','short'],i+Math.floor(i/3)),
   glasses:i%5===2||i%7===1,beard:!fem&&i%3!==1}
}

export function actorHead(a){return sculpt(model(),a,headdress)}
function headdress(m,a){
 const {cord,sphere}=m
 if(a.kind==='dj'){
  // The operator's enamel festival headdress, from the opening photographs.
  sphere([0,.095,.025],[.108,.069,.113],0xa2191b,18)
  sphere([0,.046,.081],[.13,.011,.085],0x292034,20)
  for(const s of [-1,1]){
   sphere([s*.057,.099,.11],[.055,.057,.040],0xf1a036,18)
   sphere([s*.057,.1,.13],[.049,.049,.033],0x236dbd,16)
   sphere([s*.057,.098,.145],[.033,.035,.027],0x111524,14)
   sphere([s*.047,.113,.168],[.009,.01,.008],0xc0f0ff,10)
   for(let k=0;k<3;k++){
    cord(Array.from({length:13},(_,j)=>[s*(.093+.045*sin(.41*j+k*.52)),.146+.04*k+.023*cos(.4*j)-.006*j,.068+.005*j]),.006,k%2?0xd64623:0x1fa6b9,5)
   }
  }
  cord([[0,.124,.115],[0,.095,.167],[0,.056,.179],[0,.059,.15]],[.025,.022,.009,.003],0xec7632,8)

  const arc=Array.from({length:13},(_,i)=>[.098*cos(i*PI/12),.147*sin(i*PI/12),-.018])
  cord(arc,.013,0x242228)
  for(const s of [-1,1]){
   sphere([s*.095,-.002,-.009],[.023,.051,.043],0x201e21)
   sphere([s*.112,-.002,-.009],[.013,.038,.034],0x696060)
  }
 }
}

// The handle rests along the web of the thumb. This transform supplies
// both the rendered brush and the point used by the wrist constraint.
function brushFrame(x,y,z){
 const a=.493
 return V(x,.022+(y-.022)*cos(a)-(z-.092)*sin(a),.092+(y-.022)*sin(a)+(z-.092)*cos(a))
}
function outfit(m,a){
 const {bone,grid,loft,sphere,cord}=m
 const {frame:f,top,bottom,skin,cut,shoe,sleeve,pattern,trim,fem,kind}=a
 const coat=cut==='layer',buttoned=cut==='shirt'
 const wide=!a.dress&&[0,2,5,6,8].includes(a.i%12)
 const cuff=color(top).multiplyScalar(.76),seam=color(bottom).multiplyScalar(.7)
 bone('Chest')
 const xsec=(y,w,d,z=0)=>[y,w*f,d,z]
 const cloth=coat?color(top).multiplyScalar(1.04):top
 const waist=(fem?.145:.166)+.008*sin(a.i*2.13)
 const rings=[xsec(-.027,.158,.112),xsec(-.022,.196,.129),xsec(-.014,.198,.132),
  xsec(.018,.191,.129),xsec(.049,.181,.12),xsec(.081,.165,.108),xsec(.105,waist+.009,.1),
  xsec(.134,waist,.1),xsec(.168,waist+.004,.102),xsec(.211,.162,.108),xsec(.244,.176,.111,.005),
  xsec(.293,.178,.119,.01),xsec(.337,.185,.124,.011),xsec(.372,.19,.125,.008),
  xsec(.408,.204,.115),xsec(.449,.204,.105),xsec(.478,.201,.095),
  xsec(.500,.181,.088),xsec(.526,.138,.077),xsec(.546,.087,.062),xsec(.546,.044,.051)]
 loft(rings,cloth,40,.0094,pattern)
 if(coat||buttoned){
  grid(6,rings.length-1,(u,v,i,j)=>{
   const [y,w,z,d]=rings[j],gap=coat?.029+.027*v+.012*sin(7*v):.009
   const x=(u*2-1)*gap
   return [x,y,d+z*sqrt(max(.01,1-(x/w)**2))+.008]
  },coat?trim:cuff,{closed:false})
  for(const s of [-1,1]){
   const edge=rings.slice(1,-2).map(([y,w,z,d],j)=>{
    const v=(j+1)/(rings.length-1),x=coat?.029+.027*v+.012*sin(7*v):.008
    return [s*x,y,d+z*sqrt(max(.01,1-(x/w)**2))+.01]
   })
   cord(edge,coat?.007:.0025,cuff)
   for(let j=3;j<17;j+=3)if(s===1)sphere(edge[j],[.0058,.0058,.004],coat?0xba9b77:0xefdfc7,6)
   if(kind!=='artist'&&kind!=='maker')grid(2,3,(u,v,i,j)=>[
    s*([.023,.038,.061,.079][j]+u*[.004,.051,.047,.009][j]),
    [.335,.411,.49,.538][j]+u*.022,[.154,.134,.106,.062][j]-u*.028
   ],color(top).multiplyScalar(1.25),{closed:false,flip:s<0})
  }
 }else{
  loft([[-.024,.186*f,.124],[-.021,.196*f,.13],[-.011,.197*f,.1325],[.001,.194*f,.131]],cuff,20)
 }
 loft([[.487,.078,.069],[.534,.068,.065],[.557,.059,.057],[.592,.047,.051,.004],
  [.622,.048,.054,.009],[.654,.046,.051,.016],[.682,.039,.041,.019]],(x,y,z)=>color(skin).multiplyScalar(1.015-.22*sat(z/.04)*bell(y-.604,.041)-.23*bell(y-.544,.02)-.32*bell(y-.631,.029)),24)
 const neck=cut==='turtle'?.596:.547
 loft([[.512,.105,.085],[.532,.088,.073],[neck,.071,.069],[neck+.004,.056,.055]],cuff,16)
 if(fem&&cut==='crew'){
  cord([[-.082,.53,.04],[-.055,.479,.103],[0,.426,.124],[.055,.479,.103],[.082,.53,.04]],.0019,0xd6ab5a)
  sphere([0,.42,.124],[.007,.011,.003],0xe9c67b)
 }
 if(kind==='artist'||kind==='maker'){
  const denim=kind==='artist'?0x354755:0x68513b
  // Both the bib and the continuous neck strap use the jacket profile,
  // including its shoulder slope. The tips sit under the rivets on the bib.
  const surface=(x,y)=>{
   const j=max(1,rings.findIndex(p=>p[0]>=min(y,rings.at(-1)[0])))
   const A=rings[j-1],B=rings[j],t=sat((y-A[0])/max(.0001,B[0]-A[0]))
   const w=A[1]+(B[1]-A[1])*t,d=A[2]+(B[2]-A[2])*t
   return A[3]+(B[3]-A[3])*t+d*sqrt(max(.034,1-(x/w)**2))
  }
  const bib=(x,y)=>surface(x,y)+.021+.005*bell(x,.05)+.002*sin(57*x+y*6)
  const width=v=>f*(.153-.038*sat((v-.31)/.29))
  grid(32,28,(u,v)=>{
   const x=(u*2-1)*width(v),y=-.038+.446*v
   return [x,y,bib(x,y)]
  },denim,{closed:false,pattern:1})
  const thread=color(denim).lerp(color(0xa59b88),.47)
  for(const s of [-1,1]){
   const strap=(u,v)=>{
    const y=.38+.162*v,x=s*(.083*f-.015*v+(u-.5)*.027)
    return [x,y,surface(x,y)+.014+.013*bell(y-.399,.034)+.002*sin(PI*u)]
   }
   grid(8,21,strap,denim,{closed:false,flip:s<0,pattern:3})
   for(const u of [.09,.91])cord(Array.from({length:22},(_,i)=>strap(u,i/21)),.00076,thread,5)
   grid(6,9,(u,v)=>{
    const [x,y,z]=strap(u,1)
    return [x,y+.011*sin(PI*v),z*(1-v)-.058*v]
   },denim,{closed:false,flip:s<0})
   const [x,y,z]=strap(.5,.093)
   sphere([x,y,z+.002],[.0053,.0053,.003],0xc9a96a,11)
  }
  for(const y of [.172,.4])cord(Array.from({length:27},(_,i)=>{
   const x=(i/13-1)*width((y+.038)/.446)
   return [x,y,bib(x,y)+.001]
  }),.0016,thread,6)
 }
 const skull=bone('Head')
 const head=actorHead(a)
 head.position.set(0,.061*m.height,.017)
 skull.add(head)
 bone('Pelvis')
 loft([[-.094,.027*f,.024],[-.087,.103*f,.062],[-.081,.141*f,.079],[-.067,.173*f,.096],[-.052,.186*f,.105],[-.031,.191*f,.114],[.02,.168*f,.11],[.061,.132*f,.084]],bottom,20,.004,1)
 if(a.dress){
  // Woven panels hang from the pelvis so their hem follows the weight shift.
  const len=kind==='dance'?.367:(a.i%12===0?.622:.434)
  const border=kind==='dance'?.337:.263
  grid(44,12,(u,v)=>{
   const r=TAU*u,s=1-v
   const pleat=(.015*sin(12*r+.33*s)+.007*cos(19*r-2*s))*s
   const flare=(.182*f*(1-s)+border*s)+pleat+.022*sin(s*PI)
   const d=(.128+.11*s+pleat)
   return [flare*sin(r),.066-s*(len+.012*sin(6*r)*s),d*cos(r)+.041*s*s]
  },top,{pattern:1,repeat:2})
  loft([[.037,.184*f,.127],[.047,.19*f,.131],[.058,.185*f,.13],[.067,.18*f,.126]],
    color(top).multiplyScalar(.67),24)
  sphere([.021,.049,.132],[.019,.009,.004],trim)
 }
 for(const s of [-1,1]){
  const k=a.dress?.051:wide?.081:.064
  // A common set of rings around the knee is weighted across both joints.
  bone('Shin '+s)
  const above=[
   [-.033,.064,.077],[-.009,.086,.098],[.025,.094,.112],[.061,.1,.116],[.079,.1,.113],[.116,.096,.108],[.169,.092,.101],
   [.229,.088,.094],[.274,.084,.09],[.309,k+.006,.082],[.351,k,.079],[.374,k+.003,.081],
   [.389,k+.006,.079],[.412,k+.005,.079,.003],[.427,k+.003,.079,.006]
  ].map(([y,x,z,d])=>{
   const taper=a.dress?.27+.53*sat((y-.216)/.096):1
   return [y-.427,x*f**.6*taper,z*taper,d]
  })
  loft([...above,[.018,k+.004,.073,.003],[.044,k,.072],[.067,k+.003,.075],
   [.092,k,.077,-.005],[.133,k,.074,-.007],[.221,k-.006,.069,-.01],[.305,k-.012,.059],
   [.337,k-.015,.055],[.364,k-.008,.063],[.393,k-.009,.056],[.411,k-.011,.053],[.432,.04,.044]
  ],bottom,20,.008,3,.083)
  loft([[.375,k-.004,.062],[.402,k-.006,.061],[.411,k-.009,.058]],seam,14)
  loft([[.387,.042,.044],[.457,.042,.043]],0x443f3c,10)
  bone('Shoe '+s)
  const sole=a.i%3&&!a.dress?0xd3c8b3:0x242022
  loft([[.006,.049,.126,.06],[.012,.056,.138,.064],[.032,.057,.137,.062],[.039,.055,.134,.062]],sole,16)
  loft([[.034,.056,.138,.062],[.056,.055,.134,.061],[.077,.053,.119,.045],[.095,.05,.092,.019],[.113,.047,.072,.006],[.122,.042,.058,-.004]],shoe,16,.0017)
  for(let j=0;j<4;j++){
   const z=.069+j*.017,y=.118-j*.009
   cord([[-.031,y-.01,z],[0,y,z+.004],[.031,y-.01,z]],.0026,sole,4)
  }
  bone('Sleeve '+s)
  const short=sleeve==='short',rolled=sleeve==='rolled'
  const shoulderRows=[[-.055,.015,.015],[-.047,.033,.039],[-.04,.046,.051],
   [-.029,.057,.061],[-.01,.067,.068],[.019,.068,.071],[.064,.066,.066],
   [.106,.059,.061],[.141,.056,.06],[.157,.057,.059],[.164,.056,.058]]
  const size=(fem?.957:1)*f**.48
  const fit=rows=>rows.map(([y,x,z])=>[y,x*size,z*size])
  if(short){
   loft(fit(shoulderRows),top,22,.005,pattern)
   loft(fit([[.149,.058,.06],[.154,.059,.062],[.167,.058,.061],[.17,.048,.049]]),cuff,20)
  }
  bone('Lower sleeve '+s)
  const bare=short||rolled
  const sleeveRows=fit(short?
    [[.138,.047,.049],[.17,.048,.049],[.204,.046,.047],[.242,.043,.045],[.275,.04,.041],[.31,.04,.04]]:
    [...shoulderRows,[.194,.055,.057],[.239,.053,.055],[.267,.053,.054],[.291,.052,.053],[.31,.05,.051]]
   ).map(([y,x,z])=>[y-.31,x,z])
  const forearm=[[.018,.04,.041],[.057,.043,.044],[.097,.042,.043],[.144,.038,.039],[.189,.034,.035],
    [.22,.031,.032],[.252,.028,.026],[.268,.027,.024],[.277,.024,.02]]
  const tone=(x,y,z)=>color(skin).multiplyScalar(.989-.24*bell(y-(rolled?.075:-.14),.023)-.13*bell(y-.258,.019))
  if(rolled){
   loft([...sleeveRows,...fit([[.022,.054,.055],[.067,.05,.051]])],top,22,.006,pattern)
   loft(fit(forearm),tone,18)
   loft(fit([[.018,.055,.056],[.025,.059,.061],[.039,.058,.06],[.05,.055,.057],
    [.054,.06,.06],[.071,.056,.057],[.075,.047,.05]]),cuff,20,.004,pattern)
  }else if(short)loft([...sleeveRows,...fit(forearm)],tone,18)
  else{
   loft([...sleeveRows,...fit([[.021,.051,.052],[.052,.053,.054],[.089,.053,.054],[.127,.05,.051],
    [.156,.046,.046],[.18,.045,.045],[.195,.046,.046],[.209,.043,.044],[.217,.041,.042],[.235,.036,.038]])],
    top,22,.0068,pattern)
   loft(fit([[.208,.042,.044],[.215,.044,.044],[.219,.043,.043],[.247,.037,.037],
    [.249,.038,.038],[.254,.036,.036],[.255,.029,.028]]),cuff,22,.0017,2)
   loft(fit(forearm.slice(-4)),tone,16)
  }
  if(s>0&&a.i%3!==0){
   loft([[.25,.033,.032],[.252,.034,.033],[.268,.032,.03],[.269,.029,.028]],0x312b26,16)
   sphere([-.002,.26,.031],[.015,.015,.005],0xba975c,10)
   sphere([-.002,.26,.034],[.012,.012,.003],0x302c27,9)
  }
  bone('Hand '+s)
  const holding=s===1&&(kind==='party'||kind==='host')
  const brush=kind==='artist'&&s===-1
  const typing=kind==='desk'||kind==='piano'
  const nail=color(skin).lerp(color(0xedbeab),.35)
  sphere([0,0,0],[.027,.024,.03],skin,12)
  if(holding)sphere([.015,0,.041],[.022,.04,.055],skin,10)
  else{
   // The palm is flat at the knuckles and wider on the thumb side.
   const rows=[[-.014,.023,.018],[.004,.027,.022],[.027,.032,.021],[.049,.036,.019],
    [.066,.037,.016],[.073,.034,.013],[.079,.029,.008],[.081,.017,.002]]
   grid(18,rows.length-1,(u,v,i,j)=>{
    const [z,w,h]=rows[j],a=TAU*u
    return [w*sin(a),h*cos(a)+.003*bell(sin(a),.64),z-.006*bell(sin(a)-s,.44)*v]
   },(x,y,z)=>color(skin).multiplyScalar(.989-.15*sat(-y/.017)-.13*bell(z-.068,.01)),{flip:true})
   sphere([-.02*s,-.003,.037],[.018,.017,.029],skin,9)
  }
  for(let k=0;k<4;k++){
   const x=s*(k-1.5)*.018
   const z=[.144,.151,.142,.125][k]
   const y=.027-k*.018
   let path
   if(holding)path=[[.014,y,.061],[.007,y,.096],[-.012,y,.114],[-.036,y,.119],[-.056+.003*k,y,.112]]
   else if(brush){
    // Oppose the thumb and index at the ferrule. The other fingers
    // fold into the palm below the shaft.
    path=k===0?[[x,0,.064],[.022,.023,.086],[.009,.032,.099],[-.005,.026,.104],[-.008,.017,.103]]:
      [[x,0,.064],[x,.004,.096],[x,-.016,.114-.004*k],[x,-.029,.099],[x,-.026,.078]]
   }else if(kind==='maker'&&s>0)path=[[x,0,.064],[x,-.003,.088],[x,-.024,.11],[x,-.051,.113]]
   else if(typing)path=[[x,.001,.062],[x,.003,.079],[x*1.07,.005,z-.042],
     [x*1.099,-.001,z-.027],[x*1.11,-.009,z-.011],[x*1.1,-.018,z-.005]]
   else if(kind==='maker'&&s<0&&k>0)
    path=[[x,0,.059],[x,.001,.082],[x,-.014,.095],[x,-.03,.081],[x,-.026,.066]]
   else if(kind==='party'||kind==='host'||kind==='dance'||kind==='artist'){
    const bend=.014+.006*k
    path=[[x,.001,.061],[x,.001,.079],[x*1.14,-.001,z-.04],[x*1.24,-bend*.45,z-.023],[x*1.34,-bend,z-.016]]
   }else path=[[x,0,.065],[x*1.05,-.001,.094],[x*1.13,-.007,z-.018],[x*1.14,-.016,z]]
   const buildFinger=()=>{
    const taper=path.map((_,j)=>(.0101-.0034*j/(path.length-1))*(k===3?.906:1))
    const pad=path.at(-1)
    cord(path,taper,(x,y,z,u,v)=>color(skin).multiplyScalar(.97-.13*bell(v-.14,.19)-.09*bell(v-.682,.1)),8)
    sphere(pad,[.0067,.0068,.0069],skin,7)
    if(!brush&&!holding&&!(kind==='maker'&&s>0))
     sphere([pad[0],pad[1]+.005,pad[2]+.0008],[.0048,.0027,.0058],nail,6)
   }
   m.digit(k,path,buildFinger)
  }
  const thumb=brush?[[.018,0,.021],[.034,.009,.047],[.026,.017,.071],[.009,.017,.09]]:
   holding?[[0,.011,.022],[-.023,.022,.026],[-.051,.027,.032],[-.069,.025,.051]]:
   [[-s*.018,0,.021],[-s*.039,.008,.042],[-s*.05,.019,.071],[-s*.047,.027,.082]]
  m.digit(4,thumb,()=>{
   cord(thumb,[.017,.014,.012,.009],skin,9)
   sphere(thumb.at(-1),[.009,.009,.0095],skin,10)
  })
  if(holding||brush)bone('Grip '+s)
  if(holding){
   // A paper highball and rolled rim, upright in the palm.
   const cup=rows=>rows.map(([y,r])=>[y,r,r,.074,-.034])
   loft(cup([[-.045,.001],[-.045,.032],[-.04,.033],[.086,.041]]),a.i%2?0xb34f3e:0xeee2ce,14)
   loft(cup([[.082,.041],[.089,.043],[.092,.041],[.092,.038],[.077,.037]]),0xfff0d6,14)
   sphere([-.034,.078,.074],[.038,.002,.038],0x8b4d2c,12)
  }
  if(brush){
   const handle=(points,r,c,n)=>cord(points.map(p=>brushFrame(...p).toArray()),r,c,n)
   handle([[0,.058,-.062],[0,.022,.082],[0,.008,.153]],[.003,.0053,.0049],0x815329,9)
   handle([[0,.01,.144],[0,.006,.174]],.0066,0xa6a193)
   handle([[0,.006,.172],[0,.004,.192]],[.007,.002],0x954532)
  }
 }
}

function poseCast(r,a,t){
 const {kind,i}=a
 const dance=kind==='dance',piano=kind==='piano',seated=piano||kind==='desk',dj=kind==='dj'
 const maker=kind==='maker',easel=kind==='artist',talking=kind==='party'||kind==='host'
 const phase=i*2.39996,beat=TAU*1.84*t+phase, sway=sin(t*1.69+phase),breath=sin(2.33*t+phase)
 const turn=cos(1.094*t+phase)
 const hipY=seated?.568:.931*r.h
 const bounce=dance?(.032+.011*(i%3))*(1+cos(beat))*.5:0
 // The shoulders settle as weight transfers. A shift takes longer than
 // a glance or a breath, and a listener holds a glance between turns.
 const balance=Math.tanh(1.8*sin(.592*t+phase))
 const glance=Math.tanh(4.1*sin(.84*t+phase+.9))
 const listening=sat((.07+cos(1.1*t+phase)) * 3)
 const rock=dance?(.073+.015*(i%3))*sin(beat*.5):seated?.019*balance+.005*sway:.027*balance+.006*sway
 const hip=V(rock,hipY-bounce,seated?-.024:0)
 const pelvis=new T.Quaternion().setFromEuler(new T.Euler(
  seated?-.05:.017*breath,dance?.137*sin(beat*.5):.031*sway,dance?.075*cos(beat*.5):-.026*balance))
 const focus=.5+.5*Math.tanh(4.1*sin(t*.857+phase))
 const lean=seated?(a.desktop?.097:.155)+.037*focus+.016*balance+.009*breath:
  dj||maker?.208+.034*breath:dance?.072+.048*sin(beat):easel?.066+.022*breath:.029+.023*listening+.009*breath
 const twist=dance?.3*sin(beat*.5+.61):talking?.123*glance+.039*turn:seated?.048*balance+(a.desktop?-.054:0):.047*turn
 const strokeX=-.099+.073*sin(1.162*t+phase)+.019*sin(t*4.8)
 const strokeY=1.336+.105*sin(t*1.493+phase)+.032*cos(4.51*t)
 const nod=sin(t*5.24+phase)*listening
 const headYaw=seated?.052*glance+.037*turn:dance?.233*cos(beat*.5):
  easel?strokeX*1.74:talking?.246*glance+.036*turn:.16*turn
 const pitch=seated?(a.desktop?.082:.163)+.143*focus+.017*breath:
  maker||dj?.272+.116*turn:easel?.157+(1.346-strokeY)*1.06:
  dance?.054*cos(beat):-.041+.077*nod+.025*breath
 const roll=dance?-.128*sin(beat*.5-.19):-.033*balance-.012*breath
 const point=torsoPose(r,hip,pelvis,lean,twist,roll,pitch,headYaw,-.049*balance-.02*sway,breath)
 for(const m of r.limbs){
  const {s,fingers}=m
  const lift=dance?.064*max(0,-s*sin(beat*.5))**3:0
  const step=seated?.343+s*.057*sin(phase):.065*s*cos(phase)
  const x=s*(seated?.142:dance?(a.dress?.168:.211):.128+.027*cos(phase))
  plant(r,m,x,step,s*(.119+.093*sin(phase)),lift)
  let wrist,rot=[0,0,0]
  if(seated){
   // The two fixed monitors have a nearer, offset key bed. Use its own
   // reach instead of pushing either hand into the laptop screen plane.
   const dx=(piano?.072:.018)*sin(3.14*t+phase+s)
   const stroke=.5+.5*sin((piano?9:7)*t+phase+2*s)
   const x=(a.desktop?-.104:0)+s*(piano?.198:.13)+dx
   const keyTop=piano?.77:a.desktop?.773:.7695
   const z=(piano?.301:a.desktop?.296:.38)+.008*turn
   // The resident root sits 12 mm above the world datums. Account
   // for it before placing the fingertip pad on the key downstroke.
   wrist=V(x,keyTop-.012+(piano?.036:.035)-.002*stroke,z)
   rot=[.036,-(piano?.406:a.desktop?.554:.402)*s-(a.desktop?.11:0),0]
   for(const [k,[base,mid,tip]] of fingers.entries()){
    const pulse=.5+.5*cos(t*(piano?11.36:8.1)+k*1.671+phase+s*2)
    const tap=pulse**4*(piano?1:.65+.35*focus)
    const thumb=k===4
    base.rotation.x=thumb?.044*turn:-.077+.104*tap
    mid.rotation.x=thumb?.017*turn:-.061+.116*tap
    tip.rotation.x=thumb?.027*turn:-.026+.047*tap
   }
  }else if(easel&&s<0){
   // Constrain the bristle tip to the painting plane while the artist
   // rolls the handle. Rotate around the pinch rather than the wrist.
   rot=[-.666+.104*sin(2.17*t),.16+.19*cos(1.473*t),.37+.12*sin(t*1.3)]
   const brushTip=brushFrame(0,.004,.192).applyEuler(new T.Euler(...rot))
   wrist=V(strokeX,strokeY,.482).sub(brushTip)
  }else if(maker&&s>0){
   wrist=V(.16,.80,.19)
   rot=[1.35,.08,.83]
  }else if(maker){
   // Local plane of the tilted touch screen on the printer bench.
   const select=Math.tanh(1.7*sin(t*1.674+phase))
   const depth=.443+.028*cos(t*2.3)
   const tap=(.5+.5*cos(6.143*t+phase))**3
   const target=V(-.098+.062*select,1.054+.298*(depth-.443)+.021*(1-tap),depth)
   rot=[.296,-.017+.069*turn,-.163]
   wrist=target.sub(V(.0308,-.016,.144).applyEuler(new T.Euler(...rot)))
  }else if(dj){
   const change=sin(2.27*t+s+phase)
   wrist=V(s*(.188+.112*change),1.102+.008*sin(t*7+s)+.018*max(0,change),.315+.038*sin(3*t+s))
   rot=[.156,-s*.14,.107*change]
  }else if(talking&&s>0){
   wrist=point(.156,.25+.035*breath,.284)
  }else if(talking){
   const gesture=(.5+.5*sin(2.16*t+phase))**2*(1-.73*listening)
   wrist=point(-.237-.069*gesture,.018+.321*gesture,.167+.034*sway+.136*gesture)
   rot=[1.12-1.49*gesture,.19+.16*gesture,-1.09-.68*gesture]
  }else if(dance){
   const rise=(.5+.5*sin(beat*.25+s*1.53))**2*(i%3===0?1.23:i%3===1?.71:.51)
   wrist=point(s*(.291+.111*cos(beat*.5+s)+.054*sin(beat*.25+phase)),.246+.459*rise+.055*sin(beat+s),.247+.092*sin(beat*.5+s))
   rot=[-.17-1.06*rise,s*.21,-s*.81]
  }else{
   wrist=point(.265,-.047,.082+.028*sway)
   rot=[1.293,.15,s*1.1]
  }
  // Relax the knuckles in a staggered wave. Contact fingers remain
  // locked to the brush, glass, touch surface and keys.
  if(!seated&&!maker&&!(easel&&s<0)&&!(talking&&s>0)){
   for(const [k,[base,mid,tip]] of fingers.entries()){
    const amount=(.5+.5*sin(1.557*t+phase+k*.187+s))*(dance?.133:.086)
    base.rotation.x=amount*.61;mid.rotation.x=amount;tip.rotation.x=amount*.44
   }
  }
  const fixed=seated||maker&&s<0||easel&&s<0||talking&&s>0||dj
  const pole=easel&&s<0?V(.19*s,-1,.117):V(.48*s,-1,-.43)
  reach(r,m,wrist,rot,pole,seated,fixed,breath+.56*s*turn)
 }
}

export function person({style=0,kind='party',desktop=false}={}){
 const a=appearance(Math.abs(Math.trunc(style)),kind)
 a.desktop=desktop
 const rig=armature(a),m=model(rig)
 outfit(m,a)
 const root=new T.Group();root.name='Atelier · '+kind+' '+style
 root.add(m.finish('Wardrobe '+style))
 const pose=t=>{poseCast(rig,a,t);rig.skull.children[0].perform(t)}
 pose(0)
 return {root,pose}
}

// Interactive players use the same wardrobe patterns, skin weights and motion
// library. Expose their controllers without retaining any tour actor state.
export function playableRig(style,features={}){
 const look={...appearance(style,'player'),...features}
 const rig=armature(look),pattern=model(rig)
 outfit(pattern,look)
 const body=pattern.finish('Player wardrobe '+style)
 const activity=kind=>({...look,kind})
 const gestures={dance:activity('dance'),print:activity('maker'),play:activity('piano'),
                 paint:activity('artist'),work:activity('desk'),mix:activity('dj'),tune:activity('maker')}
 return {body,rig,look,brushFrame,gesture:(kind,t)=>poseCast(rig,gestures[kind],t)}
}
