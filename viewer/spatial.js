// Browser-local room acoustics. No network or hardware control. The speakers
// here are scene objects, routed to the browser's current audio output.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {placement} from './staging.js'

const {abs,sin,PI,min,max,sqrt}=Math
const vec=(...p)=>new T.Vector3(...p)
// Anchors lie on the real interior faces of the structural piers and walls.
// Direction is the inward normal on the glTF Z axis.
const anchors=[
 [5.12,2.78,-13.244,+1], [10.65,2.84,-6.714,+1],
 [15.27,2.83,-3.2275,-1],[18.47,3.03,-20.45,+1],
 [27.22,2.94,-7.286,-1], [28.96,2.93,0,-1],
 [38.35,2.84,-13.816,-1],[45.91,2.89,-20.45,+1]
]
function speakerBank(){
 const root=new T.Group();root.name='Sonos · wall speakers'
 const pieces=[]
 const ink=0x252528,black=0x151517
 function add(g,p,c){
  g.translate(...p)
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  const tone=new T.Color(c),data=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<data.length;i+=3)tone.toArray(data,i)
  g.setAttribute('color',new T.BufferAttribute(data,3));pieces.push(g)
 }
 const block=(p,d,c,r=.003)=>add(new RoundedBoxGeometry(...d,1,r),p,c)
 block([0,0,.01],[.074,.119,.02],ink,.008)
 block([0,-.054,.068],[.038,.021,.118],black)
 block([0,-.051,.122],[.057,.039,.041],ink)
 const base=.154
 for(const s of [-1,1]){
  add(new T.CylinderGeometry(.072,.072,.009,32),[0,.089*s,base],ink)
  add(new T.CylinderGeometry(.069,.069,.004,32),[0,.094*s,base],black)
 }
 block([0,.013,base+.072],[.03,.013,.0024],black,.0012)
 block([0,.017,base+.073],[.007,.0015,.001],0xaab0a2,.0004)
 for(let i=-2;i<=2;i++)block([i*.0047,.011,base+.0734],[.0029,.0033,.0005],0xaaa9a4,.0002)
 const enclosure=mergeGeometries(pieces)
 const shell=new T.MeshStandardMaterial({name:'Sonos · enclosure',vertexColors:true,roughness:.53})
 const W=96,map=new Uint8Array(W*W*4)
 for(let y=0;y<W;y++)for(let x=0;x<W;x++){
  const r=Math.hypot((x+6*(Math.floor(y/12)%2))%12-6,y%12-6)
  const g=r<3.1?1:r<4.15?4:8
  map.set([g,g,g+1,255],4*(x+y*W))
 }
 const texture=new T.DataTexture(map,W,W)
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
 texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.generateMipmaps=true
 texture.repeat.set(27,10);texture.needsUpdate=true
 const mesh=new T.MeshStandardMaterial({name:'Sonos · perforated steel',roughness:.6,metalness:.27,map:texture})
 const barrel=new T.CylinderGeometry(.072,.072,.175,36,1,true).translate(0,0,base)
 const matrices=anchors.map(([x,y,z,d])=>new T.Matrix4().makeRotationY(d<0?PI:0).setPosition(x,y,z))
 for(const [g,m,name] of [[enclosure,shell,'Brackets and shells'],[barrel,mesh,'Grilles']]){
  const units=new T.InstancedMesh(g,m,anchors.length)
  units.name=name;units.castShadow=units.receiveShadow=true
  matrices.forEach((v,i)=>units.setMatrixAt(i,v))
  root.add(units)
 }
 return {root,points:matrices.map(v=>vec(0,0,base+.074).applyMatrix4(v))}
}

