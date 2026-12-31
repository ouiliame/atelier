import * as T from 'three'
import {actorHead,person} from './people.js'
import {preloadComplexions} from './complexion.js'
import {desks} from './desks.js'
import {machines} from './machines.js'
import {concert} from './concert.js'
import {salonFloor,stageCenter,stageYaw} from './venue.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const work={id:'Work',name:'At the desks',pos:[13.05,8.06,1.42],target:[9.44,10.3,1.16],lens:28}
const music={id:'Party',name:'Opening night',pos:[28.68,3.075,1.72],target:[32.46,3.51,1.42],lens:18,dusk:true,party:true}
const stage={id:'Concert',name:'Cello & decks',pos:[30.32,3.43,1.51],target:[32.54,3.934,1.138],lens:25,minimumWidth:2.73,dusk:true,party:true}
const guests={id:'Reception',name:'By the kitchen',pos:[18.39,7.47,1.69],target:[23.46,11.61,1.4],lens:24,dusk:true,party:true}

// Bench number and chair slot. 0–2 are the near row, 3–5 the far row.
const seats=[[1,0],[1,5],[2,2],[2,3],[3,5],[3,0],[4,2],[5,3],[5,2],[7,2]]
function screens(places){
 const desk=new T.Group(),office=[],lit=[],keys=[]
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=320
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#151924';ctx.fillRect(0,0,512,320)
 ctx.fillStyle='#28273a';ctx.fillRect(0,0,512,21);ctx.fillRect(0,0,108,320)
 for(let i=0;i<18;i++){
  ctx.fillStyle='#655b76';ctx.fillRect(14,24+i*15,38+26*Math.sin(4*i),4)
  for(let j=0;j<4;j++){
   ctx.fillStyle=['#5a97aa','#dd976e','#7ea8cc','#cfc8b2'][(i+7*j)%4]
   ctx.fillRect(123+36*(i%3)+j*61,39+i*14,34+Math.sin(i*j+3)*20,4)
  }
 }
 ctx.fillStyle='#343e4e';ctx.fillRect(366,20,145,310)
 for(let i=0;i<65;i++){
  ctx.fillStyle='#be916b';ctx.fillRect(373+i*2,171+40*Math.sin(i*.15),1,43*Math.sin(i*.38))
 }
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace
 for(const {x,y,z,yaw} of places){
  const m=new T.Matrix4().makeRotationY(yaw).setPosition(x,y-.012,z)
  office.push(new T.BoxGeometry(.362,.013,.225).translate(0,.76,.463).applyMatrix4(m))
  office.push(new T.BoxGeometry(.363,.226,.009).rotateX(.236).translate(0,.873,.584).applyMatrix4(m))
  lit.push(new T.PlaneGeometry(.339,.204).rotateY(Math.PI).rotateX(.236).translate(0,.873,.577).applyMatrix4(m))
  keys.push(new T.BoxGeometry(.315,.003,.112).translate(0,.768,.49).applyMatrix4(m))
 }
 for(const [array,mat] of [[office,new T.MeshStandardMaterial({color:0x787678,roughness:.27,metalness:.56})],[lit,new T.MeshBasicMaterial({map:texture})],[keys,new T.MeshStandardMaterial({color:0x171a1f})]]){
  const o=new T.Mesh(mergeGeometries(array),mat)
  desk.add(o)
 }
 return desk
}
// Only the interactive viewer supplies prepareResident. The offline builder
// and callers without a renderer still get complete, immediately usable rigs.
export function life(model,prepareResident){
 if(prepareResident)preloadComplexions()
 const day=new T.Group(),night=new T.Group(),members=[],residents=[]
 const machine=machines(prepareResident?model:null),show=concert(actorHead)
 const views=[work,...machine.views,music,stage,guests]
 day.name='Studio residents';night.name='Opening night'
 function add(parent,kind,style,x,z,yaw,y=.012){
  const options={style,kind,desktop:kind==='desk'&&(style===7||style===10)}
  const actor=prepareResident?{root:new T.Group(),options}:person(options)
  if(prepareResident){
   actor.root.name='Atelier · '+kind+' '+style
   actor.root.visible=false
  }
  actor.root.position.set(x,y,z)
  actor.root.rotation.y=yaw
  parent.add(actor.root)
  members.push(actor);residents.push(actor.root)
 }
 const tables=desks(model),places=[]
 for(const [i,[bench,slot]] of seats.entries()){
  const chair=tables.get(bench)?.[slot]
  if(!chair)continue
  const {x,y,z,yaw}=chair
  add(day,'desk',i+1,x,z,yaw,y)
  if(bench!==4&&bench!==7)places.push(chair)
 }
 if(places.length)day.add(screens(places))
 day.add(machine.root)
 for(const [i,{x,z,yaw,kind}] of machine.people.entries())add(day,kind,12+i,x,z,yaw)
 const floor=salonFloor(model)
 show.root.position.fromArray(stageCenter)
 show.root.rotation.y=stageYaw
 night.add(show.root)
 add(night,'dj',7,stageCenter[0],stageCenter[2],stageYaw,stageCenter[1])
 let seed=6
 for(const [x,z,sway] of [[31.12,-1.79,-.22],[30.34,-2.37,.27],[31,-4.91,-.23],[30.12,-4.32,.13],[29.35,-2.04,.19],[29.12,-3.93,-.27]]){
  const turn=Math.atan2(stageCenter[0]-x,stageCenter[2]-z)+sway
  add(night,'dance',seed++,x,z,turn,.016)
 }
 function group(x,z,angle,n=3,r=.69){
  for(let i=0;i<n;i++){
   const a=angle+i*Math.PI*2/n,q=r+(i%2)*.067
   add(night,seed%6===1?'host':'party',seed++,x+Math.sin(a)*q,-z+Math.cos(a)*q,a+Math.PI+.19*Math.sin(seed*5))
  }
 }
 group(30.26,6.26,.43,3)
 group(31.59,6.61,.01,2,.5)
 group(19.84,10.92,1.5,3,.71)
 group(21.79,8.83,.36,3,.76)
 group(25.16,7.87,.5,3)
 group(23.25,6.08,1.1,2)
 group(28.18,5.37,1.55,3)
 group(38.37,12.59,1,3)
 const groups=[day,night]
 const center=new T.Vector3()
 const proj=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere(center,1.23)
 const active=(view,enabled=true)=>{
  const open=!!view.party
  day.visible=enabled&&!view.orbit&&!view.practice&&!open
  night.visible=enabled&&open
  floor(night.visible)
  machine.activate?.(day.visible)
 }
 function populate(a){
  // Keep the original transform, child order and identity used by contact
  // shadows. Only the skinned children are instantiated on first use.
  const built=person(a.options)
  a.root.add(...built.root.children)
  a.pose=built.pose
  remaining--
  prepareResident(a.root)
 }
 // Build at most one additional actor per idle frame, prioritizing those in
 // the active room. A camera jump can still synchronously claim a pending seat.
 // Nothing is scheduled for a hidden scene or a noninteractive export.
 let waiting=false,remaining=prepareResident?members.length:0,skips=0
 function warm(){
  if(!remaining||waiting||typeof requestAnimationFrame!=='function')return
  waiting=true
  requestAnimationFrame(()=>{
   if(typeof requestIdleCallback==='function')requestIdleCallback(step,{timeout:500})
   else setTimeout(step,32)
  })
 }
 function step(deadline){
  waiting=false
  if(!remaining||(!day.visible&&!night.visible))return
  // A 120 Hz screen can offer less than 8 ms on every callback. Avoid
  // starving the queue when that happens, without building a whole crowd.
  if(!deadline||deadline.didTimeout||deadline.timeRemaining()>8||++skips===6){
   skips=0
   const next=members.find(a=>!a.pose&&a.root.parent.visible)||members.find(a=>!a.pose)
   if(next)populate(next)
  }
  warm()
 }
 function pose(t,camera){
  camera.updateMatrixWorld()
  proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(proj)
  if(day.visible)machine.pose(t,frustum,camera)
  if(night.visible)show.pose(t)
  for(const a of members){
   if(!a.root.parent.visible)continue
   center.copy(a.root.position);center.y+=1
   a.root.visible=frustum.intersectsSphere(sphere)
   if(!a.root.visible)continue
   if(!a.pose)populate(a)
   a.pose(t)
  }
  warm()
 }
 return {day,night,views,active,groups,residents,pose,work}
}
