// The first exported edition merged four swivel chairs into every long
// worktable, by material. Keep the original GLB and its reusable chair model.
import * as T from 'three'

const {abs,sign,PI}=Math
const worktables=new WeakMap()

// Read the actual pivot from each chrome gas spring. This also identifies
// a fresh six-seat Blender export without relying on mesh or accessor IDs.
function pivots(position,pitch){
 const groups=new Map()
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),z=position.getZ(i)
  const slot=Math.round(x/pitch)+1+(z<0?3:0)
  if(!groups.has(slot))groups.set(slot,new T.Vector3())
  const point=groups.get(slot)
  point.x+=x;point.z+=z;point.y++
 }
 return [...groups].sort(([a],[b])=>a-b).map(([,p])=>p.divideScalar(p.y).setY(0))
}

// Copy only selected vertices and triangles, retaining the tensioned
// upholstery UVs, tangents and hard edges from the source.
function extract(g,mask,part,offset){
 const remap=new Int32Array(mask.length).fill(-1)
 let size=0
 for(let i=0;i<mask.length;i++)if(mask[i]===part)remap[i]=size++
 if(!size)return null
 const out=new T.BufferGeometry(),indices=[]
 for(const [name,a] of Object.entries(g.attributes)){
  const b=new T.Float32BufferAttribute(new Float32Array(size*a.itemSize),a.itemSize)
  for(let i=0;i<a.count;i++){
   const j=remap[i]
   if(j<0)continue
   for(let c=0;c<a.itemSize;c++)b.setComponent(j,c,a.getComponent(i,c))
   if(name==='position'&&offset)b.setX(j,b.getX(j)+offset[i])
  }
  out.setAttribute(name,b)
 }
 for(let i=0;i<g.index.count;i++){
  const j=remap[g.index.getX(i)]
  if(j>=0)indices.push(j)
 }
 out.setIndex(indices)
 return out
}

// Cabinets fit in the half-pitch between knee bays. Keep each lift's base,
// shelf, mounts and leads together, including the plugs on the centreline.
function shift(name,x,y,z,pitch,desktop){
 if(y<.61&&x>1.19&&z>.117&&z<.68)return pitch/2-1.398
 if(y<.735||name==='walnut')return 0
 const delta=pitch-.861
 if(name==='white'||((name==='coffee'||name==='ember')&&z>.1))return -delta
 const lead=name==='rubber'&&(x>0||z>.11)
 if(!lead&&(name==='rubber'||abs(x)<.426||abs(z)<.082))return 0
 // The two typists at fixed displays place both hands 104 mm to
 // their right in bench coordinates (people.js desktop hand target).
 return sign(x)*delta+(desktop&&x>0&&(z>0||lead)?.104:0)
}

function split(parts,centers,pitch,desktop,template){
 const bench=new T.Group(),swivel=template?null:new T.Group()
 const equipped=parts.some(m=>m.material.name==='lift laminate')
 let back
 for(const o of parts){
  const g=o.geometry,p=g.attributes.position,name=o.material.name
  const mask=new Uint8Array(p.count),offset=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   // The frame apron starts at 656 mm. The rubber elbow rests clear
   // its front face, and only the high back lies beyond the worktop.
   if(y<(name==='rubber'?.664:.651)||abs(z)>.79){
    const j=centers.findIndex(v=>(x-v.x)**2+(z-v.z)**2<.43**2)
    if(j>=0){mask[i]=j+1;continue}
   }
   if(equipped)offset[i]=shift(name,x,y,z,pitch,desktop)
  }
  for(let i=0;i<g.index.count;i+=3){
   const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2)
   // Never split a triangle or stretch a cable if the source changes.
   if(mask[a]!==mask[b]||mask[b]!==mask[c]||offset[a]!==offset[b]||offset[b]!==offset[c])return null
  }
  const fixed=extract(g,mask,0,offset)
  if(fixed)bench.add(new T.Mesh(fixed,o.material))
  if(swivel){
   const chair=extract(g,mask,1)
   if(chair)swivel.add(new T.Mesh(chair,o.material))
   if(name==='mesh')back=chair?.attributes.position
  }
 }
 if(swivel){
  if(!back)return null
  const center=centers[0],direction=new T.Vector3()
  for(let i=0;i<back.count;i++)direction.add(new T.Vector3().fromBufferAttribute(back,i))
  direction.divideScalar(back.count).sub(center)
  // Undo the authored swivel angle, making local -Z the forward direction.
  for(const part of swivel.children)part.geometry.translate(-center.x,0,-center.z).rotateY(-Math.atan2(direction.x,direction.z))
 }
 return {bench,swivel:swivel||template}
}

export function desks(model){
 const layer=model.children.find(o=>o.name.startsWith('08'))
 const variants=new Map(),result=new Map()
 let chair
 for(const bench of layer?.children||[]){
  const id=bench.name.match(/^Bench[_ ](\d+)$/)
  if(!id)continue
  if(!worktables.has(bench)){
   const parts=bench.children.filter(o=>o.isMesh&&!o.material.vertexColors)
   const find=name=>parts.find(o=>o.material.name===name)?.geometry
   const top=find('walnut'),spring=find('chrome')
   if(!top||!spring)continue
   top.computeBoundingBox()
   const pitch=top.boundingBox.getSize(new T.Vector3()).x/3
   const centers=pivots(spring.attributes.position,pitch)
   if(centers.length===4){
    const desktop=!!find('app panel')
    if(!variants.has(spring))variants.set(spring,split(parts,centers,pitch,desktop,chair))
    const layout=variants.get(spring)
    if(!layout)continue
    chair=layout.swivel
    bench.remove(...parts)
    bench.add(layout.bench.clone())
    centers.length=0
    for(const side of [1,-1])for(const col of [-1,0,1]){
     const seat=chair.clone()
     seat.name='Swivel 0'+(centers.length+1)
     seat.position.set(col*pitch,0,side*(desktop&&side===1&&col===1?.968:.924))
     seat.rotation.y=side===1?0:PI
     bench.add(seat)
     centers.push(seat.position)
    }
   }
   if(centers.length===6)worktables.set(bench,centers)
  }
  const seats=worktables.get(bench)
  if(!seats)continue
  bench.updateWorldMatrix(true,false)
  result.set(Number(id[1]),seats.map(local=>{
   const {x,y,z}=local.clone().applyMatrix4(bench.matrixWorld)
   return {x,y:y+.001,z,yaw:bench.rotation.y+(local.z>0?PI:0)}
  }))
 }
 return result
}
