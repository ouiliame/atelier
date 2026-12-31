// Preserve the room's full resolution lighting and depth between animation
// frames. The cast still renders in world space, depth tested against the room.
import * as T from 'three'
import {venueLight,lanternLocal} from './venue.js'

export const composite=/* glsl */`
uniform sampler2D performerColor, performerDepth, footprint, plate;
uniform float mist,night,ev,gold,fog,party;
vec3 displayRGB(vec3 c){
 c=max(vec3(0.),c);
 c*=ev*(1.-.39*dot(vUv-.5,vUv-.5));
 float hi=max(.0001,max(c.r,max(c.g,c.b)));
 c=mix(toneMapping(c),c*toneMapping(vec3(hi)).g/hi,.145);
 float l=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(l),c,1.054);
 c=clamp(c,0.,1.);
 c=mix(c,c*c*(3.-2.*c),.085);
 return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));
}
void main(){
 vec3 col=texture2D(plate,vUv).rgb;
 vec4 actor=texture2D(performerColor,vUv);
 float back=texture2D(zMap,vUv).r;
 float front=texture2D(performerDepth,vUv).r;
 float z=clipRange.x/(1.-back*(1.-clipRange.x/clipRange.y));
 vec3 ray=axes*viewRay(vUv);
 vec3 p=origin+ray*z;
 if(p.y<.13){
  vec2 uv=vec2(p.x,p.z+20.45)/vec2(49.,20.45);
  col*=1.-min(.72,texture2D(footprint,uv).r)*(1.-smoothstep(.052,.13,p.y));
 }
 if(actor.a>.002&&(front<=back+.000001||front>=.999999&&actor.a<.99)){
  float f=clipRange.x/(1.-front*(1.-clipRange.x/clipRange.y));
  float dist=min(34.,length(ray)*(front>=.999999?min(z,5.):f));
  vec3 c=actor.rgb/max(.005,actor.a);
  float ao=0.;
  for(int i=0;i<6;i++){
   float a=float(i)*2.4,d=(.008+.017*float(i))/max(1.,f);
   float s=texture2D(performerDepth,vUv+vec2(cos(a),sin(a))*d).x;
   float delta=f-clipRange.x/(1.-s*(1.-clipRange.x/clipRange.y));
   ao+=smoothstep(.017,.06,delta)*(1.-smoothstep(.09,.32,delta));
  }
  c*=1.-ao*.072;
  c=mix(mix(vec3(.22,.29,.37),vec3(.069,.104,.2),night),c,exp(-mist*(.004+fog*.016)*dist));
  col=mix(col,displayRGB(c),actor.a);
 }
 if(party>.5){
  vec3 shaft=${venueLight(lanternLocal)}-origin;
  float t=dot(shaft,ray)/dot(ray,ray);
  vec3 sep=shaft-t*ray;
  float radius=dot(sep,sep);
  if(t>0. && t<z)col+=vec3(.21,.026,.006)*exp(-1.36*radius);
 }
 gl_FragColor=vec4(col,1.);
}`

