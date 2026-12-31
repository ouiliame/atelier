import * as T from 'three'
import { costume,bindWardrobe } from './costume.js'
import {actorHead} from './people.js'
import { weapon, hand, handSocket } from './portraits.js'

const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
const { PI, sin, cos, sqrt, max, min, exp } = Math
const RAD = PI / 180
const upperArm=.315, lowerArm=.274, reachLimit=upperArm+lowerArm-.005
const duration=12
const highlight=4.18
const clamp = x => min(1,max(0,x))
const ramp = x => { x=clamp(x); return x*x*(3-2*x) }

// Each marker controls the hands and weight shift. Joint angles are solved from them.
// sec, reach, height from shoulders, near/far, blade pitch & yaw, weight forward,
// body incline, shoulder turn, knee flex in metres, guard roll, chin tilt.
const jacket = [
 [0, 0.505, -0.148, .01, -2, -1, .00, -3, 14, .009, 5, 2],
 [.42, 0.485, -0.167, .02, -5, 1, -.02, -4, 10, .004, 3, 3],
 [.96, 0.332, -0.336, .05, -34, 0, -.05, -6, 2, .018, 23, 9],
 [1.3, .29,-.29, .16, -8, 19, -.05, -3, 3,.048, 14,  5],
 [1.68,.44,-.17, .04, 14,  4,  .04,  3,15,.031, 10,  1],
 [2.02, 0.493, -0.115, -.02, 4, -5, .09, 8, 23, .022, 1, 0],
 [2.23, 0.496, -0.12, -.04, 4, 9, .08, 7, 24, .017, 1, 1],
 [2.53, .4, -.08, -0.042, 29, 10, -.01, 1, 15, .012, -10, -4],
 [2.94,.27, .24, .12, 37, -9, -.065,-5,-6,.025,-42, -5],
 [3.36, 0.336, 0.22, 0.09, 28, -11, -.05, -3, -9, .015, -40, 3],
 [3.71, 0.338, 0.24, 0.104, 27, -9, -.06, -2, -6, .056, -31, 5],
 [3.89, 0.372, 0.13, .10, 55, -8, .02, 5, 6, .035, -19, 1],
 [4.09,.49,-.17, .02, 45, -5,  .09, 10,18,.024,-11, -4],
 [4.19,.52,-.23, .01, 39, -5,  .10, 12,22,.022, -9, -5],
 [4.43,.49,-.21, .02, 41, -7,  .08,  9,19,.029,-10, -2],
 [4.76, .36, -.08, .15, 53, -10, -.02, 1, 12, .035, 3, 0],
 [5.14,.29,-.27, .20,  3, 25, -.04, -4, 1,.011, 24,  4],
 [5.53,.38,-.25, .16, 11, 19, -.04,  1, 4,.034, 18,  2],
 [5.9, .46,-.31, .06, 20, -9,  .02,  1,15,.048, 10, -1],
 [6.09,.43,-.29, .07, 15, -9,  .01, -3,12,.061,  6,  1],
 [6.41,.35,-.25, .14, 27,  2, -.04, -6, 5,.02,  17, -2],
 [6.86,.30, .15, .16, 54, -6, -.05, -2,-4,.011, -8, -2],
 [7.27, 0.336, 0.22, 0.09, 28, -10, -.04, -2, -7, .019, -43, 2],
 [7.64, 0.347, 0.245, .08, 22, -12, .01, 1, 9, .061, -27, 3],
 [7.89, .44, .12, -.03, 27, -13, .05, 5, 14, .045, -10, 0],
 [8.13,.54,-.12,-.04, 11, -3,  .08,  8,20,.015, -6, -4],
 [8.34,.51,-.13,-.03, 13, -4,  .07,  7,20,.017, -8, -3],
 [8.62, .42, -.08, -.09, 18, -14, .02, 2, 12, .035, -14, -2],
 [9.12, 0.317, -0.295, 0.105, -29, 2, -.03, -2, 7, .025, 17, 6],
 [9.67, 0.22, -0.408, 0.218, -45, 18, -.04, -1, 2, .003, 32, 11],
 [10.3, 0.246, -0.395, 0.203, -43, 18, -.02, 1, 1, .017, 29, 5],
 [10.9, 0.37, -0.25, .03, 12, 4, .02, 3, 11, .025, 7, 3],
 [11.5, 0.493, -0.145, -.02, 2, -2, .02, 0, 16, .011, 1, 2],
]
const plaid = [
 [0,   .43,-.30,-.02, -8,  4, -.01, -3,12,.009,  3,  3],
 [.46, 0.394, -0.303, -.02, -10, 3, -.03, -4, 11, .017, 6, 6],
 [1.1, .37,-.31,-.09,-10, -8, -.01, -1, 9,.006,  5,  5],
 [1.47,.41,-.23,-.12,  3,-13,  .02,  1,10,.015,  3,  1],
 [1.88,.47,-.29,-.03, 26,  3,  .04,  2,13,.032, 14, -1],
 [2.12,.48,-.27,-.03, 20,  5,  .02, -1,14,.029, 16,  0],
 [2.37, .49, -.24, .01, 22, 0, .01, -1, 15, .021, 14, 2],
 [2.82, 0.467, -0.19, .06, 2, -4, .03, 2, 19, .012, 4, 4],
 [3.3, .37, .12,-.12, 27, 10, -.03, -2, 1,.029,-24,  0],
 [3.59, 0.336, 0.22, -0.094, 28, 10, -.04, -4, -9, .016, -41, 4],
 [3.88,.35, .17,-.05, 52, 13, -.04, -1, 6,.055,-15,  1],
 [4.07,.43,-.11, .01, 40,  9,  .02,  3,12,.041,  5, -5],
 [4.2, .46,-.16, .03, 36,  8,  .04,  5,13,.052,  8, -4],
 [4.48,.44,-.13, .05, 34, 10,  .02,  3,15,.03,   6, -3],
 [4.87, .37, -.06, -.02, 36, 11, -.02, -1, 8, .026, -11, -1],
 [5.28,.26, .06,-.16, 35,-15, -.05, -3,-4,.029,-14,  3],
 [5.57,.32, .21,-.14, 12, -7, -.05, -1, 1,.051,-20,  4],
 [5.84, 0.462, 0.02, -.05, -1, 3, .04, 5, 16, .027, -5, 2],
 [6.02, 0.49, -0.084, .02, -10, 7, .10, 12, 22, .009, 0, 3],
 [6.25, 0.485, -0.089, .03, -7, 9, .08, 9, 21, .022, 3, 4],
 [6.58,.45,-.19,-.07,  5, -6, -.01,  1,12,.022, 10,  5],
 [6.98,.31, .09,-.12, 24, -5, -.04, -4, 3,.031, 18,  2],
 [7.29, 0.336, 0.22, -0.09, 28, 10, -.05, -5, -6, .01, -36, 4],
 [7.65, 0.336, 0.22, -0.102, 28, 10, -.04, -4, -7, .025, -43, 4],
 [7.99,.39, .13,-.11,  3,  4, -.02, -1, 5,.041,-21,  4],
 [8.18,.44, .08,-.06, -8,  9,  .01,  2,12,.053,-16,  3],
 [8.44,.41, .11,-.04, -6,  6, -.01,  1,12,.042,-13,  1],
 [8.73, 0.354, 0.224, -.13, 32, -1, -.04, -2, 1, .01, -33, 2],
 [9.07, 0.34, 0.218, -.12, 28, 4, -.04, -3, -9, .008, -43, 5],
 [9.71, 0.331, 0.215, -.13, 28, 8, -.04, -3, -8, .011, -38, 4],
 [10.1, 0.34, .17, -.09, 28, 15, -.02, 0, 1, .026, -24, 1],
 [10.5,.43,-.12, .01,  3, 13,  .04,  4, 9,.029,  9,  4],
 [11.1, 0.39, -0.285, .04, -12, 7, .04, 2, 15, .021, 15, 6],
 [11.55, 0.405, -0.281, .00, -6, 4, .01, -1, 12, .017, 7, 4],
]

