import {showers} from './weather.js'
import {livePass} from './live.js'
// Linear HDR → aerial perspective / ambient occlusion → halation → film.
// Distances everywhere in this pass are metres, including the volume integral.
import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

const vertex=/* glsl */`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const optics=/* glsl */`
varying vec2 vUv;
uniform sampler2D zMap;
uniform mat3 axes;
uniform vec3 origin;
uniform vec2 tanHalf, clipRange, pixel;
float depth(vec2 uv){
 float d=texture2D(zMap,uv).r;
 return clipRange.x/(1.-d*(1.-clipRange.x/clipRange.y));
}
vec3 viewRay(vec2 uv){return vec3((uv*2.-1.)*tanHalf,-1.);}
float grain(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`
const scatter=/* glsl */`
${optics}
uniform highp sampler2DShadow atlas;
uniform mat4 toSun;
uniform int samples;
uniform vec3 sun;
uniform float fog;
// In a room a beam may enter from behind the camera. Integrate the visible
// air up to the closest surface against the actual light-space depth atlas.
void main(){
 float z=depth(vUv);
 vec3 dir=axes*viewRay(vUv);
 float stop=min(z*length(dir),46.);
 dir=normalize(dir);
 vec3 inv=1./(dir+vec3(.000001));
 vec3 side=max((vec3(-.18,-.05,-20.55)-origin)*inv,(vec3(49.18,5.48,.13)-origin)*inv);
 stop=max(0.,min(stop,min(side.x,min(side.y,side.z))));
 float ds=stop/float(samples), offset=grain(gl_FragCoord.xy);
 vec3 stepSun=mat3(toSun)*(dir*ds);
 vec3 coord=(toSun*vec4(origin,1.)).xyz+stepSun*offset;
 float lit=0., visibility=1., absorb=exp(-ds*(.036+.074*fog));
 for(int i=0;i<samples;i++){
  lit+=texture(atlas,coord)*visibility;
  coord+=stepSun;
  visibility*=absorb;
 }
 gl_FragColor=vec4(lit*ds,stop,z,1.);
}
`

const shade=/* glsl */`
${optics}
uniform sampler2D hdr, beams;
uniform vec2 voxel;
uniform vec3 sun, tint;
uniform float mist, drive, fog, night;
uniform int taps;
uniform bool navigation;

float obscurance(float z){
 if(z>48.)return 0.;
 vec2 a=vec2(pixel.x,0.),b=vec2(0.,pixel.y);
 float l=depth(vUv-a),r=depth(vUv+a),d=depth(vUv-b),u=depth(vUv+b);
 vec3 P=viewRay(vUv)*z;
 vec3 e=abs(l-z)<abs(r-z)?P-l*viewRay(vUv-a):r*viewRay(vUv+a)-P;
 vec3 f=abs(d-z)<abs(u-z)?P-d*viewRay(vUv-b):u*viewRay(vUv+b)-P;
 vec3 n=normalize(cross(e,f));
 float radius=clamp(z*.061,.24,.85),sum=0.;
 vec2 range=radius/(2.*z*tanHalf);
 float angle=grain(gl_FragCoord.xy)*6.28318;
 vec2 dir=vec2(cos(angle),sin(angle));
 for(int i=0;i<taps;i++){
  float fraction=(float(i)+.75)/float(taps);
  vec2 uv=vUv+dir*range*(.043+fraction*fraction*.957);
  vec3 s=viewRay(uv)*depth(uv)-P;
  float dist2=dot(s,s);
  float weight=1.-smoothstep(.0,radius*radius,dist2);
  sum+=max(0.,dot(n,s)*inversesqrt(.000006+dist2)-.084)*weight;
  dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 }
 return min(sum/float(taps)*2.87,.71);
}
vec2 volume(float z){
 // Do not blur across a chair edge or the mullion of a window.
 vec2 f=fract(vUv/voxel-.5);
 vec2 corner=vUv-f*voxel;
 vec2 total=vec2(0.);
 float w=0.;
 if(navigation){
  // A single bilinear sample would drag bright shafts across foreground
  // edges. Keep the depth test, but only for the four nearest voxels.
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){
   vec2 ij=vec2(float(i),float(j)), k=1.-abs(ij-f);
   vec3 v=texture2D(beams,corner+ij*voxel).rgb;
   float weight=(k.x*k.y+.015)/(1.+abs(z-v.b)*11.);
   total+=v.rg*weight; w+=weight;
  }
  return total/max(w,.00001);
 }
 for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){
  vec2 ij=vec2(float(i),float(j)), delta=ij-f;
  vec3 v=texture2D(beams,corner+ij*voxel).rgb;
  float weight=exp2(-dot(delta,delta)*.93)/(1.+abs(z-v.b)*11.);
  total+=v.rg*weight; w+=weight;
 }
 return total/max(w,.00001);
}
void main(){
 vec3 c=texture2D(hdr,vUv).rgb;
 float z=depth(vUv);
 vec3 dir=normalize(axes*viewRay(vUv));
 float mu=dot(dir,sun);
 vec2 path=volume(z);
 float shade=obscurance(z);
 c*=1.-shade*vec3(.91,.995,1.02);
 float trans=exp(-mist*(.006+fog*.022)*path.y);
 vec3 air=mix(vec3(.23,.30,.395),vec3(.08,.13,.28),night);
 // Two lobes retain light from a side window and strengthen forward scatter.
 float phase=.48+.09*mu*mu+.124/pow(max(.13,1.18-mu),1.37);
 vec3 rays=mix(tint,vec3(1.,.81,.59),.17)*drive*phase*path.x;
 gl_FragColor=vec4(mix(air,c,trans)+rays*mist,1.);
}
`

const diffuse=/* glsl */`
varying vec2 vUv;
uniform sampler2D fine;
uniform vec2 pitch;
uniform bool threshold;
void main(){
 vec3 c=texture2D(fine,vUv).rgb*4.;
 c+=texture2D(fine,vUv+pitch).rgb+texture2D(fine,vUv-pitch).rgb;
 vec2 other=pitch*vec2(-1.,1.);
 c+=texture2D(fine,vUv+other).rgb+texture2D(fine,vUv-other).rgb;
 c*=.125;
 if(threshold){
  float b=max(c.r,max(c.g,c.b));
  c*=smoothstep(.47,1.8,b)*min(1.,8./max(.0001,b));
 }
 gl_FragColor=vec4(c,1.);
}
`
const grade=/* glsl */`
${optics}
uniform sampler2D base, glow1, glow2, glow3, glow4, glow5;
uniform float gold, ev, glow, night;
uniform bool navigation;
vec3 halo(sampler2D src,vec2 offset){
 if(navigation)return texture2D(src,vUv).rgb;
 return (texture2D(src,vUv+offset).rgb+texture2D(src,vUv-offset).rgb+
         texture2D(src,vUv+vec2(offset.x,-offset.y)).rgb+texture2D(src,vUv+vec2(-offset.x,offset.y)).rgb)*.25;
}
void main(){
 vec3 c=texture2D(base,vUv).rgb;
 vec2 a=vec2(pixel.x,0.), b=vec2(0.,pixel.y);
 vec3 around=(texture2D(base,vUv+a).rgb+texture2D(base,vUv-a).rgb+texture2D(base,vUv+b).rgb+texture2D(base,vUv-b).rgb)*.25;
 if(navigation)c=mix(c,around,.14);
 else c+=clamp((c-around)*.13,-.13*c,.13*c);
 vec3 bloom=.19*halo(glow1,pixel)+.22*halo(glow2,pixel*2.)+.23*halo(glow3,pixel*4.)
           +.22*halo(glow4,pixel*8.)+.22*halo(glow5,pixel*16.);
 vec2 q=vUv-.5;
 c+=bloom*glow*mix(vec3(1.),vec3(1.,.86,.69),gold);
 c*=ev*(1.-.39*dot(q,q));
 // Preserve the colour of very bright shafts as the ACES shoulder rolls off.
 float peak=max(.000001,max(c.x,max(c.y,c.z)));
 vec3 preserved=c*(toneMapping(vec3(peak)).g/peak);
 c=mix(toneMapping(c),preserved,.145);
 float l=dot(c,vec3(.2126,.7152,.0722));
 float vivid=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
 c=mix(vec3(l),c,1.044-.07*vivid);
 float amount=(1.-night)*gold;
 c+=amount*(vec3(.014,.003,-.012)*smoothstep(.3,.84,l)+vec3(-.002,.001,.0045)*(1.-smoothstep(.01,.32,l)));
 c=clamp(c,0.,1.);
 c=mix(c,c*c*(3.-2.*c),.085);
 c=mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
 gl_FragColor=vec4(c+(grain(gl_FragCoord.xy)-.5)*.005,1.);
}`

const finish=/* glsl */`
${optics}
uniform sampler2D former, photo;
uniform float transition;
${showers}
void main(){
 vec3 col=rainfall(texture2D(photo,vUv).rgb);
 if(transition<1.)col=mix(texture2D(former,vUv).rgb,col,smoothstep(0.,1.,transition));
 gl_FragColor=vec4(col,1.);
}`

// Slow suspended dust is anchored in the building. Test both the sunlight
// atlas and the camera depth so specks never shine through a shaded sleeve.
function dust(uniforms){
 const geo=new T.BufferGeometry(), xyz=new Float32Array(27000*3)
 let state=61723
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 for(let i=0;i<xyz.length;i+=3){
  xyz[i]=random()*49
  xyz[i+1]=.16+random()*3.49
  xyz[i+2]=-random()*20.45
 }
 geo.setAttribute('position',new T.BufferAttribute(xyz,3))
 const specks=new T.Points(geo,new T.ShaderMaterial({
  uniforms,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:/* glsl */`
  uniform highp sampler2DShadow atlas;
  uniform mat4 toSun;
  uniform float drift;
  uniform vec2 pixel;
  varying float dustLight;
  void main(){
   float t=drift+position.y*11.;
   vec3 p=position+.081*vec3(sin(t+position.x),cos(t*2.+position.z),cos(t));
   vec4 eye=modelViewMatrix*vec4(p,1.);
   float d=-eye.z;
   float visible=smoothstep(.3,1.,d)*(1.-smoothstep(5.,12.,d));
   gl_Position=projectionMatrix*eye;
   gl_PointSize=clamp((.0006+.0015*fract(p.x*13.)) / (max(1.,d)*pixel.y)+1.1,1.,5.);
   dustLight=visible*texture(atlas,(toSun*vec4(p,1.)).xyz);
  }`,
  fragmentShader:/* glsl */`
   varying float dustLight;
   uniform float mist,drive;
   uniform vec3 tint;
   uniform vec2 pixel;
   uniform sampler2D zMap;
   void main(){
    if(dustLight<=0.||texture2D(zMap,gl_FragCoord.xy*pixel).r<gl_FragCoord.z)discard;
    float f=1.-smoothstep(.08,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(tint*4.1*drive*dustLight*mist*f,1.);
   }`
 }))
 return specks
}

function target(options={}){
 return new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,depthBuffer:false,...options})
}
function quad(name,fragmentShader,uniforms){
 return new FullScreenQuad(new T.ShaderMaterial({name,vertexShader:vertex,fragmentShader,uniforms,depthTest:false,depthWrite:false}))
}
const uniform=value=>({value})
export function atmosphere(renderer,camera,daylight,coarse){
 const {light,u}=daylight
 const depth=new T.DepthTexture(4,4)
 const fullSamples=coarse?0:Math.min(4,renderer.capabilities.maxSamples)
 const world=target({depthTexture:depth,depthBuffer:true,samples:fullSamples})
 const rays=target(), base=target()
 const pyramid=Array.from({length:5},()=>target())
 let photo=target({type:T.UnsignedByteType}),former=target({type:T.UnsignedByteType})
 const U={...u,navigation:uniform(false),seconds:uniform(0),castDepth:uniform(depth),drift:uniform(0),zMap:uniform(depth),hdr:uniform(world.texture),axes:uniform(new T.Matrix3()),origin:uniform(camera.position),
  tanHalf:uniform(new T.Vector2()),clipRange:uniform(new T.Vector2()),pixel:uniform(new T.Vector2()),
  atlas:uniform(null),toSun:uniform(light.shadow.matrix),samples:uniform(52),beams:uniform(rays.texture),voxel:uniform(new T.Vector2()),
  mist:uniform(1),drive:uniform(1),taps:uniform(12),fine:uniform(null),pitch:uniform(new T.Vector2()),threshold:uniform(false),
  base:uniform(base.texture),ev:uniform(1),glow:uniform(.21),photo:uniform(photo.texture),former:uniform(former.texture),transition:uniform(1)}
 pyramid.forEach((level,i)=>U['glow'+(i+1)]=uniform(level.texture))
 const particles=dust(U)
 const volume=quad('Sun through the arches',scatter,U)
 const ambience=quad('Contact and aerial perspective',shade,U)
 const blur=quad('Bloom pyramid',diffuse,U)
 // Three enables its ACES helper only when drawing to the screen. Provide
 // the same curve for the offscreen colour buffer used by cross-dissolves.
 U.toneMappingExposure=uniform(1)
 const film=quad('Golden hour film',T.ShaderChunk.tonemapping_pars_fragment+'\n#define toneMapping ACESFilmicToneMapping\n'+grade,U)
 const display=quad('Print',finish,U)
 display.material.toneMapped=false
 function draw(effect,dest){
  renderer.setRenderTarget(dest)
  effect.render(renderer)
 }
 const live=livePass(renderer,camera,daylight,coarse,U,quad,draw,optics)
 let key='',result=photo
 function economy(enabled){
  if(U.navigation.value===enabled)return
  U.navigation.value=enabled
  // A frozen plate belongs to the quality level that rendered it. Even with
  // a stationary camera, never let a draft survive the return to full size.
  key=null
 }
 const res=new T.Vector2()
 function frame(scene,settings,fast=false,time=0,actors=null){
  const navigating=U.navigation.value
  fast=fast||navigating
  U.castDepth.value=actors?live.depth:depth
  const token=actors?.token
  // The light, lens, room and layer configuration identify the static frame.
  if(actors&&token===key){
   result=live.render(scene,photo,actors.model,actors.duel,actors.residents)
   U.photo.value=result.texture
   return
  }
  key=actors?token:''
  const visible=actors?.groups.map(group=>group.visible)
  if(actors)for(const group of actors.groups)group.visible=false
  renderer.getDrawingBufferSize(res)
  const budget=navigating?1150000:2050000
  const scale=fast?Math.min(1,Math.sqrt(budget/(res.x*res.y))):1
  const w=Math.max(1,Math.round(res.x*scale)),h=Math.max(1,Math.round(res.y*scale))
  const divisor=navigating?4:coarse||fast?3.1:2.28
  // Changing samples requires fresh GL attachments, including on small
  // displays where the navigation budget does not change target dimensions.
  const samples=navigating?0:fullSamples
  if(world.samples!==samples){
   if(world.width===w&&world.height===h)world.dispose()
   world.samples=samples
  }
  world.setSize(w,h)
  base.setSize(w,h)
  rays.setSize(Math.ceil(w/divisor),Math.ceil(h/divisor))
  // Live foreground and grade follow the plate. Upscale once in show().
  photo.setSize(navigating?w:res.x,navigating?h:res.y)
  daylight.reflections.capture(scene,camera,fast,settings,w,h)
  renderer.setRenderTarget(world)
  renderer.render(scene,camera)
  const tan=Math.tan(camera.fov*Math.PI/360)
  U.axes.value.setFromMatrix4(camera.matrixWorld)
  U.tanHalf.value.set(tan*camera.aspect,tan)
  U.clipRange.value.set(camera.near,camera.far)
  U.pixel.value.set(1/w,1/h)
  U.atlas.value=light.shadow.map.depthTexture
  U.samples.value=navigating?18:fast?28:coarse?48:84
  U.taps.value=navigating?5:fast?7:coarse?12:22
  U.voxel.value.set(1/rays.width,1/rays.height)
  U.drive.value=(.044+.018*settings.fog)*settings.strength
  U.mist.value=settings.mist/100
  U.glow.value=settings.glow*.00164
  U.ev.value=1.16*Math.pow(2,settings.ev/100)
  draw(volume,rays)
  draw(ambience,base)
  if(!navigating&&settings.mist>0&&settings.strength>0){
   U.drift.value=time*Math.PI/6
   const clear=renderer.autoClear
   renderer.autoClear=false
   renderer.render(particles,camera)
   renderer.autoClear=clear
  }
  let previous=base
  for(const level of pyramid){
   level.setSize(Math.max(1,Math.floor(previous.width/2)),Math.max(1,Math.floor(previous.height/2)))
   U.fine.value=previous.texture
   U.pitch.value.set(1/previous.width,1/previous.height)
   U.threshold.value=previous===base
   draw(blur,level)
   previous=level
  }
  draw(film,photo)
  result=photo
  if(actors){
   actors.groups.forEach((group,i)=>group.visible=visible[i])
   result=live.render(scene,photo,actors.model,actors.duel,actors.residents)
  }
  U.photo.value=result.texture
 }
 function hold(){
  key=''
  // Freeze either the live composite or an unoccupied room for the dissolve.
  former.setSize(result.width,result.height)
  U.transition.value=1
  U.former.value=null
  draw(display,former)
  U.photo.value=photo.texture
  U.former.value=former.texture
 }
 function show(progress=1,seconds=0){
  U.seconds.value=seconds
  U.transition.value=progress
  draw(display,null)
 }
 // Both offline lens modules insert their controls into this exact factory.
 function passes(){return {frame,hold,show}}
 return {...passes(),economy,
  get active(){return live.active},
  detail(enabled){live.detail(enabled)}
 }
}
