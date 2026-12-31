// Character fittings, modelled in millimetres and baked to glTF metres.
// +Z forward, +Y up. A single indexed draw per finish keeps the details cheap.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const {sin,cos,PI,pow,abs,sqrt,exp,atan2,sign}=Math
const tau=2*PI
const V=(...p)=>new T.Vector3(...p)
const rgb=c=>new T.Color(c)
const sat=x=>Math.min(1,Math.max(0,x))
const bell=(x,w)=>exp(-(x*x)/(w*w))
const skinOf=kind=>kind==='jacket'?0xd9a378:0xcd8c67
const finishes={
 skin:[.61,0], strand:[.46,0], frame:[.33,.23], eyes:[.32,0],
 steel:[.4,.56], grip:[.69,.05], lens:[.14,.06,.085]
}
function workshop(label){
 const parts=new Map()
 function add(g,c,m='skin'){
  g.deleteAttribute('uv')
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  if(!g.attributes.normal)g.computeVertexNormals()
  if(!g.attributes.color){
   const v=new Float32Array(3*g.attributes.position.count)
   const col=rgb(c)
   for(let i=0;i<v.length;i+=3) col.toArray(v,i)
   g.setAttribute('color',new T.BufferAttribute(v,3))
  }
  if(!parts.has(m))parts.set(m,[])
  parts.get(m).push(g)
 }
 function oval(p,size,c,m,rot=[0,0,0],n=14){
  const g=new T.SphereGeometry(1,n,Math.max(6,Math.floor(n*.61)))
  g.scale(...size).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot))).translate(...p)
  add(g,c,m)
 }
 // Sweep a tapered round section along a centripetal spline.
 function line(points,r,c,m='skin',sides=7,steps=0){
  const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)))
  const n=steps||Math.max(4,Math.round(points.length*1.65))
  const frames=curve.computeFrenetFrames(n,false)
  const pts=curve.getSpacedPoints(n)
  grid(sides,n,(u,v,i,j)=>{
   const t=Array.isArray(r)?r[0]+(r[1]-r[0])*v:r
   const q=pts[j].clone().addScaledVector(frames.normals[j],t*cos(u*tau)).addScaledVector(frames.binormals[j],t*sin(u*tau))
   return q.toArray()
  },c,m,true)
 }
 function grid(nx,ny,fn,c,m,loop=false,invert=false){
  const verts=[],colors=[],faces=[]
  const stride=loop?nx:nx+1
  for(let j=0;j<=ny;j++)for(let i=0;i<stride;i++){
   const p=fn(i/nx,j/ny,i,j)
   verts.push(...p)
   if(typeof c==='function')colors.push(...c(...p,i/nx,j/ny).toArray())
   if(j>0 && (loop||i<nx)){
    const a=(j-1)*stride+i,b=(j-1)*stride+(i+1)%stride
    if(invert)faces.push(a,a+stride,b,b,a+stride,b+stride)
    else faces.push(a,b,a+stride,b,b+stride,a+stride)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  if(colors.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(faces)
  add(g,c,m)
 }
 function finish(){
  const root=new T.Group()
  root.name=label
  for(const [m,geos] of parts){
   const [roughness,metalness,opacity=1]=finishes[m]
   const mat=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide})
   mat.name=label+' / '+m
   const geometry=mergeGeometries(geos,false)
   geometry.scale(.001,.001,.001)
   const part=new T.Mesh(geometry,mat)
   part.name=label+' / '+m
   part.castShadow=m!=='lens';part.receiveShadow=true
   root.add(part)
   geos.forEach(g=>g.dispose())
  }
  return root
 }
 return {add,oval,line,grid,finish}
}