// Shape-preserving cubic interpolation keeps the guard stable at holds and
// gives each change of direction a smooth ease without damping a straight cut.
function sample(keys,t) {
  let i=keys.length-1
  while(i>0 && keys[i][0]>t) --i
  const n=keys.length, p=keys[i], q=keys[(i+1)%n], a=keys[(i+n-1)%n], b=keys[(i+2)%n]
  const interval=(x,y)=>(y[0]-x[0]+duration)%duration
  const dt=interval(p,q), u=(t-p[0])/dt, h=ramp(u)
  const slope=(x,y)=>x*y>0?2*x*y/(x+y):0
  return p.map((v,k)=>{
    const m=(q[k]-v)/dt
    const v0=slope((v-a[k])/interval(a,p),m), v1=slope(m,(b[k]-q[k])/interval(q,b))
    return v*(1-h)+q[k]*h+dt*u*(1-u)*((1-u)*v0-u*v1)
  })
}

// Foot tracks store landings only. Feet remain fixed between launches.
const steps = [
  [
    [1.20,.204, -9,[1.20,1.673,.835,.225],[3.68,4.04,.503,.206],[5.036,5.38,.916,.25],[7.43,7.91,.609,.18],[9.31,9.73,.984,.223],[10.64,11.09,1.20,.204]],
    [1.781,-.105,57,[1.71,2.085,1.459,-.136],[4.24,4.61,1.282,-.147],[4.74,5.02,1.653,-.119],[7.98,8.34,1.386,-.175],[8.85,9.27,1.593,-.137],[10.11,10.58,1.781,-.105]]
  ],[
    [1.116,-.197,-10,[3.266,3.75,.858,-.228],[5.44,5.89,.427,-.171],[6.88,7.27,.694,-.213],[8.537,8.89,.964,-.236],[10.56,10.98,1.116,-.197]],
    [1.773,.13,58,[3.81,4.16,1.513,.162],[5.952,6.253,1.299,.19],[6.46,6.84,1.492,.165],[8.067,8.481,1.692,.094],[10.1,10.47,1.773,.13]]
  ]
]

