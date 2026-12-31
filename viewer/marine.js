// A low Pacific deck and a higher layer of ice. Work in two projected
// planes with curvature at the horizon, like the two weather scales in Fly for Fog.
import * as T from 'three'
export function weather(){
 const data=new Uint8Array(256*256)
 let seed=481516
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  data[i]=seed>>>24
 }
 const t=new T.DataTexture(data,256,256,T.RedFormat)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.magFilter=T.LinearFilter
 t.minFilter=T.LinearMipMapLinearFilter
 t.generateMipmaps=true
 t.needsUpdate=true
 return t
}
export const skyVertex=/* glsl */`
varying vec3 ray;
void main(){
 ray=position;
 vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position=q.xyww;
}`
export const skyFragment=/* glsl */`
uniform vec3 sun,tint;
uniform float fog,night,gold,clouds,drift,wet;
uniform sampler2D turbulence;
varying vec3 ray;
float turbulenceAt(vec2 p){
 return texture2D(turbulence,p/256.).r;
}
float fBm(vec2 p){
 mat2 stretch=mat2(1.72,1.1,-1.1,1.72);
 float v=.42*turbulenceAt(p); p=stretch*p+39.2;
 v+=.26*turbulenceAt(p); p=stretch*p+23.5;
 v+=.16*turbulenceAt(p); p=stretch*p;
 v+=.09*turbulenceAt(p); p=stretch*p;
 return v+.05*turbulenceAt(p)+.02*turbulenceAt(p*2.07);
}
void main(){
 vec3 d=normalize(ray);
 float h=max(.0,d.y), mu=max(0.,dot(d,sun)), sunward=pow(mu,5.);
 float day=smoothstep(-.08,.135,sun.y);
 float twilight=1.-smoothstep(.015,.153,abs(sun.y));
 float deep=1.-smoothstep(-.22,-.079,sun.y);
 vec3 zenith=mix(vec3(.024,.068,.209),vec3(.113,.317,.812),day);
 vec3 blue=mix(vec3(.067,.19,.408),vec3(.43,.78,1.31),day);
 vec3 sky=mix(blue,zenith,1.-exp(-h*3.7));
 vec3 warm=mix(vec3(.15,.117,.163),vec3(1.02,.37,.103),day);
 vec3 horizon=mix(vec3(.32,.48,.68),vec3(1.31,1.55,1.68),day);
 horizon=mix(horizon,warm,gold*(.15+.85*sunward));
 sky=mix(sky,horizon,exp(-h*15.5));
 sky+=twilight*(.18+.82*sunward)*vec3(3.3,.58,.011)*exp(-h*19.);
 float m=1./sqrt(h*h+.0064);
 vec2 p=vec2(dot(d.xz,vec2(.8,.6)),dot(d.xz,vec2(-.6,.8)))*m;
 vec2 wind=vec2(drift,drift*.17);
 vec2 ice=p*vec2(2.7,8.8)+7.21+wind*.48;
 ice.y+=fBm(ice*.16)*2.;
 float silk=fBm(ice);
 float veil=smoothstep(.68-.28*clouds,.89-.3*clouds,silk)*smoothstep(.0,.36,clouds);
 vec3 edge=mix(vec3(1.87,1.75,1.63),vec3(1.36,.265,.147),twilight);
 sky=mix(sky,edge*(.56+.58*sunward),veil*.64);
 // Warp the leading edge of each bank by its own depth, and estimate how
 // much light reaches the windward lip vs. the underside.
 vec2 q=p*vec2(1.9,3.18)+wind+vec2(13.54,4.72);
 q+=.97*vec2(turbulenceAt(q*.62),turbulenceAt(q*.44+93.));
 float cover=fBm(q);
 float front=fBm(q+normalize(vec2(.8*sun.x+.6*sun.z,-.6*sun.x+.8*sun.z))*.235);
 float lip=clamp((cover-front)*3.1+.39,0.,1.);
 float threshold=.77-clouds*.47;
 float bank=smoothstep(threshold-.068,threshold+.135,cover)*smoothstep(.0,.18,clouds);
 float depth=smoothstep(threshold-.076,threshold+.237,front);
 vec3 grey=mix(vec3(.13,.158,.245),vec3(.482,.621,.82),day);
 vec3 ash=mix(vec3(.278,.239,.321),vec3(.89,.98,1.18),day);
 vec3 under=mix(ash,grey,depth);
 vec3 cloud=mix(under,edge*(.66+sunward),lip*(1.-depth*.56));
 cloud+=vec3(1.,.23,.087)*twilight*(.1+sunward)*(1.-depth)*.49;
 sky=mix(sky,cloud,bank*smoothstep(.006,.076,h)*.94);
 sky+=vec3(.98,.41,.018)*twilight*(.28+.72*sunward)*exp(-abs(h-.041)*39.);
 vec3 solar=normalize(sun+vec3(0.,.0094*(1.-smoothstep(-.005,.12,sun.y)),0.));
 float sep=length(d-solar);
 vec3 glare=mix(vec3(1.,.56,.19),tint,day);
 float openSun=(1.-.94*bank)*(1.-.75*veil)*smoothstep(-.022,-.006,sun.y);
 sky+=glare*openSun*(.66*pow(mu,14.)+2.21*exp(-sep*18.)+6.*exp(-sep*81.));
 sky+=vec3(93.,70.,40.)*openSun*(1.-smoothstep(.00418,.0051,sep));
 sky*=1.-.69*night;
 // In twilight the low banks hold their cool core even as the side facing
 // the sun catches pink. A low, amber band only survives beneath the deck.
 float glow=twilight*(1.-night)*(.56+.44*sunward);
 sky=mix(sky,sky*vec3(.46,.56,.70)+vec3(.013,.018,.041),glow*smoothstep(.045,.167,h));
 sky+=vec3(1.46,.36,.005)*glow*exp(-abs(h-.056)*43.);
 sky*=mix(vec3(1.),vec3(1.,.59,.07),min(.91,glow*1.42*exp(-abs(h-.05)*26.)));
 sky=mix(sky,vec3(.008,.016,.048)+vec3(.097,.061,.055)*exp(-h*18.),deep);
 sky=mix(sky,vec3(.86,1.01,1.18)*(.89+cover*.31)*(1.-.92*night),smoothstep(.08,.99,fog));
 float storm=max(wet,.87*smoothstep(.8,1.,clouds));
 vec3 greySky=mix(vec3(.105,.159,.231),vec3(.79,.944,1.13),clamp(exp(-h*5.)+.69*(.53-cover),0.,1.));
 greySky*=mix(1.,.72,wet)*(1.-.82*night);
 greySky+=vec3(.31,.108,.068)*sunward*twilight*(1.-.72*night);
 sky=mix(sky,greySky,storm);
 sky=mix(sky,vec3(.91,1.05,1.22)*(1.-.9*night),smoothstep(.62,1.,fog)*.97);
 gl_FragColor=vec4(sky,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