// Sections through chin, gonion, cheek, temples and crown. Z values in these
// sections are the face and occiput, prior to the nose, orbit and cheek relief.
const sections=[
 [-113,2,67,61],[-110,23,77,43],[-103,38,85,16],[-93,51,85,-5],[-80,60,83,-40],
 [-67,64,86,-68],[-57,67,87,-81],[-43,70,86,-92],[-29,73,87,-99],[-17,75,88,-102],
 [-5,75,88,-105],[8,74,90,-106],[23,73,94,-105],[41,74,94,-102],
 [60,73,89,-94],[78,67,78,-83],[96,54,61,-68],[109,39,41,-53],[117,19,21,-30],[120,.5,-3,-6]
]
function section(y){
 let i=1
 while(i<sections.length-1&&sections[i][0]<y)i++
 const a=sections[i-1],b=sections[i],t=sat((y-a[0])/(b[0]-a[0]))
 return [1,2,3].map(k=>a[k]+(b[k]-a[k])*t)
}
export function head(kind){
 const long=kind==='jacket', skin=skinOf(kind), scalp=long?0x35261f:0x221b19
 const {grid,oval,line,finish}=workshop(long?'Jacket · parted hair':'Plaid · curls')
 const width=y=>long?1.015:1-.061*bell(y+42,54)
 function face(x,y){
  const [w,f,b]=section(y)
  const h=abs(x)
  const c=sqrt(Math.max(0,1-(x/(w*width(y)))**2))
  const plane=b*.5+f*.5+(f-b)*.5*pow(c,.64)
  let relief=-5.7*bell(h-31,19)*bell(y-3,11)
  relief+=3.4*bell(h-31,25)*bell(y-20,7)+5.4*bell(h-42,24)*bell(y+17,14)
  relief+=(long?11:14)*bell(h,8.8)*bell(y+8,26)+(long?17:21)*bell(h,10)*bell(y+25,8.7)
  relief+=8*bell(h-11,6.1)*bell(y+29,5.5)
  relief+=2*bell(h-3.6,2.8)*bell(y+41,6)+2.65*bell(h,23)*bell(y+55,10)
  relief-=2.2*bell(h-21,3.7)*bell(y+56,5)+1.8*bell(h,17)*bell(y+71,4)
  relief+=1.95*bell(h,22)*bell(y+91,10)
  return plane+relief*sat(c*3)
 }
 function tone(x,y,z){
  const a=abs(x),col=rgb(skin)
  if(z<2)return col.multiplyScalar(.98)
  col.lerp(rgb(0x9d4935),.24*bell(a-28,23)*bell(y,13))
  col.lerp(rgb(0xcd5f52),.17*bell(a-44,18)*bell(y+24,20)+.21*bell(a,15)*bell(y+28,7))
  if(!long){
   const beard=1-sat((y+80-.56*a)/19)
   col.lerp(rgb(0x352520),sat((z-2)/54)*(.49*beard+.35*bell(y+91,19)*bell(x,27)))
  }
  return col
 }
 grid(100,89,(u,v)=>{
  const angle=u*tau,y=-113+233*v,[w,f,b]=section(y)
  const x=w*width(y)*sin(angle)
  return [x,y,cos(angle)>=0?face(x,y):(f+b)/2+cos(angle)*(f-b)/2]
 },tone,'skin',true)
 for(const s of [-1,1]){
  // Outer ear and helix, antihelix and concha.
  oval([74*s,-10,-4],[10.5,27,15],skin,'skin',[.19,.1*s,-s*.116])
  oval([82*s,-7,-1],[3.05,16,9.6],long?0xba7b58:0xad6546,'skin',[.12,0,0])
  line([[81*s,-25,0],[85*s,-13,-8],[85*s,7,-9],[82*s,13,3],[80*s,5,9]],2.4,skin)
  line([[84*s,-15,-3],[85*s,-2,-4],[83*s,5,3]],[2.7,1.15],skin)
  oval([81*s,-14,7],[3.1,7,5],skin)
  // The alae and front edge of the nostrils meet the sculpted bridge.
  oval([10*s,-29.8,face(10,-29.8)-2.5],[6.4,4.8,4.9],skin)
  oval([8.4*s,-32.5,face(8.4,-32.5)+2.6],[3.7,1.48,2.8],0x6c3727,'skin',[.39,0,.2*s])
  const cx=s*31.2
  function eyelid(t,v){
   const x=cx+14.4*t,y=2.6+s*t*1.34+v*(1-t*t)*(v>=0?5.65:4.25)
   return [x,y,face(x,y)+.25+(1-t*t)*(2.9-.9*v*v)]
  }
  grid(22,9,(u,v)=>eyelid(2*u-1,2*v-1),0xc1b098,'eyes')
  const iz=eyelid(0,0)[2]
  oval([cx,2.95,iz+.16],[5.3,4.73,1.37],0x34251d,'eyes')
  oval([cx,3.03,iz+1.13],[2.57,2.82,.63],0x100e0f,'eyes')
  oval([cx-1.65,4.4,iz+1.74],[.82,.82,.38],0xeff2eb,'eyes',[],8)
  line([-1,-.5,0,.5,1].map(t=>eyelid(t,1)),[1.13,.81],0x462c20)
  line([-1,-.5,0,.5,1].map(t=>eyelid(t,-1)),.61,long?0xba7757:0xa5644c)
  const brow=t=>{
    let x=s*(12+41*t),y=21.8+4.9*sin(t*2.98)-1.86*t
    return [x,y,face(x,y)+1.65]
  }
  line([0,.25,.54,.79,1].map(brow),[long?2.57:3.08,.96],scalp,'strand')
  // Spectacle hoops bow around the temples. The lower rail is slimmer.
  const ring=t=>{
   const x=s*(33.8+28.8*sign(cos(t))*pow(abs(cos(t)),.55))
   const y=2.8+17*sign(sin(t))*pow(abs(sin(t)),.56)+.017*abs(x)
   return [x,y,105-11*(x/64)**2+.061*y]
  }
  for(const [k,r] of [[0,2.08],[PI,1.51]]){
   line(Array.from({length:15},(_,i)=>ring(k+i*PI/14)),r,0x282420,'frame',7,18)
  }
  grid(36,2,(u,v)=>{
   const p=ring(u*tau),x=cx+(p[0]-cx)*v
   return [x,3+(p[1]-3)*v,105-11*(x/64)**2+.061*p[1]]
  },0x99b7c8,'lens',true,s>0)
  line([[60*s,10,95],[67*s,11,89],[74*s,10,55],[77*s,8,1],[77*s,-2,-13]],2.19,0x282420,'frame')
  oval([65*s,10.6,93.9],[1.37,1.26,1.56],0xa7957e,'frame')
 }
 line([[-7,6,105],[-4,9,107],[0,9.9,107],[4,9,107],[7,6,105]],1.6,0x282420,'frame')
 const mw=long?21.5:24
 const mouth=t=>-55.8+(long?.8:4.22)*t*t
 for(const s of [-1,1]){
  grid(31,6,(u,v)=>{
   const t=2*u-1,x=mw*t
   const h=s>0?4.4+1.75*bell(abs(t)-.26,.19):6.6
   const y=mouth(t)+s*(.13+v*h*(1-t*t))
   return [x,y,face(x,y)+(.35+2.4*sin(PI*v*.8+.46))*(1-t*t)]
  },s>0?(long?0xb46c5a:0x9c5044):(long?0xc78069:0xb16b5b),'skin',false,s<0)
 }
 line(Array.from({length:11},(_,i)=>{
  const t=i/5-1,x=mw*t,y=mouth(t)
  return [x,y,face(x,y)+2.1*(1-t*t)]
 }),.82,0x633328)
 if(!long){
  for(const s of [-1,1]){
   const bars=[[1,-43],[6,-43.6],[14,-45],[21,-49.4],[25,-53]]
   line(bars.map(([x,y])=>[s*x,y,face(x,y)+.39]),[3.63,1.4],0x482f27,'strand')
   for(let k=0;k<10;k++){
    const a=(k-5)*.45
    line(bars.map(([x,y])=>[s*(x+a*.2),y+a,face(x,y+a)+2.77]),[.72,.32],k%3?0x30221c:0x50372b,'strand',4,8)
   }
  }
 }
 // The cap follows a shaped hairline. Loose locks layer over the side panels.
 function hair(angle,t,extra=0){
  const a=atan2(sin(angle),cos(angle)),k=abs(a)
  const edge=long?(.957+.87*sat(k/1.43)+.64*sat((k-1.29)/1.7)):(.959+.119*sin(k*6)*sat(1-k/1.36)+.79*sat((k-.45)/1.02)+.55*sat((k-1.43)/1.48)-.32*bell(k-1.59,.253))
  const h=t*edge
  const bend=long?1.6*sin(15*a+3*h):4*sin(16*a+9*h)+2.4*cos(26*h-11*a)
  const r=extra+(long?bend:Math.max(-3.1,bend))
  const xx=(87+r+(long?0:2.6))*sin(h)*sin(a)
  const yy=2+(131+r)*cos(h)
  const yd=Math.max(-110,Math.min(119,yy-4))
  const [widthAt]=section(yd)
  const zz=cos(a)>0?Math.max(-5+(117+r)*sin(h)*cos(a),face(widthAt*width(yd)*sin(a),yd)+6+r*.46): -5+(117+r)*sin(h)*cos(a)
  return [xx, yy, zz]
 }
 grid(70,33,(u,v)=>hair(tau*u,v),(x,y,z)=>rgb(scalp).multiplyScalar(1+.117*sin(x*.65+z*.72+y*.24)),'strand',true,true)
 if(long){
  for(const s of [-1,1]){
   function panel(f,t,extra=0){
    const a=1.134+f*2.03
    const r=sin(t*PI*.724+.79)
    const x=s*((84+extra)*sin(a)*(.95+.114*r)+2.9*sin(3*t+f*15)+9*t**4)
    const z=-8+(116+extra)*cos(a)*(.92+.12*r)-11*t+6*sin(f*10+t*5)
    const y=65-t*(195+5*sin(a*4.6)+5*cos(a*7.5)+sin(a*19)*2.7)-7*t**4*cos(f*17)
    const u=sat(t/.366)
    const sweep=hair(a*s,.27+u*.494/(.78+f*.36),extra-1.73*(1-u))
    return [sweep[0]*(1-u)+x*u,sweep[1]*(1-u)+y*u,sweep[2]*(1-u)+z*u]
   }
   grid(31,20,panelAt,(x,y,z)=>rgb(scalp).multiplyScalar(.85+.32*sin(z*.33+x*.082)),'strand',false,s>0)
   function panelAt(u,v){return panel(u,v)}
   for(let i=0;i<25;i++){
    const f=(i+.26)/25
    line(Array.from({length:8},(_,k)=>panel(f,k/7,1.5+1.3*sin(i*21))),[3.58+i%3*.84,.44],[0x35261f,0x453023,0x291f1c,0x3b291f][i%4],'strand',6,12)
   }
   for(let i=0;i<17;i++){
    const f=i/16
    const p=[[-3+s*(1+f*9),79+f*48,89-71*f],
             [s*(17+f*16),76+41*f,84-46*f],
             [s*(43+f*16),54+40*f,80-47*f],
             [s*(68+f*13),31+26*f,54-48*f],
             [s*(78+f*11),12,28-38*f],
             [s*(87+f*5),-42+23*f,5-33*f],
             [s*(91+4*sin(i)), -94-26*f,13-37*f]]
    line(p,[5.1,.53],[0x442e20,0x37271f,0x35241e,0x523726][i%4],'strand',6,15)
   }
  }
 } else {
  // Small swept arcs vary direction across the crown and temples.
  for(let i=0;i<101;i++){
   const theta=i*2.39996322,t=.08+.89*sqrt(i/101)
   const p=[]
   for(let j=0;j<=5;j++){
    const phi=j*.784+i*.23
    p.push(hair(theta+.109*sin(phi)/(.42+t),t+.063*cos(phi),3.1+2.8*sin(2*phi+i)))
   }
   line(p,[4.8,1.36],[0x231d1b,0x33241d,0x201918,0x30231e][i%4],'strand',5,7)
  }
 }
 return finish()
}