function foot(obj,track,f,t) {
  let [x,z,angle,...moves]=track, lift=0,tilt=0, support=0
  for(const [a,b,nx,nz] of moves){
    if(t<=a) break
    if(t>=b){ x=nx;z=nz;continue }
    const u=(t-a)/(b-a), v=ramp(u)
    const stride=Math.sign(x-nx), swing=sin(PI*u)**2
    support=swing
    // Toe-off precedes the passing phase. Let the heel come down before
    // settling the sole. Between strides both the heel and toe stay fixed.
    tilt=stride*sin(PI*u*2)*sin(PI*u)*.162
    lift=(.029+.051*Math.abs(nx-x))*swing+max(.169*sin(tilt),-.073*sin(tilt))
    x+=(nx-x)*v;z+=(nz-z)*v
    break
  }
  obj.position.set(-f*x,.085+lift,z)
  obj.rotation.set(tilt,f*PI/2+angle*RAD,0,'YXZ')
  return {p:obj.position,support}
}


// The blade pair shares a contact point while in a bind. Its X follows the
// hand midpoint so each weapon still has enough blade beyond the crossing.
// approach, contact, break, release, height, depth, slide, side of first blade, half gap in metres
const contacts=[
  [1.69,1.97,2.22,2.44,1.45,.018,.052, 1,.00715],
  [3.85,4.067,4.41,4.69,1.524,.012,-.046,-1,.00815],
  [5.65,5.91,6.22,6.47,1.283,.030,.034, 1,.0087],
  [7.77,8.082,8.38,8.64,1.511,-.04,-.038,-1,.0095]
]
function bind(t,a,b){
  for(const [start,hit,hold,end,height,depth,slide,side,gap] of contacts){
    if(t<=start || t>=end) continue
    const lock=ramp((t-start)/(hit-start))*ramp((end-t)/(end-hold))
    const drag=ramp((t-hit)/(hold-hit))-.5
    const center=V((a.x+b.x)*.5 + slide*drag,height-.064*drag,depth+.054*drag)
    return {center,lock,side,gap}
  }
  return null
}

function segment(obj,p,q,across) {
  const y=p.clone().sub(q).normalize()
  const z=V().crossVectors(across,y).normalize()
  const x=V().crossVectors(y,z)
  obj.position.copy(p)
  obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}

