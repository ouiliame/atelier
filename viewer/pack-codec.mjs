// Each page is a sequence of [kind, uncompressed byte count, data] records.
// RGB photos and the GLB header pass through, geometry is delta coded by
// byte plane. UV and position resolution is 1/131072 (3.82 µm max error).
export const scale=c=>c<3||c===6||c===7?131072:32768
export function restoreRoomPage(page,asset,start){
 const input=new DataView(page.buffer,page.byteOffset,page.byteLength)
 let ptr=0
 while(ptr<page.length){
  const kind=input.getUint32(ptr,true),bytes=input.getUint32(ptr+4,true)
  ptr+=8
  if(!kind)asset.set(page.subarray(ptr,ptr+bytes),start)
  else{
   const index=kind===2,columns=index?1:kind/4,rows=bytes/kind
   const values=index?new Uint16Array(asset.buffer,start,rows):new Float32Array(asset.buffer,start,rows*columns)
   for(let c=0;c<columns;c++){
    const k=ptr+c*rows*4,inv=index?1:1/scale(c)
    let x=0
    for(let i=0;i<rows;i++){
     let d=page[k+i]|page[k+i+rows]<<8
     if(!index)d|=page[k+i+2*rows]<<16|page[k+i+3*rows]<<24
     x+=(d>>>1)^-(d&1)
     values[i*columns+c]=x*inv
    }
   }
  }
  start+=bytes;ptr+=bytes
 }
 if(ptr!==page.length)throw Error('Invalid studio page')
 return start
}

// The baked probe volumes round-trip byte for byte. Split their interleaved
// channels before delta coding to exploit spatial coherence on the X axis.
export function lightChannels(bytes,encode=false){
 const n=bytes.length/8,out=new Uint8Array(bytes.length)
 for(let c=0;c<8;c++){
  let last=0
  for(let j=0;j<n;j++){
   const i=(c&3)+4*j+(c>=4?n*4:0),k=c*n+j
   if(encode){out[k]=bytes[i]-last;last=bytes[i]}
   else out[i]=last=(bytes[k]+last)&255
  }
 }
 return out
}
