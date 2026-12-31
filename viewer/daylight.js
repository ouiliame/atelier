import {reflector} from './reflection.js'
import {probes,radiance} from './indirect.js'
import * as T from 'three'
import {city} from './city.js'
import {weather,skyVertex,skyFragment} from './marine.js'

// Follow three wavelengths through the atmosphere. The optical depths follow
// the same exponential air and aerosol profiles as Fly for Fog's sky.
function transmission(sin,haze){
 const r=6360.02,b=r*sin,dx=(Math.sqrt(b*b+6460*6460-r*r)-b)/48
 let air=0,aerosol=0,ozone=0
 for(let i=0;i<48;i++){
  const d=(i+.5)*dx, h=Math.sqrt(r*r+2*d*b+d*d)-6360
  air+=dx*Math.exp(-h/8)
  aerosol+=dx*Math.exp(-h/1.2)*haze
  ozone+=dx*Math.max(0,1-Math.abs(h-25)/15)
 }
 const channel=(a,o)=>Math.exp(-(a*air+4.4*aerosol+o*ozone)*.001)
 return new T.Vector3(channel(5.802,.65),channel(13.558,1.881),channel(33.1,.085))
}
// Window bounce, track lighting and shaded lamps. World position is derived
// from mvPosition in the fragment stage, so instanced meshes share the effect.
const bounce=/* glsl */`
uniform vec3 sun, tint;
uniform float lamps, windowGain, night, gold, cutaway;
${radiance}
#ifdef AT_MIRROR
uniform sampler2D silver;
uniform mat4 mirrorView;
uniform float mirrorPlane;
#endif
float lamp(vec3 p,vec3 n,vec3 center,float reach){
 vec3 delta=center-p;
 float r2=dot(delta,delta);
 float falloff=clamp(1.-r2/(reach*reach),0.,1.);
 return falloff*falloff*max(dot(n,delta*inversesqrt(r2+.01)),0.)/(.22+r2);
}
float bay(vec3 v,vec3 n){
 float r=dot(v,v);
 return (.28+.72*max(0.,dot(v,n)*inversesqrt(.3+r)))/(1.+r*.35);
}
vec3 inside(vec3 p,vec3 n){
 float x=p.x,y=p.y,z=-p.z;
 float faces=0.;
 if(x<14.||x>36.){
  float dx=x<14.?-x:49.-x;
  float dz=z-(z<7.?4.1:z<13.5?10.45:16.85);
  faces=bay(vec3(dx,2.28-y,dz-clamp(round(dz/1.86),-1.,1.)*1.86),n)*1.55;
 }
 if(x>13.&&x<43.&&z<11.){
  float cx=x<22.75?20.84:x<27.43?24.65:x<32.92?30.21:35.62;
  faces+=bay(vec3(cx-x,2.3-y,z),n);
 }
 if(z>7.&&x>14.&&x<32.){
  faces+=bay(vec3((x<24.2?22.91:25.37)-x,2.35-y,z-13.73),n);
 }
 float warm=0.;
 if(x<18. && z<9.){
   warm+=3.3*lamp(p,n,vec3(13.32,2.81,-5.06),3.9);
   warm+=3.18*lamp(p,n,vec3(9.43,2.75,-5.68),3.7);
 }
 if(x<17. && z>6.){
   float row=z<13.5?10.22:16.68;
   float lane=clamp(round((x-3.)*.25),0.,3.)*4.+3.;
   warm+=2.09*lamp(p,n,vec3(lane,3.25,-row),4.7);
 }
 if(z>14. && x>17. && x<23.)warm+=2.36*lamp(p,n,vec3(19.83,2.81,-17.1),4.);
 if(x>17. && x<29. && z>6. && z<15.){
  warm+=2.8*lamp(p,n,vec3(25.05,2.98,-12.48),4.8);
  warm+=1.64*lamp(p,n,vec3(20.14,3.64,-9.62),5.);
  warm+=1.66*lamp(p,n,vec3(22.91,3.07,-8.),4.2);
 }

 if(x>18.&&x<33.&&z<8.){
  warm+=3.*lamp(p,n,vec3(27.7,2.8,-1.57),3.6);
  warm+=1.9*lamp(p,n,vec3(23.54,3.14,-3.5),4.8);
  warm+=1.9*lamp(p,n,vec3(26.05,3.14,-3.5),4.8);
  warm+=1.9*lamp(p,n,vec3(28.43,3.14,-3.5),4.8);
  warm+=.92*lamp(p,n,vec3(31.93,1.52,-.55),3.8);
 }
 if(party>.5&&x>27.&&z<7.)warm*=mix(1.,.21,smoothstep(27.,30.,x));
 if(x>17.&&x<30.&&z>5.) warm+=3.1*lamp(p,n,vec3(23.48,3.07,-10.91),5.7);
 if(x>30.&&z>16.){
  warm+=lamp(p,n,vec3(38.87,1.57,-20.02),3.6)+lamp(p,n,vec3(34.67,1.57,-20.03),3.6);
  warm+=lamp(p,n,vec3(46.61,1.535,-20.11),4.)+lamp(p,n,vec3(48.47,1.535,-18.13),4.);
 }
 // Soft indirect light on the underside of the slab, warmer near the floor.
 vec3 diffuseSky=mix(vec3(.88,1.04,1.3),vec3(.26,.48,1.04),night);
 vec3 bounce=mix(vec3(1.,.57,.31),vec3(.54,.63,.95),night);
 float flooring=(1.-max(0.,n.y))*(1.-.58*smoothstep(.1,4.2,y));
 return (vec3(.13,.52,1.56)*lamp(p,n,vec3(33.36,2.30,-3.15),4.8)*night+.22*faces*windowGain*diffuseSky+flooring*(.052+.09*faces)*bounce+
         lamps*warm*vec3(1.,.665,.385)*(.53+.91*night))*(1.-cutaway);
}`

