import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {restoreRoomPage,scale,lightChannels} from './pack-codec.mjs'

function delta(input,kind){
 const index=kind===2,columns=index?1:kind/4,rows=input.length/columns
 const out=Buffer.alloc(rows*kind)
 for(let c=0;c<columns;c++){
  const step=index?1:scale(c)
  let last=0
  for(let i=0;i<rows;i++){
   const x=Math.round(input[i*columns+c]*step)
   let d=x-last
   last=x
   if(index)d=d<<16>>16
   else if(!Number.isFinite(x)||x!==(x|0))throw Error('Geometry exceeds fixed-point range')
   const u=(d<<1)^(d>>31)
   const k=c*rows*4+i
   out[k]=u;out[k+rows]=u>>>8
   if(!index){out[k+2*rows]=u>>>16;out[k+3*rows]=u>>>24}
  }
 }
 return out
}

export function packScene(file,light,put){
 const glb=readFileSync(file)
 const store=(base,bytes,ext='bin')=>{
  const id=createHash('sha256').update(bytes).digest('hex').slice(0,16)
  const path='model/'+base+'-'+id+'.'+ext
  put(path,bytes)
  return {path,length:bytes.length}
 }
 const headerLength=glb.readUInt32LE(12),doc=JSON.parse(glb.subarray(20,20+headerLength))
 const view=i=>doc.bufferViews[i]
 const data=i=>glb.subarray(28+headerLength+view(i).byteOffset,28+headerLength+view(i).byteOffset+view(i).byteLength)
 const images=new Map(),textures=[]
 const worker=fileURLToPath(new URL('./texture-previews.mjs',import.meta.url))
 const thumbnails=JSON.parse(execFileSync(process.execPath,[worker,file,JSON.stringify(doc.images.map(({bufferView:i})=>[i,28+headerLength+view(i).byteOffset,view(i).byteLength]).filter(a=>a[2]>=80000))],{maxBuffer:8*1024*1024}))
 for(const image of doc.images){
  const b=data(image.bufferView)
  if(b.length<80000){images.set(image.bufferView,b);continue}
  assert.equal(image.mimeType,'image/jpeg')
  const small=Buffer.from(thumbnails[image.bufferView],'base64')
  textures.push({name:image.name,...store('surface',b,'jpg')})
  images.set(image.bufferView,small)
 }
 const frames=new Map(),checks=[]
 for(const m of doc.meshes)for(const primitive of m.primitives){
  const pos=doc.accessors[primitive.attributes.POSITION],idx=doc.accessors[primitive.indices]
  const v=view(pos.bufferView),cols=v.byteStride/4
  assert([6,12].includes(cols)&&idx.componentType===5123&&pos.count<65535)
  assert(!frames.has(pos.bufferView)&&!frames.has(idx.bufferView))
  const attr=data(pos.bufferView),tri=data(idx.bufferView)
  const points=new Float32Array(attr.buffer,attr.byteOffset,attr.length/4)
  const faces=new Uint16Array(tri.buffer,tri.byteOffset,tri.length/2)
  const vertices=new Float32Array(points.length),indices=new Uint16Array(faces.length)
  // Preserve triangle order and winding. Visit each vertex in draw order
  // so adjacent positions, normals and indices have short differences.
  const remap=new Int32Array(pos.count).fill(-1)
  let count=0
  for(let i=0;i<faces.length;i++){
   const old=faces[i]
   if(remap[old]===-1){
    const start=old*cols
    vertices.set(points.subarray(start,start+cols),count*cols)
    remap[old]=count++
   }
   indices[i]=remap[old]
  }
  assert.equal(count,pos.count)
  frames.set(pos.bufferView,delta(vertices,v.byteStride))
  frames.set(idx.bufferView,delta(indices,2))
  checks.push({v,vertices,ix:view(idx.bufferView),indices,cols})
 }
 const records=[]
 let bytes=0
 doc.bufferViews.forEach((v,i)=>{
  const chunk=images.get(i)||frames.get(i)
  v.byteOffset=bytes
  v.byteLength=chunk.length
  const size=(v.byteLength+3)&~3
  records.push([images.has(i)?0:v.byteStride||2,chunk])
  if(size>chunk.length)records.push([0,Buffer.alloc(size-chunk.length)])
  bytes+=size
 })
 doc.buffers[0].byteLength=bytes
 const json=Buffer.from(JSON.stringify(doc)),header=Buffer.alloc(28+((json.length+3)&~3),32)
 const size=header.length+bytes
 header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(size,8)
 header.writeUInt32LE(header.length-28,12);header.write('JSON',16);json.copy(header,20)
 header.writeUInt32LE(bytes,header.length-8);header.writeUInt32LE(0x004e4942,header.length-4)
 records.unshift([0,header])
 const pages=[],test=new Uint8Array(size)
 let parts=[],offset=0,length=0
 function flush(){
  const zipped=gzipSync(Buffer.concat(parts),{level:8})
  const start=offset-length
  const decoded=restoreRoomPage(gunzipSync(zipped),test,start)
  assert.equal(decoded,offset)
  pages.push({...store('mesh',zipped),start,end:offset})
  parts=[];length=0
 }
 for(const [kind,chunk] of records){
  const meta=Buffer.alloc(8)
  meta.writeUInt32LE(kind);meta.writeUInt32LE(chunk.length,4)
  parts.push(meta,chunk)
  length+=chunk.length;offset+=chunk.length
  if(length>4300000)flush()
 }
 if(length)flush()
 assert.equal(offset,size)
 for(const {v,vertices,ix,indices,cols} of checks){
  const p=new Float32Array(test.buffer,header.length+v.byteOffset,vertices.length)
  for(let i=0;i<p.length;i++)if(Math.abs(p[i]-vertices[i])>.50001/scale(i%cols))throw Error('Geometry precision')
  assert.deepEqual(new Uint16Array(test.buffer,header.length+ix.byteOffset,indices.length),indices)
 }
 for(const [i,b] of images)assert(b.equals(test.subarray(header.length+view(i).byteOffset,header.length+view(i).byteOffset+b.length)))
 const encoded=gzipSync(lightChannels(light,true),{level:8})
 assert(light.equals(lightChannels(gunzipSync(encoded))))
 const irradiance=store('field',encoded)
 const bytesOf=list=>list.reduce((n,p)=>n+p.length,0)
 console.log('First load',bytesOf(pages),'geometry and preview bytes +',encoded.length,'lighting. Deferred original JPEGs',bytesOf(textures))
 return {pages,textures,irradiance,size}
}
