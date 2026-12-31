// A neutral standing bind, in metres, with +Z forward and Y up. The texture
// patterns are cut in limb coordinates. Convert those patterns to one common
// rest frame before binding so the rig also works in Three's SkeletonHelper.
import * as T from 'three'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion()
const {min,max,abs,sqrt,sin,PI}=Math
const smooth=(x,lo,hi)=>T.MathUtils.smoothstep(x,lo,hi)
const turn=(x,y,z)=>Q().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const handBind=turn(PI/2,0,0),handInverse=handBind.clone().invert()

export function armature(a){
 const bones=[],parts={},sides=[],h=a.height/1.75,f=a.frame
 const seated=a.kind==='desk'||a.kind==='piano'
 const thigh=seated?.415:.425*h,tibia=seated?.432:.423*h
 const humerus=.31*h,radius=.274*h
 function joint(name,parent,x,y,z){
  const b=new T.Bone()
  b.name=name;b.position.set(x,y,z)
  if(parent)parent.add(b)
  b.index=bones.length;b.origin=b.position.clone()
  if(parent)b.origin.add(parent.origin)
  // Model-space scratch transforms avoid querying the scene graph from
  // inside the solver, even when a resident is rotated with their desk.
  b.p=V();b.q=Q()
  bones.push(b)
  return b
 }
 const hips=joint('Hips',null,0,thigh+tibia+.104,0)
 const spine=joint('Spine',hips,0,.107*h,-.009)
 const chest=joint('Chest',spine,0,.152*h,.008)
 const ribs=joint('UpperChest',chest,0,.135*h,-.008)
 const neck=joint('Neck',ribs,0,.14*h,.008)
 const cervical=joint('UpperNeck',neck,0,.063*h,.006)
 const skull=joint('Head',cervical,0,.038*h,.007)
 parts.Chest=chest;parts.Pelvis=hips;parts.Head=skull
 for(const s of [-1,1]){
  const side=s<0?'Right':'Left'
  const bone=(name,...args)=>joint(side+name,...args)
  const leg=bone('UpperLeg',hips,.092*s*f,-.009,0)
  const shin=bone('LowerLeg',leg,0,-thigh,0)
  const knee=bone('KneeFold',leg,0,-thigh,0)
  const foot=bone('Foot',shin,0,-tibia,0)
  const toe=bone('Toes',foot,0,-.071,.117)
  const clav=bone('Shoulder',ribs,s*.033*f,.097*h,.016)
  const upper=bone('UpperArm',clav,.155*s*f,-.017*h,.003)
  const fore=bone('LowerArm',upper,0,-humerus,0)
  const elbow=bone('ElbowFold',upper,0,-humerus,0)
  const twist=bone('ForearmTwist',fore,0,-radius*.52,0)
  const hand=bone('Hand',fore,0,-radius,0)
  const sideRig={s,leg,shin,knee,foot,toe,clav,upper,fore,elbow,twist,hand,bone,fingers:[]}
  sides.push(sideRig)
  for(const [name,b] of Object.entries({Shin:shin,Shoe:foot,Sleeve:upper,'Lower sleeve':fore,Hand:hand,Grip:hand})){
   parts[name+' '+s]=b;b.sideRig=sideRig
  }
 }
 // The proximal, middle and distal hinges sit on the actual finger curve,
 // including the different base heights on the glass and the brush grip.
 let current
 function digit(hand,k,path,build){
  const {bone,fingers}=hand.sideRig,chain=[]
  const axis=path.map(p=>V(...p))
  const p0=axis[0],p1=axis[Math.floor(axis.length*.5)],p2=axis[axis.length-2]
  const knots=[p0,p1.clone().lerp(axis[1],.42),p2]
  const label=['Index','Middle','Ring','Little','Thumb'][k]
  let parent=hand
  for(const [n,p] of knots.entries()){
   const offset=p.clone().applyQuaternion(handBind).add(hand.origin).sub(parent.origin)
   const b=bone('Hand'+label+['Proximal','Intermediate','Distal'][n],parent,...offset.toArray())
   chain.push(b);parent=b
  }
  current={chain,knots};build();current=null
  fingers.push(chain)
  return chain
 }
 function skin(pos,joints,weights){
  // Ring weights are cubic with zero slope at each rigid boundary. Half-angle
  // bones keep fabric volume over the elbows and patella at deep flexion.
  const blend=(b,c=b,t=0,d=b,u=0)=>{
   joints.push(b.index,c.index,d.index,0)
   weights.push((1-t)*(1-u),t*(1-u),u,0)
  }
  const bend=(b,fold,c,t,w)=>t<0?blend(b,fold,smooth(t,-w,0)):blend(fold,c,smooth(t,0,w))
  return (b,x,y,z,rigid)=>{
   if(b===chest||b===hips){
    pos.push(x,hips.origin.y+y*h,z)
    if(b===hips)return blend(hips)
    if(y<.12)return blend(hips,spine,smooth(y,.012,.12))
    if(y<.27)return blend(spine,chest,smooth(y,.12,.27))
    if(y<.4)return blend(chest,ribs,smooth(y,.27,.4))
    if(y<.564){
     const side=sides[+(x>0)]
     const shoulder=smooth(abs(x)/f,.053,.194)*smooth(y,.398,.512)
     return blend(ribs,neck,smooth(y,.493,.564),side.clav,shoulder)
    }
    if(y<.611)return blend(neck,cervical,smooth(y,.564,.611))
    return blend(cervical,skull,smooth(y,.611,.652))
   }
   const m=b.sideRig,o=b.origin
   if(b===m.hand){
    pos.push(o.x+x,o.y-z,o.z+y)
    // Handles extending behind the wrist must stay rigid in the hand
    // even where the palm itself blends into the radius and ulna.
    if(rigid)return blend(b)
    if(!current)return blend(m.twist,b,smooth(z,-.036,.012))
    const {chain,knots}=current
    // Project onto the nearest phalanx instead of indexing by Z, which
    // runs backwards on curled fingertips. Length is in hand coordinates.
    const p=V(x,y,z)
    let dist=Infinity,arc=0
    for(let i=0;i<2;i++){
     const d=knots[i+1].clone().sub(knots[i]),v=p.clone().sub(knots[i])
     const t=T.MathUtils.clamp(v.dot(d)/max(1e-8,d.lengthSq()),0,1)
     const sep=v.addScaledVector(d,-t).lengthSq()
     if(sep<dist){arc=i+t;dist=sep}
    }
    if(arc<.4)return blend(b,chain[0],.51+.49*smooth(arc,0,.4))
    if(arc<1.5)return blend(chain[0],chain[1],smooth(arc,.65,1.28))
    return blend(chain[1],chain[2],smooth(arc,1.58,2))
   }
   if(b===m.foot){
    pos.push(o.x+x,o.y+y-.095,o.z+z)
    return blend(b,m.toe,smooth(z,.093,.161))
   }
   if(b===m.shin){
    pos.push(o.x-x,o.y-y*(y<0?thigh/.427:tibia/.425),o.z+z)
    if(y<-.309)return blend(hips,m.leg,smooth(y,-.446,-.31))
    if(y>.36)return blend(b,m.foot,.38*smooth(y,.374,.45))
    return bend(m.leg,m.knee,m.shin,y,.089)
   }
   const t=b===m.upper?y:y+.31
   // The inner deltoid follows the slope of the acromion into the chest.
   const taper=.039*(1-smooth(t,-.06,.022))
   pos.push(m.upper.origin.x-x-m.s*taper,m.upper.origin.y-t*h,m.upper.origin.z+z)
   if(t<.118){
    const inner=smooth(x*m.s,-.04,.06)
    return blend(m.upper,m.clav,(1-smooth(t,-.051,.114))*(.15+.79*inner))
   }
   if(t>.399)return blend(m.fore,m.twist,smooth(t,.399,.565))
   return bend(m.upper,m.elbow,m.fore,t-.31,.084)
  }
 }
 return {bones,parts,digit,skin,hips,spine,chest,ribs,neck,cervical,skull,limbs:sides,h,thigh,tibia,humerus,radius}
}