// Analytic two-bone solve in the plane picked by the pole. Segment rolls share
// the hinge normal, keeping the sleeve seams and knee creases on the same side.
function solve(upper,lower,base,end,pole,u,v,arm=false){
  const d=end.clone().sub(base), length=d.length()
  d.normalize()
  const along=(length*length+u*u-v*v)/(2*length)
  const out=sqrt(max(0,u*u-along*along))
  const plane=pole.addScaledVector(d,-pole.dot(d)).normalize()
  const joint=base.clone().addScaledVector(d,along).addScaledVector(plane,out)
  const across=V().crossVectors(plane,d)
  if(arm)across.negate()
  segment(upper,base,joint,across)
  segment(lower,joint,end,across)
}

// Articulation is solved in each fighter's own metre frame. The stage, room
// and export can therefore place a bout without changing any IK targets.
// The joint chain drives the actor-space tracks consumed by bake.mjs.
const legLength=.43, hipWidth=.099, collar=.147, sternum=.047
function anatomy(actor,parts,limbs) {
  const joints=[],definition=[]
  function joint(name,parent,offset,part=null) {
    const bone=new T.Bone()
    bone.name=actor.name+'_'+name
    bone.position.copy(offset)
    if(parent)parent.add(bone)
    // A cached orientation and point in actor coordinates allow multiple
    // IK passes on one arm without traversing the spine and opposite limbs.
    bone.orientation=new T.Quaternion()
    bone.point=V()
    bone.track=part
    joints.push(bone)
    definition.push({name,parent:parent?.name.slice(actor.name.length+1)||null,offset:offset.toArray(),
      length:offset.length(),track:part?.name||null})
    return bone
  }
  const pelvis=joint('Pelvis',null,V(),parts.hips)
  const lumbar=joint('Lumbar',pelvis,V(0,.124,0))
  const thorax=joint('Thorax',lumbar,V(0,.197,0))
  const chest=joint('Chest',thorax,V(0,.189,0))
  const cervical=joint('Cervical',chest,V(0,.057,0),parts.neck)
  const cranium=joint('Cranium',cervical,V(0,.133,.024),parts.face)
  for(const l of limbs){
    const side=l.s<0?'Right':'Left'
    const limbJoint=(label,parent,offset,part)=>joint(side+label,parent,offset,part)
    const thigh=limbJoint('Hip',pelvis,V(l.s*hipWidth,0,0),l.thigh)
    const shin=limbJoint('Knee',thigh,V(0,-legLength,0),l.shin)
    const kneeFold=limbJoint('KneeFold',thigh,shin.position)
    const ankle=limbJoint('Ankle',shin,V(0,-legLength,0),l.ankle)
    const toe=limbJoint('BallOfFoot',ankle,V(0,-.082,.14))
    const clavicle=limbJoint('Clavicle',chest,V(l.s*sternum,0,0))
    const humerus=limbJoint('Shoulder',clavicle,V(l.s*collar,0,0),l.bicep)
    const radius=limbJoint('Elbow',humerus,V(0,-upperArm,0),l.forearm)
    const elbowFold=limbJoint('ElbowFold',humerus,radius.position)
    const wrist=limbJoint('Wrist',radius,V(0,-lowerArm,0))
    const hand=limbJoint('Hand',wrist,l.socket.clone().negate(),l.palm)
    const grip=l.s===-1?limbJoint('WeaponSocket',hand,V(0,0,-.057),parts.sword):null
    const digits=limbJoint('Knuckles',hand,V(-l.s*.027,.012,.011))
    const thumb=limbJoint('ThumbBase',hand,V(-l.s*.024,-.012,.012))
    l.chain={kneeFold,elbowFold,thigh,shin,ankle,toe,clavicle,humerus,radius,wrist,hand,grip,digits,thumb}
  }
  pelvis.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(joints)
  actor.skeleton=skeleton
  actor.userData.articulation={units:'metres',space:'actor',joints:definition}
  return {pelvis,lumbar,thorax,chest,cervical,cranium,skeleton}
}
const scratch=new T.Quaternion()
// The solver proposes an orientation. Only the bone chain places joints.
// No limb scales, even during a deep lunge or a two-handed lock.
function direct(b,orientation) {
  const parent=b.parent
  b.orientation.copy(orientation).normalize()
  if(parent?.isBone){
    b.quaternion.multiplyQuaternions(scratch.copy(parent.orientation).invert(),b.orientation)
    b.point.copy(b.position).applyQuaternion(parent.orientation).add(parent.point)
  }else{
    b.quaternion.copy(b.orientation)
    b.point.copy(b.position)
  }
  if(b.track){
    b.track.quaternion.copy(b.orientation)
    b.track.position.copy(b.point)
  }
  return b
}
const rotation=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))

