import * as T from 'three'
import {tools} from './decor.js'
import {printerUnit} from './printer.js'
const {sin,cos,PI}=Math, tau=2*PI
const wood=0x946039, timber=0xc08654, brass=0xbd8445, steel=0xb4bbc1, pearl=0xf2ead9
const ink=0x1d1c21, charcoal=0x38373a, red=0xbd3829, orange=0xeb963c, dusk=0x283c4c
function anchor(parent,name,x=0,y=0,z=0,yaw=0){
 const node=new T.Group()
 node.position.set(x,y,z);node.rotation.y=yaw;node.name=name;parent.add(node)
 return node
}
function build(parent,draw){
 const kit=tools(parent)
 draw(kit)
 kit.flush()
}
function instrument(station,motions){
 // Physical key bed A0-C8. Animate a few keys around their hinge line.
 const width=.0234,travel=[16,17,18,19,20,21,22,23,28,29,30,31,32,33,34,35]
 const moving=travel.map(k=>anchor(station,'Key '+k,(25.5-k)*width,.77,.545))
 const note=(box,x,y,z)=>box([x,y,z-.011],[width-.0009,.167,.022],0xf4efdf,'satin',.0017)
 build(station,({at,box,cylinder,cord,ball})=>{
   for(let i=0;i<52;i++){
     const x=(25.5-i)*width
     const m=travel.indexOf(i)
     if(m<0)note(box,x,-.4615,.77)
     else build(moving[m],kit=>note(kit.box,0,.0835,0))
     if(i!==51&&![1,4].includes(i%7))box([x-width*.5,-.495,.7814],[.0135,.099,.0247],0x131314,'satin',.002)
   }
   box([0,-.5,.699],[1.427,.303,.083],ink,'satin',.008)
   box([0,-.697,.718],[1.427,.136,.05],charcoal,'satin',.007)
   box([0,-.605,.757],[1.412,.115,.055],charcoal,'satin',.003)
   box([0,-.546,.766],[1.239,.004,.012],red,'cloth')
   box([0,-.374,.744],[1.238,.01,.008],ink,'satin')
   box([0,-.344,.706],[1.404,.018,.024],0x27282a,'satin',.003)
   for(const s of [-1,1]){
     box([s*.661,-.5,.755],[.103,.304,.073],wood,'satin',.005)
     box([s*.657,-.472,.792],[.075,.165,.004],0x392e2c,'satin',.002)
     for(let j=0;j<10;j++)box([s*.657,-.534+j*.014,.7945],[.06,.004,.001],ink,'satin')
     box([s*.65,-.401,.342],[.047,.041,.679],ink,'satin',.004)
     box([s*.65,-.511,.022],[.051,.396,.031],charcoal,'satin',.005)
     box([s*.65,-.599,.648],[.068,.37,.04],ink,'satin',.003)
     box([s*.65,-.681,.368],[.05,.048,.693],charcoal,'satin',.004)
   }
   box([0,-.669,.293],[1.266,.023,.148],ink,'satin',.005)
   box([0,-.574,.027],[.297,.18,.054],ink,'satin',.014)
   for(let i=-1;i<=1;i++){
     box([i*.071,-.511,.066],[.042,.124,.015],brass,'metal',.006,[.094,0,0])
     box([i*.071,-.466,.071],[.048,.052,.018],brass,'metal',.006)
   }
   for(let i=0;i<8;i++){
     const x=.562-.042*i
     cylinder([x,-.586,.796],.012,.022,i?ink:red,'satin',12)
     box([x,-.581,.808],[.002,.008,.001],pearl,'paper')
     for(let j=0;j<2;j++)box([-.231-.043*i,-.582-.032*j,.789],[.032,.024,.008],(i+j*3)%4===0?orange:0x8f9391,'satin',.002)
   }
   box([0,-.6,.786],[.212,.088,.004],ink,'satin',.002)
   box([0,-.6,.789],[.178,.061,.002],0x274753,'display')
   for(let i=0;i<12;i++)box([-.072+i*.013,-.60,.791],[.008,.008+.03*((i*7)%11)/11,.002],i<9?0x64cbc8:orange,'display')
   for(const s of [-1,1]){
     at([s*.562,-.675,.785],s*.167,()=>{
       box([0,0,-.019],[.157,.127,.046],0x25262a,'cloth',.004)
       box([0,0,.137],[.179,.165,.267],ink,'satin',.012)
       box([0,.083,.137],[.168,.008,.251],0x2f3035,'satin',.004)
       for(const [z,r] of [[.094,.065],[.211,.026]]){
         cylinder([0,.089,z],r,.011,0x171719,'satin',28,[PI/2,0,0])
         cylinder([0,.095,z],r*.86,.006,z<.15?0xb8aa76:0x3f4146,'satin',28,[PI/2,0,0])
         ball([0,.096,z],[r*.365,r*.17,r*.365],ink,'satin')
       }
       cylinder([.06,.092,.239],.003,.008,0xccefed,'lights',10,[PI/2,0,0])
     })
   }
   box([0,0,.44],[.575,.345,.08],0x282429,'satin',.031)
   box([0,0,.388],[.534,.305,.051],ink,'satin',.009)
   for(let i of [-1,1])for(let j of [-1,1]){
     box([i*.231,j*.118,.19],[.041,.041,.38],0x312925,'satin',.004)
     cylinder([i*.231,j*.118,.015],.023,.027,0x1c1a19,'satin')
   }
   at([.763,-.468,.658],PI/2,()=>{
     box([0,.035,.069],[.026,.115,.029],ink,'satin',.005)
     for(const s of [-1,1]){
       cylinder([s*.08,0,-.06],.052,.033,ink,'satin',26,[0,PI/2,0])
       cylinder([s*.095,0,-.06],.043,.015,0x65666a,'metal',22,[0,PI/2,0])
       cylinder([s*.105,0,-.06],.028,.006,0x303237,'satin',20,[0,PI/2,0])
       cylinder([s*.108,0,-.06],.009,.008,brass,'metal',12,[0,PI/2,0])
       ball([s*.061,0,-.06],[.017,.051,.055],0x363236,'satin')
     }
     const arc=[[-.097,0,-.039],[-.098,0,.036],[-.074,0,.08],[0,0,.099],[.074,0,.08],[.098,0,.036],[.097,0,-.039]]
     cord(arc,.011,ink,'satin',22)
     cord([[-.068,0,.08],[0,0,.091],[.068,0,.08]],.014,0x343034,'satin',12)
     cord([[.08,0,-.094],[.075,0,-.276],[.031,0,-.300],[-.036,0,-.14],[-.068,.059,.004]],.0025,ink,'satin')
   })
   // Graphic arrangement clips and waveform displays, no audio source.
   box([0,-.707,.752],[.257,.127,.015],0x2f3439,'satin',.004)
   box([0,-.72,.875],[.048,.031,.247],0x393839,'metal',.004)
   box([0,-.717,1.12],[.792,.042,.454],0x1d1e22,'satin',.01)
   box([0,-.694,1.12],[.765,.006,.425],0x27303f,'display')
   box([0,-.69,1.294],[.757,.003,.062],0x3e4754,'display')
   for(let j=0;j<17;j++)box([-.366+j*.038,-.688,1.083],[.0014,.001,.351],0x57616a,'display')
   const accents=[0x64bfb0,0x7ca3d2,0x8582cb,0xd97d62,0xde9244,0x72bb90]
   for(let i=0;i<6;i++){
     const z=1.227-i*.055
     box([.318,-.687,z],[.106,.003,.047],accents[i],'display')
     box([.319,-.684,z+.008],[.072,.002,.007],pearl,'display')
     box([.305,-.684,z-.008],[.038,.002,.005],ink,'display')
     for(let j=0;j<4;j++){
       if((i*4+j*7)%9===0)continue
       const x=.178-.152*j
       box([x,-.685,z],[.145,.003,.044],accents[i],'display',.001)
       for(let k=0;k<13;k++){
         const amp=.004+.032*Math.abs(sin(j+i*3+k*11.22)*cos(k*.18+i))
         box([x-.061+k*.01,-.682,z],[.006,.002,amp],0x334054,'display')
       }
     }
     box([.358-i*.042,-.685,1.297],[.031,.003,.016],i<2?orange:pearl,'display')
   }
   for(let s of [-1,1])cord([[.37*s,-.717,.776],[.36*s,-.778,.568],[s*.141,-.79,.412],
     [s*.034,-.773,.445],[0,-.735,.62]],.004,ink,'satin')
 })
 const playhead=anchor(station,'Sequence cursor')
 build(playhead,({box})=>box([0,-.678,1.091],[.004,.003,.347],0xffefdc,'lights'))
 motions.push(t=>{
   playhead.position.x=.254-(t%6)*.607/6
   moving.forEach((o,i)=>{
     // Match the lateral reach of the pianist's two hands in poseCast.
     const side=travel[i]<26?1:-1
     const phase=12*2.39996,reach=side*.132+.072*sin(3.14*t+phase+side)
     const d=Math.abs(reach-o.position.x)
     o.rotation.x=-.05*Math.max(0,1-d/.05)*Math.max(0,cos(15*t+phase+2*side+i*.32))
   })
 })
}


