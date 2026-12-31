// Direct-drive head and crossed stages. Dimensions below are millimetres,
// measured in the printer frame (+Y up, intake toward -X). Only this small
// adapter changes units and maps to the fabrication tools' Z-up convention.
import * as T from 'three'
import {tools} from './decor.js'
const {sin,cos,PI}=Math,tau=PI*2
const ink=0x101318,seal=0x252a30,caseGrey=0x474d54,alloy=0xacb2b6,tin=0x7d858c,ivory=0xe5e2d8
const brass=0xd99847,copper=0xbb6d39,amber=0xf09338
const satin='satin',metal='metal',ax=[0,PI/2,0],az=[PI/2,0,0]
const position=([x,y,z])=>[.001*x,-.001*z,.001*y]
function parts(parent){
 const kit=tools(parent)
 function block(p,dim,c,m=satin,r=0){kit.box(position(p),position(dim).map(Math.abs),c,m,r*.001)}
 function disc(p,r,h,c,m=satin,rot=ax,n=24){kit.cylinder(position(p),r*.001,h*.001,c,m,n,rot)}
 function ring(p,r,w,c,m=metal,rot=ax){
  kit.add(new T.TorusGeometry(.001*r,.001*w,6,48),c,m,position(p),rot)
 }
 function wire(path,r,c,m=satin,steps=16){kit.cord(path.map(position),r*.001,c,m,steps)}
 function screw(x,y,z,r=1.25){
  disc([x,y,z],1.18*r,.32,ink,satin,ax,16)
  disc([x-.18,y,z],r,.36,tin,metal,ax,16)
  disc([x-.368,y,z],.54*r,.03,ink,satin,ax,6)
 }
 return {...kit,block,disc,ring,wire,screw}
}

function supports(root,slider){
 const rail=parts(root),gantry=parts(slider)
 for(const s of [-1,1]){
  // The X linear guides bolt to two end plates inside the enclosure.
  rail.block([1,68,s*163],[299,19,7],caseGrey,satin,1.3)
  rail.block([1,70,s*158],[280,10,5],tin,metal)
  rail.block([1,70,s*155.4],[276,2.7,.5],ink)
  rail.block([1,60,s*153],[260,6,3],seal)
  for(const x of [-139,141]){
   rail.block([x,68,s*154],[19,30,24],seal,satin,2)
   rail.disc([x,63,s*151],7.75,8,ink,satin,[])
   rail.disc([x,58.7,s*151],8.6,1,alloy,metal,[])
   rail.disc([x,57.7,s*151],3.2,1,tin,metal,[],6)
   for(const y of [60,76])rail.screw(x-9.6,y,s*156,1.7)
  }
  for(const x of [-144,-76,0,76,144]){
   rail.block([x,81,s*163],[9,12,7],caseGrey)
   rail.disc([x,70,s*155],1.37,1,ink,satin,az,8)
  }
  for(const offset of [-5,5])rail.block([1,63,151*s+offset],[279,5,1.3],ink)
  // End carriages capture both chrome rods and the toothed return belt.
  gantry.block([15,65,s*144],[36,29,15],seal,satin,2)
  gantry.block([15,68,s*151],[40,15,9],caseGrey,satin,1)
  gantry.block([15,60,s*136],[25,11,2],tin,metal)
  for(const y of [57,73])gantry.screw(-3.1,y,s*144,1.68)
  gantry.disc([28,72,s*140],5.4,7,ink,satin,[])
  gantry.disc([28,76,s*140],6.2,1.3,tin,metal,[])
  gantry.disc([28,77,s*140],2.1,1,seal,satin,[],6)
 }
 for(const y of [57,72]){
  gantry.disc([15,y,0],3,286,alloy,metal,az,24)
  for(const s of [-1,1])gantry.disc([15,y,s*135.5],4.2,4.5,caseGrey,satin,az)
 }
 for(const x of [23,33])gantry.block([x,72,0],[1.5,5.5,281],ink)
 gantry.block([25,62,0],[6,3,277],caseGrey)
 // Rear strain relief is backed by the motor-cover wall at X = 158.5.
 rail.block([154.6,83.5,72],[8.4,9,15],seal,satin,1)
 rail.disc([155,85,65.3],3.5,3,tin,metal,az)
 rail.disc([155,85,63.2],2.63,1.36,0x286480,satin,az)
 rail.screw(150.2,81.6,74.7,1.05)
 rail.flush();gantry.flush()
}

