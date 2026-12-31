import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'
import {Vector3} from 'three'
import {handSocket} from './portraits.js'
import {createDuel} from './duel.js'
import {placement} from './staging.js'

const dir=resolve(process.argv[2]||resolve(dirname(fileURLToPath(import.meta.url)),'../Atelier'))
const rig=createDuel()
// Test the hand, cuff and actual forearm at sub-frame times, including
// release and regrasp. Angles are visual tolerances for this particular rig.
function checkGrips(){
 const previous=new Map()
 let peak=0,rest=0
 for(let frame=0;frame<=rig.duration*120;frame++){
  const t=frame/120
  rig.pose(t)
  for(const actor of rig.root.children){
   const part=name=>actor.getObjectByName(actor.name+'_'+name)
   const sword=part('Sword')
   const axis=new Vector3(0,0,1).applyQuaternion(sword.quaternion)
   assert.ok(sword.position.y+axis.y*1.012>0,'Blade below ground at '+t)
   for(const [s,side] of [[-1,'R_'],[1,'L_']]){
    const arm=part(side+'Forearm'), hand=part(side+'Hand')
    const id=hand.name+' at '+t+'s'
    const forearm=new Vector3(0,-1,0).applyQuaternion(arm.quaternion)
    const wrist=handSocket(s).applyQuaternion(hand.quaternion).add(hand.position)
    const end=arm.position.clone().addScaledVector(forearm,.274)
    assert.ok(wrist.distanceTo(end)<.0001,'Disconnected wrist '+id)
    const knuckle=new Vector3(-s*.027,.012,.011).applyQuaternion(hand.quaternion).add(hand.position)
    const bend=forearm.angleTo(knuckle.sub(wrist))*180/Math.PI
    peak=Math.max(peak,bend)
    if(hand.name==='Jacket_R_Hand' && t>=9.25 && t<=10.37)rest=Math.max(rest,bend)
    assert.ok(bend<35,'Wrist bend '+id)
    const onHandle=sword.position.clone().addScaledVector(axis,-s*.057)
    const distance=hand.position.distanceTo(onHandle)
    const support=hand.name==='Jacket_L_Hand'
    if(!support||t<=8.79||t>=10.79){
     assert.ok(distance<.0001,'Grip drift '+id)
     assert.ok(axis.angleTo(new Vector3(0,0,1).applyQuaternion(hand.quaternion))<.001,'Misaligned palm '+id)
    }else if(t>=9.25&&t<=10.37)assert.ok(distance>.15,'Missing release '+id)
    const local=wrist.clone().sub(sword.position).applyQuaternion(sword.quaternion.clone().invert())
    assert.ok(Math.hypot(local.x,local.y,Math.max(0,-.17-local.z,local.z-.115))>.052,'Cuff hits hilt '+id)
    if(previous.has(hand))assert.ok(hand.quaternion.angleTo(previous.get(hand))<.12,'Hand roll jumped '+id)
    previous.set(hand,hand.quaternion.clone())
   }
  }
 }
 assert.ok(rest<23,'Bent sword hand during the low guard')
 console.log('Grip and release checks passed. Maximum modeled bend',peak.toFixed(1),'degrees, low guard',rest.toFixed(1))
}
checkGrips()
const parts=rig.root.children.flatMap(p=>p.children)
for(const file of ['Sword-Practice.glb','Atelier-Animated.glb']){
 const data=readFileSync(resolve(dir,file))
 assert.equal(data.toString('utf8',0,4),'glTF')
 assert.equal(data.readUInt32LE(8),data.length)
 const end=20+data.readUInt32LE(12)
 const gltf=JSON.parse(data.toString('utf8',20,end))
 const root=gltf.nodes.find(n=>n.name===rig.root.name)
 assert.equal(root.extras.duration,rig.duration)
 if(file.startsWith('Atelier'))assert.deepEqual(root.translation,placement.position)
 let morphCount=0
 for(const mesh of gltf.meshes)for(const p of mesh.primitives)for(const morph of p.targets||[]){
  assert.equal(gltf.accessors[morph.POSITION].count,gltf.accessors[p.attributes.POSITION].count)
  morphCount++
 }
 assert.ok(morphCount>=4,'Missing mouth or eyelid geometry')
 const animation=gltf.animations[0]
 assert.equal(animation.channels.length,parts.length*2+2)
 function sample(index,frame,n){
  const a=gltf.accessors[index],v=gltf.bufferViews[a.bufferView]
  assert.equal(a.componentType,5126)
  const offset=end+8+(v.byteOffset||0)+(a.byteOffset||0)+frame*(v.byteStride||4*n)
  return Array.from({length:n},(_,i)=>data.readFloatLE(offset+4*i))
 }
 for(const t of [0,.96,1.75,3.36,rig.highlight,6.04,8.2,8.82,9.07,9.7,10.62,10.91,rig.duration]){
  const frame=Math.round(t*root.extras.fps)
  rig.pose(frame/root.extras.fps)
  for(const channel of animation.channels){
   const part=parts.find(p=>p.name===gltf.nodes[channel.target.node].name)
   if(channel.target.path==='weights'){
    const node=gltf.nodes[channel.target.node]
    const mesh=gltf.meshes[node.mesh],targets=mesh.primitives[0].targets.length
    let source
    rig.root.traverse(o=>{if(o.name===node.name)source=o})
    assert.ok(source?.morphTargetInfluences.length===targets)
    const values=sample(animation.samplers[channel.sampler].output,frame,targets)
    assert.ok(values.every((v,i)=>Math.abs(v-source.morphTargetInfluences[i])<.00001),'Face pose '+frame)
    continue
   }
   assert.ok(part)
   const expected=channel.target.path==='rotation'?part.quaternion.toArray():part.position.toArray()
   const sampler=animation.samplers[channel.sampler]
   const actual=sample(sampler.output,frame,expected.length)
   const sign=expected.length===4&&actual.reduce((sum,v,i)=>sum+expected[i]*v,0)<0?-1:1
   assert.ok(actual.every((v,i)=>Math.abs(v-sign*expected[i])<.00001),part.name+' frame '+frame)
  }
 }
 console.log(file,'matches the live rig')
}
const browser=await chromium.launch({...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),args:['--enable-gpu','--enable-unsafe-swiftshader',...(process.platform==='darwin'?['--use-angle=metal']:[])]})
try{
 const p=await browser.newPage({viewport:{width:1160,height:790},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
 const url=pathToFileURL(resolve(dir,'Explore.html')).href
 await p.goto(url)
 await p.locator('#stage canvas:visible').waitFor()
 assert.equal(await p.locator('#current').textContent(),'Studio')
 await p.goto(url+'?scene=duel')
 const by=id=>p.locator('#'+id)
 await by('player').waitFor()
 assert.equal(await by('play').getAttribute('aria-label'),'Play')
 assert.equal(+await by('scrub').inputValue(),rig.highlight)
 await by('reverse').click()
 assert.equal(await by('current').textContent(),'Reverse angle')
 await by('speed').click()
 await p.waitForFunction(t=>+document.getElementById('scrub').value>t,rig.highlight+.12)
 await by('play').click()
 await by('sunlight').click()
 await by('pearl').click()
 await by('weather').selectOption('rain')
 await by('sunset').click()
 assert.equal(await by('weather').inputValue(),'rain')
 assert.match(await by('solarPosition').textContent(),/^240\.[6-8]°/)
 await by('weather').selectOption('marine')
 await by('dusk').click()
 await by('relight').click()
 await by('layers').click()
 await p.locator('#choices input').last().uncheck()
 assert.ok(await by('player').isHidden())
 await by('defaultLayers').click()
 await by('layers').click()
 for(const name of ['Studio','At the desks','Music','3D printing','Painting','Opening night','Cello & decks','By the kitchen','Kitchen','Vegan snacks','Rain on Mission','Sunset','Federal Building','Coffee bar','Waterfall','The pianist','At the easel','Yellow sofa','Meeting room','Corner office','Window booth','Cutaway','Sword practice']){
  await p.locator('#strip button').filter({hasText:new RegExp('^'+name+'$')}).first().click()
  assert.equal(await by('current').textContent(),name)
 }
 await p.setViewportSize({width:375,height:780})
 await by('reverse').click()
 const dimensions=await p.evaluate(()=>[document.body.scrollWidth,innerWidth])
 assert.equal(...dimensions)
 await by('gallery').click()
 assert.equal(await p.locator('#strip button').count(),14)
 assert.deepEqual(errors,[])
 console.log('Playback, light, layers, mobile layout and gallery passed')
}finally{await browser.close()}
