import {conditions,rainView} from './weather.js'
import {fixtures} from './fixtures.js'
import {drapery} from './drapery.js'
import {skies,solarSettings,defaultDate,presetTime} from './solar.js'
import {transom,sunsetView,skylineView,kitchenSunset,federalView,waterfallView} from './mission.js'
import {projection} from './projection.js'
import {snacksView,pantry} from './snacks.js'
import {portraitsReady} from './heads.js'
import {life} from './life.js'
import {botany} from './botany.js'
import {decor} from './decor.js'
import {finishes} from './finishes.js'
import {spatial} from './spatial.js'
import {rooms} from './rooms.js'
import {contactMap} from './contact.js'
import {practice,reverse,placement} from './staging.js'
import {navigation} from './navigation.js'
import {daylight} from './daylight.js'
import {atmosphere} from './atmosphere.js'
import {createDuel} from './duel.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

const $=id=>document.getElementById(id)
const views=JSON.parse($('views').textContent)
const stills=views.filter(v=>v.src)
const aerial={id:'Cutaway',name:'Cutaway',pos:[34,-24,40],target:[24.5,10.25,1.4],lens:31,orbit:true}
practice.src=$('poster').textContent.trim()||null
const preset=[practice,aerial,...views]
const sound=spatial()
let water,cast,ground,peopleToggle,extra=[],revision=0,elapsed=0,running=true
const initial=new URLSearchParams(location.search)
const cueTime=initial.get('t')
const direct=initial.get('scene')?.toLowerCase()
const soundButton=$('sound')
function syncSound(){
 soundButton.setAttribute('aria-pressed',String(sound.enabled))
 soundButton.title=sound.enabled?'Mute spatial audio':'Enable spatial audio'
 $('soundLabel').textContent=sound.enabled?'Mute sound':'Room sound'
}
soundButton.onclick=()=>{sound.toggle();syncSound();notice(sound.enabled?'Spatial audio on':'Sound off',1100)}
$('localAudio').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{await sound.load(file);syncSound();notice('Playing on the room speakers',2400)}
 catch{notice('Could not play this file. Try a different audio file.',3500)}
 e.target.value=''
}
$('audioPick').onclick=()=>$('localAudio').click()
$('animate').onclick=()=>{
 running=!running
 $('animate').setAttribute('aria-label',running?'Pause activity':'Play activity')
 $('animate').textContent=running?'Pause':'Play'
 paint()
}