function consolePad(station){
  build(station,({box,cord})=>{
    // A shallow, back-supported control screen, angled toward the operator.
    const x=-.342,y=-.051,z=-.061,tilt=.29
    box([x,y,-.292],[.19,.211,.024],0x363a42,'satin',.009)
    box([x,y,-.177],[.038,.053,.208],0x2d3036,'satin',.006)
    const screen=(u,v,d,size,c,corner=0,angle=0)=>{
      box([x+u*cos(tilt)-d*sin(tilt),y+v,z+u*sin(tilt)+d*cos(tilt)],size,c,d?'display':'satin',corner,[0,-tilt,angle])
    }
    screen(0,0,0,[.181,.252,.022],0x2b2e30,.008)
    screen(0,0,.012,[.164,.233,.004],dusk,.002)
    for(let i=0;i<5;i++)screen(i*.023-.047,.059,.015,[.008,.102-.013*i,.001],i===0?orange:pearl)
    for(let i=0;i<6;i++){
      const ang=i*PI/3
      screen(.036*cos(ang),-.056+.036*sin(ang),.015,[.006,.039,.001],i<4?0x4cb8aa:0x677a81,0,ang)
    }
    cord([[x,.024,-.087],[-.377,.081,-.281],[-.231,.163,-.296],[-.102,.209,-.295]],.003,ink,'satin')
  })
}
function printer(station,motions){
  consolePad(station)
  // Existing maker module has its own cabinet, filament bank and first nozzle.
  // Add a moving extruder on the near half of the build plate, below its lid.
  const w=.084
  build(station,({box,cord,band,lathe})=>{
    for(const s of [-1,1]){
      box([-.083,s*.132,.079],[.131,.007,.012],steel,'metal')
      box([-.14,s*.132,.069],[.012,.021,.029],ink,'satin',.003)
    }
    box([-.139,0,.084],[.011,.26,.006],pearl,'lights')
    lathe([-w,0,.002],[[0,0],[.028,0],[.029,.002],[.028,.026],[.026,.028],[.024,.028],
      [.025,.026],[.025,.004],[0,.004]],0xe47839,'satin',36)
    for(let i=0;i<11;i++)band([-w,0,.005+i*.0022],.0289-.00009*i,.00058,0xeb9953,'satin')
  })
  // The maker bench includes four plain filament spools under a clear hood.
  // Register a winding, radial slots and a rotating flange with its outer reel.
  const reel=anchor(station,'Filament winding',.02,.302,.1335)
  build(reel,({box,cylinder,cord})=>{
    cylinder([0,0,0],.092,.069,0xdb753f,'satin',48,[PI/2,0,0])
    for(const [r,offset,color] of [[.096,-.04,0x42464a],[.061,-.041,0x615d56],
        [.032,-.043,0xe28851],[.021,-.045,0x3a393b],[.013,-.046,ink]]){
      cylinder([0,offset,0],r,.003,color,'satin',38,[PI/2,0,0])
    }
    for(let j=0;j<11;j++){
      const a=j*tau/11
      box([.077*sin(a),-.042,.077*cos(a)],[.014,.003,.026],j===0?0xd8894a:ink,'satin',.001,[0,a,0])
      box([.047*sin(a),-.043,.047*cos(a)],[.008,.002,.023],0x353438,'satin',0,[0,a,0])
    }
  })
  const indicator=anchor(station,'Printer status')
  build(indicator,({box})=>{
    box([-.291,-.048,-.029],[.003,.205,.002],0x95e8ec,'lights',0,[0,-.29,0])
  })
  const carriage=anchor(station,'Carriage')
  build(carriage,({box,cylinder})=>{
    for(const s of [-1,1]){
      cylinder([s*.011,0,.078],.003,.271,steel,'metal',12,[PI/2,0,0])
      box([0,s*.133,.074],[.031,.018,.021],charcoal,'satin',.003)
    }
  })
  const nozzle=anchor(carriage,'Extruder')
  build(nozzle,({box,cylinder,lathe})=>{
    box([0,0,.067],[.031,.042,.032],0x444951,'satin',.005)
    box([-.009,0,.064],[.023,.044,.028],0xdddcd4,'satin',.005)
    cylinder([-.021,0,.064],.012,.004,ink,'satin',20,[0,PI/2,0])
    cylinder([-.024,0,.064],.005,.003,0x49545a,'metal',16,[0,PI/2,0])
    box([0,0,.046],[.019,.023,.012],0xc16a24,'metal',.003)
    lathe([0,0,.030],[[.001,0],[.006,.006],[.006,.011],[0,.011]],brass,'metal',16)
    box([-.014,0,.048],[.009,.026,.003],pearl,'lights')
  })
  motions.push(t=>{
    const a=t*tau/3
    reel.rotation.z=t*.56
    indicator.position.z=.048*cos(.7*t)+.029
    indicator.scale.z=.46
    carriage.position.x=-w+.025*cos(a)
    nozzle.position.z=-.025*sin(a)
  })
}