export function weapon(kind){
 const light=kind==='jacket',skin=skinOf(kind)
 const {grid,line,oval,finish}=workshop(light?'Ivory trainer':'Graphite trainer')
 // A flattened, faceted blade with a broad blunt end and a short ricasso.
 const outline=[[-1,0],[-.72,-.72],[0,-1],[.72,-.72],[1,0],[.72,.72],[0,1],[-.72,.72]]
 const stations=[[118,20,5],[149,19.6,5],[223,18.3,4.75],[875,13,3.8],[993,10.5,3.5],[1006,7.7,3],[1010,.45,.4]]
 for(let i=0;i<outline.length;i++){
  const c=light?[0xe2e2da,0xbdbdb5,0xd8d9ce,0xe7e8df]:[0x444444,0x282728,0x343538,0x494847]
  grid(1,stations.length-1,(u,v,x,y)=>{
   const pt=outline[(i+x)%8],[z,w,d]=stations[y]
   return [pt[0]*w,pt[1]*d,z]
  },c[i%4],'steel')
 }
 const turned=(profile,color,m='grip',n=18)=>{
  grid(n,profile.length-1,(u,v,i,j)=>{
   const [z,r]=profile[j]
   return [r*cos(tau*u),r*sin(tau*u),z]
  },color,m,true)
 }
 turned([[-169,.1],[-167,13],[-162,17],[-151,18],[-143,16],[-126,12],[-116,13],[102,14],[108,18],[119,18],[126,13],[127,.2]],0x202020)
 for(const z of [-156,-146,-120,99,124]){
  const r=z<-132?17:z>95?15:13
  turned([[z-2,r],[z-1,r+1.4],[z+1,r+1.4],[z+2,r]],light?0x625847:0x413d38,'steel')
 }
 const gripPoints=Array.from({length:131},(_,i)=>{
  const a=i*tau/8,r=13.1+i*.009
  return [r*cos(a),r*sin(a),-116+i*1.64]
 })
 line(gripPoints,1.31,0x393838,'grip',5,156)
 const guard=[[-108,0,119],[-97,0,116],[-52,0,113],[-21,0,114],[0,0,115],[21,0,114],[52,0,113],[97,0,116],[108,0,119]]
 line(guard,6.6,0x262422,'steel',10,20)
 for(const s of [-1,1]){
  oval([s*106,0,118],[7.2,8.1,9.3],0x312f2d,'steel')
  oval([0,s*14,115],[16.5,5.6,14.6],0x262422,'steel')
  oval([0,s*18,115],[4.3,2.65,4.3],0x6e6452,'steel')
 }
 return finish()
}