function set3(node,prefix,p,now){
 const xyz=['X','Y','Z']
 if(node[prefix+'X'])for(let i=0;i<3;i++)node[prefix+xyz[i]].setTargetAtTime(p.getComponent(i),now,.019)
 else if(prefix==='position')node.setPosition(p.x,p.y,p.z)
 else if(prefix==='orientation')node.setOrientation(p.x,p.y,p.z)
}
function field(ctx,points){
 const master=ctx.createGain(),limit=ctx.createDynamicsCompressor()
 master.gain.value=.74
 limit.threshold.value=-12;limit.knee.value=10;limit.ratio.value=5
 limit.attack.value=.004;limit.release.value=.23
 master.connect(limit).connect(ctx.destination)
 const send=ctx.createConvolver(),wet=ctx.createGain()
 // Sparse early returns from the concrete ceiling and brick piers ahead of
 // a diffuse, progressively darker tail. The two channels are independent.
 const rate=ctx.sampleRate
 const ir=ctx.createBuffer(2,Math.floor(rate*1.31),rate)
 let seed=57912
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let j=0;j<2;j++){
  const a=ir.getChannelData(j)
  let dark=0
  for(let i=0;i<a.length;i++){
   const t=i/rate,n=random()*2-1
   dark+=.31*(n-dark)
   if(t>.024)a[i]=(.72*dark+.28*n)*Math.exp(-5.03*t)*.076
  }
  for(const [t,q] of [[.011,.85],[.017,-.61],[.025,.47],[.043,.34],[.073,-.24]])
   a[Math.floor((t+random()*.0027)*rate)]=q
 }
 send.buffer=ir;wet.gain.value=.23;send.connect(wet).connect(master)
 function emitter(p,near,roll,dir=0){
  const pan=ctx.createPanner()
  pan.panningModel='HRTF';pan.distanceModel='inverse'
  pan.refDistance=near;pan.rolloffFactor=roll;pan.maxDistance=65
  set3(pan,'position',p,ctx.currentTime)
  if(dir){
   set3(pan,'orientation',vec(0,-.18,dir),ctx.currentTime)
   pan.coneInnerAngle=123;pan.coneOuterAngle=273;pan.coneOuterGain=.25
  }
  pan.connect(master);pan.connect(send)
  return pan
 }
 // A single streaming source feeds all boxes. Each branch has its own
 // propagation delay, atmospheric filtering, orientation and distance.
 const bus=ctx.createGain();bus.gain.value=.69
 const zones=points.map((p,i)=>{
  const delay=ctx.createDelay(.24),filter=ctx.createBiquadFilter()
  filter.type='lowpass';filter.Q.value=-2
  bus.connect(delay).connect(filter).connect(emitter(p,2.38,1.72,anchors[i][3]))
  return {p,delay,filter}
 })
 const clash=vec(...placement.position);clash.y=1.265
 const contact=emitter(clash,1.85,1.3)
 const desks=[vec(10.18,.78,-9.82),vec(14.21,.78,-10.66),vec(3.83,.78,-16.38)]
 const keyboard=desks.map(p=>emitter(p,1.27,1.45))
 const machine=emitter(vec(21.06,1.24,-16.563),1.59,1.44)
 const people=[vec(30.68,1.48,-3.13),vec(21.1,1.48,-9.38),vec(28.4,1.48,-5.6)].map(p=>emitter(p,1.89,1.53))
 const ambient=ctx.createGain();ambient.gain.value=1;ambient.connect(master)
 // Unpitched pressure pulses. Filtered impacts give the trainers a heavier
 // second contact, with a shorter, higher transient at the key switches.
 function noise(seconds,fn,channels=1){
  const b=ctx.createBuffer(channels,Math.ceil(rate*seconds),rate)
  for(let ch=0;ch<channels;ch++){
   const a=b.getChannelData(ch)
   let slow=0,fine=0
   for(let i=0;i<a.length;i++){
    const x=random()*2-1
    slow+=.027*(x-slow);fine+=.43*(x-fine)
    a[i]=fn(i/rate,slow,fine,x,ch)
   }
  }
  return b
 }
 const impact=noise(.178,(t,lo,mid,hi)=>
  .81*(mid-lo)*Math.exp(-66*t)+.48*hi*Math.exp(-276*t)+
  (t>.017?.41*(lo-mid)*Math.exp(-56*(t-.017)):0))
 const tap=noise(.098,(t,lo,mid,hi)=>
  (lo*1.4+mid*.33+hi*.09)*(Math.exp(-159*t)+(t>.031?.42*Math.exp(-113*(t-.031)):0)))
 function hit(b,dest,volume){
  const source=ctx.createBufferSource(),level=ctx.createGain()
  source.buffer=b;source.playbackRate.value=.85+random()*.31
  level.gain.value=volume
  source.connect(level).connect(dest);source.start()
  source.onended=()=>{source.disconnect();level.disconnect()}
 }
 function loop(b,dest){
  const node=ctx.createBufferSource(),level=ctx.createGain()
  node.buffer=b;node.loop=true;level.gain.value=0
  node.connect(level).connect(dest);node.start(0,random()*b.duration)
  return level.gain
 }
 const air=loop(noise(3.2,(t,lo,mid)=>lo+.045*mid,2),ambient)
 const motor=loop(noise(4.3,(t,lo,mid)=>{
  const sweep=Math.pow(.5+.5*sin(t*5.8+sin(t*7.3)),6)
  return .43*lo+.047*mid+sweep*(.35*mid+.18*lo)
 }),machine)
 const rustle=noise(6.1,(t,lo,mid)=>{
  const movement=.29+.46*(.5+.5*sin(t*2.79+2.3*sin(t*1.41)))+.23*sin(9.1*t)
  return (lo+.061*mid)*movement
 })
 const room=people.map(p=>loop(rustle,p))
 let lastView='',prior=-1,nextKey=0,keystrokes=0,index=0
 const pos=vec(),dir=vec(),up=vec(),q=new T.Quaternion(),previous=vec(Infinity,0,0),orientation=vec()
 function update(camera,view,seconds,hasFile){
  const now=ctx.currentTime
  camera.getWorldPosition(pos);camera.getWorldQuaternion(q)
  dir.set(0,0,-1).applyQuaternion(q);up.set(0,1,0).applyQuaternion(q)
  if(pos.distanceToSquared(previous)>1e-8||dir.distanceToSquared(orientation)>1e-8){
   previous.copy(pos);orientation.copy(dir)
   const listener=ctx.listener
   set3(listener,'position',pos,now)
   if(listener.forwardX){
    set3(listener,'forward',dir,now);set3(listener,'up',up,now)
   }else listener.setOrientation(dir.x,dir.y,dir.z,up.x,up.y,up.z)
   for(const {p,delay,filter} of zones){
    const d=pos.distanceTo(p)
    delay.delayTime.setTargetAtTime(min(.224,d/343),now,.047)
    filter.frequency.setTargetAtTime(max(1950,18500/(1+.103*d)),now,.064)
   }
  }
  const key=[view.id,view.practice,view.party,hasFile].join('/')
  if(lastView!==key){
   lastView=key;prior=-1
   const office=!hasFile&&!view.party&&!view.practice
   motor.setTargetAtTime(office?.117:0,now,.139)
   air.setTargetAtTime(hasFile?0:.023,now,.12)
   room.forEach(g=>g.setTargetAtTime(!hasFile&&view.party?.081:0,now,.18))
  }
  if(!hasFile&&view.practice&&prior>=0&&seconds>prior&&seconds-prior<.24){
   if([2.10,4.18,6.04,8.20].some(t=>prior<t&&t<=seconds))hit(impact,contact,.67)
  }else if(!hasFile&&!view.practice&&!view.party&&now>=nextKey){
   hit(tap,keyboard[index],.11+random()*.115)
   if(--keystrokes<=0){
    keystrokes=Math.floor(4+14*random());index=Math.floor(keyboard.length*random())
    nextKey=now+.39+random()*1.19
   }else nextKey=now+.058+random()*.173
  }
  prior=seconds
 }
 return {bus,update,reset:()=>{prior=-1}}
}

