import {setIrradiance} from './field.js'
import {gunzipSync} from 'three/addons/libs/fflate.module.js'
import {restoreRoomPage,lightChannels} from './pack-codec.mjs'

// Start all versioned pages together. Inflate as packets arrive, then
// decode each page into its final slot, independently of completion order.
async function loadRoom(){
 const files=[LIGHT_FILE,...ROOM_FILES]
 const total=files.reduce((n,x)=>n+x.length,0),asset=new Uint8Array(ROOM_SIZE)
 let loaded=0,last=-1
 const controller=new AbortController(),signal=controller.signal
 const report=()=>{
  const pct=Math.floor(loaded*100/total)
  if(last===pct)return
  last=pct
  if(autoOpen||!$('status').hidden)notice(pct===100?'Lighting the room…':'Opening the 3D model · '+pct+'%')
 }
 async function chunk({path,length,start,end}){
  let credited=0
  for(let attempt=0;attempt<3;attempt++){
   if(signal.aborted)throw signal.reason
   const req=new AbortController(),abort=()=>req.abort()
   signal.addEventListener('abort',abort,{once:true})
   let timer
   const watch=()=>{clearTimeout(timer);timer=setTimeout(abort,25000)}
   try{
    watch()
    const res=await fetch(attempt?path+'?partRetry='+attempt:path,{signal:req.signal,cache:attempt?'reload':'default'})
    if(!res.ok||!res.body)throw Error('Room data unavailable')
    let received=0
    const progress=bytes=>{
     watch()
     received+=bytes
     if(received>length)throw Error('Unexpected room segment')
     if(received>credited){loaded+=received-credited;credited=received;report()}
    }
    let raw
    if(typeof DecompressionStream==='function'&&typeof TransformStream==='function'){
     const meter=new TransformStream({transform(part,out){progress(part.length);out.enqueue(part)}})
     const stream=res.body.pipeThrough(meter).pipeThrough(new DecompressionStream('gzip'))
     raw=new Uint8Array(await new Response(stream).arrayBuffer())
    }else{
     const bytes=new Uint8Array(length),reader=res.body.getReader()
     while(true){
      const {done,value}=await reader.read()
      if(done)break
      bytes.set(value,received);progress(value.length)
     }
     raw=gunzipSync(bytes)
    }
    if(received!==length)throw Error('Incomplete room data')
    if(start===undefined)setIrradiance(lightChannels(raw))
    else if(restoreRoomPage(raw,asset,start)!==end)throw Error('Invalid model page')
    return
   }catch(error){
    abort()
    if(signal.aborted||attempt===2)throw error
    await new Promise(resolve=>setTimeout(resolve,250*2**attempt))
   }finally{clearTimeout(timer);signal.removeEventListener('abort',abort)}
  }
 }
 try{
  await Promise.all(files.map(chunk))
  return {asset:asset.buffer}
 }catch(error){controller.abort();throw error}
}

// Wait until the first 3D frame is on screen before requesting the original
// JPEGs. Keep texture identities so cloned materials and shader uniforms see
// the update, and discard immutable GPU allocations before changing size.
let refining=false
function refineRoom(){
 if(refining||!model)return
 refining=true
 requestAnimationFrame(()=>{
  const queue=SURFACE_FILES.slice(),textures=new Set(),batch=[]
  const step=Math.ceil(queue.length/4)
  // Group GPU uploads and invalidate the cached room at most four times.
  function apply(){
   if(!batch.length)return
   for(const {all,image} of batch.splice(0)){
    // Three caches GPU storage by Source as well as Texture. A fresh
    // source avoids texSubImage2D into a 384 px allocation after resize.
    for(const t of all)t.dispose()
    const resized=new T.TextureSource(image)
    for(const t of all){t.source=resized;t.needsUpdate=true}
   }
   revision++;paint()
  }
  function collect(m){
   if(!m)return
   for(const tex of Object.values(m))if(tex?.isTexture)textures.add(tex)
   if(m.uniforms)for(const u of Object.values(m.uniforms))if(u?.value?.isTexture)textures.add(u.value)
  }
  materials.forEach(collect)
  scene.traverse(o=>{if(o.material)[o.material].flat().forEach(collect)})
  async function next(){
   while(queue.length){
    const {name,path,length}=queue.shift()
    const group=[...textures].filter(t=>t.name===name)
    if(!group.length)continue
    const sources=new Set(group.map(t=>t.source))
    const all=[...textures].filter(t=>sources.has(t.source))
    for(let attempt=0;attempt<3;attempt++){
     try{
      const reply=await fetch(attempt?path+'?surfaceRetry='+attempt:path,{priority:'low',signal:AbortSignal.timeout?.(60000)})
      if(!reply.ok)throw Error('Missing surface')
      const blob=await reply.blob()
      if(blob.size!==length)throw Error('Incomplete surface')
      let image
      if(typeof createImageBitmap==='function'){
       try{image=await createImageBitmap(blob,{colorSpaceConversion:'none'})}catch{}
      }
      if(!image){
       image=new Image()
       image.src=URL.createObjectURL(blob)
       try{await image.decode()}finally{URL.revokeObjectURL(image.src)}
      }
      batch.push({all,image})
      if(batch.length>=step)apply()
      break
     }catch{
      // A lost high-resolution download always leaves a usable preview.
      if(attempt<2)await new Promise(r=>setTimeout(r,500*(attempt+1)))
     }
    }
   }
  }
  Promise.all([next(),next(),next()]).then(apply)
 })
}
