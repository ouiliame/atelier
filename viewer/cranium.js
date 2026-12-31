// Recover the original hm08 quads (headpack emits ABC, ACD) and build a
// shared Catmull–Clark stencil. The skin, UVs and expression deltas all
// follow exactly the same subdivision, including the eye and mouth borders.
import * as T from 'three'
const {abs,min,max,exp}=Math
const bell=(x,w)=>exp(-x*x/(w*w))
const arc=(a,b,t)=>a+(b-a)*t
function topology(tri,n,neutral){
 const edges=[],seen=new Map(),rings=Array.from({length:n},()=>[]),quads=[]
 for(let k=0;k<tri.length;k+=6){
  const p=[tri[k],tri[k+1],tri[k+2],tri[k+5]],quad=[]
  for(let i=0;i<4;i++){
   const a=p[i],b=p[(i+1)%4],key=min(a,b)*n+max(a,b)
   if(!seen.has(key)){
    seen.set(key,edges.length)
    rings[a].push(edges.length)
    rings[b].push(edges.length)
    edges.push([a,b])
   }
   const edge=seen.get(key)
   edges[edge].push(quads.length)
   quad.push(edge)
  }
  quads.push({p,quad})
 }
 const m=n+edges.length,size=m+quads.length
 const boundary=new Map()
 const refined=[]
 quads.forEach(({p,quad},j)=>{
  for(let k=0;k<4;k++){
   const a=p[k],b=n+quad[k],c=m+j,d=n+quad[(k+3)%4]
   refined.push(a,b,c,a,c,d)
   if(edges[quad[k]].length===3){boundary.set(a,b);boundary.set(b,p[(k+1)%4])}
  }
 })
 const links=Array.from({length:size},()=>[])
 for(let i=0;i<refined.length;i+=6){
  const quad=[refined[i],refined[i+1],refined[i+2],refined[i+5]]
  for(let j=0;j<4;j++)links[quad[j]].push(quad[(j+1)%4])
 }
 const borders=rings.map((list,i)=>list.filter(e=>edges[e].length===3).map(e=>edges[e][0]+edges[e][1]-i))
 const reference=refine(neutral,3)
 const traces=[]
 while(boundary.size){
  let i=boundary.keys().next().value
  const ring=[]
  while(boundary.has(i)){ring.push(i);const j=boundary.get(i);boundary.delete(i);i=j}
  if(ring.length<100){
   // Distance in edge loops keeps the two sides of a closed lip distinct
   // even when their physical separation is smaller than a skin pore.
   const sorted=ring.slice().sort((a,b)=>reference[a*3]-reference[b*3])
   const start=ring.indexOf(sorted[0]),loop=ring.slice(start).concat(ring.slice(0,start+1))
   const end=loop.indexOf(sorted.at(-1))
   let upper=loop.slice(0,end+1),lower=loop.slice(end).reverse()
   if(upper.length<lower.length)[upper,lower]=[lower,upper]
   const side=new Int8Array(size)
   const queue=[...upper,...lower]
   for(const i of upper)side[i]=1
   for(const i of lower)side[i]=-1
   for(let j=0;j<queue.length;j++){
    const i=queue[j]
    if(abs(side[i])>12)continue
    for(const k of links[i])if(!side[k]){side[k]=side[i]+Math.sign(side[i]);queue.push(k)}
   }
   traces.push({side,upper,lower,eye:ring.length===56})
  }
 }
 function refine(src,d){
  const out=new Float32Array(size*d)
  for(let j=0;j<quads.length;j++){
   const [a,b,c,h]=quads[j].p
   for(let k=0;k<d;k++)out[(m+j)*d+k]=.25*(src[a*d+k]+src[b*d+k]+src[c*d+k]+src[h*d+k])
  }
  for(let j=0;j<edges.length;j++){
   const [a,b,c,h]=edges[j]
   for(let k=0;k<d;k++){
    const sum=src[a*d+k]+src[b*d+k]
    out[(n+j)*d+k]=h===undefined?.5*sum:.25*(sum+out[(m+c)*d+k]+out[(m+h)*d+k])
   }
  }
  for(let i=0;i<n;i++){
   const list=rings[i],val=list.length,edge=borders[i]
   for(let k=0;k<d;k++){
    const x=src[i*d+k]
    if(edge.length){
     out[i*d+k]=.75*x+.125*(src[edge[0]*d+k]+src[edge[1]*d+k])
    }else{
     let sum=0
     for(const e of list)sum+=4*out[(n+e)*d+k]+src[(edges[e][0]+edges[e][1]-i)*d+k]
     out[i*d+k]=x*(1-2.5/val)+sum*(.5/(val*val))
    }
   }
  }
  return out
 }
 return {refine,traces,refined,size}
}