function shoulders(rig,limbs,body,face,t,params) {
  const {turn,lean,shift,raise,reach,chin,breath,load,recoil,angle,f}=params
  const {pelvis,lumbar,thorax,chest,cervical,cranium}=rig
  const inclination=lean*RAD
  const yaw=turn*RAD
  const sideBend=-.068*shift+.036*load+.006*breath
  const upperQ=rotation(inclination*1.24-.021+recoil,angle+yaw+.033*load,sideBend)
  // Flexion is shared along the spine. The pelvis begins a cut, followed
  // by the rib cage. The eyes stay directed down the line of the opponent.
  direct(lumbar,rotation(inclination*.96+.016,angle+yaw*.71+.094,sideBend*.64))
  direct(thorax,upperQ)
  direct(chest,upperQ)
  const facing=rotation((chin+lean*.11+.57*breath)*RAD+recoil*.52,
    angle+.026+yaw*.145+.029*sin(t*PI/3+f),-.028*f-.017*sin(t*PI/3)+sideBend*.23)
  direct(cervical,upperQ.clone().slerp(facing,.64))
  direct(cranium,facing)
  face.perform(t)
  const lift=ramp((raise+.15)/.413)
  const push=ramp((reach-.312)/.20)
  for(const limb of limbs){
    const {s,chain,shoulder}=limb
    const roll=.066*lift+.015*breath+.016*load*s
    const slide=.066*push+.052*lift-.013
    direct(chain.clavicle,upperQ.clone().multiply(rotation(0,-s*slide,s*roll)))
    shoulder.copy(chain.humerus.position).applyQuaternion(chain.clavicle.orientation).add(chain.clavicle.point)
  }
  // The base track follows the chord from pelvis to sternum. In the
  // viewer the fabric additionally follows each internal spinal joint.
  body.position.copy(pelvis.point)
  const direction=chest.point.clone().sub(pelvis.point).normalize()
  body.quaternion.setFromUnitVectors(V(0,1,0).applyQuaternion(upperQ),direction).multiply(upperQ)
  return chest.point
}

function articulateArms(rig,limbs,sword) {
  for(const l of limbs){
    const b=l.chain
    direct(b.humerus,l.bicep.quaternion)
    direct(b.radius,l.forearm.quaternion)
    direct(b.elbowFold,b.humerus.orientation.clone().slerp(b.radius.orientation,.5))
    direct(b.wrist,l.palm.quaternion)
    direct(b.hand,b.wrist.orientation)
    if(b.grip)direct(b.grip,sword.quaternion)
    direct(b.digits,l.digits?.quaternion||b.hand.orientation)
    direct(b.thumb,l.thumb?.quaternion||b.hand.orientation)
  }
  rig.pelvis.updateMatrixWorld(true)
  rig.skeleton.update()
}

