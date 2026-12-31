// All urban surfaces are batched by district. Their vertices are the surveyed
// outlines, with procedural glazing drawn in metres on each edge.
import * as T from 'three'
import {blocks} from './sf-data.js'
import {radii,ranges} from './hills.js'
import {world} from './mission.js'
import {federal} from './federal.js'
const vertex=/* glsl */`
varying vec3 p;
#ifndef TERRAIN
attribute vec4 frontage;
attribute vec2 style;
varying vec4 f;
varying vec2 k;
#endif
void main(){
 p=position;
 #ifndef TERRAIN
 f=frontage;k=style;
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`
const fragment=/* glsl */`
uniform float fog,night,gold,wet;
uniform vec3 sun,tint;
varying vec3 p;
#ifndef TERRAIN
varying vec4 f;
varying vec2 k;
#endif
float hash(vec2 a){
 vec3 u=fract(a.xyx*.1031);
 u+=dot(u,u.yzx+33.33);
 return fract((u.x+u.y)*u.z);
}
float bar(float t,float w){
 float d=abs(fract(t+.5)-.5),aa=max(.001,fwidth(t));
 return mix(1.-smoothstep(w-aa*.49,w+aa*.49,d),w*2.,smoothstep(.5,1.6,aa));
}
void main(){
 vec3 d=p-cameraPosition;
 float dist=length(d);
 d=normalize(d);
 vec3 n=normalize(cross(dFdx(p),dFdy(p)));
 float facing=max(0.,dot(n,sun))*smoothstep(-.005,.094,sun.y)*(1.-fog);
 float sunset=1.-smoothstep(.023,.185,sun.y);
 float light=1.-.63*sunset-.23*night;
 vec3 c=vec3(0.);
 float r=hash(floor(p.xz*.079));
 float b=hash(floor(p.xz*.89));
 float shift=hash(floor(p.xz*.012));
 #ifdef TERRAIN
   // Distant neighbourhoods and parks follow the sampled ridge elevations.
   float green=smoothstep(42.,184.,p.y+shift*78.-24.);
   vec3 land=mix(vec3(.193,.191,.174),vec3(.079,.117,.115),green);
   c=(land*(r*.73+b*.36+.46)+.04*facing)*light;
   c+=vec3(1.,.59,.27)*step(.992,b)*smoothstep(.25,.78,r)*sunset*.54;
   c=mix(vec3(.16,.24,.36)*light,c,smoothstep(-39.3,-37.6,p.y));
 #else
   float seed=k.x;
   float ht=f.z;
   float pane=hash(vec2(seed,1.));
   float masonry=step(.46,pane)*step(ht,68.);
   float glass=step(73.,ht)+step(.78,pane)*(1.-step(73.,ht));
   vec3 limestone=mix(vec3(.26,.238,.219),vec3(.75,.722,.68),hash(vec2(seed,3.)));
   vec3 clay=mix(vec3(.246,.113,.068),vec3(.62,.447,.305),hash(vec2(seed,4.)));
   vec3 finish=mix(limestone,clay,masonry*(1.-glass));
   finish=mix(finish,vec3(.212,.276,.326),glass);
   vec3 ambient=vec3(.405,.505,.65)*light;
   vec3 direct=tint*facing*1.63;
   float value=hash(floor(p.xz*3.7+p.y));
   float glint=pow(max(.0,dot(reflect(d,n),sun)),103.)*smoothstep(-.01,.06,sun.y);
   if(k.y>.5){
     float edge=bar(p.x*.42,.014)+bar(p.z*.24,.017);
     vec3 roof=mix(vec3(.123,.128,.143),vec3(.51,.52,.501),pane)*(.83+.09*r+.08*b+.046*value-.22*edge);
     c=roof*(ambient+direct);
   }else{
     float level=max(1.,floor(ht/mix(3.17,3.89,glass)+.47));
     float bays=max(1.,floor(f.w/mix(2.9,1.65,glass)+.23));
     vec2 t=f.xy/vec2(f.w,ht)*vec2(bays,level);
     vec2 cell=floor(t);
     float a=hash(cell+seed), room=hash(floor(cell/vec2(3.,1.))+seed*2.);
     float post=bar(t.x,mix(.175,.037,glass)),beam=bar(t.y,mix(.161,.08,glass));
     float frame=max(post,beam);
     float jamb=bar(t.x*2.,.014);
     float slab=bar(t.y,.029);
     float aisle=bar(t.x*.25,.031);
     float vert=bar(t.y*2.,.023);
     float sill=smoothstep(.0,.06,fract(t.y))*(1.-smoothstep(.09,.14,fract(t.y)));
     float lip=1.-smoothstep(.07,.24,ht-f.y);
     float weather=hash(vec2(floor(f.x*1.32),floor(f.y*.092)));
     float dark=.38+.62*smoothstep(0.,min(30.,ht*.91),f.y);
     float rebate=1.-smoothstep(.015,.07,min(abs(fract(t.x)-.5),abs(fract(t.y)-.5)));
     float inset=(1.-post)*bar(t.y-.12,.067);
     float blind=step(.27,a)*step(.42,room);
     float lower=smoothstep(.18,.82,fract(t.y))*blind;
     vec3 surface=finish*(ambient+direct)*(.8+.107*weather+.095*value+.07*a+.17*lip-.21*sill-.26*inset)*dark;
     vec3 window=mix(vec3(.021,.044,.081),vec3(.218,.347,.476),a*.45+room*.34+glass*.21);
     window*=light*(.54+.77*pow(1.-abs(dot(n,d)),2.))*(1.-.34*vert);
     window+=glint*vec3(1.3,.69,.27);
     float blinds=step(a*.84,fract(t.y))*step(.66,room);
     window+=vec3(.068,.06,.045)*blinds*light;
     window*=.61+.39*dark;
     window+=vec3(.164,.151,.142)*lower*light*step(.33,hash(cell*1.7));
     window*=1.-.32*inset-.236*rebate;
     window+=vec3(.049,.063,.078)*smoothstep(.4,.9,hash(vec2(cell.x,seed)))*light;
     surface*=mix(1.,.54+.33*weather,step(.5,hash(vec2(seed,7.)))*bar(t.x*.33,.1));
     float lit=step(.925-.22*night,room*.54+a*.46);
     window+=mix(vec3(.55,.73,.96),vec3(1.62,.822,.27),smoothstep(.04,.58,hash(cell+42.)))*lit*(.13+sunset*.59+night*.26)*(.57+.43*blinds);
     c=mix(window,surface,max(frame,lip));
     c=mix(c,surface*.75,max(aisle,jamb));
     c+=vec3(.095,.093,.091)*(slab+lip)*light;
     c*=1.-.39*bar(t.y-.054,.027);
     c*=1.-.33*bar(t.y+step(.32,pane)*.016,.013);
     c+=vec3(.044,.047,.051)*bar(t.x*.5,.026)*light;
     if(ht<4.1||f.w<1.2)c=surface;
   }
 #endif
 vec3 haze=mix(vec3(.68,.799,.92),vec3(.149,.188,.275),sunset);
 haze=mix(haze,vec3(.065,.104,.213),night);
 float sunward=pow(max(.0,dot(sun,d)),5.);
 haze+=vec3(.265,.12,.056)*sunward*gold*(1.-.81*night);
 float marine=1.-smoothstep(36.,187.,p.y);
 float air=1.-exp(-dist*(.000205+.0058*fog*fog*(.26+marine)));
 // A low bank sits over the streets, with a thinner veil above the roofs.
 float stratus=1.-smoothstep(7.,36.,p.y+sin(.019*p.x)*4.+cos(.011*p.z)*6.);
 float incursion=smoothstep(.26,.89,fog);
 float weight=1.-(1.-air*mix(.57,1.,fog))*exp(-dist*incursion*(.0008+.007*stratus));
 haze=mix(haze,vec3(.81,.92,1.07)*(1.-.89*night),incursion);
 c=mix(c,haze,weight);
 float pool=wet*smoothstep(.75,1.,n.y)*(.37+.34*r+.13*b);
 c=mix(c*mix(vec3(1.),vec3(.52,.61,.71),wet),haze*.74,pool);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
function district(){
 const coords=[],facades=[],traits=[],idx=[]
 function point(v,x,y,h,len,id,roof=0){
  coords.push(v.x,v.y,v.z);facades.push(x,y,h,len);traits.push(id,roof)
 }
 function shell(outline,ground,h,id,base=outline){
  const top=ground+h
  const high=outline.map(([x,y])=>world(x,y,top))
  const low=base.map(([x,y])=>world(x,y,ground))
  const plan=outline.map(([x,y])=>new T.Vector2(x,y))
  for(let j=0;j<outline.length;j++){
   const k=(j+1)%outline.length, i=coords.length/3, w=high[j].distanceTo(high[k])
   if(w<.03)continue
   point(low[j],0,0,h,w,id)
   point(low[k],w,0,h,w,id)
   point(high[j],0,h,h,w,id)
   point(high[k],w,h,h,w,id)
   idx.push(i,i+1,i+2,i+1,i+3,i+2)
  }
  const i=coords.length/3
  for(const v of high)point(v,0,0,h,1,id,1)
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(plan,[]))idx.push(i+a,i+b,i+c)
 }
 function build(material){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setAttribute('frontage',new T.Float32BufferAttribute(facades,4))
  g.setAttribute('style',new T.Float32BufferAttribute(traits,2))
  g.setIndex(idx);g.computeBoundingSphere()
  const mesh=new T.Mesh(g,material)
  mesh.name='SoMa · facades and roofs'
  mesh.renderOrder=35
  return mesh
 }
 return {shell,build}
}
function terrain(u){
 const bytes=Uint8Array.from(atob(ranges),v=>v.charCodeAt(0))
 const heights=new Uint16Array(bytes.buffer)
 const n=heights.length/radii.length, coords=[],idx=[]
 for(let j=0;j<radii.length;j++){
  const r=radii[j]
  for(let i=0;i<n;i++){
   const az=i*2*Math.PI/n,k=i+j*n
   const v=world(r*Math.sin(az),r*Math.cos(az),heights[k]*.1)
   coords.push(v.x,v.y,v.z)
   if(j){
    const l=(i+1)%n+j*n
    idx.push(k,l,l-n,k,l-n,k-n)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setIndex(idx)
 const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,defines:{TERRAIN:1}}))
 mesh.name='San Francisco hills';mesh.renderOrder=48
 return mesh
}
export function city(u){
 const group=new T.Group()
 group.name='San Francisco · 965 Mission Street'
 const {root,skip}=federal(blocks,world,u)
 const facade=new T.ShaderMaterial({name:'San Francisco · glazing',uniforms:u,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
 group.add(root,terrain(u))
 const zones=new Map()
 blocks.forEach(([e,n,h,z,ring],id)=>{
  if(!id||skip.has(id)||h<1)return
  const zone=Math.floor((Math.atan2(e,n)+Math.PI)*12/Math.PI)
  if(!zones.has(zone))zones.set(zone,district())
  const {shell}=zones.get(zone)
  const outline=[]
  for(let j=0;j<ring.length;j+=2)outline.push([ring[j],ring[j+1]])
  if(h>310&&Math.hypot(e-937,n-926)<50){
   // Salesforce Tower tapers to its louvred crown.
   const band=r=>Array.from({length:40},(_,j)=>[e+r*Math.sin(j*Math.PI/20),n+r*Math.cos(j*Math.PI/20)])
   let last=0,radius=29
   for(const [level,r] of [[.46,28],[.77,25],[.91,22.1],[.985,19.7],[1,18.3]]){
    shell(band(r),z+h*last,h*(level-last),id,band(radius))
    last=level;radius=r
   }
   return
  }
  shell(outline,z-.45,h+.45,id)
  if(Math.hypot(e,n)>650||h<6||id%5===0)return
  // Inset rooftop headhouses and mechanical boxes at a triangle's incenter.
  // Its inscribed circle prevents them overhanging concave roofs.
  const plan=outline.map(([x,y])=>new T.Vector2(x,y))
  let radius=0,center
  for(const tri of T.ShapeUtils.triangulateShape(plan,[])){
   const [a,b,c]=tri.map(k=>plan[k])
   const x=b.distanceTo(c),y=c.distanceTo(a),w=a.distanceTo(b),s=(x+y+w)/2
   const r=Math.sqrt((s-x)*(s-y)*(s-w)/s)
   if(r>radius){
    radius=r;center=a.clone().multiplyScalar(x).addScaledVector(b,y).addScaledVector(c,w).multiplyScalar(.5/s)
   }
  }
  if(radius<1.32)return
  const l=Math.min(4.4,radius*.61),d=l*.68
  function unit(a,b,floor,height){
   const rect=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([x,y])=>[center.x+.703*x+.711*y,center.y-.711*x+.703*y])
   shell(rect,z+h+floor,height,id+203)
  }
  const r=Math.min(3.36,.78+l*.69)
  unit(l,d,0,r);unit(l+.09,d+.08,r,.135)
  if(id%3)unit(l*.56,d*.46,r+.135,.61)
 })
 for(const zone of zones.values())group.add(zone.build(facade))
 return group
}