export function spatial(){
 const {root,points}=speakerBank()
 let ctx=null,sound=null,enabled=false,on=false,playing=false,active=false
 let media=null,pending=null,lastCamera=null,lastView={},lastSeconds=0
 function init(){
  if(ctx)return
  const AudioContext=window.AudioContext||window.webkitAudioContext
  if(!AudioContext)throw new Error('Web Audio is unavailable in this browser.')
  ctx=new AudioContext({latencyHint:'interactive'})
  sound=field(ctx,points)
 }
 function release(entry){
  if(!entry)return
  entry.audio.pause();entry.source.disconnect()
  entry.audio.removeAttribute('src');entry.audio.load()
  URL.revokeObjectURL(entry.url)
 }
 function refresh(force=false){
  if(!ctx)return
  const next=enabled&&on&&playing&&!document.hidden
  if(next===active&&!force)return
  active=next;sound.reset()
  if(active){
   if(lastCamera)sound.update(lastCamera,lastView,lastSeconds,!!media)
   ctx.resume().catch(()=>{})
   if(media)media.audio.play().catch(()=>{})
  }else{
   media?.audio.pause()
   ctx.suspend().catch(()=>{})
  }
 }
 function toggle(){
  if(!enabled)init()
  enabled=!enabled
  refresh(true)
  return enabled
 }
 async function load(file){
  if(!file)return
  init()
  // Request activation inside the input gesture, before asynchronous metadata.
  enabled=true;refresh(true)
  if(pending)pending.cancel()
  const url=URL.createObjectURL(file),audio=new Audio()
  audio.loop=true;audio.preload='auto'
  const entry={audio,url,source:ctx.createMediaElementSource(audio)}
  pending=entry
  try{
   await new Promise((resolve,reject)=>{
    entry.cancel=()=>reject(new DOMException('The selected file changed.','AbortError'))
    audio.oncanplay=resolve
    audio.onerror=()=>reject(new Error('This browser could not decode that audio file.'))
    audio.src=url
    audio.load()
   })
   if(pending!==entry){release(entry);return}
   release(media);media=entry
   media.source.connect(sound.bus)
   refresh(true)
  }catch(e){
   release(entry)
   if(e.name!=='AbortError')throw e
  }finally{
   audio.onerror=audio.oncanplay=null
   if(pending===entry)pending=null
  }
 }
 function update(camera,view,visible,running,seconds){
  lastCamera=camera;lastView=view||{};lastSeconds=seconds||0
  on=!!visible;playing=!!running
  refresh()
  if(active&&camera)sound.update(camera,lastView,lastSeconds,!!media)
 }
 document.addEventListener('visibilitychange',()=>refresh())
 window.addEventListener('pagehide',event=>{
  if(event.persisted)return
  pending?.cancel();release(media);media=null
  ctx?.close().catch(()=>{})
 })
 return {root,update,toggle,load,get enabled(){return enabled}}
}
