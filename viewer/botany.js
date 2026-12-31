// Indoor planting for the real-time Atelier, in glTF coordinates (metres, Y up).
// The pot and its transform are the datum for each specimen. Paired stem/leaf
// buffers keep one plant independently placeable with two canopy draw calls.
import * as T from 'three'
import {wrappedColumn} from './drapery.js'

const {sin,cos,abs,PI,sqrt,pow,exp,min,max}=Math, tau=2*PI, golden=2.39996323
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=V(0,1,0)
const radial=(a,d,y=0)=>V(cos(a)*d,y,sin(a)*d)
const clamp=x=>min(1,max(0,x))
const Gaussian=x=>exp(-x*x)
function sequence(seed){
 let n=seed>>>0
 return (a=0,b=1)=>{
  n=(Math.imul(n,1664525)+1013904223)>>>0
  return a+(b-a)*n/4294967296
 }
}
function bitmap(name,data,w,h){
 const map=new T.DataTexture(data,w,h)
 map.name=name
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true
 map.needsUpdate=true
 return map
}

// One atlas for four venation patterns, indexed by the leaf's own coordinates.
// The central vein narrows toward the tip, with alternating lateral veins that
// curl back toward the margin. Height drives the normal and roughness fields.
function foliage(){
 const W=384,H=768,L=W*H,R=sequence(12094)
 const base=new Uint8Array(4*L), micro=new Uint8Array(4*L), height=new Float32Array(L)
 for(let iy=0;iy<H;iy++)for(let ix=0;ix<W;ix++){
  const k=iy*W+ix, id=+(ix>=W/2)+2*(iy>=H/2)
  const x=((ix%(W/2))+.5)*4/W-1,u=abs(x),t=((iy%(H/2))+.5)*2/H
  const reed=id===1||id===3
  const mid=Gaussian(u/((id===2?.034:.024)*(1.42-t*.87)))
  const vein=(t-(.14*u+.074*u*u)*(1.23-t*.61))*(id===2?25:9)+.16*sin(t*11)+.164*Math.sign(x)
  const arc=vein+.034*sin(26*t+u*8)
  const narrow=Gaussian(sin(PI*arc)/.136)*(1-u*.85)
  const small=Gaussian(sin(PI*(arc*4+.142*sin(u*17+t*53)))/.35)
  const fibre=sin(59*x+.52*sin(t*14+x*5))+.43*sin(x*109+t*.8)
  const ribs=reed?.088*fibre:.069*sin(tau*arc-.29)+.139*narrow+.037*small
  const border=Gaussian((u-.974)/.043)
  const texture=R(-.048,.048)+sin(t*26+x*14)*.018+sin(x*33+8*sin(t*13))*.014
  const light=.61+texture+ribs+.103*t-.049*u+.12*border
  const bright=mid*(1-t*.35)
  base[4*k]=255*clamp(light+.485*bright+.111*border)
  base[4*k+1]=255*clamp(light+.363*bright+.075*border)
  base[4*k+2]=255*clamp(light-.058*bright-.063*border)
  base[4*k+3]=255
  height[k]=.048*texture+.133*bright+.175*ribs+(reed?.007*fibre:.027*narrow)
  micro[4*k+2]=250
  micro[4*k+3]=255*clamp(.68+texture-.16*mid+.11*u)
 }
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const k=y*W+x
  micro[4*k]=255*clamp(.5+2.54*(height[x?k-1:k]-height[x===W-1?k:k+1]))
  micro[4*k+1]=255*clamp(.5+1.95*(height[y?k-W:k]-height[y===H-1?k:k+W]))
 }
 const map=bitmap('Leaf pigments',base,W,H),normalMap=bitmap('Leaf ribs and wax',micro,W,H)
 const material=new T.MeshStandardMaterial({name:'Living foliage',map,normalMap,normalScale:new T.Vector2(.72,.63),
  side:T.DoubleSide,vertexColors:true,roughness:.55})
 // A thin backlit sheet admits the incident light after the existing scene
 // shadow lookup. A partially lit underside is still opaque to the depth pass.
 material.onBeforeCompile=shader=>{
  const scatter=T.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight,[^;]*;/g,
   '$&\nreflectedLight.directDiffuse += directLight.color * material.diffuseColor * vec3(.153,.136,.059) * max(0.0, -dot(geometryNormal, directLight.direction));')
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',scatter)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor *= .58 + .44 * texture2D(normalMap, vNormalMapUv).a;
    if(!gl_FrontFacing){diffuseColor.rgb *= vec3(1.24,1.11,.94);roughnessFactor += .17;}`)
 }
 material.customProgramCacheKey=()=> 'botany:chlorophyll-2'
 return material
}

class Surface {
 constructor(){this.pos=[];this.uv=[];this.color=[];this.tris=[]}
 point(p,col,tint,u=0,v=0){
  this.pos.push(p.x,p.y,p.z)
  this.color.push(col.r*tint,col.g*tint,col.b*tint)
  this.uv.push(u,v)
 }
 quad(a,b,c,d){this.tris.push(a,b,d,b,c,d)}
 mesh(name,mat){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.color,3))
  if(mat.map)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  g.setIndex(this.tris)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  const obj=new T.Mesh(g,mat)
  obj.name=name
  obj.castShadow=obj.receiveShadow=true
  return obj
 }
}

function specimen(node,h,id,leafMat,stemMat,habit='',padded=false){
 const R=sequence(1081+id*3593), foliageMesh=new Surface(), woody=new Surface()
 const pale=new T.Color(0xbfaa78),rust=new T.Color(0xa9643b)
 // Transport a frame along each curved, tapered branch. Children originate at
 // vertices on this polyline, including the small petiole of each blade.
 function stem(path,r0,r1,tone,sides=5){
  const c=new T.Color(tone)
  let axis=V(0,0,1)
  for(let i=0;i<path.length;i++){
   const t=i/(path.length-1),r=r0*(1-t)+r1*t
   const dir=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize()
   if(abs(axis.dot(dir))>.99)axis=V(1,0,0)
   const side=V().crossVectors(dir,axis).normalize()
   axis.crossVectors(side,dir).normalize()
   const base=woody.pos.length/3
   for(let j=0;j<sides;j++){
    const a=tau*j/sides
    const p=path[i].clone().addScaledVector(axis,r*cos(a)).addScaledVector(side,r*sin(a))
    woody.point(p,c,R(.83,1.13)*(.74+.3*t))
    const k=base+j,l=base+(j+1)%sides
    if(i)woody.quad(k-sides,l-sides,l,k)
   }
  }
 }
 // Integrate the midrib with a varying pitch. The blade follows that centre
 // line, with a changing roll and a slight crease along the rib.
 function lamina(root,a,length,w,pitch,bend,tone,type=0,light=1,face=null){
  const narrow=type===1||type===3, broad=type===2
  const n=face?12:broad?19:narrow?8:9,m=face?6:broad?8:narrow?2:4
  const c=new T.Color(tone),age=R(),twist=R(-.68,.68),bank=R(-.31,.31)
  const shift=R(-.29,.29),ripple=R(0,tau),asym=R(-.14,.14)
  const dry=age>.85?R(.78,.98):1.12
  let center=root.clone()
  const split=broad&&age>.56?Math.floor(R(7,n-2)):-1
  const splitSide=R()<.5?1:-1
  const stalk=length*(face?.19:.135)
  const p0=root.clone().add(radial(a,stalk*cos(pitch),stalk*sin(pitch)))
  if(type!==3)stem([root,p0],min(.006,w*.093),min(.003,w*.062),habit==='garland'?0x936047:type===2?0x8fa343:0x778448,4)
  if(type!==3)center=p0
  const strength=face?R(.064,.173):broad?R(.016,.059):R(.036,.119)
  const fold=R(.11,.38),variation=R(.87,1.19)
   // A leaf on a wall tends to turn its upper surface out toward daylight.
   // Transport its initial bank along the rib so the tip can curl freely.
   const offset=radial(a+PI/2,1)
   const aim=face?Math.atan2(face.dot(offset),face.dot(V().crossVectors(offset,radial(a,cos(pitch),sin(pitch))))):0
  for(let j=0;j<=n;j++){
   const t=j/n,theta=a+shift*t*t,phi=pitch-bend*pow(t,1.32)+.049*sin(6*t+ripple)
   const dir=radial(theta,cos(phi),sin(phi))
   if(j)center.addScaledVector(dir,length/n)
   const outward=radial(theta+PI/2,1).applyAxisAngle(dir,aim+bank+twist*t+.037*sin(10*t+ripple))
   const normal=V().crossVectors(outward,dir).normalize()
   let width=w*(narrow?pow(1-t,.68)*(.33+.79*sin(PI*pow(t,.56))):pow(max(0,sin(PI*t)),broad?.46:.715)*(1.13-.33*t))
   if(face){
    const outline=habit==='pothos'?pow(t,.32):pow(t,.8)
    width=w*pow(max(0,sin(PI*outline)),.72)*(1+.043*cos(32*t+ripple))
   }
   width=max(.00023,width)
   const start=foliageMesh.pos.length/3
   for(let i=0;i<=m;i++){
    const s=2*i/m-1,edge=abs(s)
    const notch=j===split&&s*splitSide>0
    const wobble=sin(t*22+ripple+s)+.38*sin(t*35+ripple)
    const cross=width*s*(1+asym*s+.027*wobble*edge)*(notch?.24:1)
    const curl=width*(fold*edge-.32*edge*edge+strength*wobble*edge*edge)
    const point=center.clone().addScaledVector(outward,cross).addScaledVector(normal,curl)
    let pigment=c
    if(t>dry) pigment=c.clone().lerp(rust,.57*clamp((t-dry)*16))
    else if(type===3&&edge===1)pigment=c.clone().lerp(pale,.25)
    const luminosity=1.18*light*variation*(.67+.29*t+.094*edge+.04*sin(t*7+ripple+s))
    foliageMesh.point(point,pigment,luminosity,((type&1)+.012+.976*i/m)/2,((type>>1)+.01+.98*t)/2)
    const b=start+i
    if(i&&j)foliageMesh.quad(b-m-2,b-m-1,b,b-1)
   }
  }
 }
 function soil(radius){
  for(let i=0;i<74;i++){
   const p=radial(R(0,tau),sqrt(R())*radius,.345)
   const s=R(.004,.017)
   const c=new T.Color([0x332820,0x70543e,0x594131,0x403026,0xa69376][i%5])
   const a=R(0,tau),base=woody.pos.length/3
   woody.point(p.clone().add(V(0,s*R(.2,.68),0)),c,1)
   for(let k=0;k<5;k++){
    const pt=p.clone().add(radial(a+tau*k/5,s*R(.52,1.1),-.001))
    woody.point(pt,c,R(.38,.86))
    woody.tris.push(base,base+1+(k+1)%5,base+1+k)
   }
  }
 }
 function ficus(){
  // Airy, pendent lateral branches on several older leaders.
  const greens=[0x365835,0x304f2e,0x465e36,0x405832,0x395e45,0x567234,0x5e7132]
  const a0=R(0,tau)
  for(let j=0;j<4;j++){
   const a=a0+j*golden, height=(h-.37)*(1-.098*j),reach=R(.108,.213)
   const cane=[]
   for(let i=0;i<=13;i++){
    const t=i/13
    cane.push(radial(a+.5*sin(5*t),.037+reach*t,.335+height*t))
   }
   stem(cane,.016-.001*j,.0025,0x7a6549,7)
   for(let k=0;k<10;k++){
    const start=cane[4+k], yaw=a+k*golden+R(-.4,.4)
    const tip=k===9
    const length=R(.26,.49)*(tip?.58:1),drop=R(.132,.396)*(tip?.46:1)
    const branch=[]
    for(let m=0;m<=10;m++){
     const t=m/10
     const y=(tip?.22:.101)*t+.112*sin(PI*t)-drop*t*t
     branch.push(start.clone().add(radial(yaw+.135*sin(5*t),length*t,y)))
    }
    stem(branch,.0042,.00086,0x807144,5)
    for(let i=1;i<=10;i++){
     const rot=yaw+(i%2===0?1:-1)*R(.58,1.6)
     const len=R(.088,.16)*(tip?.9:1)
     const color=tip&&i>7?0x8da746:greens[Math.floor(R(0,greens.length))]
     lamina(branch[i],rot,len,len*R(.24,.397),R(.035,.92)-i*.079,R(.85,1.53),color,0,.78+.51*k/8)
    }
   }
  }
 }
 function palms(){
  // Cane palms in white pots. The crown breaks into whorls at different
  // heights, with short dry collars where the older sheaths detached.
  const phase=R(0,tau)
  for(let j=0;j<10;j++){
   const a=phase+golden*j, reach=R(.064,.194)
   const top=.32+(h-.396)*(1-j*.044)*R(.936,1.021)
   const cane=[]
   for(let i=0;i<=13;i++){
    const t=i/13
    const p=radial(a+.21*sin(t*6+a),R(.053,.059)+t*reach,.333+(top-.333)*t)
    cane.push(p)
   }
   stem(cane,.0107,.0034,j%2?0x938456:0xab8d59,6)
   for(let i=2;i<13;i+=3){
    const p=cane[i],d=cane[i+1].clone().sub(p).normalize()
    const thick=.0129-.00056*i
    stem([p,p.clone().addScaledVector(d,.010)],thick,thick*.94,0x83663d,6)
   }
   for(let k=0;k<4;k++){
    const dir=a+golden*k
    const root=cane[[6,9,11,13][k]]
    const tip=root.clone().add(radial(dir,k===3?.009:.094,k===3?.006:.081))
    stem([root,tip],.0047,.0028,0x667136)
    for(let m=0;m<9;m++){
     const yaw=dir+m*golden+R(-.246,.246),tier=m/8
     const color=m>6?(j%3===0?0x80983b:0x678432):[0x46722b,0x345825,0x3a6325,0x57802f][(m+j)%4]
     lamina(tip,yaw,R(.214,.30)*(1-.27*tier),R(.020,.036),R(.35,.59)+tier*.86,R(1.24,2.11)-tier*.49,color,1,.72+.39*k/2)
    }
   }
  }
 }
 function rubber(){
  const phase=R(0,tau)
  for(let j=0;j<2;j++){
   const a=phase+j*PI,height=(h-.495)*(j?.67:1)
   const pts=[]
   for(let i=0;i<=17;i++){
    const t=i/17
    pts.push(radial(a+.146*sin(9*t),.036+.161*t+.022*sin(8*t+j),.332+t*height))
   }
   stem(pts,.013,.0033,0x796448,7)
   for(let i=3;i<=17;i++){
    const yaw=a+i*golden+R(-.28,.28),tip=i>=16
    const len=R(.172,.256)
    const color=tip?0x557541:[0x263e30,0x2b4937,0x394038,0x253b32][i%4]
    lamina(pts[i],yaw,len,len*R(.239,.312),R(.44,.91)+(tip?.221:0),R(.45,1.11),color,2,1.18)
   }
   stem([pts[17],pts[17].clone().add(radial(a,.021,.084))],.0046,.00061,0x9a4632)
  }
 }
 function strelitzia(){
  for(let i=0;i<9;i++){
   const a=i*golden+1.3,t=i/8
   const root=radial(a,.04,.336),height=(h-.824)*(.47+.53*t)
   const reach=R(.106,.284)*(1-.71*t)
   const pts=[]
   for(let j=0;j<=7;j++){
    const u=j/7
    pts.push(root.clone().add(radial(a,reach*u**1.41,height*u)))
   }
   stem(pts,.0136,.0057,0x65824b,8)
   lamina(pts[7],a,R(.342,.55),R(.081,.136),.642+.78*t,R(.65,1.38)-t*.41,[0x356541,0x345b31,0x2d5239,0x547f39][i%4],2,1.07)
  }
 }
 function dragon(){
  // The exported cane is the original hand-shaped spline. These are its four
  // actual terminal points converted from Blender's Z-up axes.
  const tips=[[.23,3.77,0],[-.24,2.78,-.192],[-.163,3.25,-.162],[.022,2.78,.272]]
  for(const p of tips){
   const start=V(...p)
   stem([start.clone().add(V(0,-.007,0)),start.clone().add(V(0,.023,0))],.011,.006,0x829a38,7)
   const offset=R(0,tau)
   for(let j=0;j<17;j++){
    const t=j/16
    const color=[0x899b26,0x699225,0x94ad30,0x678424,0x73942c][j%5]
    lamina(start,offset+golden*j,R(.239,.402)*(1-.46*t*t),R(.009,.018),R(-.136,.32)+1.27*t,R(1.05,2.04)-t*.81,color,3,1.17)
   }
  }
 }
 function garland(){
  // A circular helix cuts through the corners of a square pier. Trace the
  // actual rounded rectangle and ease inward over the top edge of the linen.
  const n=224,path=[],normals=[],tendril=[],shade=[0xa03539,0x92363c,0x963d33,0xb75335,0xc16443,0xad6c39,0x9d432c,0x7c3233]
  for(let i=0;i<=n;i++){
   const t=i/n,y=1.394+1.958*t+.028*sin(t*11.2+.87*id)
   const pad=padded?1-T.MathUtils.smoothstep(y,1.982,2.059):0
   const x=.281+.043*pad,z=.286+.05*pad,r=.026+.035*pad
   const a=.481-7.35*t+.092*sin(9*t+id)
   const ray=radial(a,1),point=ray.clone().multiplyScalar(min(x/abs(ray.x),z/abs(ray.z)))
   const nearest=V(T.MathUtils.clamp(point.x,r-x,x-r),0,T.MathUtils.clamp(point.z,r-z,z-r))
   const outward=point.sub(nearest).normalize()
   const width=.0135+.002*sin(43*t+id)+.0018*cos(62*t)
   // The electrical conduit stands 34 mm proud on the eastern face.
   const lift=ray.x>0?.034*Gaussian((nearest.z-.042)/.069)*(1-pad):0
   const p=nearest.addScaledVector(outward,r+width+lift)
   p.y=y
   path.push(p);normals.push(outward)
   tendril.push(p.clone().addScaledVector(outward,.006*cos(t*117)).addScaledVector(up,.008*sin(t*117)))
  }
  stem(path,.0075,.0041,0x724932,8)
  stem(tendril,.0037,.0026,0xaf8352,5)
  for(let i=3;i<n;i+=4){
   const p=path[i],normal=normals[i],yaw=Math.atan2(normal.z,normal.x)
   const sign=i%8===3?-1:1
   const side=radial(yaw+PI/2,sign)
   const scale=R(.71,1.14)*(i>n-18?.76:1)
   const root=p.clone().addScaledVector(normal,.029*scale)
   const tip=root.clone().addScaledVector(side,.068*scale).addScaledVector(normal,.014)
   tip.y+=R(-.081,.063)
   const mid=root.clone().lerp(tip,.56).addScaledVector(up,.009)
   stem(new T.CatmullRomCurve3([p,root,mid,tip]).getPoints(9),.0035,.0013,0x925334)
   const shoot=(start,s,pitch,factor)=>{
    const len=R(.088,.144)*factor*scale
    const color=shade[Math.floor(R(0,shade.length))]
    lamina(start,yaw+s*R(.98,1.39),len,len*R(.255,.37),pitch,R(.29,.73),color,0,1.36,normal)
   }
   shoot(tip,sign,R(-.92,.88),1)
   shoot(mid,-sign,R(-1.29,.4),.89)
   if(i%12!==3)shoot(root,sign,R(.73,1.31),.79)
   if(i%20===3){
    const spur=tip.clone().addScaledVector(normal,.026).addScaledVector(up,-.068)
    stem([tip,spur],.0017,.001,0x89603f)
    shoot(spur,-sign,-.48,.68)
   }
  }
  // Two small binding loops at each anchor secure the cord to the column.
  for(const i of [1,2,111,112,n-2,n-1]){
   const tangent=path[i+1].clone().sub(path[i-1]).normalize()
   const side=V().crossVectors(normals[i],tangent).normalize()
   const loop=Array.from({length:13},(_,j)=>path[i].clone()
    .addScaledVector(normals[i],.01*cos(tau*j/12)).addScaledVector(side,.011*sin(tau*j/12)))
   stem(loop,.0019,.0019,0xc69665)
   // The wire passes under its binding loop and back into the fabric or post.
   const staple=[[-.011,-.032],[-.011,.003],[0,.012],[.011,.004],[.011,-.032]].map(([s,d])=>
    path[i].clone().addScaledVector(normals[i],d).addScaledVector(side,s))
   stem(new T.CatmullRomCurve3(staple).getPoints(12),.0014,.0014,0x8d7054)
  }
 }
 function pothos(){
  // The root is the original cachepot on the refrigerator.
  for(let j=0;j<5;j++){
   const x=2.30+(j-2)*.038,front=V(0,0,1),path=[]
   for(let k=0;k<=15;k++){
    const t=k/15
    const depth=.287*(1-exp(-t*9))
    const p=V(x+.032*sin(9*t+j),2.321+.095*sin(min(t*6.15,PI))-(.34+.11*(j%3))*t**1.63,-4.888+depth)
    path.push(p)
    if(k===0||k%2===0)continue
    const side=(j+Math.floor(k/2))%2?1:-1
    const len=R(.088,.145)
    lamina(p,PI*.5+side*R(.64,1.21),len,len*R(.36,.48),k<6?.65:-.37,R(.81,1.23),[0x557130,0x506936,0x839341,0x39612d][(j+k)%4],0,1.27,front)
   }
   stem(path,.0038,.0018,0x67763e)
  }
 }
 function poinsettia(){
  for(let i=0;i<4;i++){
   const root=V(0,1.207,0),tip=radial(golden*i,i===3?.008:.063,i===3?1.35:1.292+R(-.017,.014))
   stem([root,tip],.0037,.0023,0x646b39)
   for(let j=0;j<10;j++){
    const a=j*golden+i,l=j<3?R(.091,.115):R(.051,.091)
    const tone=j<3?0x365334:[0xb3242a,0xab171e,0xdd3922][j%3]
    const base=tip.clone().lerp(root,j<3?.36:.13)
    lamina(base,a,l,l*.351,j<3?.16:R(.36,1.03),R(.45,.92),tone,0,1.37)
   }
   for(let j=0;j<6;j++){
    const p=tip.clone().add(radial(j*tau/6,.006,.004))
    stem([tip,p,p.clone().addScaledVector(up,.008)],.003,.0036,0xe7b33d,6)
   }
  }
 }
 if(habit==='garland')garland()
 else if(habit==='pothos')pothos()
 else if(habit==='poinsettia')poinsettia()
 else if(id===0)dragon()
 else{
  soil(id<8?.176:.148)
  if(id===1||id===7)ficus()
  else if(id===8||id===5)strelitzia()
  else if(id>=9||id===6)palms()
  else rubber()
 }
 node.add(woody.mesh('Canes, stems and growing medium',stemMat),foliageMesh.mesh('Laminae',leafMat))
}

export function botany(model){
 // GLTFLoader removes punctuation. userData.name preserves Blender's suffixes,
 // which select the distinct references in the same order as src/details.py.
 const layer=model.children.find(o=>/^13[ _]Planting/.test(o.name))
 if(!layer||layer.userData.planted)return
 const leafMat=foliage()
 const stemMat=new T.MeshStandardMaterial({name:'Woody growth',vertexColors:true,roughness:.79})
 for(const node of layer.children){
  const name=node.userData.name||node.name
  const match=name.match(/^(Ficus|Parlour[ _]palm|Dragon[ _]tree)[._]?(\d*)/)
  if(!match)continue
  const id=match[1].startsWith('Dragon')?0:(match[1]==='Ficus'?1:8)+Number(match[2]||0)
  const remove=id===0?['moss']:['bark','laurel','green','moss']
  let height=0
  for(const part of node.children.slice()){
   if(!part.isMesh||!remove.includes(part.material.name))continue
   if(!part.geometry.boundingBox)part.geometry.computeBoundingBox()
   height=max(height,part.geometry.boundingBox.max.y)
   part.removeFromParent()
  }
  if(height>0)specimen(node,height,id,leafMat,stemMat)
 }
 const replacements=[]
 model.traverse(o=>{
  const name=o.userData.name||o.name
  if(/^Dried[ _]vine/.test(name)&&o.children.some(c=>c.material?.name==='wine'))replacements.push([o,'garland'])
  if(/^Cocktail[ _]table/.test(name)&&o.children.some(c=>c.material?.name==='Tomato'))replacements.push([o,'poinsettia'])
  if(name==='Kitchen')replacements.push([o,'pothos'])
 })
 for(const [i,[node,habit]] of replacements.entries()){
  for(const o of node.children.slice()){
   if(!o.isMesh)continue
   const mat=o.material.name
   if(habit==='garland'||(habit==='poinsettia'&&mat==='Tomato'))o.removeFromParent()
   // Keep the separate island orchid which shares both green materials.
   if(habit==='pothos'&&(mat==='green'||mat==='Leaf green')){
    const g=o.geometry,p=g.attributes.position,ind=g.index.array,keep=[]
    for(let k=0;k<ind.length;k+=3){
     const a=ind[k]
     if(p.getY(a)>1.55&&p.getZ(a)<-4.25&&p.getX(a)>2)continue
     keep.push(ind[k],ind[k+1],ind[k+2])
    }
    g.setIndex(keep)
   }
  }
  // Every column shares the original GLB's linen submesh. Use the same
  // survey rule as drapery so the vines fit even before it removes sleeves.
  specimen(node,0,22+i,leafMat,stemMat,habit,habit==='garland'&&wrappedColumn(node.position))
 }
 layer.userData.planted=true
 layer.updateMatrixWorld(true)
}
