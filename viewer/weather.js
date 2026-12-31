// The chosen air mass is independent of the astronomical clock.
export const conditions={
 clear:{name:'Clear',clouds:3,fog:.017,rain:0},
 broken:{name:'Scattered',clouds:48,fog:.063,rain:0},
 marine:{name:'Sea fog',clouds:89,fog:.84,rain:0},
 overcast:{name:'Overcast',clouds:96,fog:.32,rain:0},
 mist:{name:'Drizzle',clouds:87,fog:.51,rain:.36},
 rain:{name:'Rain',clouds:97,fog:.40,rain:.78},
 squall:{name:'Downpour',clouds:100,fog:.65,rain:1}
}
export const rainView={id:'Rain',name:'Rain on Mission',sky:'dusk',weather:'rain',pos:[48.24,11.88,1.495],target:[49.81,11.59,1.62],lens:24}

// Project the drops onto the outside face of each real pane. Test distance
// against *both* depth buffers, so foreground fingers, foliage and even the
// latch occlude the refracted layer. The cached room never needs re-lighting
// for a raindrop. Slanted streaks sit on two more planes beyond the glass.
export const showers=/* glsl */`
uniform sampler2D castDepth;
uniform float wet,seconds,night;
float prng(vec2 q){
 vec3 p=fract(q.xyx*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
void pane(vec3 d,float plane,float lo,float hi,float sill,float roof,inout vec3 hit){
 if(abs(d.z)<.0001)return;
 float distance=plane/d.z;
 vec2 p=d.xy*distance;
 if(distance>.01&&distance<hit.z&&p.x>lo&&p.x<hi&&p.y>sill&&p.y<roof)hit=vec3(p,distance);
}
vec4 bead(vec2 p,float t,float run,float density,float filterWidth){
 vec2 cell=floor(p);
 float seed=prng(cell);
 vec2 q=fract(p)-.5;
 q.x-=.365*sin(571.1*seed);
 q.y-=.32*cos(232.9*seed);
 float slip=.5+.5*sin(seed*56.+.61*t);
 float radius=.026+.086*seed*seed+.011*slip;
 q.y*=mix(.89,.62,run);
 q.x+=.022*run*sin(q.y*12.+seed*31.);
 vec2 n=q/radius;
 float r=length(n);
 float w=clamp(filterWidth/radius,.085,1.2);
 float shell=(1.-smoothstep(1.-w*.5,1.+w*.5,r))*step(1.-density,seed)*(1.-smoothstep(.15,.28,filterWidth));
 float spec=exp(-13.*dot(n-vec2(-.21,-.44),n-vec2(-.21,-.44)));
 float value=.46*spec+.08*exp(-abs(r-.82)*6.)-.18*max(0.,n.y);
 return vec4(n*shell,value*shell,shell);
}
float drops(vec2 pt,float t,float scale,float seed){
 vec2 q=pt*vec2(13.,3.91)*scale;
 q.x+=q.y*(.24+.32*wet)+seed;
 q.y+=t*(11.3*scale+seed*.12);
 vec2 id=floor(q);
 float a=prng(id),w=.008+wet*.008;
 vec2 f=fract(q)-.5+vec2(sin(a*251.),cos(a*212.))*.27;
 float strip=1.-smoothstep(w,w+.033,abs(f.x));
 return strip*(1.-smoothstep(.038,.188,abs(f.y)))*step(1.-wet*.61,a)*(.43+.54*a);
}
vec3 rainfall(vec3 color){
 if(wet<=.001)return color;
 vec3 dir=axes*viewRay(vUv);
 float z=min(texture2D(zMap,vUv).x,texture2D(castDepth,vUv).x);
 float stop=clipRange.x/(1.-z*(1.-clipRange.x/clipRange.y));
 vec3 hit=vec3(0.,0.,stop-.095);
 pane(dir.zyx,-.104-origin.x,-20.45-origin.z,-origin.z,1.-origin.y,3.58-origin.y,hit);
 pane(dir.zyx,49.104-origin.x,-20.45-origin.z,-origin.z,1.-origin.y,3.58-origin.y,hit);
 pane(dir.zyx,21.654-origin.x,-20.45-origin.z,-13.73-origin.z,1.08-origin.y,3.92-origin.y,hit);
 bool side=hit.z<stop-.095;
 float before=hit.z;
 pane(dir,.104-origin.z,20.-origin.x,36.45-origin.x,1.-origin.y,3.58-origin.y,hit);
 pane(dir,-13.834-origin.z,21.55-origin.x,27.1-origin.x,1.12-origin.y,4.02-origin.y,hit);
 if(hit.z>=stop-.095)return color;
 side=side&&hit.z==before;
 vec2 pos=hit.xy+vec2(side?origin.z:origin.x,origin.y);
 float time=seconds;
 float px=2.*tanHalf.y*pixel.y*hit.z;
 vec2 q=pos*vec2(18.,11.);
 float path=floor(q.x);
 float seed=prng(vec2(path,62.));
 q.y+=time*(.32+1.43*seed)*(.61+wet*.5)+.14*sin(3.9*time+seed*91.);
 q.x+=.031*sin(pos.y*53.+path);
 vec4 drop=bead(q,time,1.,.49*wet,px*15.);
 drop+=bead(pos*28.32,time,0.,.91*wet,px*28.32);
 drop+=bead(pos*58.51+16.7,time,0.,wet*.81,px*58.51);
 vec2 farther=pos+(side?dir.zy:dir.xy)*1.09/max(.17,abs(side?dir.x:dir.z));
 float streak=drops(farther,time,1.27,1.)+drops(farther*1.17,time,.77,4.9);
 float close=1.-smoothstep(3.,10.,hit.z);
 vec2 refraction=drop.xy*vec2(1.3,-1.)*.0072/max(.6,hit.z);
 vec3 through=texture2D(photo,clamp(vUv+refraction,vec2(.001),vec2(.999))).rgb;
 float l=dot(color,vec3(.26,.55,.19));
 color=mix(color,through,min(1.,drop.a)*.91*close);
 color+=vec3(.91,.96,1.)*drop.z*close*(.84-.35*night);
 color*=1.-.207*min(1.,drop.a)*close;
 color+=vec3(.86,.92,1.)*streak*(.168-.114*l)*(.43+.57*close);
 return clamp(color,0.,1.);
}`