function heater(k){
 // The last 0.25 mm at each side of the origin is the open bore. Chamfers
 // on the polished cone and a separate wrench flat catch the macro lights.
 k.lathe([0,0,.03],[[.25,1.37],[.25,0],[.418,0],[.51,.063],[2.46,2.42],[2.62,2.62],[2.62,2.91],[2.45,3.06],[2.45,4.7]].map(pair=>pair.map(x=>x*.001)),brass,metal,48)
 k.disc([0,31.42,0],.25,.09,0x4d2412,satin,[],20)
 k.disc([0,33.84,0],3.94,1.85,brass,metal,[],6)
 k.ring([0,32.81,0],2.54,.092,copper,metal,[])
 // Heat tint at the rim and the burnished lower edge of the wrench flats.
 k.ring([0,30.16,0],.591,.042,0xaa683f,metal,[])
 k.disc([0,32.933,0],3.95,.071,0xe5b677,metal,[],6)
 for(let i=0;i<3;i++)k.ring([0,34.8+.35*i,0],2.53,.167,brass,metal,[])
 k.block([.7,40.7,0],[12.7,10.5,17.7],seal,satin,1.58)
 k.block([.7,37.38,0],[12.96,.48,17.88],ink,satin,.2)
 k.block([.7,45.3,0],[11.4,2,16.7],copper,metal,.5)
 k.disc([0,48,0],2.82,6,alloy,metal,[])
 for(let i=0;i<6;i++)k.disc([0,46.9+i*1.16,0],5.9,.57,i%2?tin:alloy,metal,[],28)
 // Cartridge and thermistor leads loop back into the crimp socket.
 for(const s of [-1,1]){
  k.wire([[2+s,41,8],[2+s,41.5,10.2],[2+s,44.1,12],[2+s,50,12.7]],.7,s>0?0xc04a35:0xd7bd9e)
  k.wire([[2,42+s,-8.1],[3,42+s,-10.9],[4,46+s,-12.3],[3,51,-14]],.51,s>0?ink:0xa7714d)
  k.block([3.2,50.9,s*13],[7,4.2,6],ink,satin,.68)
 }
 for(let j=0;j<3;j++)k.block([-5.7,41.06,j*1.8-1.8],[.245,2.54,.64],0x343a3b)
}