function player(root,kind,skinned) {
  const f=kind==='jacket'?1:-1
  const label=f===1?'Jacket':'Plaid'
  const pivot=new T.Group()
  pivot.name=label
  root.add(pivot)
  const set=costume(kind)
  const add=(part,name)=>{
    part.name=label+'_'+name
    let id=0
    part.traverse(child=>{
      if(child!==part) child.name=part.name+'_'+(++id)
    })
    pivot.add(part)
    return part
  }
  const body=add(set.torso(),'Torso')
  const hips=add(set.hips(),'Hips')
  const neck=add(set.neck(),'Neck')
  const face=add(actorHead({kind,i:f===1?11:6,fem:false,beard:f===-1,glasses:f===1,skin:f===1?0xd9a378:0xcd8c67,
     hair:f===1?0x35261f:0x221b19,hairdo:f===1?'lob':'curls',bottom:0x29262a}),'Head')
  const sword=add(weapon(kind),'Sword')
  const limbs=[-1,1].map(s=>{
    const prefix=s<0?'R_':'L_'
    const shapes=hand(kind,s,f===1&&s===1)
    return {
      s,
      ankle:add(set.shoe(s),prefix+'Foot'),
      thigh:add(set.thigh(s),prefix+'Thigh'),
      shin:add(set.shin(s),prefix+'Shin'),
      bicep:add(set.upperArm(s),prefix+'UpperArm'),
      forearm:add(set.forearm(s),prefix+'Forearm'),
      socket:handSocket(s),
      palm:add(shapes.palm,prefix+'Hand'),
      digits:shapes.digits&&add(shapes.digits,prefix+'Fingers'),
      thumb:shapes.thumb&&add(shapes.thumb,prefix+'Thumb'),
      hip:V(), shoulder:V(), wrist:V()
    }
  })
  const rig=anatomy(pivot,{hips,neck,face,sword},limbs)
  if(skinned)bindWardrobe(pivot,rig,{body,neck},limbs)
  const tracks=steps[f===1?0:1]
  const q=new T.Quaternion()
  const grasp=V(), aim=V(),rest=V()
  let twist=0,release=0,spread=0
  function basePose(t){
    const [,reach,raise,offset,pitch,yaw,shift,lean,turn,bend,roll,chin]=sample(f===1?jacket:plaid,t)
    // Open before letting go. Keep a soft curl off the hilt, then close
    // only after the palm is back in position. Only Jacket_L can release.
    release=ramp((t-8.79)/.46)*ramp((10.79-t)/.42)
    spread=ramp((t-8.64)/.22)*ramp((10.95-t)/.22)*(1.-release*.58)
    const {p:lead,support:leadStep}=foot(limbs[0].ankle,tracks[0],f,t)
    const {p:rear,support:rearStep}=foot(limbs[1].ankle,tracks[1],f,t)
    const breath=sin(t*PI*.5+f)
    const load=leadStep-rearStep
    const angle=f*PI/2
    const kinetic=sample(f===1?jacket:plaid,(t+.067)%duration)
    const pelvis=rig.pelvis.position
    const turnHip=(21+kinetic[8]*.38)*RAD
    const hipQ=rotation(lean*RAD*.61,angle+turnHip,-load*.039)
    // Compensate toward the supporting leg without sliding its planted foot.
    pelvis.set((lead.x+rear.x)*.5+shift*f-f*.018*load,.928,
      (lead.z+rear.z)*.5+shift*f*.122-f*.023*load)
    // Smooth minimum at the crossover of the two reach limits avoids an
    // instantaneous change of vertical speed during weight transfer.
    for(const {hip,ankle,chain} of limbs){
      hip.copy(chain.thigh.position).applyQuaternion(hipQ)
      const p=ankle.position
      const reachY=sqrt(max(0,.854**2-(p.x-pelvis.x-hip.x)**2-(p.z-pelvis.z-hip.z)**2))
      const limit=p.y+reachY-hip.y
      pelvis.y=(pelvis.y+limit-Math.hypot(pelvis.y-limit,.013))*.5
    }
    pelvis.y-=bend+.004*(1+breath)
    direct(rig.pelvis,hipQ)
    for(const {s,hip,thigh,shin,ankle,chain:b} of limbs){
      hip.add(pelvis)
      const pole=V(f*.88,0,-s*f*(s<0?.26:1.03))
      solve(thigh,shin,hip,ankle.position,pole,legLength,legLength)
      direct(b.thigh,thigh.quaternion)
      direct(b.shin,shin.quaternion)
      direct(b.kneeFold,b.thigh.orientation.clone().slerp(b.shin.orientation,.5))
      direct(b.ankle,ankle.quaternion)
      direct(b.toe,b.ankle.orientation)
    }
    let recoil=0
    for(const [,hit] of contacts){
      const d=t-hit
      if(d>0&&d<.34)recoil-=.018*sin(26*d)*exp(-d*11)*ramp(d/.04)*ramp((.34-d)/.08)
    }
    const upper=shoulders(rig,limbs,body,face,t,{turn,lean,shift,raise,reach,chin,breath,load,recoil,angle,f})
    // Slight off-axis blade and breathing motion keep the held guards alive.
    // A little forward clearance on the raised guard keeps the pommel
    // ahead of the hairline during transitions through the high line.
    const clearance=.036*ramp((raise-.05)/.18)
    grasp.copy(upper).add(V(f*(reach+clearance),raise+.004*breath,offset))
    const e=pitch*RAD, y=yaw*RAD
    rest.set(f*cos(e)*cos(y),sin(e),cos(e)*sin(y))
    twist=(roll*.56+63)*RAD
    return grasp
  }
  function finish(contact) {
    const grip=sword.position.copy(grasp)
    // Re-aim at the shared crossing only if a wrist exceeded arm reach.
    for(let pass=0;pass<5;pass++){
      let corrected=false
      aim.copy(rest)
      if(contact){
        const target=contact.center.clone().sub(grip)
        target.z+=contact.side*f*contact.gap
        aim.lerp(target.normalize(),contact.lock).normalize()
      }
      const bladeX=V(0,0,-f)
      const bladeY=V().crossVectors(aim,bladeX).normalize()
      bladeX.crossVectors(bladeY,aim)
      q.setFromRotationMatrix(new T.Matrix4().makeBasis(bladeX,bladeY,aim))
      sword.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),twist))
      for(const limb of limbs){
        const {s,shoulder,wrist,bicep,forearm,palm,socket}=limb
        const free=limb.digits?release:0
        const center=palm.position.copy(grip).addScaledVector(aim,-s*.057)
        const axis=aim.clone()
        if(free>0){
          const relative=V(.265,-.184,-.086).add(shoulder)
          center.lerp(relative,free)
          axis.lerp(V(.45,.87,.12),free).normalize()
        }
        const lift=ramp((center.y-shoulder.y+.055)/.39)
        const relaxed=f>0 && s<0 ? release : 0
        const forward=-.14+(s>0 ? -.67 : .43)*lift+.20*relaxed
        const pole=V(f*forward,-.82+lift*.24,-f*s*(.90+.25*lift))
        // A cylindrical grasp has one free roll angle per hand. Project the
        // elbow into the plane normal to the handle to choose that roll.
        const elbow=shoulder.clone().addScaledVector(pole,.18)
        for(let iter=0;iter<6;iter++){
          const radial=center.clone().sub(elbow)
          radial.addScaledVector(axis,-radial.dot(axis))
          const len=radial.length()
          const y=radial.normalize()
          const x=V().crossVectors(y,axis)
          palm.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,axis))
          palm.rotateZ(Math.asin(s*.041/Math.max(.08,len)))
          wrist.copy(socket).applyQuaternion(palm.quaternion).add(center)
          solve(bicep,forearm,shoulder,wrist,pole.clone(),upperArm,lowerArm,true)
          elbow.copy(forearm.position)
        }
        const distance=wrist.distanceTo(shoulder)
        if(!free && pass<4 && distance>reachLimit){
          grip.addScaledVector(wrist.clone().sub(shoulder),reachLimit/distance-1)
          corrected=true
        }
        if(limb.digits){
          for(const [part,pos,angle] of [[limb.digits,V(-.027,.012,0),1.25],[limb.thumb,V(-.024,-.012,.012),-.76]]){
            part.quaternion.copy(palm.quaternion)
            part.rotateZ(angle*spread)
            part.position.copy(pos).applyQuaternion(palm.quaternion).add(center).sub(pos.applyQuaternion(part.quaternion))
          }
        }
      }
      if(!corrected)break
    }
    articulateArms(rig,limbs,sword)
  }
  return {basePose,finish,rig}
}

export function createDuel({skinned=false}={}){
  const root=new T.Group()
  root.name='Atelier_Duel'
  const a=player(root,'jacket',skinned),b=player(root,'plaid',skinned)
  function pose(seconds){
    const t=((seconds%duration)+duration)%duration
    const contact=bind(t,a.basePose(t),b.basePose(t))
    a.finish(contact)
    b.finish(contact)
  }
  pose(highlight)
  return {root,duration,pose,highlight,skeletons:[a.rig.skeleton,b.rig.skeleton]}
}