function solve(b,world){
 const parent=b.parent
 b.p.copy(b.position).applyQuaternion(parent.q).add(parent.p)
 b.q.copy(world)
 b.quaternion.copy(parent.q).invert().multiply(world)
}
export function torsoPose(r,hip,pelvis,lean,yaw,roll,pitch,look,tilt,breath){
 const {hips,spine,chest,ribs,neck,cervical,skull}=r
 hips.position.copy(hip);hips.quaternion.copy(pelvis)
 hips.p.copy(hip);hips.q.copy(pelvis)
 const trunk=turn(lean,yaw,roll),gaze=turn(lean+pitch,yaw+look,tilt)
 solve(spine,pelvis.clone().slerp(trunk,.58))
 solve(chest,turn(lean*1.21+.013*breath,.83*yaw,roll*.85))
 solve(ribs,trunk)
 solve(neck,trunk.clone().slerp(gaze,.39))
 solve(cervical,trunk.clone().slerp(gaze,.72))
 solve(skull,gaze)
 return (x,y,z)=>V(x,y*r.h-.394*r.h,z+.009).applyQuaternion(trunk).add(ribs.p)
}

// Analytical swing and hinge with a constrained pole. The common hinge axis
// preserves elbow and knee twist, including on nearly straight arm reaches.
function pair(upper,lower,fold,target,pole,a,b,leg,table){
 const start=upper.p.copy(upper.position).applyQuaternion(upper.parent.q).add(upper.parent.p)
 const axis=target.clone().sub(start)
 const d=T.MathUtils.clamp(axis.length(),abs(a-b)+.002,a+b-.00045)
 axis.normalize()
 const distance=(a*a-b*b+d*d)/(2*d),radius=sqrt(max(0,a*a-distance*distance))
 const center=start.clone().addScaledVector(axis,distance)
 pole.addScaledVector(axis,-pole.dot(axis)).normalize()
 if(table){
  const up=V(0,1,0).addScaledVector(axis,-axis.y).normalize()
  const across=V().crossVectors(axis,up).normalize()
  const rise=T.MathUtils.clamp((.785-center.y)/max(.01,up.y),-radius*.926,radius*.926)
  pole.copy(up).multiplyScalar(rise/radius).addScaledVector(across,table*Math.sign(across.x)*sqrt(max(0,1-(rise/radius)**2)))
 }
 const hinge=center.addScaledVector(pole,radius)
 const X=V().crossVectors(axis,pole).normalize().multiplyScalar(leg?-1:1)
 const orient=y=>Q().setFromRotationMatrix(new T.Matrix4().makeBasis(X,y,V().crossVectors(X,y).normalize()))
 const first=orient(start.clone().sub(hinge).normalize())
 const second=orient(hinge.clone().sub(start).addScaledVector(axis,-d).normalize())
 solve(upper,first);solve(lower,second)
 solve(fold,first.clone().slerp(second,.50))
}
export function plant(r,m,x,z,yaw,lift){
 const {s,leg,shin,knee,foot,toe}=m
 const angle=lift*2.6
 const ground=turn(0,yaw,0),heel=turn(angle,yaw,0)
 // Rock the heel about the ball, keeping the toe and sole on the floor.
 const pivot=V(0,-.089,.135)
 const ankle=V(x,.089+lift*.61,z).add(pivot.clone().applyQuaternion(ground)).sub(pivot.applyQuaternion(heel))
 pair(leg,shin,knee,ankle,V(.108*s+sin(yaw),0,1),r.thigh,r.tibia,true,0)
 solve(foot,heel);solve(toe,ground)
}
export function reach(r,m,wrist,rotation,pole,table,fixed,shrug){
 const {s,clav,upper,fore,hand,elbow,twist}=m
 const local=wrist.clone().sub(r.ribs.p).applyQuaternion(r.ribs.q.clone().invert())
 const forward=smooth(local.z,.08,.46)
 const effort=smooth(local.y,.015,.405)
 const shoulder=turn(.014*shrug,-s*(.187*forward+.043*effort),s*(.027*shrug+.35*effort-.052*forward))
 solve(clav,r.ribs.q.clone().multiply(shoulder))
 pair(upper,fore,elbow,wrist,pole,r.humerus,r.radius,false,table?s:0)
 const goal=Q().setFromEuler(new T.Euler(...rotation)).multiply(handInverse)
 // Project wrist rotation onto the forearm for pronation. Rotation peaks
 // at the radius near the wrist, leaving the elbow hinge plane intact.
 const relative=fore.q.clone().invert().multiply(goal)
 const twistQ=Q().set(0,relative.y,0,relative.w).normalize()
 const roll=fore.q.clone().multiply(twistQ)
 solve(twist,roll)
 if(!fixed){
  const flex=roll.angleTo(goal)
  if(flex>.52)goal.slerp(roll,1-.52/flex)
 }
 solve(hand,goal)
}
