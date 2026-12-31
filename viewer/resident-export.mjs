// Reusable residents. Export local tracks, skin weights, rest-pose inverse
// matrices and facial expression samples. Run node viewer/resident-export.mjs Atelier
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {writeFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const here=dirname(fileURLToPath(import.meta.url))
const out=resolve(process.argv[2]||'.','Residents')
mkdirSync(out,{recursive:true})
const bundle=await build({bundle:true,write:false,format:'iife',stdin:{resolveDir:here,contents:`
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {person} from './people.js'
import {bakeFaces} from './face-export.js'
import {portraitsReady} from './heads.js'
window.buildResident=async function(kind,style,label){
 const scene=new T.Scene()
 const {root,pose}=person({kind,style})
 scene.add(root)
 await portraitsReady()
 root.name=label
 const fps=30,duration=8,n=fps*duration
 const data=[],times=[]
 root.traverse(o=>{
  // The exporter composites roughness and metalness with Canvas.drawImage.
  // A raw DataTexture is not a CanvasImageSource. Keep its RGBA rows and UV
  // orientation intact while promoting it to a canvas for the export.
  for(const mat of [o.material].flat())if(mat?.roughnessMap?.isDataTexture){
   const src=mat.roughnessMap,{width,height,data}=src.image
   const c=document.createElement('canvas')
   c.width=width;c.height=height
   c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),width,height),0,0)
   const t=new T.CanvasTexture(c)
   t.flipY=src.flipY;t.wrapS=src.wrapS;t.wrapT=src.wrapT
   mat.roughnessMap=t
  }
  if(o.isSkinnedMesh){
   o.normalizeSkinWeights()
   if(o.skeleton.bones.length<30)throw Error('Expected a connected human armature')
   const bones=o.skeleton.bones
   if(bones.filter(b=>!b.parent.isBone).length!==1)throw Error('Rig has disconnected joints')
  }
  const keys=['position','quaternion','scale']
  if(o.morphTargetInfluences?.length)keys.push('morphTargetInfluences')
  for(const k of keys)data.push({o,k,v:[]})
 })
 const proof=[]
 for(let i=0;i<=n;i++){
  times.push(i/fps)
  pose(i/fps)
  for(const {o,k,v} of data){
   const a=k==='morphTargetInfluences'?[...o[k]]:o[k].toArray()
   if(k==='quaternion'&&i>0&&a.reduce((n,t,j)=>n+t*v[v.length-4+j],0)<0)
    for(let j=0;j<4;j++)a[j]*=-1
   v.push(...a)
  }
  if(i%60===0){
   root.updateMatrixWorld(true)
   const frame={}
   root.traverse(o=>{if(o.isBone)frame[o.name]=o.matrixWorld.clone()})
   proof.push([i/fps,frame])
  }
 }
 const tracks=[]
 for(const {o,k,v} of data){
  if(!v.every(Number.isFinite))throw Error('Invalid track '+o.name+'.'+k)
  const size=v.length/times.length
  if(v.every((x,i)=>Math.abs(x-v[i%size])<1e-6))continue
  const Type=k==='quaternion'?T.QuaternionKeyframeTrack:k==='morphTargetInfluences'?T.NumberKeyframeTrack:T.VectorKeyframeTrack
  tracks.push(new Type(o.uuid+'.'+k,times,v))
 }
 pose(0);root.updateMatrixWorld(true)
 const clip=new T.AnimationClip(label,duration,tracks)
 root.userData={units:'m',kind,duration,fps,loop:false,axis:'+Y',front:'+Z'}
 bakeFaces(scene)
 const bytes=await new GLTFExporter().parseAsync(scene,{binary:true,animations:[clip],trs:true,onlyVisible:false})
 const copy=await new GLTFLoader().parseAsync(bytes,'')
 const mixer=new T.AnimationMixer(copy.scene)
 const play=mixer.clipAction(copy.animations[0])
 play.setLoop(T.LoopOnce,1);play.clampWhenFinished=true;play.play()
 // Round trip the same world-space joint transforms through a fresh loader.
 for(const [t,frame] of proof){
  mixer.setTime(t)
  copy.scene.updateMatrixWorld(true)
  for(const [key,matrix] of Object.entries(frame)){
   const dest=copy.scene.getObjectByName(key)
   const error=Math.max(...dest.matrixWorld.elements.map((a,j)=>Math.abs(a-matrix.elements[j])))
   if(error>.0003)throw Error('Export drift '+label+' '+key+' at '+t+': '+error)
  }
 }
 const reader=new FileReader()
 return await new Promise((resolve,reject)=>{
  reader.onload=()=>resolve(reader.result.split(',')[1])
  reader.onerror=()=>reject(reader.error)
  reader.readAsDataURL(new Blob([bytes]))
 })
}
`}})
const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'})
try{
 for(const [label,kind,style] of [['Pianist','piano',12],['Painter','artist',14],['Designer','desk',5],['Maker','maker',13],['Guest','party',16]]){
  const page=await browser.newPage()
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,140))})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const glb=Buffer.from(await page.evaluate(args=>window.buildResident(...args),[kind,style,label]),'base64')
  const data=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
  if(!data.skins?.length||!data.animations?.length||!data.animations[0].channels.some(ch=>ch.target.path==='weights'))
   throw Error('Expected skeletal and facial animation')
  console.log(label,glb.length,'bytes,',data.skins[0].joints.length,'bones,',data.animations[0].channels.length,'tracks')
  writeFileSync(resolve(out,label+'.glb'),glb)
  await page.close()
 }
}finally{await browser.close()}
