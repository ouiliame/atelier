import * as T from 'three'
import {tools} from './decor.js'

// The original export batched all eight covers into one primitive and their
// screens into another. Verify both before removing either. Rebuilt exports
// already have the wall controls in 07 Partitions and need no migration.
const oldSites=[[26.79,9.31],[27.175,8.98],[32.96,12.625],[19.31,3.253]]
function original(o){
 if(!o.isMesh||!['white','ink'].includes(o.material.name))return false
 const v=o.geometry.attributes.position
 for(let i=0;i<v.count;i++){
  if(Math.abs(v.getY(i)-1.243)>.057)return false
  if(!oldSites.some(([x,y])=>Math.hypot(v.getX(i)-x,v.getZ(i)+y)<.134))return false
 }
 return true
}

// Local +Y faces into the room. The mounting gasket overlaps the paint
// by 1 mm. A single two-gang plate carries a rocker and a slide dimmer.
function plate({box,cylinder}){
 const ivory=0xeeeae2,edge=0xaaa69c,slot=0x474441,satin='satin'
 box([0,.0005,0],[.115,.003,.112],edge,satin,.0013)
 box([0,.0046,0],[.118,.007,.115],ivory,satin,.0032)
 for(const s of [-1,1]){
  const x=s*.023
  box([x,.008,0],[.034,.002,.068],slot,satin,.0009)
  box([x,.009,0],[.031,.003,.065],0xd8d5cd,satin,.0013)
  for(const k of [-1,1]){
   cylinder([x,.0082,k*.048],.0028,.0015,0xd0cdc5,satin,14,[Math.PI/2,0,0])
   box([x,.009,k*.048],[.0045,.00035,.00065],slot,satin,0,[0,.15*s*k,0])
  }
 }
 box([.023,.011,0],[.028,.006,.062],ivory,satin,.0017,[.084,0,0])
 box([-.018,.011,0],[.019,.006,.062],ivory,satin,.0017,[-.084,0,0])
 box([-.033,.0106,0],[.004,.001,.054],slot,satin)
 box([-.033,.013,.011],[.009,.006,.011],ivory,satin,.0015)
 for(let j=0;j<3;j++)box([-.033,.016,.008+j*.003],[.006,.0007,.0008],edge,satin)
}

export function fixtures(model){
 const fixed=id=>model.children.find(o=>o.name.startsWith(id))?.children.find(o=>o.name.startsWith('Fixed'))
 const old=fixed('15')?.children.filter(original)
 if(old?.length!==2)return
 old.forEach(o=>o.removeFromParent())
 const walls=fixed('07')
 if(!walls)return
 walls.updateWorldMatrix(true,true)
 const group=new T.Group()
 group.name='Wall controls'
 const kit=tools(group)
 // Aim from the room into the actual partition face. A recessed door leaf,
 // projecting frame or missing section must never acquire switch hardware.
 for(const [x,y,yaw] of [[27.39,9.24,Math.PI],[29.08,9.24,Math.PI],
                          [32.84,11.75,-Math.PI/2],[18.49,3.16,0]]){
  const normal=new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw))
  const center=new T.Vector3(x,1.17,-y)
  const ray=new T.Raycaster(center.clone().addScaledVector(normal,.18),normal.negate(),0,.18)
  const hit=ray.intersectObject(walls,true)[0]
  if(!hit||Math.abs(center.distanceTo(hit.point)-.0675)>.002)continue
  const p=hit.point
  kit.at([p.x,-p.z,p.y],yaw,()=>plate(kit))
 }
 kit.flush()
 walls.parent.add(group)
}
