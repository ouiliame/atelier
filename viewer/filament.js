// The print starts after four flat bottom layers. Coordinates use metres.
// One angular turn, one layer of rise. The lip, shell cutoff, feed drive and
// XY carriage all consume the same continuous path parameter.
import * as T from 'three'
const {sin,cos,PI,min,max}=Math, TAU=2*PI
export const pitch=.00026, width=.00068, layers=480, floor=4*pitch
const height=pitch*layers
export const top=t=>floor+t*pitch
function radius(a,u){
 u=min(1,max(0,u))
 const f=TAU*u
 const body=.034+.0082*sin(f-.52)+.0032*sin(f*1.5-.9)
 const wave=cos(16*a-16*(1.29*u+.07*sin(f-.1)))
 return body+.00285*(wave+.19*(2*wave*wave-1))*min(1,u*8)
}
function point(v,a,y,offset=0){
 const r=radius(a,(y-floor)/height)+offset
 return v.set(-r*cos(a),y,r*sin(a))
}
export function path(t,v=new T.Vector3()){
 return point(v,TAU*(t%1),top(t))
}
// A compact lookup table indexed by axial progress avoids per-frame
// integration. Arc length, not a guessed spin rate, drives the spool.
const measures=new Float32Array(33)
let volumeReady=false
export function winding(t){
 if(!volumeReady){
  let perimeter=0
  const step=layers/(measures.length-1)
  const a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<measures.length;i++){
   let length=0
   const y=top(i*step)
   point(a,0,y)
   for(let k=1;k<=192;k++){
    point(b,k*TAU/192,y);length+=b.distanceTo(a);a.copy(b)
   }
   if(i)measures[i]=measures[i-1]+.5*(length+perimeter)*step
   perimeter=length
  }
  volumeReady=true
 }
 const v=t/layers*32,i=min(31,Math.floor(v))
 const distance=T.MathUtils.lerp(measures[i],measures[i+1],v-i)
 const crossSection=(width-pitch)*pitch+PI*(pitch/2)**2
 return -distance*crossSection/(PI*.000875**2*.089)
}

function polymer(feed){
 const m=new T.MeshStandardMaterial({name:'Burnt orange · silk PLA',color:0xc35423,
  metalness:.056,roughness:.438,side:T.DoubleSide})
 m.customProgramCacheKey=()=>'spiral-wall-r4'
 m.onBeforeCompile=s=>{
  s.uniforms.feedTurn=feed
  s.vertexShader='varying vec2 strand;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n strand=uv;')
  s.fragmentShader='varying vec2 strand; uniform float feedTurn;\n'+s.fragmentShader
   .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    // At each azimuth, only material already reached by the nozzle exists.
    float lastPass=feedTurn-fract(feedTurn-strand.x);
    float depthTurns=lastPass-strand.y;
    if(depthTurns<0.) discard;
    float course=strand.y-strand.x;
    float filterLayer=1.-smoothstep(.21,.86,fwidth(course));
    float phase=6.2831853*course;
    float edge=filterLayer*pow(.5+.5*cos(phase),4.);
    float bands=floor(course);
    float variation=fract(sin(dot(vec2(bands,1.),vec2(4.9361,21.346)))*493.78)-.5;
    float fresh=exp(-5.5*(feedTurn-strand.y));
    float fibre=sin(2746.4*strand.x+.115*strand.y)*(1.-smoothstep(.3,2.6,2746.4*fwidth(strand.x)));
   `)
   .replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb*=vec3(1.,.95,.89)*(1.-.13*edge+.029*variation*filterLayer+.016*fibre);
    diffuseColor.rgb*=.62+.38*smoothstep(0.,21.,strand.y);
    if(!gl_FrontFacing)diffuseColor.rgb*=.42+.58*exp(-.028*depthTurns);
   `)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+.065*edge+.023*variation*filterLayer-.16*fresh,.15,.68);
   `)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 vertical=mat3(viewMatrix)*vec3(0.,1.,0.);
    vec3 across=normalize(vertical-dot(normal,vertical)*normal);
    normal=normalize(normal+across*(.205*sin(phase)+.094*sin(2.*phase))*filterLayer);
   `)
   .replace('#include <opaque_fragment>',`#include <opaque_fragment>
    float rim=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
    vec3 windowDir=mat3(viewMatrix)*normalize(vec3(-.69,.6,-.42));
    float softbox=pow(max(dot(normal,windowDir),0.),2.);
    outgoingLight+=diffuseColor.rgb*(.19*softbox+.062);
    outgoingLight*=.63+.37*smoothstep(0.,24.,strand.y);
    outgoingLight+=vec3(.078,.023,.002)*rim*(1.-edge*.5);
   `)
 }
 return m
}