function intake(k,fan){
 const y=64.7
 // Recessed impeller, machined bezel and guard mounted over the cowl.
 k.disc([-19.3,y,0],13.36,1.05,ink,satin,ax,48)
 k.ring([-21,y,0],12.48,.93,seal,satin)
 k.ring([-21.67,y,0],13.13,.13,tin)
 const rotor=parts(fan)
 for(let j=0;j<9;j++){
  const a=j*tau/9,p=[],faces=[]
  for(let t=0;t<=6;t++){
   const u=t/6,r=3.8+7.9*u
   for(const s of [-1,1]){
    const b=a+.395*u*u+s*(.14+.082*u)
    p.push(-.00031*s,-.001*r*sin(b),.001*r*cos(b))
   }
   const i=t*2
   if(t)faces.push(i-2,i-1,i,i,i-1,i+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(faces);g.computeVertexNormals()
  rotor.add(g,j===2?0x555a5e:0x363b40,satin)
 }
 rotor.disc([0,0,0],4.61,1.6,seal,satin,ax,30)
 rotor.flush()
 for(const r of [6.13,8.12,10.11,12.15])k.ring([-22.3,y,0],r,.32,caseGrey,satin)
 for(let i=0;i<4;i++){
  const a=i*PI/2+.68
  k.wire([[-22.8,y+3*cos(a),3*sin(a)],[-22.8,y+9*cos(a),9*sin(a)],[-22.04,y+12.93*cos(a),12.93*sin(a)]],.46,caseGrey,satin,6)
 }
 k.disc([-22.7,y,0],4.47,.9,0x24282c,satin,ax,36)
 k.ring([-23.13,y,0],3.67,.15,tin)
 k.disc([-23.18,y,0],1.49,.38,ink,satin,ax,24)
 k.disc([-23.39,y,0],1,.09,tin,metal,ax,16)
}

function body(head,fan){
 const k=parts(head)
 // Ball bushings on the rear wall wrap the rods at both travel limits.
 k.block([11,64,0],[9,27,33],caseGrey,satin,2)
 for(const s of [-1,1]){
  for(const y of [57,72]){
   k.disc([15,y,s*13],5.81,12.8,seal,satin,az)
   k.disc([15,y,s*19.32],4.53,1.23,tin,metal,az)
   k.disc([15,y,s*20.09],3.66,.47,ink,satin,az)
  }
  k.block([21,71,s*8],[4.5,9,8],caseGrey,satin,.7)
 }
 k.block([1,65,0],[20,29.5,34],seal,satin,2.14)
 k.block([-8,65.5,0],[17.8,31.43,40],caseGrey,satin,2.67)
 k.block([-11.5,65.5,0],[12.8,30.81,40.47],ink,satin,2.44)
 k.block([-14.18,65.3,0],[9.53,30.71,40.17],ivory,satin,2.61)
 k.block([-8.12,65.8,0],[1.75,30.13,40.56],0xc8c6ba,satin,.6)
 for(const s of [-1,1]){
  for(const y of [53.18,77.49])k.screw(-19,y,s*16.37,1.35)
  for(let n=0;n<7;n++){
   k.block([-12.47,56.4+2.98*n,s*20.12],[4.3,1.36,.18],0x363a3d,satin,.08)
   k.block([-12.47,55.81+2.98*n,s*20.25],[3.96,.22,.14],0xb2b1ad)
  }
  k.block([-8.63,49.41,s*13.5],[13.8,5.7,8.05],seal,satin,.9)
  k.block([-8.63,46.65,s*13.5],[11.9,.65,6.8],ink)
 }
 k.block([-19.04,64.23,16.48],[.41,9.61,2.91],seal,satin,.19)
 k.block([-19.31,65.32,16.48],[.34,5.82,1.2],0xb5ece8,'lights',.16)
 for(const y of [60,62.4,64.8,67.2,69.6])k.block([-19,y,-16.3],[.34,.98,3],caseGrey,satin,.16)
 k.disc([0,80.5,0],4.22,2.61,tin,metal,[],6)
 k.disc([0,82,0],3.44,1.54,0x286480,satin,[])
 k.disc([0,83,0],2.31,.9,ivory,satin,[])
 heater(k)
 intake(k,fan)
 k.flush()
}

// Parallel to the gantry plane, a flexible PTFE service loop feeds the top
// of the drive. Reuse the tube's buffers instead of allocating per frame.
function service(root){
 const path=new T.CatmullRomCurve3(Array.from({length:6},(_,i)=>new T.Vector3(i*.026,.085,0)))
 const steps=46,around=8,g=new T.TubeGeometry(path,steps,.00186,around)
 const cable=new T.Mesh(g,new T.MeshStandardMaterial({color:0xece4d5,roughness:.56}))
 cable.name='PTFE · service loop';cable.frustumCulled=false
 root.add(cable)
 const {position,normal}=g.attributes,tangent=new T.Vector3(),p=new T.Vector3()
 const q=path.points
 let prevX,prevZ
 return (x,z)=>{
  if(prevX===x&&prevZ===z)return
  prevX=x;prevZ=z
  q[0].set(x,.0829,z)
  q[1].set(x+.005,.085,z-.002)
  q[2].set(x+.024,.085,z-.012)
  q[3].set(.128,.085,z*.48-.031)
  q[4].set(.149,.085,.025)
  q[5].set(.155,.085,.071)
  for(let i=0,k=0;i<=steps;i++){
   const t=i/steps
   path.getPoint(t,p)
   path.getTangent(t,tangent)
   const scale=1/Math.hypot(tangent.x,tangent.z)
   for(let j=0;j<=around;j++,k++){
    const a=tau*j/around,dx=-tangent.z*cos(a)*scale,dy=sin(a),dz=tangent.x*cos(a)*scale
    normal.setXYZ(k,dx,dy,dz)
    position.setXYZ(k,p.x+.00186*dx,p.y+.00186*dy,p.z+.00186*dz)
   }
  }
  position.needsUpdate=normal.needsUpdate=true
 }
}

export function hotend(root){
 const slider=new T.Group(),head=new T.Group(),fan=new T.Group()
 slider.name='Carriage';head.name='Extruder';fan.name='Intake rotor'
 root.add(slider);slider.add(head);head.add(fan)
 fan.position.set(-.02086,.0647,0)
 supports(root,slider);body(head,fan)
 const feed=service(root)
 function update(t){
  fan.rotation.x=-t*92.7
  feed(slider.position.x,head.position.z)
 }
 update(0)
 return {slider,head,update}
}