export function daylight({scene,renderer,coarse}){
 const light=new T.DirectionalLight(), hemi=new T.HemisphereLight(0xd8e4ff,0xb18569,.44)
 const shadow=light.shadow
 light.castShadow=true
 const limit=renderer.capabilities.maxTextureSize
 const side=Math.min(limit,coarse?2048:4096)
 shadow.mapSize.set(side,side/2)
 shadow.bias=-.000056
 shadow.normalBias=.012
 shadow.radius=1.08
 const center=new T.Vector3(24.5,2.71,-10.225)
 light.target.position.copy(center)
 scene.add(light,light.target,hemi)
 const sun=new T.Vector3(), tint=new T.Vector3()
 const reflections=reflector(renderer)
 const u={...reflections.uniforms,...probes(),sun:{value:sun}, tint:{value:tint},turbulence:{value:weather()},wet:{value:0},clouds:{value:.45},drift:{value:0},fog:{value:0},night:{value:0},gold:{value:1},
  lamps:{value:1},windowGain:{value:1},cutaway:{value:0}}
 const sky=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
  name:'Marine sky',uniforms:u,vertexShader:skyVertex,fragmentShader:skyFragment,side:T.BackSide,depthWrite:false
 }))
 sky.frustumCulled=false
 sky.renderOrder=900
 sky.add(city(u))
 scene.add(sky)
 function prepare(material){
  if(!material.isMeshStandardMaterial)return
  if(material.name==='glass'){material.opacity=.041;material.defines={...material.defines,AT_GLASS:1}}
  if(material.name==='bulb')material.emissiveIntensity=8
  if(material.name==='light')material.emissiveIntensity=3.7
  if(/shade/.test(material.name))material.emissiveIntensity=2.6
  const prior=material.onBeforeCompile, key=material.customProgramCacheKey()
  if(['boards','stone'].includes(material.name))material.defines={...material.defines,AT_MIRROR:1}
  if(/skin/.test(material.name))material.defines={...material.defines,AT_SKIN:1}
  if(/strand|plaid|denim|twill|cloth|hoodie|fabric/.test(material.name))material.defines={...material.defines,AT_FIBER:1}
  material.customProgramCacheKey=()=>key+'|atelier-radiance'
  material.onBeforeCompile=(shader,context)=>{
   prior.call(material,shader,context)
   Object.assign(shader.uniforms,u)
   shader.fragmentShader=shader.fragmentShader.replace('void main() {',bounce+'\nvoid main() {')
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    vec3 roomPosition=cameraPosition-mat3(transpose(viewMatrix))*vViewPosition;
    vec3 roomNormal=normalize(mat3(transpose(viewMatrix))*normal);
    vec3 roomView=normalize(cameraPosition-roomPosition);
    float openness;
    vec3 diffuseField=litField(roomPosition,roomNormal,openness);
    float coat=(1.-cutaway);
    reflectedLight.indirectDiffuse*=mix(1.,.33+.88*openness,coat);
    reflectedLight.indirectSpecular*=mix(1.,.19+.91*openness,coat);
    vec3 venue=mix(vec3(0.),stageWash(roomPosition,roomNormal),party);
    reflectedLight.indirectDiffuse+=material.diffuseColor*(diffuseField+venue)*coat;
    if(material.roughness<.78){
      reflectedLight.indirectSpecular+=portal(roomPosition,roomNormal,roomView,material.roughness,material.specularColor)*openness*coat;
    }
    #ifdef AT_MIRROR
    if(mirrorPlane>=0. && abs(roomPosition.y-mirrorPlane)<.06 && roomNormal.y>.65){
     vec4 m=mirrorView*vec4(roomPosition,1.);
     vec2 hit=.5*m.xy/m.w+.5+roomNormal.xz*.025;
     float fresnel=pow(1.-max(0.,dot(roomNormal,roomView)),4.);
     float gloss=1.-smoothstep(.25,.86,material.roughness);
     float lod=clamp(.14+material.roughness*8.8,.0,6.);
     vec3 image=min(textureLod(silver,hit,lod).rgb,vec3(4.2));
     reflectedLight.indirectSpecular+=image*gloss*(.055+.43*fresnel)*smoothstep(.0,.07,min(min(hit.x,hit.y),min(1.-hit.x,1.-hit.y)));
    }
    #endif
    #ifdef AT_GLASS
    if(abs(roomPosition.z+13.834)<.015&&roomPosition.x>21.65&&roomPosition.x<26.7){
      vec2 uv=roomPosition.xy/vec2(.026,.031);
      vec2 diamonds=vec2(uv.x+uv.y,uv.x-uv.y);
      vec2 aa=max(fwidth(diamonds),vec2(.001));
      vec2 d=abs(fract(diamonds+.5)-.5);
      vec2 net=(1.-smoothstep(.016-aa*.48,.016+aa*.48,d))*(1.-smoothstep(.24,.91,aa));
      float stain=fract(52.982*fract(dot(floor(roomPosition.xy*600.),vec2(.0671,.00583))));
      float opacity=max(net.x,net.y)*.39;
      diffuseColor.a+=.031+opacity+.047*stain*stain*stain;
      reflectedLight.indirectDiffuse=mix(vec3(.14,.16,.19),vec3(.012,.015,.017),min(opacity*8.,1.));
    }
    #endif
    #ifdef AT_SKIN
      float wrap=pow(max(0.,dot(-roomView,sun)),3.);
      reflectedLight.indirectDiffuse+=vec3(.114,.035,.015)*wrap*(1.-night)+material.diffuseColor*vec3(.064,.033,.022);
    #endif
    #ifdef AT_FIBER
      reflectedLight.indirectSpecular+=pow(1.-max(.0,dot(roomView,roomNormal)),3.)*vec3(.037,.033,.029)*(1.-.68*night);
    #endif
    reflectedLight.indirectDiffuse+=material.diffuseColor*inside(roomPosition,roomNormal);
    `)
  }
 }
 function set(settings,orbit){
  const {bearing,altitude,fog,night,strength}=settings
  const a=T.MathUtils.degToRad(bearing), h=T.MathUtils.degToRad(orbit?48:altitude)
  sun.set(Math.sin(a)*Math.cos(h),Math.sin(h),Math.cos(a)*Math.cos(h))
  const tr=transmission(Math.max(.027,sun.y),.94+fog*3.5)
  tint.copy(tr).divideScalar(Math.max(.001,tr.x))
  tint.y=Math.max(.34,tint.y*(.88+.12*sun.y))
  tint.z=Math.max(.13,tint.z*(.68+.32*sun.y))
  const gold=1-T.MathUtils.smoothstep(h,.085,.63)
  u.wet.value=settings.rain||0
  u.clouds.value=settings.clouds/100
  u.drift.value=(settings.minute-1018)*.009
  u.gold.value=gold
  u.night.value=night
  u.fog.value=fog
  u.windowGain.value=(1.-.75*night)*(1.+fog*.38)*(1.-u.wet.value*.46)
  u.cutaway.value=orbit?1:0
  light.color.setRGB(tint.x,tint.y,tint.z)
  light.intensity=orbit?2.4:(6.2+9.8*tr.x)*strength
  light.position.copy(center).addScaledVector(sun,42)
  // Fit the orthographic shadow camera to the projected footprint at every
  // bearing. Keep the roof and all four corners inside even at grazing angles.
  const extent=axis=>Math.abs(axis.x)*25+Math.abs(axis.y)*3.15+Math.abs(axis.z)*10.8
  const right=new T.Vector3().crossVectors(light.up,sun).normalize()
  const w=extent(right),v=extent(new T.Vector3().crossVectors(sun,right)),d=extent(sun)
  Object.assign(shadow.camera,{left:-w,right:w,bottom:-v,top:v,near:42-d,far:42+d})
  shadow.camera.updateProjectionMatrix()
  renderer.shadowMap.needsUpdate=true
  hemi.color.set(orbit?0xfff5e8:0xc7dcff).lerp(new T.Color(0x789ce1),orbit?0:night)
  hemi.groundColor.set(0xe0b18c).lerp(new T.Color(0xb87759),night)
  hemi.intensity=orbit?.86:T.MathUtils.lerp(.215+fog*.28,.174,night)
  u.party.value=settings.party?1:0
  scene.environmentIntensity=orbit?.65:T.MathUtils.lerp(.139+.129*fog,.064,night)
  scene.background.set(orbit?0xe3e1db:0x99c0e4)
  if(settings.party){hemi.intensity=.165;scene.environmentIntensity=.064}
  sky.visible=!orbit
 }
 // Aim a pool of track light at the two players. The light stays in
 // the scene when off so switching angles never recompiles every shader.
 const practical=new T.SpotLight(0xffe6be,0,6.8,.685,.74,2)
 practical.position.set(16.18,4.24,-10.32)
 practical.target.position.set(18.5,.84,-9.35)
 practical.castShadow=false
 practical.shadow.mapSize.set(1024,1024)
 practical.shadow.bias=-.00015
 practical.shadow.normalBias=.004
 practical.shadow.radius=2.7
 practical.shadow.camera.near=.3
 scene.add(practical,practical.target)
 function stage(on){practical.intensity=on?26:0}
 return {u,light,sky,prepare,set,stage,reflections}
}
