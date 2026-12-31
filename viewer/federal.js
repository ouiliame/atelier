// 90 Seventh Street. Local coordinates run across Mission toward Market
// (x), along Mission toward Seventh (y), and vertically in metres ASL (z).
// The shell is registered to parcel 3702-055 / SF16 building 201006.0000582.
// The folded steelwork is a silhouette study from the sink window.
import * as T from 'three'
const azimuth=45.14368*Math.PI/180
const c=Math.cos(azimuth),s=Math.sin(azimuth)
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t)
const vertex=/* glsl */`
attribute vec4 panel;
varying vec4 face;
varying vec3 site;
void main(){
 face=panel;
 site=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(site,1.);
}`
const fragment=/* glsl */`
uniform vec3 sun;
uniform float night,fog,gold;
varying vec4 face;
varying vec3 site;
float randomPane(vec2 q){
 vec3 p=fract(q.xyx*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
// Area-average the fine members once their pitch approaches a pixel.
float rib(float t,float width){
 float d=abs(fract(t+.5)-.5),f=max(.00001,fwidth(t));
 float k=1.-smoothstep(width-f*.51,width+f*.51,d);
 return mix(k,width*2.,smoothstep(.43,1.2,f));
}
void main(){
 vec3 n=normalize(cross(dFdx(site),dFdy(site)));
 vec3 eye=normalize(cameraPosition-site);
 float exposure=max(0.,dot(n,sun));
 float horizon=pow(1.-max(.0,dot(n,eye)),3.);
 float dusk=max(night,smoothstep(.18,.99,gold));
 float reflectance=face.w;
 float opacity=1.;
 vec2 q=face.xy;
 vec3 glow=vec3(0.);
 #ifdef VEIL
  // Perforated metal sheets over a second much coarser structural grid.
  // Blend the sheet between the beams so the sunset remains visible.
  float upright=rib(q.x/3.05,.034);
  float batten=rib(q.x/1.525,.024);
  float rail=rib(q.y/2.44,.023);
  float plate=rib(q.y/.91,.014);
  float lattice=max(max(upright,batten),max(rail,plate));
  opacity=mix(face.z,.97,lattice);
  reflectance*=1.-.32*lattice;
 #else
  if(face.z>0.5){
   vec2 cell=q/vec2(1.48,3.915);
   float slab=rib(cell.y,.099),post=rib(cell.x,.05);
   float line=rib(cell.x*.25,.018);
   float r=randomPane(floor(cell));
   float pane=(1.-slab)*(1.-post);
   reflectance*=mix(1.17,.63+.30*r,pane)+.11*line+.06*horizon;
   glow=vec3(1.,.75,.44)*smoothstep(.978,.995,r)*pane*(.08+.27*dusk);
  }
 #endif
 float haze=clamp(fog*.74,0.,1.);
 vec3 shade=mix(vec3(.12,.137,.175),vec3(.053,.065,.115),dusk);
 vec3 surface=shade*reflectance;
 surface+=exposure*mix(vec3(.29,.272,.236),vec3(.22,.113,.061),dusk)*(1.-night);
 surface+=glow*(1.-haze);
 vec3 air=mix(vec3(.53,.609,.718),vec3(.119,.147,.238),dusk);
 vec3 result=mix(surface,air,haze+mix(.042,.087,dusk)*clamp(length(cameraPosition-site)/460.,0.,1.)*(1.-haze));
 gl_FragColor=vec4(result,opacity);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`

