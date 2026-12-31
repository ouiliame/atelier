// Low frequency irradiance from the room geometry. Direct sun stays dynamic.
import * as T from 'three'
import {venueLight,lanternLocal} from './venue.js'
import {gunzipSync} from 'three/addons/libs/fflate.module.js'
import {bounds,field} from './field.js'
export function probes(){
 const raw=field instanceof Uint8Array?field:gunzipSync(Uint8Array.fromBase64?Uint8Array.fromBase64(field):Uint8Array.from(atob(field),x=>x.charCodeAt(0)))
 function layer(start){
  const t=new T.Data3DTexture(raw.subarray(start,start+raw.length/2),...bounds)
  t.format=T.RGBAFormat
  t.minFilter=t.magFilter=T.LinearFilter
  t.needsUpdate=true
  return {value:t}
 }
 return {openSky:layer(0),returnLight:layer(raw.length/2),party:{value:0},baked:{value:1}}
}
export const radiance=/* glsl */`
uniform highp sampler3D openSky,returnLight;
uniform float party,baked;
vec3 litField(vec3 p,vec3 n,out float access){
 vec3 q=(p+n*.146+vec3(.0,.0,20.45))/vec3(49.,5.48,20.45);
 vec4 ray=texture(openSky,q);
 vec4 fill=texture(returnLight,q);
 float prob=ray.a*ray.a;
 vec3 lobes=(ray.rgb-.5)*2.04;
 float cosine=clamp(.44+dot(n,lobes)*1.53,.095,2.);
 vec3 scattered=fill.rgb*fill.rgb*.25;
 access=mix(1.,smoothstep(.07,.96,fill.a),baked);
 float occ=mix(.31,1.,access);
 vec3 soft=vec3(.73,.859,1.)*prob*cosine*3.95+scattered*4.3*vec3(1.2,1.,.91);
 return soft*(1.-.91*night)*windowGain*occ*baked;
}
// Project the reflected sightline into rows of glazing. Cone width follows
// roughness, with the mullions and segmental arches filtered at grazing angles.
float pane(vec2 uv,float w,float blur){
 float u=abs(uv.x),v=abs(uv.y-2.15);
 float arch=smoothstep(2.97,4.,uv.y);
 float d=max(u-w+arch*.19*u,v-1.53);
 float edge=1.-smoothstep(-blur,blur,d);
 float bars=min(u,min(v,abs(v-.79)));
 float muntin=mix(smoothstep(.017,.017+blur,bars),.91,smoothstep(.04,.3,blur));
 return edge*max(.04,muntin);
}
vec3 portal(vec3 p,vec3 n,vec3 V,float r,vec3 spec){
 vec3 d=reflect(-V,n);
 float h=abs(d.x),f=abs(d.z);
 float t=(d.x>0.?49.-p.x:p.x)/max(.001,h);
 vec2 point=vec2(-p.z-t*d.z,p.y+d.y*t);
 float dy=point.x-(point.x<7.?4.1:point.x<13.5?10.45:16.85);
 float blur=.018+r*r*(.36+.68*t);
 float face=pane(vec2(dy-clamp(round(dy/1.86),-1.,1.)*1.86,point.y),.768,blur);
 face*=smoothstep(.02,.45,h)/(1.+.023*t*t+.29*blur);
 float plane=(d.z>0.?0.:-13.73);
 float a=(plane-p.z)/((d.z<0.?-1.:1.)*max(.001,f));
 vec2 pos=p.xy+d.xy*a;
 float mid=d.z>0.?(pos.x<22.75?20.84:pos.x<27.43?24.65:pos.x<32.92?30.21:35.62):(pos.x<24.2?22.91:25.37);
 float b=.02+r*r*(.5+.54*abs(a));
 float crossway=pane(vec2(pos.x-mid,pos.y),1.02,b)*step(.0,a)/(1.+a*a*.034+.35*b);
 float glints=face+crossway*smoothstep(.04,.28,f);
 float nv=clamp(dot(n,V),0.,1.);
 vec3 fres=spec+(1.-spec)*pow(1.-nv,5.)*.88;
 vec3 radiance=mix(vec3(1.68,1.92,2.4),vec3(.22,.35,.9),night);
 radiance+=vec3(3.6,2.,.8)*pow(max(.0,dot(d,sun)),12.)*gold*(1.-night);
 return glints*fres*radiance*pow(1.-r,1.67)*2.65;
}
vec3 stageWash(vec3 p,vec3 n){
 vec3 a=p-${venueLight(lanternLocal)};
 vec3 b=p-${venueLight([-1.9,1.37,.51])};
 vec3 c=p-${venueLight([1.19,.41,.38])};
 float spot=(.36+.64*max(.0,dot(n,normalize(-a))))/(.56+dot(a,a));
 vec3 lights=vec3(1.52,.027,.015)*spot;
 lights+=vec3(.043,.081,1.83)*(.36+.64*max(.0,dot(n,normalize(-b))))/(.4+dot(b,b)*.86);
 lights+=vec3(.32,.012,.41)*(.35+.65*max(.0,dot(n,normalize(-c))))/(.42+dot(c,c));
 float red=pow(max(.0,reflect(normalize(p-cameraPosition),n).y),2.);
 vec3 edge=vec3(2.4,.028,.009)*pow(1.-abs(dot(n,normalize(cameraPosition-p))),3.)*spot;
 lights*=1.-.73*smoothstep(33.19,33.48,p.x);
 return edge+lights+vec3(.6,.024,.01)*red*spot;
}`