function stampAtlas(renderer){
 const rt=new T.WebGLRenderTarget(2048,1024,{depthBuffer:false,format:T.RedFormat})
 const camera=new T.Camera(),geo=new T.PlaneGeometry(2,2)
 const data=new T.InstancedBufferAttribute(new Float32Array(1024*4),4)
 geo.setAttribute('pad',data)
 const stamps=new T.InstancedMesh(geo,new T.ShaderMaterial({
  blending:T.AdditiveBlending,transparent:true,depthWrite:false,depthTest:false,
  vertexShader:`attribute vec4 pad; varying vec2 v; varying float a;
   void main(){v=position.xy;a=pad.w;
   gl_Position=vec4(((pad.xy+vec2(0.,20.45)+v*pad.z)/vec2(49.,20.45))*2.-1.,0.,1.);}`,
  fragmentShader:`varying vec2 v;varying float a;
   void main(){gl_FragColor=vec4(exp(-4.9*dot(v,v))*a,0.,0.,1.);}`
 }),1024)
 stamps.frustumCulled=false
 const p=new T.Vector3(),delta=new T.Vector3()
 function update(duel,residents,sun,night){
  let n=0
  function add(x,z,r,f){if(n<1024)data.setXYZW(n++,x,z,r,f)}
  if(duel.visible){
   for(const person of duel.children){
    for(const ob of person.children){
     if(ob.name.endsWith('_Foot')){
      for(const shift of [-.034,.024,.092,.15]){
       p.set(0,0,shift).applyMatrix4(ob.matrixWorld)
       const rise=Math.max(0,p.y-.109)
       add(p.x,p.z,.171+rise,.30*Math.exp(-rise*12))
      }
      add(p.x,p.z,.62,.205)
     }
     if(ob.name.endsWith('_Sword'))continue
     p.setFromMatrixPosition(ob.matrixWorld)
     if(ob.name.endsWith('_Torso')){add(p.x,p.z,1.26,.16);p.y+=.29}
     delta.copy(sun).multiplyScalar(-Math.max(0,p.y)/(Math.max(.34,sun.y)))
     add(p.x+delta.x,p.z+delta.z,.45+.18*p.y,.056*(1-night))
    }
   }
  }
  for(const spot of residents){
   if(!spot.parent?.visible||!spot.visible)continue
   p.setFromMatrixPosition(spot.matrixWorld)
   add(p.x,p.z,.93,.26)
   add(p.x-.10,p.z,.272,.33);add(p.x+.11,p.z,.272,.33)
   for(let i=1;i<=8;i++)add(p.x-sun.x*.34*i,p.z-sun.z*.34*i,.49+i*.05,.094*(1-night))
  }
  stamps.count=n
  data.needsUpdate=true
  renderer.setRenderTarget(rt)
  renderer.render(stamps,camera)
 }
 return {texture:rt.texture,update}
}

export function livePass(renderer,camera,daylight,coarse,U,quad,draw,optics){
 const sampleCount=coarse?0:Math.min(4,renderer.capabilities.maxSamples)
 const z=new T.DepthTexture(1,1)
 const cast=new T.WebGLRenderTarget(1,1,{samples:sampleCount,type:T.HalfFloatType,depthTexture:z})
 const footprints=stampAtlas(renderer)
 const image=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const vars={...U,performerColor:{value:cast.texture},performerDepth:{value:z},footprint:{value:footprints.texture},plate:{value:null}}
 const blend=quad('Live foreground',T.ShaderChunk.tonemapping_pars_fragment+'\n#define toneMapping ACESFilmicToneMapping\n'+optics+composite,vars)
 let active=true,fullDetail=false
 const clear=new T.Color()
 function render(scene,plate,model,duel,residents){
  // Keep the cached architecture at presentation resolution. Only the
  // moving foreground changes size, and saves always use the full plate.
  const navigating=!!U.navigation.value
  const samples=navigating?0:sampleCount
  const scale=fullDetail||navigating?1:Math.min(1,Math.sqrt(1920000/(plate.width*plate.height)))
  const width=Math.max(1,Math.round(plate.width*scale)),height=Math.max(1,Math.round(plate.height*scale))
  if(samples!==cast.samples){
   if(width===cast.width&&height===cast.height)cast.dispose()
   cast.samples=samples
  }
  cast.setSize(width,height)
  image.setSize(plate.width,plate.height)
  const sky=daylight.sky,bg=scene.background,alpha=renderer.getClearAlpha(),vis=sky.visible
  renderer.getClearColor(clear)
  renderer.setClearColor(0,0)
  scene.background=null;sky.visible=false;model.visible=false
  renderer.setRenderTarget(cast)
  renderer.render(scene,camera)
  active=renderer.info.render.calls>0
  if(active)footprints.update(duel,residents,U.sun.value,U.night.value)
  model.visible=true;scene.background=bg;sky.visible=vis
  renderer.setClearColor(clear,alpha)
  if(!active&&U.party.value<.5)return plate
  vars.plate.value=plate.texture
  draw(blend,image)
  return image
 }
 return {render,depth:z,detail(v){fullDetail=v},get active(){return active}}
}