export function federal(blocks,world,u){
 const root=new T.Group(),skip=new Set()
 root.name='San Francisco Federal Building · Seventh and Mission'
 const point=([x,y,h])=>world(-x*c-y*s,x*s-y*c,h)
 // Use the footprint extents rather than an index or centroid. The source
 // polygon has many near-coincident corners toward the Seventh Street end.
 blocks.forEach((block,index)=>{
  const ring=block[4]
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(let i=0;i<ring.length;i+=2){
   const x=-ring[i]*c+ring[i+1]*s,y=-ring[i]*s-ring[i+1]*c
   x0=Math.min(x0,x);x1=Math.max(x1,x)
   y0=Math.min(y0,y);y1=Math.max(y1,y)
  }
  if(Math.abs(x0-123)<6&&Math.abs(x1-153)<6&&Math.abs(y0-396)<7&&Math.abs(y1-508)<7)skip.add(index)
 })
 const solids={xyz:[],attrs:[],faces:[]},veil={xyz:[],attrs:[],faces:[]}
 function quad(a,b,d,e,value=1,kind=0,offset=0,mesh=solids){
  const origin=mesh.xyz.length/3
  const A=point(a),B=point(b),D=point(d),E=point(e)
  const dx=B.distanceTo(A),dy=E.distanceTo(A)
  for(const P of [A,B,D,E])mesh.xyz.push(P.x,P.y,P.z)
  for(const [x,y] of [[0,0],[dx,0],[dx,dy],[0,dy]])mesh.attrs.push(x+offset,y,kind,value)
  for(const i of [0,1,2,0,2,3])mesh.faces.push(origin+i)
 }
 function box(x0,x1,y0,y1,h0,h1,k,windows=false){
  const plan=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
  for(let i=0;i<4;i++){
   const a=plan[i],b=plan[(i+1)%4]
   quad([...a,h0],[...b,h0],[...b,h1],[...a,h1],k*(i%2?.92:1),windows?1:0)
  }
  quad(...plan.map(p=>[...p,h1]),k)
 }
 // The 18-storey occupied slab is 65 feet deep. A through-opening joins
 // floors eleven to thirteen. The west annex remains a separate city mesh.
 const base=13.28,deck=84.54,garden=base+10*3.915
 box(128.9,148.72,396.2,505.4,base-1,garden,.963,true)
 box(128.9,148.72,396.2,429.45,garden,garden+11.745,.963,true)
 box(128.9,148.72,454.1,505.4,garden,garden+11.745,.963,true)
 box(128.9,148.72,396.2,505.4,garden+11.745,deck,1,true)
 box(141,147.9,433.5,448,garden,garden+11.745,.61,true)
 box(128.1,149.2,395.98,505.76,deck-.63,deck+.31,.82)
 for(const [a,b,k] of [[131,135.6,1.23],[143.5,144.43,1.15],[148.1,148.9,.78]]){
  box(a,b,395.9,396.24,base,deck,k)
 }
 box(130.4,138,401,416,deck,88.7,.89)
 box(131.1,142,417.2,473,deck,90.7,.89)
 box(131.1,139.8,476.1,498,deck,89.2,.94)
 for(let i=0;i<36;i++){
  const y=397+i*3.04
  box(148.76,149.44,y,y+.186,base,deck,1.18)
 }
 // Each station is a transverse fold in the screen. The near end rises
 // toward a short flat crest, then folds back over a cantilevered lip.
 const stations=[
  [395.9,[[124.9,65],[123.5,78],[124,84.1],[135.12,99.63],[142.32,99.67],[149.3,90.06],[152.8,91.35]]],
  [404.7,[[125.6,65],[122.65,78],[122.75,85.1],[136.07,99.05],[142.16,99.07],[149.15,89.76],[151.7,90.1]]],
  [425.4,[[126.6,65],[124.7,78],[124.64,85.5],[136.5,97.98],[143.8,97.16],[150.4,88.6],[150.67,88.48]]],
  [454.3,[[124.65,65],[125.2,78],[125.33,84.5],[137.5,96.4],[143.4,96.2],[149.45,88.3],[149.72,88.1]]],
  [478.8,[[125.1,65],[125.72,78],[126.8,86.03],[136.82,95.93],[141.66,95.92],[148.53,88.3],[149.4,87.9]]],
  [505.42,[[125.4,65],[126.78,78],[126.92,86.07],[127.04,95.46],[138.63,95.45],[148.08,87.43],[148.85,87.14]]]
 ]
 function strip(i,k){const [y,row]=stations[i];return [row[k][0],y,row[k][1]]}
 // Steel chords follow the real folds. The voids between them stay open.
 function bar(a,b,w=.137,value=.65){
  const axis=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
  const side=new T.Vector3(0,1,0).cross(axis)
  if(side.lengthSq()<.06)side.set(1,0,0)
  side.normalize().multiplyScalar(w*.5)
  const up=side.clone().cross(axis)
  for(const q of [side,up]){
   const offset=(p,s)=>p.map((v,j)=>v+s*q.getComponent(j))
   quad(offset(a,-1),offset(b,-1),offset(b,1),offset(a,1),value)
  }
 }
 for(let i=0;i<stations.length-1;i++){
  const length=stations[i+1][0]-stations[i][0]
  const pieces=Math.ceil(length/3.05)
  for(let k=0;k<6;k++){
   const a=strip(i,k),b=strip(i+1,k),d=strip(i+1,k+1),e=strip(i,k+1)
   const tint=[.85,.92,1.03,.95,.81,.84][k]
   const coverage=[.29,.31,.54,.59,.24,.31][k]+(i>=3&&k>=2?.16:0)
   quad(a,b,d,e,tint,coverage,a[1]-396,veil)
   bar(e,d,k===4?.51:.24)
   if(k===4)for(const t of [.22,.77])bar(mix(a,e,t),mix(b,d,t),.18)
   for(let j=0;j<pieces;j++){
    const lo=mix(a,b,j/pieces),hi=mix(e,d,j/pieces)
    bar(lo,hi,j===0?.24:.154)
    if(k>1&&j%2===0)bar(lo,mix(e,d,(j+1)/pieces),.096)
   }
  }
 }
 // Pleated shade on the long, southeast face.
 for(const [j,alt] of [21,34,48,65].entries()){
  if(j===3)break
  const top=[34,48,65][j]
  for(let i=0;i<stations.length-1;i++){
   const q=(i,h)=>[h===65?strip(i,0)[0]:125.8+1.64*Math.sin(i*.78+h*.16),stations[i][0],h]
   quad(q(i,alt),q(i+1,alt),q(i+1,top),q(i,top),.88,.39,stations[i][0]-396,veil)
  }
 }
 for(const part of [solids,veil]){
  const glass=part===veil
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(part.xyz,3))
  geo.setAttribute('panel',new T.Float32BufferAttribute(part.attrs,4))
  geo.setIndex(part.faces)
  const mat=new T.ShaderMaterial({
   vertexShader:vertex,fragmentShader:fragment,
   uniforms:{sun:u.sun,night:u.night,gold:u.gold,fog:u.fog},
   defines:glass?{VEIL:1}:{},side:T.DoubleSide,transparent:glass,depthWrite:!glass
  })
  mat.forceSinglePass=true
  const mesh=new T.Mesh(geo,mat)
  mesh.name=glass?'Perforated steel screen':'Office tower and folded trusses'
  if(glass)mesh.renderOrder=-3
  root.add(mesh)
 }
 return {root,skip}
}