let current=stills[0]||aerial, mode='gallery', pending=false, model=null, scene,camera,renderer,orbit,nav,lighting,post,duel,frameRequest=0,timer
const stage=$('stage'), preview=$('preview'), strip=$('strip')
const vector=([x,y,z])=>new T.Vector3(x,z,-y)
const materials=new Set(), layers=[], outer=[]
const coarse=matchMedia('(pointer:coarse)').matches
const pad=n=>String(n).padStart(2,'0')
const slug=v=>v.id.toLowerCase()+(v.dusk&&!v.party&&v.id!=='Projection'?'-dusk':'')
const active=()=>mode==='model' ? preset : stills
const wire=new T.MeshBasicMaterial({color:0xf0cf98,wireframe:true,transparent:true,opacity:.34,side:T.DoubleSide})
function notice(message,timeout=0){
 clearTimeout(timer)
 $('status').textContent=message
 $('status').hidden=!message
 if(timeout)timer=setTimeout(()=>notice(''),timeout)
}
function reveal(){
 const here=camera.position
 const hide={South:here.z>0,North:here.z<-20.45,East:here.x>49,West:here.x<0}
 for(const {side,part} of outer){
  const on=!current.orbit||!hide[side]
  if(on!==part.visible){part.visible=on;renderer.shadowMap.needsUpdate=true}
 }
}
let dirty=true,lastTime=0,fadeStart=0,hold=false,lastFrame=false
let weatherMode='',precipitationTime=0
let settings,sky='morning'
let clock=0,speed=1,playing=false,players=null
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
running=!reduce.matches
$('animate').textContent=running?'Pause':'Play'
$('animate').setAttribute('aria-label',running?'Pause activity':'Play activity')
function updatePlayer(){
 $('scrub').value=clock
 $('clock').textContent=clock.toFixed(1)+' s'
}
function play(run){
 if(!run&&playing&&mode==='model')paint()
 playing=run
 $('playIcon').innerHTML=run?'<path d="M8 5v14M16 5v14"/>':'<path fill="currentColor" stroke-width="1" d="M6 4v16l13-8Z"/>'
 $('play').title=run?'Pause':'Play'
 $('play').setAttribute('aria-label',run?'Pause':'Play')
 if(run)paint()
}
$('reverse').onclick=()=>{
 const next=current===practice?reverse:practice
 if(!current.practice){select(practice,'model');return}
 select(next,'model')
}
$('play').onclick=()=>play(!playing)
$('scrub').oninput=()=>{
 play(false)
 clock=Number($('scrub').value)
 updatePlayer()
 paint()
}
$('speed').onclick=()=>{speed=speed===1?.5:speed===.5?.25:1;$('speed').textContent=speed+'×';play(true)}
function showActors(on){
 players.input.checked=duel.root.visible=on
 $('player').hidden=!on||current.orbit||mode!=='model'
 play(on&&!reduce.matches&&!current.orbit&&mode==='model')
 shadowUpdate()
}
function queue(){
 if(!renderer||mode!=='model'||frameRequest||document.hidden)return
 frameRequest=requestAnimationFrame(draw)
}
// Keep the input path on the display clock. A stationary camera needs only
// the foreground's animation cadence, and static scenes need no frame at all.
let cadence=0
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  cancelAnimationFrame(frameRequest);frameRequest=0;lastTime=0
 }else if(mode==='model')paint()
})
function draw(now,save=false){
 if(!save)frameRequest=0
 if(mode!=='model')return
 if(!save&&!dirty&&!nav.moving()&&lastTime&&now-lastTime<cadence-1.6){
  queue()
  return
 }
 const dt=(!lastTime||now-lastTime>300)?1/60:Math.max(.0001,(now-lastTime)/1000)
 lastTime=now
 const moved=nav.moving(),moving=save?moved:nav.tick(dt)
 const run=playing&&duel.root.visible&&!current.orbit
 const community=cast.day.visible||cast.night.visible
 const falling=settings.rain>0&&running&&!current.orbit&&!scene.overrideMaterial
 if(falling&&!save)precipitationTime+=dt
 camera.updateMatrixWorld()
 const flowing=water.update(elapsed,camera)&&!current.orbit
 const inMotion=(community||flowing)&&running
 if(inMotion&&!save)elapsed+=dt
 if(community)cast.pose(elapsed,camera)
 sound.update(camera,current,true,current.practice?playing:(!community||running),clock)
 if(duel.root.visible){
  if(run&&!save)clock=(clock+dt*speed)%duel.duration
  duel.pose(clock)
  updatePlayer()
  if(!post||scene.overrideMaterial||current.orbit)renderer.shadowMap.needsUpdate=true
 }
 settings.counter=current===snacksView?pantry.surface:['Kitchen','Reception','Duel'].includes(current.id)?.958:0
 lighting.stage(duel.root.visible&&!current.orbit)
 lighting.u.lamps.value=layers[5].obj.visible?1:0
 lighting.u.baked.value=layers[1].obj.visible&&layers[3].obj.visible&&layers[6].obj.visible?1:0
 reveal()
 ground.update(!scene.overrideMaterial)
 const full=!!(post&&!current.orbit&&!scene.overrideMaterial)
 const live=community||duel.root.visible||flowing
 duel.cached=!!(live&&full)
 if(!full){
  renderer.setRenderTarget(null)
  renderer.render(scene,camera)
  hold=false;fadeStart=0
 }else{
  if(hold){post.hold();fadeStart=now;hold=false}
  post.economy(moving&&!save)
  post.detail(save||!run&&!inMotion)
  if(dirty||moved||run||inMotion&&post.active!==false||save){
   const actors=live?{groups:[duel.root,...cast.groups,water.group],duel:duel.root,residents:cast.residents,model,
     token:[revision,current.id,renderer.domElement.width,renderer.domElement.height,...camera.matrixWorld.elements,...camera.projectionMatrix.elements,...Object.values(settings),!!duel.root.visible,cast.day.visible,cast.night.visible,!!moving&&!save].join(',')}:null
   post.frame(scene,settings,!save&&moving,duel.root.visible?clock:elapsed,actors)
  }
  const f=fadeStart&&!save?(now-fadeStart)/370:1
  post.show(f,precipitationTime)
  if(f>=1)fadeStart=0
 }
 dirty=false
 lastFrame=full
 // LivePass knows whether a single performer or water surface reached the
 // frustum. Once the camera and weather settle, stop even requesting RAFs.
 const active=inMotion&&(!full||post.active!==false)
 cadence=moving||fadeStart?0:run||cast.night.visible||falling?1000/30:1000/24
 if(!save&&(moving||run||active||falling||fadeStart))queue()
 else if(!save)lastTime=0
}
function paint(){
 dirty=true
 queue()
}
function shadowUpdate(){
 revision++
 renderer.shadowMap.needsUpdate=true
 paint()
}
function showPanel(show){
 if(show)lightPanel(false)
 $('panel').hidden=!show
 $('layers').setAttribute('aria-expanded',String(show))
}
function lightPanel(show){
 if(show)showPanel(false)
 $('lightPanel').hidden=!show
 $('sunlight').setAttribute('aria-expanded',String(show))
}
for(const [key,weather] of Object.entries(conditions))$('weather').add(new Option(weather.name,key))
$('weather').onchange=()=>{
 weatherMode=$('weather').value
 Object.assign(settings,conditions[weatherMode])
 relight()
}
// A copied link keeps the selected light and weather at the same window.
function syncWeatherLink(){
 if(!settings||mode!=='model'||!location.protocol.startsWith('http'))return
 const path=new URL(location.href),qs=path.searchParams
 function write(k,val,omit){
  if(omit)qs.delete(k)
  else qs.set(k,val)
 }
 write('sky',sky,!sky||sky===defaultSky())
 write('date',settings.date,settings.date===(current.date||defaultDate))
 write('time',pad(Math.floor(settings.minute/60))+':'+pad(settings.minute%60),!!sky)
 write('weather',weatherMode,!weatherMode||weatherMode===current.weather)
 const clouds=conditions[weatherMode]?.clouds??skies[sky||defaultSky()].clouds
 write('clouds',settings.clouds,clouds===settings.clouds)
 if(path.href!==location.href)history.replaceState(null,'',path)
}
function readWeatherLink(){
 const date=initial.get('date'),time=initial.get('time'),id=initial.get('sky'),weather=initial.get('weather')
 if(/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>='1900-01-01'&&date<='2100-12-31'&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date)settings.date=date
 if(Object.hasOwn(conditions,weather))weatherMode=weather
 setSky(Object.hasOwn(skies,id)?id:defaultSky())
 if(/^\d\d:[0-5]\d$/.test(time)){
  const [h,m]=time.split(':').map(Number)
  if(h*60+m>=240&&h*60+m<=1320){sky='';settings.minute=h*60+m}
 }
 const clouds=initial.get('clouds')
 if(/^\d{1,3}$/.test(clouds)&&+clouds<=100)settings.clouds=+clouds
 relight()
 syncWeatherLink()
}
$('lightPanel').addEventListener('change',syncWeatherLink)
$('lightPanel').addEventListener('click',e=>{if(e.target.closest('button'))syncWeatherLink()})
const defaultSky=()=>current.sky||(current.dusk?'dusk':'morning')
function setSky(id,reset=false){
 const date=reset?(current.date||defaultDate):(settings?.date||defaultDate)
 sky=id
 if(reset)weatherMode=current.weather||''
 settings={...skies[id],rain:0,...conditions[weatherMode],date,minute:presetTime(id,date),party:!!current.party&&id==='dusk'}
 relight()
}
const sliders=[
 ['minute','San Francisco',240,1320,''],['clouds','Cloud cover',0,100,'%'],['mist','Haze',0,230,'%'],['glow','Bloom',0,210,'%'],['ev','Exposure',-200,200,' EV']
]
function relight(geometry=true){
 solarSettings(settings)
 $('localDate').value=settings.date
 $('weather').value=weatherMode||(settings.clouds<25?'clear':'broken')
 const {minute,azimuth,altitude}=settings
 $('solarPosition').textContent=azimuth.toFixed(1)+'° azimuth   ·   '+altitude.toFixed(1)+'° elevation'
 for(const [key,,,,unit] of sliders){
  $(key).value=settings[key]
  const hh=Math.floor(minute/60)
  $(key+'Value').textContent=key==='minute'?(hh%12||12)+':'+pad(minute%60)+(hh<12?' AM':' PM'):(key==='ev'?(settings[key]/100).toFixed(2):settings[key])+unit
 }
 for(const id of Object.keys(skies))$(id).setAttribute('aria-pressed',String(id===sky))
 if(geometry){lighting.set(settings,!!current.orbit);if(scene.overrideMaterial)lighting.sky.visible=false}
 paint()
}
for(const [id,data] of Object.entries(skies).sort((a,b)=>presetTime(a[0],defaultDate)-presetTime(b[0],defaultDate))){
 const button=document.createElement('button')
 button.id=id;button.textContent=data.name
 button.onclick=()=>setSky(id)
 $('skies').append(button)
}
$('localDate').onchange=()=>{
 const el=$('localDate')
 if(!el.value||!el.validity.valid){el.value=settings.date;return}
 settings.date=el.value
 if(sky)settings.minute=presetTime(sky,settings.date)
 relight()
}
for(const [key,label,min,max] of sliders){
 const item=document.createElement('label')
 item.innerHTML=label+'<output id="'+key+'Value"></output><input id="'+key+'" type="range" min="'+min+'" max="'+max+'">'
 $('rays').append(item)
 if(key==='minute')item.insertAdjacentHTML('afterend','<output id="solarPosition"></output>')
 $(key).oninput=()=>{
  settings[key]=Number($(key).value)
  if(key==='minute')sky=''
  relight(key==='minute'||key==='clouds')
 }
}
$('relight').onclick=()=>setSky(defaultSky(),true)
$('sunlight').onclick=()=>lightPanel($('lightPanel').hidden)
function wireframe(on){
 $('wireframe').setAttribute('aria-pressed',String(on))
 scene.overrideMaterial=on?wire:null
 $('sunlight').hidden=on||!!current.orbit||!post
 if($('sunlight').hidden)lightPanel(false)
 lighting.sky.visible=!on&&!current.orbit
 scene.background.set(on?0x192737:current.orbit?0xe3e1db:current.dusk?0x264580:0xb7cde4)
 paint()
}
function defaults(){
 peopleToggle.checked=true
 cast.active(current,true)
 for(const {input,obj,overhead} of layers){
  if(obj===duel.root){showActors(!!current.practice);continue}
  input.checked=obj.visible=!(current.orbit&&overhead)
 }
 shadowUpdate()
}
// Keep the source model intact. Draw repeated parts in one GPU call per layer.
function batch(layer){
 const matches=new Map()
 layer.traverseVisible(o=>{
  if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||o.children.length||o.morphTargetInfluences||Array.isArray(o.material)||o.material.transparent||o.matrixWorld.determinant()<=0)return
  const k=o.geometry.id+'|'+o.material.id
  if(!matches.has(k))matches.set(k,[])
  matches.get(k).push(o)
 })
 const local=layer.matrixWorld.clone().invert()
 for(const parts of matches.values()){
  if(parts.length<4)continue
  const first=parts[0]
  const repeated=new T.InstancedMesh(first.geometry,first.material,parts.length)
  repeated.name=first.name
  parts.forEach((o,index)=>{
    repeated.setMatrixAt(index,new T.Matrix4().multiplyMatrices(local,o.matrixWorld))
    o.removeFromParent()
  })
  layer.add(repeated)
 }
}
function makeLayers(){
 model.updateMatrixWorld(true)
 // GLTFLoader sanitizes names for animation bindings. Preserve the original captions.
 const root=model.children.length===1&&!/^\d\d/.test(model.children[0].name)?model.children[0]:model
 root.children.slice().sort((a,b)=>a.name.localeCompare(b.name)).forEach(obj=>{
  const name=obj.userData.name||obj.name
  const label=document.createElement('label'),input=document.createElement('input')
  input.type='checkbox'
  input.addEventListener('change',()=>{obj.visible=input.checked;shadowUpdate()})
  label.append(input,name.replace(/^\d\d[\s._·–—-]*/,'').replaceAll('_',' '))
  $('choices').append(label)
  const overhead=/^(04|05|06|15)/.test(name)
  layers.push({obj,input,overhead})
  if(/^(02|03)/.test(name)){
   for(const part of obj.children){
    const side=part.name.match(/^(North|South|West|East)/)?.[1]
    if(side)outer.push({side,part})
   }
  }else batch(obj)
  obj.traverse(o=>{
   if(!o.isMesh)return
   const list=Array.isArray(o.material)?o.material:[o.material]
   o.receiveShadow=true
   o.castShadow=!list.some(m=>m.transparent||/glass|frost|bulb|light/.test(m.name))
   for(const m of list){
    if(materials.has(m))continue
    materials.add(m)
    finishes(m,renderer)
    lighting.prepare(m)
    if(m.transparent){m.depthWrite=false;m.side=T.DoubleSide}
    if(m.map)m.map.anisotropy=Math.max(m.map.anisotropy,Math.min(4,renderer.capabilities.getMaxAnisotropy()))
   }
  })
 })
}
function unpack(id='asset'){
 const data=$(id).textContent.trim()
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data).buffer
 const bytes=new Uint8Array(data.length/4*3)
 let n=0
 for(let i=0;i<data.length;i+=131072){
  const part=atob(data.slice(i,i+131072))
  for(let j=0;j<part.length;j++)bytes[n++]=part.charCodeAt(j)
 }
 return bytes.buffer.slice(0,n)
}
async function init(){
 // Both HDR targets own their multisampling. The screen pass is just a quad.
 renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})
 renderer.setPixelRatio(1)
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.12
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 const c=renderer.domElement
 c.hidden=true
 c.addEventListener('webglcontextlost',e=>{
   e.preventDefault()
   if(stills.length)select(stills.includes(current)?current:stills[0],'gallery')
   notice('The graphics connection stopped. Reload to open the model again.',6000)
 })
 stage.append(c)
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(55,1,.025,15500)
 camera.rotation.order='YXZ'
 orbit=new OrbitControls(camera,c)
 orbit.enabled=false
 orbit.minDistance=1.5
 orbit.maxDistance=190
 orbit.maxPolarAngle=Math.PI*.496
 nav=navigation({camera,orbit,canvas:c,paint,free:()=>mode==='model'&&!current.orbit})
 scene.background=new T.Color(0xe3e1db)
 const pmrem=new T.PMREMGenerator(renderer), room=new RoomEnvironment()
 scene.environment=pmrem.fromScene(room,.045).texture
 room.dispose()
 pmrem.dispose()
 lighting=daylight({scene,renderer,coarse})
 if(renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float'))post=atmosphere(renderer,camera,lighting,coarse)
 const gltf=await new GLTFLoader().parseAsync(unpack(),'')
 model=gltf.scene
 scene.add(model)
 model.updateMatrixWorld(true)
 botany(model)
 decor(model)
 extra=rooms(model)
 const screening=projection(model)
 transom(model)
 fixtures(model)
 water=drapery(model)
 model.children.find(o=>/^06/.test(o.name))?.add(sound.root)
 model.updateMatrixWorld(true)
 const setupCast=group=>group.traverse(o=>{
  if(!o.isMesh)return
  o.receiveShadow=true;o.castShadow=false
  for(const m of [o.material].flat())if(!materials.has(m)){
   materials.add(m);lighting.prepare(m)
  }
 })
 cast=life(model,window.initFilm?undefined:setupCast)
 for(const group of cast.groups){
  group.visible=false
  setupCast(group)
  scene.add(group)
 }
 // The full range of perspectives is available in free exploration as well.
 const studio=views.find(v=>v.id==='Studio'&&!v.dusk)
 const portraits=[
  {id:'Easel',name:'At the easel',pos:[9.945,3.811,1.605],target:[8.998,4.76,1.475],lens:38},
  {id:'Pianist',name:'The pianist',pos:[14.804,3.54,1.275],target:[13.55,4.034,1.08],lens:33}
 ]
 const ordered=[studio,sunsetView,rainView,federalView,skylineView,...cast.views.slice(0,4),...portraits,practice,...cast.views.slice(4),...views.filter(v=>!v.dusk&&v!==studio),...extra,aerial,...views.filter(v=>v.dusk)]
 const nozzle=ordered.findIndex(v=>v.id==='Nozzle')
 if(nozzle>=0){
  const [macro]=ordered.splice(nozzle,1)
  ordered.splice(1+ordered.findIndex(v=>v.id==='Printing'),0,macro)
 }
 ordered.splice(1+ordered.findIndex(v=>v.id==='Kitchen'),0,snacksView,kitchenSunset)
 ordered.splice(1+ordered.findIndex(v=>v.id==='Salon'),0,screening,waterfallView)
 preset.splice(0,preset.length,...ordered)
 makeLayers()
 water.attach(scene)
 const population=document.createElement('label')
 peopleToggle=document.createElement('input')
 peopleToggle.type='checkbox';peopleToggle.checked=true
 peopleToggle.onchange=()=>{cast.active(current,peopleToggle.checked);shadowUpdate()}
 population.append(peopleToggle,'Studio activity')
 $('choices').append(population)
 duel=createDuel({skinned:true})
 if(location.protocol.startsWith('http')&&!window.initFilm){
  portraitsReady().then(paint,paint)
 }else await portraitsReady()
 duel.root.position.fromArray(placement.position)
 duel.root.rotation.y=placement.yaw
 duel.root.name='Sword practice'
 duel.root.visible=false
 duel.root.traverse(o=>{
  if(!o.isMesh)return
  o.castShadow=o.receiveShadow=true
  for(const m of Array.isArray(o.material)?o.material:[o.material])if(!materials.has(m)){materials.add(m);lighting.prepare(m)}
 })
 scene.add(duel.root)
 const label=document.createElement('label'),input=document.createElement('input')
 input.type='checkbox'
 players={input,obj:duel.root}
 layers.push(players)
 input.onchange=()=>showActors(input.checked)
 label.append(input,'Sword practice')
 $('choices').append(label)
 ground=contactMap(renderer,model,layers,duel,materials,coarse)
 $('scrub').max=duel.duration
 resize()
}
function fit(){
 // Fit all eight corners at any viewport ratio while keeping the same oblique angle.
 const target=vector(aerial.target),direction=vector(aerial.pos).sub(target).normalize()
 const right=new T.Vector3().crossVectors(camera.up,direction).normalize()
 const up=new T.Vector3().crossVectors(direction,right)
 let distance=0
 const f=Math.tan(T.MathUtils.degToRad(camera.fov/2))
 for(const x of [-.3,49.3])for(const y of [-.3,20.8])for(const z of [-.2,5.7]){
  const p=vector([x,y,z]).sub(target)
  distance=Math.max(distance,p.dot(direction)+1.05*Math.max(Math.abs(p.dot(right))/(f*camera.aspect),Math.abs(p.dot(up))/f))
 }
 camera.position.copy(target).addScaledVector(direction,distance)
 orbit.target.copy(target)
 orbit.update()
}
function setFov(){
 camera.near=current.orbit?.42:.035
 const film=36/Math.max(camera.aspect,current===snacksView?.72:1.05)
 camera.fov=T.MathUtils.radToDeg(2*Math.atan(film/(2*(current.lens||25))))
 // Preserve the full width of an ensemble in portrait orientation. A
 // vertical FOV limit alone cuts off the performers at opposite edges.
 if(current.minimumWidth){
  const d=vector(current.pos).distanceTo(vector(current.target))
  const wide=T.MathUtils.radToDeg(2*Math.atan(current.minimumWidth/(2*d*camera.aspect)))
  camera.fov=Math.min(108,Math.max(wide,camera.fov))
 }
 if(current.practice){
  const d=vector(current.pos).distanceTo(vector(current.target))
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(current===practice?1.45:1.32,2.64/camera.aspect)/d))
 }
 camera.updateProjectionMatrix()
}
function resize(){
 if(!renderer||!camera)return
 const w=Math.max(1,stage.clientWidth), h=Math.max(1,stage.clientHeight)
 renderer.setPixelRatio(Math.min(2.25,Math.max(devicePixelRatio,1.17),Math.sqrt((coarse?2470000:4400000)/(w*h))))
 renderer.setSize(w,h,false)
 camera.aspect=w/h
 setFov()
 if(mode==='model'&&current.orbit){nav.reset();fit();nav.reset()}
 paint()
}
function resetView(){
 nav.reset()
 orbit.enabled=!!current.orbit
 setFov()
 if(current.orbit)fit()
 else {
  camera.position.copy(vector(current.pos))
  camera.lookAt(vector(current.target))
 }
 nav.reset()
 paint()
}
function buildStrip(){
 strip.replaceChildren()
 for(const view of active()){
  const button=document.createElement('button'),label=document.createElement('span')
  if(view.src){
   const img=document.createElement('img')
   img.alt=''
   img.src=view.src
   button.append(img)
  }else button.innerHTML='<svg aria-hidden="true"><use href="#'+(view.practice?'swords':'cube')+'"/></svg>'
  label.textContent=view.name
  button.append(label)
  button.onclick=()=>{if(mode==='gallery')autoOpen=false;select(view,mode)}
  strip.append(button)
 }
}
function select(view,to){
 if(!view)return
 const rebuild=mode!==to||!strip.children.length
 const switchType=!!current.orbit!==!!view.orbit||mode!==to
 const prev=current
 hold=lastFrame&&!reduce.matches&&to==='model'&&mode==='model'&&!view.orbit
 current=view
 mode=to
 const live=to==='model'
 if(cast){
  cast.active(view,live&&peopleToggle.checked)
  if(!live)sound.update(camera,view,false,false,0)
  if(!!prev.party!==!!current.party||!!prev.practice!==!!current.practice)shadowUpdate()
 }
 $('animate').hidden=!live||!!view.practice||!!view.orbit
 $('sound').hidden=!live
 $('audioPick').hidden=!live
 $('tourMark').textContent=live?'Virtual tour':'The Atelier'

 $('gallery').setAttribute('aria-pressed',String(!live))
 $('explore').setAttribute('aria-pressed',String(live))
 $('tools').hidden=!live
 showPanel(false)
 lightPanel(false)
 const i=active().indexOf(view===reverse?practice:view)
 $('current').textContent=view.name
 $('counter').textContent=pad(i+1)+' / '+pad(active().length)
 $('lens').textContent=view.practice?'12 s':view.lens?view.lens+' mm':''
 $('hint').textContent=!live?'':view.orbit?(coarse?'Drag to orbit. Pinch to zoom.':'Drag to orbit. Right-drag to pan. Scroll to zoom.'):(coarse?'Drag to look around. Pinch to move.':'Drag to look around. Move with W, A, S, D or scroll.')
 $('cropImage').hidden=live
 if(renderer)renderer.domElement.hidden=!live
 preview.hidden=live
 if(live){
  if(!settings||current.sky||prev.sky||!!prev.party!==!!current.party||!!prev.dusk!==!!current.dusk||switchType&&!!current.dusk)setSky(defaultSky(),true)
  else relight()
  if(current.practice&&(!prev.practice||current===prev))clock=duel.highlight
  if(switchType)defaults()
  else if(!!prev.practice!==!!current.practice||current.practice&&!duel.root.visible)showActors(!!current.practice)
  wireframe($('wireframe').getAttribute('aria-pressed')==='true')
  resetView()
 }else{
  if(nav)nav.reset()
  lastFrame=false
  play(false)
  $('player').hidden=true
  if(orbit)orbit.enabled=false
  preview.style.objectPosition='50% 50%'
  preview.src=view.src
  preview.alt='The Atelier, '+view.name
 }
 if(rebuild)buildStrip()
 if(live){
  const path=new URL(location.href)
  path.searchParams.set('scene',slug(view))
  if(!view.practice)path.searchParams.delete('t')
  if(location.protocol.startsWith('http')&&path.href!==location.href)history.replaceState(null,'',path)
  syncWeatherLink()
 }
 for(const [j,button] of [...strip.children].entries())button.setAttribute('aria-current',String(j===i))
 strip.children[i]?.scrollIntoView({block:'nearest',inline:'nearest'})
}
let autoOpen=true
async function explore(automatic=false){
 if(pending||mode==='model')return
 if(!model){
  pending=true
  $('explore').disabled=true
  if(automatic&&practice.src){
   preview.src=practice.src
   preview.alt='Daylight in the studio'
   $('current').textContent='Studio'
   $('lens').textContent=''
   $('counter').textContent=''
   $('status').classList.add('opening')
  }
  notice('Opening the 3D model…')
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  try {
   await init()
   notice('')
  }catch(e){
   if(automatic&&autoOpen&&stills.length)select(current,'gallery')
   console.error(e)
   notice(renderer?'The model could not load. Open Atelier.glb in a 3D viewer.':'3D needs WebGL 2. The gallery and PNG export still work.',6500)
   return
  }finally{$('status').classList.remove('opening');pending=false;$('explore').disabled=false}
 }
 if(!automatic||autoOpen){
  const landing=cueTime?.trim()?(direct==='reverse'?reverse:practice):direct&&[...preset,reverse].find(v=>slug(v)===direct)||preset[0]
  select(automatic?landing:current,'model')
  if(automatic&&['sky','time','weather','date','clouds'].some(k=>initial.has(k)))readWeatherLink()
 }
 // A review link can open on a particular pose. Normal visits keep autoplay.
 if(automatic&&autoOpen){
  const cue=cueTime
  if(cue?.trim() && Number(cue)>=0 && Number(cue)<duel.duration){
   play(false)
   clock=Number(cue)
   updatePlayer()
   paint()
  }
 }
}
function move(d){
 if(mode==='gallery')autoOpen=false
 const list=active()
 select(list[(list.indexOf(current===reverse?practice:current)+d+list.length)%list.length],mode)
}
let cropChosen=false,drag=null
function crop(fill){
 preview.classList.toggle('fill',fill)
 $('cropImage').setAttribute('aria-pressed',String(fill))
 preview.style.objectPosition='50% 50%'
}
$('cropImage').onclick=()=>{
 cropChosen=true
 crop(!preview.classList.contains('fill'))
}
preview.addEventListener('load',()=>{
 if(cropChosen)return
 const scale=(stage.clientWidth/stage.clientHeight)/(preview.naturalWidth/preview.naturalHeight)
 crop(preview.getAttribute('src')===practice.src||scale>.77&&scale<1.36)
})
preview.addEventListener('pointerdown',e=>{
 if(!preview.classList.contains('fill'))return
 preview.setPointerCapture(e.pointerId)
 const [u,v]=preview.style.objectPosition.split(' ').map(parseFloat)
 drag={x:e.clientX,y:e.clientY,u,v}
})
preview.addEventListener('pointermove',e=>{
 if(!drag)return
 const w=stage.clientWidth,h=stage.clientHeight
 const s=Math.max(w/preview.naturalWidth,h/preview.naturalHeight)
 const calc=(start,d,overflow)=>T.MathUtils.clamp(overflow>1?start-d*100/overflow:50,0,100)
 preview.style.objectPosition=calc(drag.u,e.clientX-drag.x,preview.naturalWidth*s-w)+'% '+calc(drag.v,e.clientY-drag.y,preview.naturalHeight*s-h)+'%'
})
preview.addEventListener('lostpointercapture',()=>drag=null)
$('explore').onclick=()=>explore()
$('gallery').hidden=!stills.length
$('gallery').onclick=()=>{
 autoOpen=false
 select(stills.includes(current)?current:stills[0],'gallery')
}
$('next').onclick=()=>move(1)
$('prev').onclick=()=>move(-1)
$('layers').onclick=()=>showPanel($('panel').hidden)
$('defaultLayers').onclick=defaults
$('wireframe').onclick=()=>wireframe(!scene.overrideMaterial)
$('resetView').onclick=resetView
$('fullscreen').hidden=!document.fullscreenEnabled
$('fullscreen').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{notice('Fullscreen is unavailable in this window.',3000)}
}
$('save').onclick=async()=>{
 let output
 if(mode==='model'){
  draw(performance.now(),true)
  output=renderer.domElement
 }else{
  await preview.decode()
  output=document.createElement('canvas')
  output.width=preview.naturalWidth; output.height=preview.naturalHeight
  output.getContext('2d').drawImage(preview,0,0)
 }
 const title=current.name.replace(/[^a-z0-9]+/gi,'-')
 // A synchronous PNG keeps the download inside the user's click in local-file viewers.
 const a=document.createElement('a')
 a.download='Atelier-'+title+'.png'
 a.href=output.toDataURL('image/png')
 document.body.append(a)
 a.click()
 a.remove()
}
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return
 if(e.key==='Escape'){showPanel(false);lightPanel(false)}
 if(e.target.matches('input,select,textarea'))return
 if(e.code==='Space'&&!$('player').hidden&&!e.target.matches('button')){e.preventDefault();play(!playing)}
 if(e.key==='ArrowRight')move(1)
 if(e.key==='ArrowLeft')move(-1)

})
stage.addEventListener('pointerdown',()=>{showPanel(false);lightPanel(false)})
new ResizeObserver(resize).observe(stage)
if(stills.length)select(current,'gallery')
explore(true)