function painter(station){
  build(station,({at,box,lathe,cylinder,ball,cord})=>{
    for(const s of [-1,1]){
      box([s*.239,-.55,.885],[.053,.044,1.771],wood,'satin',.004,[0,-s*.15,0])
      box([s*.37,-.55,.021],[.045,.062,.038],timber,'satin',.003)
      box([s*.155,-.784,.783],[.043,.041,1.628],wood,'satin',.003,[-.309,0,0])
      cylinder([s*.259,-.55,.679],.012,.062,brass,'metal',12,[PI/2,0,0])
    }
    box([0,-.508,.675],[.625,.036,.05],timber,'satin',.004)
    box([0,-.565,1.228],[.067,.05,1.698],timber,'satin',.003)
    box([0,-.567,1.625],[.416,.035,.044],wood,'satin',.003)
    box([0,-.502,1.35],[.815,.04,.661],0xf4ead5,'cloth',.003)
    box([0,-.46,1.002],[.928,.208,.035],timber,'satin',.004)
    box([0,-.362,1.019],[.924,.015,.031],wood,'satin',.002)
    box([0,-.513,1.701],[.241,.124,.039],wood,'satin',.004)
    cylinder([0,-.45,1.707],.014,.024,brass,'metal',18,[PI/2,0,0])
    cylinder([0,-.445,.985],.013,.106,steel,'metal',18,[PI/2,0,0])
    for(const s of [-1,1])at([s*.396,-.422,1.02],0,()=>{
      lathe([0,0,0],[[0,0],[.032,0],[.036,.008],[.036,.081],[.039,.09],[.036,.094],
        [.032,.094],[.032,.009],[0,.009]],s===1?steel:0x617970,s===1?'metal':'glaze')
      for(let i=-2;i<=2;i++){
        const x=i*.006, y=.01*sin(i*2.91), h=.188+.041*cos(i*4+s)
        cord([[x,y,.02],[x*2,y,.082],[x*6,y,h]],.0037,i===1?red:timber,'satin')
        cylinder([x*6,y,h],.005,.035,steel,'metal',12,[0,x*22,0])
        ball([x*6.5,y,h+.026],[.006,.005,.015],i===2?ink:wood,'paper',[0,x*22,0])
      }
    })
    box([.166,-.417,1.026],[.32,.1,.009],0xecdfca,'satin',.004)
    ;[0x323b64,0x355774,0x909770,0xdba654,0xb94629,0xeee8de].forEach((c,i)=>{
      ball([.04+.047*i,-.406+.013*sin(i),1.032],[.017,.012,.005],c,'glaze')
    })
    for(let i=0;i<2;i++){
      cylinder([-.156,-.388-i*.03,1.029],.009,.114,i?timber:ink,'satin',12,[0,PI/2,0])
      cylinder([-.094,-.388-i*.03,1.029],.008,.022,steel,'metal',12,[0,PI/2,0])
    }
  })
  // Original oils, layered in short horizontal brush marks.
  const w=512,h=392,data=new Uint8Array(w*h*4)
  let seed=4421
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function paint(x,y,c,a=1) {
    if(x<0||x>=w||y<0||y>=h)return
    const j=(x+w*y)*4
    for(let k=0;k<3;k++)data[j+k]=Math.min(255,Math.max(0,((c>>((2-k)*8))&255)*a))
    data[j+3]=255
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(x+sin(y*2)*3)/w,v=y/h
    const water=.359
    let c=v>.86?0x92a4a5:v>.73?0xc5bfae:v>.63?0xf3c594:v>.55?0xffbc7c:0xf7a765
    if((x-169)**2+(y-231)**2<27**2)c=0xffedaf
    if(v<.457+.027*sin(i*16)+.018*cos(i*32)+.006*cos(i*103))c=0xab7774
    if(v<.437+.052*cos(i*11)+.009*cos(i*50)+.005*sin(i*158))c=0x775e70
    if(v<water)c=Math.abs(i-.334)<.023+noise()*.053?0xe4a46f:v>.24?0x748e92:0x536d7e
    if(v<.24-.25*sin(i*4.9)+.025*cos(i*21)+.009*sin(i*82)&&i>.44)c=0x414851
    if(v<.21-i*.912+.01*sin(i*83))c=0x343846
    paint(x,y,c,.958+noise()*.079)
  }
  for(let i=0;i<12500;i++){
    const x=Math.floor(noise()*w),y=Math.floor(noise()*h),off=4*(x+w*y)
    const c=(data[off]<<16)+(data[off+1]<<8)+data[off+2],a=.923+noise()*.15
    const l=1+Math.floor(noise()*17),d=Math.floor(noise()*4)
    for(let v=-d;v<=d;v++)for(let u=-l;u<l;u++)if(Math.abs(u)*d+Math.abs(v)*l<d*l)paint(x+u,y+v,c,a+noise()*.028)
  }
  const tex=new T.DataTexture(data,w,h)
  tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter
  tex.magFilter=T.LinearFilter;tex.needsUpdate=true
  const art=new T.Mesh(new T.PlaneGeometry(.787,.627),new T.MeshStandardMaterial({map:tex,roughness:.89}))
  art.name='Oil on linen • Pacific';art.rotation.y=PI;art.position.set(0,1.35,.481)
  art.receiveShadow=true;station.add(art)
}
export function machines(model){
  const root=new T.Group(),motions=[]
  root.name='Studio workstations'
  instrument(anchor(root,'Digital piano',13.62,0,-4.18),motions)
  const unit=model?printerUnit(model):null
  if(unit){root.add(unit.root);consolePad(unit.root)}
  else printer(anchor(root,'Printer',21.06,1.103,-16.563),motions)
  painter(anchor(root,'Easel',9.17,0,-4.82,-.57))
  const people=[
    {kind:'piano',x:13.62,z:-4.18,yaw:0,target:[13.62,.77,-3.72]},
    {kind:'maker',x:20.27,z:-16.61,yaw:PI/2,target:[20.71,1.05,-16.61]},
    {kind:'artist',x:9.17,z:-4.82,yaw:-.57,target:[8.911,1.35,-4.416]}
  ]
  const views=[
    {name:'Music',id:'Music',pos:[15.07,4.288,1.462],target:[13.6,3.908,1.011],lens:29},
    {name:'3D printing',id:'Printing',pos:[20.756,16.494,1.138],target:[21.052,16.557,1.096],lens:18.9,minimumWidth:.315},
    {name:'Painting',id:'Painting',pos:[8.07,5.865,1.567],target:[8.99,4.61,1.363],lens:28}
  ]
  if(unit)views.push({name:'Nozzle',id:'Nozzle',pos:[20.906,16.558,1.157],target:[21.035,16.563,1.129],lens:45,minimumWidth:.097})
  function pose(t,frustum,camera){
   motions.forEach(update=>update(t))
   if(unit&&frustum)unit.live(t,frustum,camera)
  }
  pose(0)
  return {root,pose,views,people,activate:unit?.setActive}
}