export function spiral(bed,macro=false){
 const group=new T.Group()
 group.name='FDM • spiral wall'
 bed.add(group)
 const feed={value:0}
 const radial=macro?384:160, rows=macro?160:64
 const grid=new T.BufferGeometry(),pos=[],uv=[],idx=[],norm=[]
 const a=new T.Vector3(),b=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3()
 for(let j=0;j<=rows;j++){
  const y=top(layers*j/rows)
  for(let k=0;k<=radial;k++){
   const theta=k*TAU/radial
   point(v,theta,y,width/2)
   pos.push(v.x,v.y,v.z)
   uv.push(k/radial,j/rows*layers)
   point(a,theta+.0001,y,width/2).sub(point(b,theta-.0001,y,width/2))
   point(b,theta,y+.00001,width/2).sub(point(n,theta,y-.00001,width/2))
   n.crossVectors(a,b).normalize()
   norm.push(n.x,n.y,n.z)
   if(j<rows&&k<radial){
    const i=j*(radial+1)+k,l=i+radial+1
    idx.push(i,i+1,l,i+1,l+1,l)
   }
  }
 }
 grid.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 grid.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 grid.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 grid.setIndex(idx)
 const skin=new T.Mesh(grid,polymer(feed))
 skin.name='Spiral • deposited wall'
 group.add(skin)
 const base=new T.Mesh(new T.CylinderGeometry(radius(0,0)+width/2,radius(0,0)+width/2+.00016,floor,radial),
  new T.MeshStandardMaterial({color:0x763116,roughness:.47,metalness:.043}))
 base.position.y=floor*.5
 group.add(base)
 // A two-pass perimeter skirt primes the tip before the first bottom layer.
 const edge=radius(0,0)+.0045
 for(let i=0;i<2;i++){
  const skirt=new T.Mesh(new T.TorusGeometry(edge+i*width,width*.5,6,radial)
   .rotateX(-PI/2).scale(1,pitch/width,1),base.material)
  skirt.position.y=pitch*.5;group.add(skirt)
 }
 // The final loop is a flattened bead with an elliptical cross section.
 // Move its open end along the same spiral as the tool, down to the last micron.
 const segments=macro?384:160, rings=macro?10:5
 const bead=new T.BufferGeometry(),count=(segments+1)*rings
 const p=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const normals=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const indices=[]
 for(let i=0;i<segments;i++)for(let k=0;k<rings;k++){
  const s=i*rings+k,t=i*rings+(k+1)%rings
  indices.push(s,s+rings,t,t,s+rings,t+rings)
 }
 bead.setAttribute('position',p);bead.setAttribute('normal',normals);bead.setIndex(indices)
 const lip=new T.Mesh(bead,new T.MeshStandardMaterial({color:0xd26221,roughness:.265,metalness:.086,side:T.DoubleSide}))
 lip.name='Extrusion • last winding'
 lip.frustumCulled=false
 group.add(lip)
 const rimX=[],rimY=[]
 for(let k=0;k<rings;k++){rimX.push(cos(k*TAU/rings));rimY.push(sin(k*TAU/rings))}
 const bedAO=new T.Mesh(new T.RingGeometry(.003,.046,64,16).rotateX(-PI/2),
   new T.MeshBasicMaterial({transparent:true,opacity:.88,depthWrite:false,color:0x180d06,vertexColors:true}))
 const shades=[]
 const xyz=bedAO.geometry.attributes.position
 for(let i=0;i<xyz.count;i++)shades.push(1,1,1,1-T.MathUtils.smoothstep(Math.hypot(xyz.getX(i),xyz.getZ(i)),radius(0,0)-.0002,radius(0,0)+.014))
 bedAO.geometry.setAttribute('color',new T.Float32BufferAttribute(shades,4))
 bedAO.position.y=.000045;group.add(bedAO)
 function deposit(turn){
  feed.value=turn
  grid.setDrawRange(0,6*radial*Math.ceil(turn*rows/layers))
  for(let i=0;i<=segments;i++){
   const t=turn-i/segments,u=TAU*(t%1),cx=-cos(u),cz=sin(u)
   const r=radius(u,t/layers)
   for(let k=0;k<rings;k++){
    const s=i*rings+k,rk=r+width*.5*rimX[k]
    p.setXYZ(s,rk*cx,top(t)+pitch*.5*(rimY[k]-1),rk*cz)
    n.set(cx*rimX[k]*pitch,width*rimY[k],cz*rimX[k]*pitch).normalize()
    normals.setXYZ(s,n.x,n.y,n.z)
   }
  }
  p.needsUpdate=normals.needsUpdate=true
 }
 return {deposit,group}
}
