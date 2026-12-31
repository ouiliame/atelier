// Run with node viewer/check-duel.mjs. Exercise the actual viewer skinning
// path, including the non-identity stage transform and both planted feet.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createDuel} from './duel.js'
import {handSocket} from './portraits.js'

const duel=createDuel({skinned:true})
const {root}=duel
root.position.set(18,.012,-9)
root.rotation.y=.49
const contacts=[2.10,4.18,6.04,8.20]
const times=[0,.83,1.43,1.93,2.10,3.67,4.18,5.82,6.04,7.76,8.20,9.46,10.65,11.8,duel.duration]
const part=(actor,label)=>actor.getObjectByName(actor.name+'_'+label)
const v=new Vector3()
const point=o=>new Vector3().setFromMatrixPosition(o.matrixWorld)
const soleHeight=foot=>{
  let low=Infinity
  for(const mesh of foot.children){
    const pos=mesh.geometry.attributes.position
    for(let i=0;i<pos.count;i++)low=Math.min(low,v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).y)
  }
  return low-root.position.y
}

for(const time of times){
  duel.pose(time)
  root.updateMatrixWorld(true)
  for(const actor of root.children){
    const skeleton=actor.skeleton
    const {joints}=actor.userData.articulation
    assert.equal(joints.length,skeleton.bones.length)
    assert.ok(joints.length>=25)
    skeleton.update()
    for(const [i,b] of skeleton.bones.entries()){
      const spec=joints[i]
      assert.ok(b.matrixWorld.elements.every(Number.isFinite),b.name)
      if(spec.parent){
        assert.equal(b.parent.name,actor.name+'_'+spec.parent)
        assert.ok(Math.abs(point(b).distanceTo(point(b.parent))-spec.length)<1e-6,b.name)
      }
      if(spec.track)assert.ok(point(b).distanceTo(point(actor.getObjectByName(spec.track)))<1e-6,b.name)
    }
    let weighted=0
    actor.traverse(mesh=>{
      if(!mesh.isSkinnedMesh||mesh.skeleton!==skeleton)return
      const pos=mesh.geometry.attributes.position
      for(let i=0;i<pos.count;i++){
        const w=mesh.geometry.attributes.skinWeight.getX(i)
        if(w>0&&w<1)weighted++
        mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i))
        assert.ok(Number.isFinite(v.lengthSq())&&v.lengthSq()<1.44,mesh.name)
      }
    })
    assert.ok(weighted>500,'Missing joint blends')
    const heights=['R_Foot','L_Foot'].map(side=>soleHeight(part(actor,side)))
    assert.ok(Math.abs(Math.min(...heights))<.0001,'Sole contact at '+time)
    for(const [s,side] of [[-1,'R_'],[1,'L_']]){
      const hand=part(actor,side+'Hand'), forearm=part(actor,side+'Forearm')
      const wrist=handSocket(s).applyMatrix4(hand.matrixWorld)
      const cuff=new Vector3(0,-.274,0).applyMatrix4(forearm.matrixWorld)
      assert.ok(wrist.distanceTo(cuff)<.0001,'Wrist contact at '+time)
    }
  }
  if(contacts.includes(time)){
    // Closest points on the two blades must lie between the guards and
    // tips. The axes stay apart by the combined thickness of both blades.
    const [a,b]=root.children.map(actor=>part(actor,'Sword'))
    const axis=o=>new Vector3(0,0,1).applyQuaternion(o.quaternion)
    const x=axis(a),y=axis(b),delta=b.position.clone().sub(a.position)
    const cosine=x.dot(y)
    const u=(delta.dot(x)-cosine*delta.dot(y))/(1-cosine*cosine)
    const w=cosine*u-delta.dot(y)
    assert.ok(Math.min(u,w)>.12&&Math.max(u,w)<1.01,'Missed blade at '+time)
    const gap=a.position.clone().addScaledVector(x,u).distanceTo(b.position.clone().addScaledVector(y,w))
    assert.ok(gap>.01&&gap<.022,'Blade separation at '+time)
  }
}
console.log('Duel skin, fixed bone lengths, foot plants, wrist sockets and four binds passed.')