let base
const buff=(array,size)=>new T.BufferAttribute(array,size)
export function cranium(index,uv,face,color,poses,iris){
 if(!base){
  base=topology(index.array,face.length/3,face)
  base.uv=base.refine(Float32Array.from(uv.array,x=>x/65535),2)
 }
 const {size,traces,refined,refine}=base
 const count=size+2*57*9+77*6
 const pos=new Float32Array(count*3),rgb=new Float32Array(count*3)
 const tex=new Float32Array(count*2),detail=new Float32Array(count*4)
 tex.set(base.uv)
 pos.set(refine(face,3));rgb.set(refine(color,3))
 const delta=poses.map(p=>{const a=new Float32Array(pos.length);a.set(refine(p,3));return a})
 const [blink,open]=delta
 const faces=refined.slice()
 let cursor=size
 // Split each boundary at its canthi / lip corners. The actual rims drive
 // both the soft tissue falloff and the new surfaces inside each opening.
 for(const {side,upper,lower,eye} of traces){
  const xl=pos[3*upper[0]],xr=pos[3*upper.at(-1)]
  const cx=(xl+xr)*.5,dx=(xr-xl)*.5
  function sample(line,x){
   let j=1
   while(j<line.length-1&&pos[line[j]*3]<x)j++
   const a=3*line[j-1],b=3*line[j]
   const f=min(1,max(0,(x-pos[a])/max(1e-7,pos[b]-pos[a])))
   return (v,k)=>arc(v[a+k],v[b+k],f)
  }
  const cy=.5*(sample(upper,cx)(pos,1)+sample(lower,cx)(pos,1))
  for(let k=0;k<size;k++){
   const j=k*3,x=pos[j],y=pos[j+1],z=pos[j+2]
   if(abs(x-cx)>dx+.006||abs(y-cy)>(eye?.021:.017)||z<.056)continue
   const top=sample(upper,x),bottom=sample(lower,x),a=top(pos,1),b=bottom(pos,1)
   const tu=Math.hypot(y-a,z-top(pos,2)),tl=Math.hypot(y-b,z-bottom(pos,2))
   const high=side[k]?side[k]>0:tu<tl,across=bell(max(0,abs(x-cx)-dx),.003)
   if(eye){
    const fade=across*bell(high?tu:tl,high?.0102:.0068)
    const shut=.76*b+.24*a
    blink[j+1]=(shut-(high?a:b))*fade
    blink[j+2]=fade*.00114*(a-b)/.008
    const lash=(high?.88:.33)*bell(high?tu:tl,high?.00135:.0011)*across
    for(let q=0;q<3;q++)rgb[j+q]*=1.-lash
   }else{
    const edge=bell(min(tu,tl),.0115)*across
    const aperture=max(0,1-((x-cx)/dx)**2)
    open[j+1]=arc(open[j+1],(high?.0008:-.0057)*aperture,edge)
    open[j+2]=arc(open[j+2],high?.00025:-.0011,edge)
   }
  }
  const cols=eye?56:76,rows=eye?8:5
  for(let u=0;u<=cols;u++){
   const x=arc(xl,xr,u/cols),top=sample(upper,x),bottom=sample(lower,x)
   const fade=1-((x-cx)/dx)**2
   for(let r=0;r<=rows;r++,cursor++){
    const v=r/rows,j=cursor*3,arch=4*v*(1-v)*fade
    const mix=(p,k)=>arc(bottom(p,k),top(p,k),v)
    for(const p of [pos,...delta])for(let q=0;q<3;q++)p[j+q]=mix(p,q)
    pos[j+2]+=arch*(eye?.00099:-.0031)
    if(eye){
     blink[j+2]-=arch*.0009
     iris.toArray(rgb,j)
     detail.set([(x-cx)*1000,(pos[j+1]-cy)*1000,v,1],cursor*4)
    }else detail.set([abs(x-cx)/dx,v,0,-1],cursor*4)
    if(r&&u){
     const a=cursor-rows-2
     faces.push(a,cursor-1,cursor,a,cursor,a+1)
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setIndex(faces)
 g.setAttribute('position',buff(pos,3));g.setAttribute('uv',buff(tex,2))
 g.setAttribute('color',buff(rgb,3));g.setAttribute('anatomy',buff(detail,4))
 g.computeVertexNormals()
 g.morphTargetsRelative=true
 g.morphAttributes.position=delta.map((v,i)=>{const b=buff(v,3);b.name=['Blink','Jaw','Smile','Brows'][i];return b})
 return g
}
