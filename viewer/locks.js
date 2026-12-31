// The cast shares a single skinned material. Hair uses its own swatch with
// u across the fibres and v following the comb from the roots to the ends.
import * as T from 'three'
const {PI,sin,cos,abs,min,max,sqrt,pow}=Math,tau=2*PI
const V=(...p)=>new T.Vector3(...p)
const clamp=x=>min(1,max(0,x))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const arc=(x,w)=>Math.exp(-(x*x)/(w*w))

export function hair(m,a){
 const cut=a.kind==='dj'?'crop':a.hairdo
 const long=['bob','lob','waves'].includes(cut),waves=cut==='waves'
 const tie=cut==='bun'||cut==='tail',curls=cut==='curls',cap=cut==='cap'
 const pixie=cut==='pixie',sweep=pixie||cut==='side'
 const seed=(a.i||0)+3,base=new T.Color(a.hair)
 const light=base.clone().lerp(new T.Color(0xffbd81),.008)
 const dark=base.clone().multiplyScalar(.51)
 const noise=i=>{const n=sin(i*172.3+seed*21.33)*3655.731;return n-Math.floor(n)}
 const side=noise(81)<.5?-1:1
 const part=side*(tie||cap?0:sweep?.034:long?.004+.014*noise(2):.015)
 function shade(u,v,key=0,shine=1){
  const tone=.14*sin(key+u*20)+.105*cos(43*u+key*5)+.071*cos(9*v+key)
  const tint=light.clone().lerp(dark,1-.94*ease(.19+v*2.21))
  return tint.multiplyScalar(shine*(1.012+tone+.146*v))
 }
 function grid(nx,ny,pt,color,opts={}){
  m.grid(nx,ny,pt,color,{pattern:4,closed:false,...opts})
 }
 // Parallel-transported elliptical sections produce tapered locks without
 // rotating their broad face abruptly as a curl turns toward the camera.
 function strand(curve,r,key,steps=9,n=4,depth=.64,brightness=1){
  steps=Math.ceil(steps*1.28)
  const path=Array.from({length:steps+1},(_,j)=>V(...curve(j/steps)))
  let x=V(1,0,0)
  const basis=path.map((p,i)=>{
   const t=path[min(i+1,steps)].clone().sub(path[max(0,i-1)]).normalize()
   if(abs(x.dot(t))>.96)x=V(0,0,1)
   const b=t.clone().cross(x).normalize()
   x=b.clone().cross(t).normalize()
   return [x,b]
  })
  grid(n,steps,(u,v,i,j)=>{
   const w=r*(.36+.64*ease(.12+v*4))*(1-.964*pow(v,2.18))
   return path[j].clone().addScaledVector(basis[j][0],w*cos(tau*u)).addScaledVector(basis[j][1],w*depth*sin(tau*u)).toArray()
  },(x,y,z,u,v)=>shade(u,v,key,brightness),{closed:true})
 }
 function spline(controls,width,key,steps=9,n=4,depth=.64,shine=1){
  const curve=new T.CatmullRomCurve3(controls.map(p=>V(...p)))
  strand(t=>curve.getPoint(t).toArray(),width,key,steps,n,depth,shine)
 }

 // A longitudinal part on the upper scalp feeds two fans of separate locks.
 // Blend their directions on the scalp before expanding to the head profile.
 function guide(s,u,v,lift=0,tip=0){
  const az=(long?.973:1.20)+(long?2.18:1.942)*u
  const fringe=(tie?.96:long?.93:cut==='short'?.81:.98)+.044*sin(seed)
  const beta=fringe-(fringe+1.16)*u
  const startX=part/.087*(1-u*u)
  const start=V(startX,cos(beta),sin(beta)).normalize()
  const clip=1-.32*arc(az-1.57,.224)
  const fall=long?1.74-.123*cos(az):1.556+.598*ease((az-1.53)/1.22)-.139*arc(az-1.623,.173)-.123*arc(az-1.159,.118)
  const end=V(s*sin(az)*sin(fall),cos(fall),cos(az)*sin(fall))
  const turn=long?.535:1,bend=clamp(v/turn)
  const p=start.lerp(end,bend).normalize()
  const rest=max(0,(v-turn)/(1.001-turn))
  const ripple=u*47.2+v*2.9+.4*sin(seed+v*7)
  const roll=.0026*sin(ripple)+.0014*sin(u*93-4*v)+.0009*cos(u*134+v*9)
  const crest=sin(PI*bend)
  const liftTop=(sweep?.019:long?.01:tie?.002:.007)*(s===side?.41:1)*crest*arc(u,.59)
  const taper=long||curls?0:ease(bend)*.003+(cut==='short'?.0015:0)
  const root=arc(u,.032)*(.004+.007*arc(bend,.37))
  const r=.77*lift-root+roll*(.31+.45*ease(bend*4))+(curls?.009:long?.005:0)+liftTop-taper
  let x=(.085+r)*p.x,y=.005+(.129+r)*p.y,z=-.011+(.115+r)*(p.z<0?p.z:pow(p.z,.72))
  if(!long)x+=s*.005*arc(az-1.47,.29)*bend**2
  // Root ridges leave a fine irregular part without exposing the skull.
  x+=s*.0014*sin(bend*PI*1.72)+crest*.003*sin(5*u+seed)
  y+=.0033*crest*cos(seed+u*6)+.003*sin(u*16+seed)*bend**4
  y+=(long||tie?.009:.006)*sin(4.76*bend)*arc(u,.12)
  if(long){
   const curl=waves?.011*sin(v*23+u*7+seed):.004*sin(v*14+u*8)
   const length=waves?.264:cut==='lob'?.19:.123
   const rear=ease((u-.22)*4)
   const dx=(.014*rest+curl+.005*sin(u*25+v*3))*(1-.44*rear)
   x+=s*(dx*ease(rest*4)-(!waves?.014:0)*rest**4*sin(az))
   y+=(-length-y+tip+.016*cos(8*u+seed)+.009*sin(32*u)+.015*rear)*rest
   z+=rest*(.012*cos(u*11+seed)+curl*.73-.018*rear)
   // Allow the hair to fall toward gravity when seated and bent over keys.
   if(a.kind==='piano'||a.kind==='desk')z+=(waves?.065:.037)*rest*rest*(.6+.4*rear)
   // Longer cuts fall behind the shoulder, with the two front locks over it.
   z+=ease((rest-.24)*1.34)*(waves?.085:cut==='lob'?.055:.018)*(.85-1.72*ease((u-.043)*4.8))
  }else{
   y-=bend**5*(tip+.01*clip*(.6+.4*sin(u*23+seed)))
   if(cap){
    const s=1-.25*ease((y-.014)/.04)
    x*=s;z*=s;y=min(.063,y)
   }
  }
  return [x,y,z]
 }
 for(const s of [-1,1]){
  const flow=(u,v)=>guide(s,u,long?v*.939:v)
  // Staggered, overlapping filaments trace the hairline. They start on
  // the scalp, pass over the roots and thin down toward each temple.
  if(!cap)for(let j=0;j<21;j++){
   const id=seed+27*j+3*s
   const t=(j+.71*noise(id))/22*(long?.46:.84)
   const f=.27+.53*noise(id+4)
   strand(v=>{
    const drift=.009*noise(id+18)+.006*sin(id+v*6)
    const bend=t+f*v
    const p=guide(s,-.009+drift+.22*v*v,min(1,bend),-.001+.009*sin(PI*v))
    p[1]+=.0018*sin(id+4*v)-.001*(1-v)**4
    p[2]+=.004*sin(v*PI)
    return p
   },.00024+noise(id+5)*.00056,id,8,3,.72,.75+.57*noise(id+1))
  }
  grid(31,long?21:15,flow,(x,y,z,u,v)=>shade(u*6,v,seed,.758),{flip:s>0})
  const count=long?16:tie?11:curls?7:16,steps=long?22:15
  for(let j=0;j<count;j++){
   const id=seed+31*j+12*s,phase=tau*noise(id)
   const end=(noise(id+6)-.5)*(waves?.062:long?.036:.022)
   const f=(j+.38+.21*sin(id))/count
   const width=(.59+.29*noise(id+7))/count
   const volume=(long?.008:.006)*(.58+.9*noise(id+3))
   const gain=.88+noise(id+19)*.47
   // Three transverse strips per ribbon give a lit ridge and a shadowed edge.
   grid(3,steps,(u,v)=>{
    const t=v*(.96+.04*noise(id+11))
    const drift=(long?.013:.007)*sin(phase+v*6.3)*sin(v*PI)+.005*sin(phase+v*22)*t*t
    const spread=width*(1-.996*v**4)
    const at=max(-.006,f+drift+spread*(2*u-1))
    const r=((volume*sin(PI*u)+.0015)*(.61+.39*sin(PI*t))-.0023*cos(PI*2*u))*ease(t*9)-.0038*arc(t,.058)
    return guide(s,at,t,r,end)
   },(x,y,z,u,v)=>shade(u,v,id,gain*(.67+.41*sin(PI*u))),{flip:s>0})
  }
  if(!cap&&!curls)for(let j=0;j<(long?9:5);j++){
   const id=j+34+s*12,f=j<3?.04*j:noise(id+9)
   strand(v=>{
    const q=guide(s,f+.022*sin(v*8+j),.13+.87*v,.005+.006*sin(PI*v),.013*cos(j))
    q[0]+=s*.005*sin(v*7+id);q[1]-=.019*v**5
    return q
   },.00068+noise(j)*.00084,id,long?10:7,3,.78,1.37)
  }
  if(long)for(let k=0;k<11;k++){
   const f=(k+.26)/11,id=27+s*k+seed
   strand(t=>{
    const v=.59+.41*t,u=f+.025*sin(3*t+id)
    const p=guide(s,u,v,.005+.008*sin(PI*t),.023*cos(id))
    p[0]+=s*(.007*sin(5*t+id)-t*t*(waves?.011:.021))
    p[2]+=.011*sin(7*t+id*.31)*t
    return p
   },k%3?.0036:.0017,id,8,3,.69,1.17)
  }
  if(!cap&&!curls)for(let k=0;k<5;k++){
   const id=83+17*k+s,start=.105*noise(id)
   strand(v=>{
    const p=guide(s,start+.09*v,v*.62,.002+.009*sin(v*PI))
    p[0]+=s*(.004*sin(5*v+id)-.004)*cos(v*PI)
    p[1]+=.004*sin(id+v*7)
    return p
   },.00075+noise(id)*.00083,id,8,3,.7,1.39)
  }
  // A loose lock crosses the temples on either side of the part.
  if(!cap&&!curls){
   const front=guide(s,.01,.023)
   for(let j=0;j<(long?5:3);j++){
    const d=(j-2.5)*.0025
    const lay=long?(cut==='bob'?-.104:cut==='lob'?-.163:-.218):tie?-.034:.002
    const end=lay+.026*sin(seed+j*9)*(.65+noise(j))
    const p=[front,[s*.049,.083+d,.084+d],[s*.071,.055+d,.062+d],[s*.078,.021,.038+d]]
    if(!long)p[0]=[s*.044,.084,.073]
    if(long)p.push([s*(.09+d),-.049,.062+d],[s*(.101+d),.58*end,.076+2*d],[s*(.095+d*2),end,.095+d])
    else p.push([s*(.079+d),end,.028+d])
    spline(p,long&&j<2?.0068:j===2?.0037:.00095,s+j*5,long?12:8,4,.75,1.08)
   }
  }
 }

 if(curls){
  // Corkscrews follow the skull normal. Each end peels off at a different
  // angle, breaking the hairline without spherical tufts.
  for(let k=0;k<83;k++){
   const angle=2.399963*k,phase=seed+tau*noise(k),direction=k%2?-1:1
   const h=.081+sqrt((k+.5)/83)*(1.493-.56*cos(angle))
   const radius=.005+.009*noise(k+2)
   strand(v=>{
    const q=phase+direction*v*6.91,r=radius*sin(.34+2.34*v),a=angle+.135*sin(q)/(.45+sin(h))
    const f=h+.145*v+.088*cos(q)
    const p=sin(f),z=cos(a),d=.006+r+.012*sin(PI*v)
    return [(.086+d)*sin(a)*p,.004+(.128+d)*cos(f)-.012*v*v,-.011+(.119+d)*p*(z<0?z:z**.7)]
   },.008+.005*noise(k+1),k,10,5,.89,.82+.58*noise(k+5))
  }
 }else if(tie){
  if(cut==='tail'){
   const path=(theta,v,r)=>{
    const wave=sin(.5+v*9+theta*.17)
    const span=(.023+.023*sin(PI*v**.68))*(1-.53*v**4)*r
    return [span*sin(theta)+.024*sin(v*4.21+seed)*v,.069-v*.311+span*.48*cos(theta),
      -.103-.057*ease(v*4)+.019*v+span*cos(theta)+.01*wave]
   }
   grid(19,15,(u,v)=>path(tau*u,v,.95),(x,y,z,u,v)=>shade(u*5,v,seed,.64),{closed:true,flip:true})
   for(let j=0;j<23;j++){
    const az=j*tau/23
    strand(t=>path(az+.31*sin(t*5+j*.04),t*(.89+.21*noise(j)),1+.114*cos(j)),j<18?.0106:.0019,j,12,4,.84)
   }
   m.cord([[0,.058,-.121],[0,.049,-.126]],.033,0x302125,12)
  }else{
   const center=V(.001,.113,-.071)
   const wrap=(u,v,lift=0)=>{
    const turn=u+v*.91,w=.037+.019*sin(v)+.0045*sin(u*8+v*2)+lift
    return [center.x+w*sin(turn),center.y+.039*cos(v)+.011*cos(turn),center.z+w*cos(turn)]
   }
   grid(22,11,(u,v)=>wrap(tau*u,tau*v),(x,y,z,u,v)=>shade(u*4,v,seed,.78),{closed:true,flip:true})
   for(let k=0;k<31;k++){
    const a=k*tau/31
    strand(t=>wrap(a,t*5.77+.31,.0045+.003*sin(t*4+k)),k<23?.0113:.0017,k,12,5,.87)
   }
   for(let k=0;k<7;k++){
    const t=k*.028
    spline([[.036-t*.42,.124,-.071],[.045-t*.47,.149,-.057],[.009-t*.18,.158,-.056],[-.042+t*.33,.125,-.071]],.0075,k)
   }
  }
 }else if(cap){
  const dye=new T.Color(a.bottom)
  const brim=(u,v)=>{
   const x=2*u-1
   return [.089*x,.052-.018*x*x-.008*v,.113-.074*x*x+(.06+.003*x*x)*v]
  }
  m.grid(32,11,(u,v)=>{
   const a=tau*u,h=.012+v*1.456,r=sin(h)*(1+.013*cos(6*a))
   return [.097*r*sin(a),.027+.123*cos(h),-.009+.125*r*cos(a)]
  },dye,{pattern:1,flip:true})
  m.grid(32,4,(u,v)=>{
   const az=tau*u,rx=.097-.002*v
   return [rx*sin(az),.046-.022*v+.014*v*cos(az),-.009+.126*cos(az)]
  },dye,{pattern:1,flip:true})
  m.grid(22,4,brim,dye,{pattern:1,closed:false,flip:true})
  m.cord(Array.from({length:19},(_,i)=>brim(i/18,1)),.003,dye,5)
  for(let k=0;k<6;k++){
   const a=tau*k/6
   m.cord(Array.from({length:11},(_,i)=>{
    const h=.144*i
    return [.0985*sin(h)*sin(a),.027+.124*cos(h),-.009+.127*sin(h)*cos(a)]
   }),.0017,dye.clone().multiplyScalar(.66),4)
  }
  m.sphere([0,.15,-.01],[.008,.006,.008],dye,7)
 }else if(!long){
  // Uneven swept fringe, cut short over the ear. The narrower side part
  // exposes a small strip of root; the fuller side sweeps over the brow.
  const n=sweep?26:23
  for(let j=0;j<n;j++){
   const t=j/n,p=noise(j+41),flow=-side
   const x=(2*t-1),r=.012*sin(t*4+seed)
   const fore=Math.sqrt(1-x*x)
   if(sweep){
    const q=pixie?.02:0
    spline([[part,.103,.069-.041*t],[part-.02*side,.108+.03*t-q,.088-.024*t],
     [flow*.033,.072+.052*t-q,.105-.023*t],
     [flow*(.054+.019*t),.041+.046*t-q,.082-.029*t],
     [flow*(.049+.036*t),.019+.047*t+.021*p-q*.64,.084-.068*t]],j%5?.0092:.0016,j+6,10,4,.74)
   }else if(cut==='crop'){
    const k=.034+.013*p+.017*abs(x)
    spline([[.058*x,.106,.022],[.074*x,.111-.029*x*x,.06],[.067*x+.008,.079-.023*x*x,.062+.036*fore],
     [.061*x+.011,k+.008,.067+.033*fore],[.061*x+.019,k,.054+.045*fore]],j%4?.0089:.0024,j,9)
   }else{
    spline([[.046*x,.086,.058],[.052*x+.008,.115-.027*x*x,.083-.021*x*x],
     [.063*x+r,.133-.018*x*x,.07-.035*x*x],[.07*x+r,.134+.017*p-.043*x*x,.019+.014*p],
     [.077*x+.006,.11-.029*x*x,-.028]],j%4?.0097:.0016,j,9)
   }
  }
 }
}
