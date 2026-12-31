// Bake the procedural rig to ordinary glTF translation and rotation channels.
// Chromium supplies the lossless PNG encoder used by the Three exporter.
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { placement,practice,reverse } from './staging.js'

const here=dirname(fileURLToPath(import.meta.url))
const dir=resolve(process.argv[2]||resolve(here,'../Atelier'))
const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})
try{
 const p=await browser.newPage()
 p.on('console',m=>console.log(m.text()))
 const code=await build({stdin:{resolveDir:here,contents:`
 import * as T from 'three'
 import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
 import {bakeFaces} from './face-export.js'
 import {portraitsReady} from './heads.js'
 import {createDuel} from './duel.js'
 window.bake=async()=>{
  const duel=createDuel()
  await portraitsReady()
  const parts=duel.root.children.flatMap(p=>p.children)
  const fps=60, last=duel.duration*fps
  const frames=parts.map(p=>({p,pos:[],rot:[],prev:new T.Quaternion()}))
  if(new Set(parts.map(p=>p.name)).size!==parts.length)throw new Error('Duplicate joint')
  const faces=[]
  duel.root.traverse(o=>{if(o.morphTargetInfluences?.length)faces.push({o,values:[]})})
  const times=[]
  for(let i=0;i<=last;i++){
   times.push(i/fps)
   duel.pose(i/fps)
   for(const {o,values} of faces)values.push(...o.morphTargetInfluences)
   for(const {p,pos,rot,prev} of frames){
    const q=p.quaternion.clone().normalize()
    if(prev.dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w)
    prev.copy(q)
    pos.push(...p.position.toArray())
    rot.push(...q.toArray())
   }
  }
  const tracks=[]
  for(const {p,pos,rot} of frames){
   if(!pos.every(Number.isFinite)||!rot.every(Number.isFinite))throw new Error(p.name)
   const loop=new T.Vector3().fromArray(pos).distanceTo(new T.Vector3().fromArray(pos,pos.length-3))
   if(loop>1e-5||new T.Quaternion().fromArray(rot).angleTo(new T.Quaternion().fromArray(rot,rot.length-4))>1e-5)throw new Error('Open loop '+p.name)
   tracks.push(new T.VectorKeyframeTrack(p.name+'.position',times,pos),new T.QuaternionKeyframeTrack(p.name+'.quaternion',times,rot))
  }
  for(const {o,values} of faces)tracks.push(new T.NumberKeyframeTrack(o.uuid+'.morphTargetInfluences',times,values))
  const clip=new T.AnimationClip('Sword practice',duel.duration,tracks)
  duel.pose(duel.highlight)
  duel.root.userData={duration:duel.duration,highlight:duel.highlight,units:'meters',fps}
  const scene=new T.Scene()
  scene.add(duel.root)
  bakeFaces(scene)
  const bytes=await new GLTFExporter().parseAsync(scene,{binary:true,animations:[clip],trs:true})
  const blob=new Blob([bytes],{type:'model/gltf-binary'})
  return await new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result.split(',')[1])
   reader.onerror=reject
   reader.readAsDataURL(blob)
  })
 }
 `},bundle:true,write:false,format:'iife'})
 await p.addScriptTag({content:code.outputFiles[0].text})
 const actor=Buffer.from(await p.evaluate(()=>window.bake()),'base64')
 const room=readFileSync(resolve(dir,'Atelier.glb'))
 const merged=compose(room,actor)
 writeFileSync(resolve(dir,'Sword-Practice.glb'),actor)
 writeFileSync(resolve(dir,'Atelier-Animated.glb'),merged)
 console.log('Duel',actor.length,'bytes. Room and duel',merged.length,'bytes.')
}finally{await browser.close()}

// Retain Blender's original vertex streams, texture bytes and instancing.
function decode(bytes){
 const end=20+bytes.readUInt32LE(12)
 const tree=JSON.parse(bytes.toString('utf8',20,end))
 if(tree.buffers.length!==1||tree.skins||tree.cameras||tree.extensionsUsed?.length)throw new Error('Expected one uncompressed GLB without skins, extensions or cameras')
 return [tree,bytes.subarray(end+8)]
}
function compose(room,actors){
 const [g,roomData]=decode(room),[a,actorData]=decode(actors)
 const off=k=>g[k]?.length??0
 const add=(o,key,k)=>{if(o[key]!==undefined)o[key]+=off(k)}
 for(const n of a.nodes){
  add(n,'mesh','meshes')
  if(n.children)n.children=n.children.map(i=>i+off('nodes'))
 }
 for(const m of a.meshes)for(const p of m.primitives){
  add(p,'indices','accessors')
  add(p,'material','materials')
  for(const key in p.attributes)add(p.attributes,key,'accessors')
  // Relative eyelid and lip targets use the same accessor space as the base.
  for(const shape of p.targets||[])for(const key in shape)add(shape,key,'accessors')
 }
 for(const x of a.accessors)add(x,'bufferView','bufferViews')
 for(const s of a.bufferViews)s.byteOffset=(s.byteOffset||0)+roomData.length
 for(const t of a.textures||[]){add(t,'source','images');add(t,'sampler','samplers')}
 for(const t of a.images||[])add(t,'bufferView','bufferViews')
 function textures(x){
  for(const [key,v] of Object.entries(x))if(v&&typeof v==='object'){
   if(key.endsWith('Texture'))add(v,'index','textures')
   else textures(v)
  }
 }
 for(const m of a.materials)textures(m)
 for(const anim of a.animations){
  for(const ch of anim.channels)add(ch.target,'node','nodes')
  for(const s of anim.samplers){add(s,'input','accessors');add(s,'output','accessors')}
 }
 for(const root of a.scenes[a.scene].nodes){
  a.nodes[root].extras.views=[practice,reverse]
  a.nodes[root].translation=placement.position
  a.nodes[root].rotation=[0,Math.sin(placement.yaw/2),0,Math.cos(placement.yaw/2)]
  g.scenes[g.scene].nodes.push(root+off('nodes'))
 }
 for(const key of ['nodes','meshes','materials','textures','images','samplers','animations','accessors','bufferViews']){
  if(a[key])g[key]=[...(g[key]||[]),...a[key]]
 }
 const bin=Buffer.concat([roomData,actorData])
 g.buffers[0].byteLength=bin.length
 const json=Buffer.from(JSON.stringify(g))
 const meta=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
 const header=Buffer.alloc(20),bh=Buffer.alloc(8)
 header.write('glTF')
 header.writeUInt32LE(2,4)
 header.writeUInt32LE(28+meta.length+bin.length,8)
 header.writeUInt32LE(meta.length,12)
 header.write('JSON',16)
 bh.writeUInt32LE(bin.length,0)
 bh.write('BIN',4)
 return Buffer.concat([header,meta,bh,bin])
}
