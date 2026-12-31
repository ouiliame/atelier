// One UV topology, 12 neutral shapes and a shared set of face materials.
// All morphs are applied in the local eye frame. The same meshes can be used
// on the free-standing performers and on the skinned seated bodies.
import * as T from 'three'
import data from './heads-data.js'
import {hair as locks} from './locks.js'
const {PI,sin,cos,exp,abs,min,max}=Math
const clamp=t=>max(0,min(1,t)), bell=(d,w)=>exp(-d*d/(w*w))
const bytes=str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0))
const uv=new T.BufferAttribute(new Uint16Array(bytes(data.uv).buffer),2,true)
const index=new T.BufferAttribute(new Uint16Array(bytes(data.faces).buffer),1)
const ao=bytes(data.ao),models=data.models.map(str=>new Int16Array(bytes(str).buffer))
import {cranium} from './cranium.js'
import {complexion} from './complexion.js'
export {portraitsReady} from './complexion.js'
let fiber
function strands(){
 if(fiber)return fiber
 fiber=new T.MeshStandardMaterial({name:'Atelier strand and accessories',vertexColors:true,roughness:.62,side:T.DoubleSide})
 fiber.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 strandUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nstrandUV=uv;')
  shader.fragmentShader='varying vec2 strandUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 filamentT=dFdx(vViewPosition)*dFdy(strandUV.x)-dFdy(vViewPosition)*dFdx(strandUV.x);
   filamentT=normalize(filamentT+vec3(1.e-9));
   float strand=step(1.,strandUV.y);
   float axis=strandUV.x+.008*sin(strandUV.y*41.);
   vec3 wave=axis*vec3(51.,159.,413.)+1.7*cos(strandUV.y*vec3(15.,24.,36.)+axis*vec3(3.,6.,2.));
   float grain=dot(sin(wave)*(1.-smoothstep(vec3(.08),vec3(3.),fwidth(wave))),vec3(.23,.194,.149));
   diffuseColor.rgb*=1.+grain*strand;`).replace('#include <opaque_fragment>',`
   vec3 halfWay=normalize(normalize(vViewPosition)+mat3(viewMatrix)*vec3(.57,.76,-.31));
   float ht=dot(halfWay,filamentT);
   float silk=exp(-22.*ht*ht)+.45*exp(-42.*(ht+.2)*(ht+.2));
   outgoingLight+=strand*(.006+.14*outgoingLight)*silk*(1.+grain);
   #include <opaque_fragment>`)
 }
 return fiber
}
export function sculpt(m,a,decorate){
 const {i,fem,skin,kind,glasses}=a
 const pick=n=>.5+.5*sin(n*847.13+37.01*i)
 const base=new T.Color(skin)
 const dark=base.r<.39
 const type=dark?2:pick(14)>.5?1:0
 const older=(i%9===4||i%10===9)
 const image=(fem?0:4)+(older&&!dark?3:type)
 const ref=new T.Color(data.tone[image])
 const tone=new T.Color(base.r/ref.r,base.g/ref.g,base.b/ref.b)
 const shape=(fem?0:6)+type
 const blend=(fem?0:6)+(type+1+(i%2))%3
 const t=.08+.45*pick(7),age=older?.38:.16*pick(8)
 const lift=new Float32Array(ao.length*3),smile=new Float32Array(lift.length)
 const wh=.974+pick(5)*.051,ht=.973+pick(6)*.048
 const face=new Float32Array(ao.length*3),color=new Float32Array(face.length),blink=new Float32Array(face.length),lips=new Float32Array(face.length)
 const sx=kind==='party'||kind==='host'||kind==='dance'||kind==='dj'
 for(let k=0;k<face.length;k++)face[k]=(models[shape][k]*(1-t-age)+models[blend][k]*t+models[shape+3][k]*age)*(k%3===0?wh:k%3===1?ht:1)/230000
 const tip=.0307
 const jaw=pick(3)-.5
 const eyeTilt=(pick(4)-.47)*.082
 const xscale=1+.065*(pick(84)-.5)
 for(let k=0;k<ao.length;k++){
  const j=k*3,x=face[j],y=face[j+1],z=face[j+2],h=abs(x)
  const mask=clamp((z-.033)*30)
  // Fold the nape inside the neck cylinder. This removes the exposed UV edge
  // when a person bends to reach the piano or looks down at the print bed.
  if(y<-.04&&z<.025){
   const neck=clamp((-y-.04)/.046)*clamp((.025-z)/.044)
   face[j]*=1.-neck*.55
   face[j+2]+=neck*(-.013-z)*.78
   face[j+1]+=neck*clamp((-.055-y)/.034)*.029
  }
  const eye=bell(h-tip,.017)*bell(y,.016)*mask
  const mouth=bell(y+.062,.025)*bell(h,.036)*mask
  const mid=bell(h,.03)*mask
  const cheek=bell(y+.028,.021)*bell(h-.036,.017)*mask
  const chin=bell(y+.091,.019)*mid
  const brow=bell(y-.014,.013)*bell(h-.03,.023)*mask
  const nose=bell(h,.016)*bell(y+.033,.018)*mask
  face[j]*=1+.147*jaw*bell(y+.071,.039)+.12*mouth*(pick(34)-.45)+.06*nose*(pick(51)-.5)
  face[j+1]+=eye*(h-tip)*eyeTilt+mask*.00081*sin(x*39+i)+.0035*(pick(27)-.5)*chin
  face[j+2]+=mask*((xscale-1)*.081*nose+(pick(12)-.5)*.006*cheek+(pick(36)-.5)*.008*chin)
  // Jaw rotation around the articulation just ahead of the ear.
  const jawWeight=clamp((-.046-y)/.026)*clamp((z+.002)/.064)
  lips[j+1]=-.079*(z-.004)*jawWeight
  lips[j+2]=.065*(y+.045)*jawWeight
  const corner=mouth*(h/.019)**1.34*bell(h-.019,.017)*(1+.088*sin(48*x+i))
  smile[j]=Math.sign(x)*(.0034*corner+.00084*cheek)
  smile[j+1]=.0067*corner+.0033*cheek+.00061*eye
  smile[j+2]=.0028*cheek-.0036*corner
  lift[j+1]=.0051*brow*(1+.31*sin(x*42+i))
  lift[j+2]=.0007*brow
  const col=tone.clone().multiplyScalar(ao[k]/255)
  const occ=(1-.31*clamp((-y-.07)/.034))*(1-.39*clamp((y-.039)/.04))*(1-.18*eye)
  col.multiplyScalar(occ)
  col.toArray(color,j)
 }
 const iris=new T.Color([0x67452e,0x4c5853,0x51332a,0x675535,0x463028][i%5])
 const geo=cranium(index,uv,face,color,[blink,lips,smile,lift],iris)
 const gaze=new T.Vector4(0,0,2.48,0)
 const group=new T.Group()
 const head=new T.Mesh(geo,complexion(image,a,gaze));head.name='Portrait '+i
 head.receiveShadow=true;group.add(head)
 const {cord,sphere}=m
 m.bone('Head trim')
 for(const side of [-1,1]){
  if(glasses){
   const path=[]
   for(let n=0;n<=28;n++){
    const theta=PI*2*n/28
    const x=.033+.026*Math.sign(cos(theta))*abs(cos(theta))**(fem?.87:.72)
    path.push([side*x,.001+.018*Math.sign(sin(theta))*abs(sin(theta))**(fem?.87:.72),.111-.214*x])
   }
   cord(path,fem?.00105:.00163,i%2?0x392820:0x282427,7)
   cord([[side*.058,.009,.1],[side*.073,.01,.067],[side*.078,.011,.007],[side*.074,.003,-.012]],.00149,0x231e1a)
  }
  if(fem){
   sphere([side*.072,-.033,.003],[.0036,.0044,.004],0xe1b274,8)
  }
 }
 if(glasses)cord([[-.008,.006,.109],[0,.009,.112],[.008,.006,.109]],.00131,0x382a24)
 locks(m,a)
 decorate?.(m,a)
 const trim=m.finish('Hair and fittings',strands())
 group.add(trim)
 const beat=(i*1.899)%4
 const fighting=kind==='plaid'||kind==='jacket',task=['piano','desk','maker','dj','cellist'].includes(kind)
 const talking=kind==='host'||kind==='party'
 const morph=head.morphTargetInfluences
 group.perform=t=>{
  const ph=t+beat
  const cycle=ph%(3.17+pick(15)*1.75)
  const blink=bell(cycle-.27,cycle<.27?.049:.084)+.88*bell(cycle-.54,.063)*(i%4===2?1:0)
  const phrase=clamp(.43+.68*cos(ph*1.51+.44*sin(ph*.93)))
  const talk=talking?phrase*(.14+.73*sin(10.82*ph+.82*cos(ph*13.3))**2):0
  const smile=sx?.47+.25*sin(ph*1.61)+.19*cos(3.31*ph):fighting?.081:.138+.092*sin(ph*.926)
  morph[0]=min(1,blink)
  morph[1]=talk+(fighting?.19+.14*cos(3.87*ph):.017+.012*sin(2.18*ph))
  morph[2]=smile
  morph[3]=fighting?-.31+.11*cos(2.4*ph):.076*sin(ph*1.33)+(talking?.47*phrase:.081*cos(ph*2.7))
  // Short saccades alternate with long fixations. Skilled hand tasks hold
  // the eyes below the horizon. The two fencers focus straight ahead.
  const aim=(q,s)=>Math.tanh(13*sin(ph*q+s+.21*cos(ph*3.4)))
  const x=(fighting?.36:.85)*aim(2.48,.9)+.32*aim(4.13,1.6)
  const y=(task?-.66:fighting?.35:.53)+.4*aim(1.98,3.41)+.16*aim(4.78,1.1)
  gaze.set(x,y,2.45+.17*sin(ph*.881),talk)
 }
 return group
}