// The blade direction is local Z, the knuckles are toward +Y. The right
// and left palms face opposite ways. Each can roll independently on the grip.
export function handSocket(side){
 return new T.Vector3(-side*.032,-.056,-.034)
}
export function hand(kind,side,articulate=false){
 const skin=skinOf(kind), light=kind==='jacket'
 const sign=-side, p=(x,y,z)=>[sign*x,y,z]
 const palm=workshop('Palm')
 const fingers=articulate?workshop('Fingers'):palm
 const driver=articulate?workshop('Thumb'):palm
 const {oval}=palm
 // Blend from the heel of the hand into the wrist, keeping the metacarpals
 // on the outside of the cylindrical hilt and a diagonal across the palm.
 const heel=handSocket(side).multiplyScalar(1000)
 const rings=[
   [heel.x*sign,heel.y-8,heel.z-4,19,20],
   [heel.x*sign,heel.y,heel.z,26,28],
   [32,-45,-27,25,31],[31,-33,-19,23,36],[29,-20,-10,20,41],
   [27,-6,-3,18,44],[26,6,1,17,41],[24,14,3,11,37],[23,18,4,4,24]
 ]
 palm.grid(24,rings.length-1,(u,v,i,j)=>{
  const [x,y,z,r,w]=rings[j],a=u*tau, t=sin(a)*w
  return p(x+r*cos(a),y-.39*t,z+.91*t)
 },skin,'skin',true,sign>0)
 oval(p(26,-.5,-3),[17.5,27,43],skin,'skin',[.018,sign*.032,.034*sign],19)
 oval(p(28,-15,-14),[20,24,28],skin,'skin',[.3,0,0],14)
 oval(p(17,-18,17),[19,17,26],skin,'skin',[.17,sign*.29,0],14)
 for(let j=0;j<4;j++){
  const t=31-j*20,r=[10.26,10.45,9.91,8.91][j],reach=j===3?3:0
  const arc=[p(27,12,t-1),p(19,22,t),p(2,25-reach,t),p(-14,20-reach,t-3),p(-23,9,t-1),p(-23,-6+reach,t-3),p(-15,-15+reach,t-3)]
  fingers.line(arc,[r,r*.84],skin,'skin',9,14)
  fingers.oval(arc[0],[r*1.19,r*1.14,r],skin)
  fingers.oval(arc[6],[r*.87,r*.87,r*.91],skin)
  fingers.oval(p(-18,-20+reach,t-3),[5.83,2.08,5.49],light?0xe8b494:0xda9b81,'skin',[0,0,-sign*.44],9)
 }
 const thumb=[p(27,-10,7),p(19,-21,20),p(3,-27,24),p(-12,-26,21),p(-23,-20,14),p(-28,-13,8)]
 driver.line(thumb,[13.8,10.31],skin,'skin',10,14)
 driver.oval(thumb[5],[10.7,11,10.9],skin)
 driver.oval(p(-35,-17,11),[2.9,7.2,6.17],light?0xe9b497:0xe1a382,'skin',[.52,.12*sign,.42*sign],10)
 return {palm:palm.finish(),digits:articulate?fingers.finish():null,thumb:articulate?driver.finish():null}
}
