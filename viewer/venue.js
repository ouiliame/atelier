// The controller faces west in model coordinates. Local +Z runs down
// the centre of the Tabriz rug and local +X points toward the windows.
export const stageCenter=[32.60,0,-3.15], stageYaw=-Math.PI/2
export const lanternLocal=[.25,2.64,-.17]
export const onStage=([x,y,z])=>[stageCenter[0]-z,stageCenter[1]+y,stageCenter[2]+x]
export const venueLight=point=>'vec3('+onStage(point).map(n=>n.toFixed(3)).join(',')+')'

// The salon was exported in material batches. Keep every original index
// so leaving the party, or hiding studio activity, restores the exact model.
// The two sling chairs and the square table carry the tabletop objects
// with them. The carpet, sofas, side table and lamp remain in both layouts.
export function salonFloor(model){
 const salon=model.children.find(o=>o.name.startsWith('10'))?.children.find(o=>o.name==='Salon')
 const swaps=[]
 function furniture(p,i){
  if(p.getY(i)>.85)return false
  const x=p.getX(i),y=-p.getZ(i)
  return (Math.abs(x-2.99)<.586&&Math.abs(y-3.49)<.59)||
   (x-1.476)**2+(y-1.816)**2<.615**2||(x-1.42)**2+(y-5.118)**2<.615**2
 }
 for(const mesh of salon?.children||[]){
  if(!mesh.isMesh||mesh.material.name==='rug')continue
  const g=mesh.geometry,p=g.attributes.position,source=g.index
  if(!source)continue
  const keep=[]
  for(let i=0;i<source.count;i+=3){
   const a=source.getX(i),b=source.getX(i+1),c=source.getX(i+2)
   if(!furniture(p,a)||!furniture(p,b)||!furniture(p,c))keep.push(a,b,c)
  }
  if(keep.length===source.count)continue
  const reduced=new g.constructor()
  for(const [name,attribute] of Object.entries(g.attributes))reduced.setAttribute(name,attribute)
  reduced.setIndex(keep)
  swaps.push({mesh,g,reduced})
 }
 let previous=false
 return opened=>{
  if(opened===previous)return
  for(const {mesh,g,reduced} of swaps)mesh.geometry=opened?reduced:g
  previous=model.userData.salonParty=opened
 }
}
