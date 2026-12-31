import * as T from 'three'
import {tools} from './decor.js'

const {sin,cos,sqrt,PI,exp}=Math,tau=2*PI
const station=[27.52,1.258],angle=-.215
const black=0x16171c,graphite=0x343944,nickel=0xb8c0c7
function surface(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c.getContext('2d')
}
function map(c){
 const m=new T.CanvasTexture(c.canvas)
 m.colorSpace=T.SRGBColorSpace
 return m
}

// A field of luminous particles in a translucent membrane. Both screens
// sample the same plate. The stage version has a lifted black point.
function plate(){
 const g=surface(1024,576)
 let seed=32965
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const disk=(x,y,r,color)=>{
  g.fillStyle=color
  g.beginPath();g.arc(x,y,r,0,tau);g.fill()
 }
 function wash(x,y,r,...colors){
  const gradient=g.createRadialGradient(x,y,0,x,y,r)
  colors.forEach((c,i)=>gradient.addColorStop(i/(colors.length-1),c))
  disk(x,y,r,gradient)
 }
 g.fillStyle='#382e61';g.fillRect(0,0,1024,576)
 wash(502,236,703,'#a16ca8','#6a6198','#342645')
 wash(15,610,620,'#bd7397','#736ba139','#7d688d00')
 wash(865,-24,386,'#255bcda4','#014cb000')
 g.globalCompositeOperation='lighter'
 for(let i=0;i<2310;i++){
  const x=rnd()*1024,y=rnd()*576,r=1+9*rnd()**4
  g.globalAlpha=.14+.57*rnd()
  const pink=rnd()<.24
  if(i%15===0)wash(x,y,r*6,'#ac83a750','#5e4eae10','#577acc00')
  disk(x,y,r,pink?'#b5658266':'#729ed855')
  if(r>3){
   g.beginPath();g.arc(x,y,r*.84,0,tau)
   g.strokeStyle=pink?'#ebabc2a3':'#b2c5df99';g.lineWidth=r*.22;g.stroke()
  }
 }
 g.globalAlpha=1
 wash(513,288,314,'#59c3ef7c','#36a4f25b','#1ebfff50','#48b8ff00')
 g.globalCompositeOperation='source-over'
 g.save();g.translate(513,288)
 const contour=a=>228+3.7*cos(a*5)+1.5*sin(11*a)+2.2*cos(a*17)+1.85*sin(a*44)
 g.beginPath()
 for(let i=0;i<700;i++){
  const a=i*tau/700,r=contour(a)
  g.lineTo(cos(a)*r,sin(a)*r)
 }
 g.closePath();g.clip()
 wash(-11,-7,267,'#714cbe','#0050c6','#0078ee','#1292ec','#4ae4ff','#72f0ff')
 for(let i=0;i<6900;i++){
  const a=tau*rnd(),r=233*sqrt(rnd()),k=1+9*rnd()**3
  const x=r*cos(a),y=r*sin(a)
  g.globalAlpha=.19+.54*rnd()
  disk(x,y,k,['#b4faff','#0064d4','#6abdec','#293fc8','#008bef','#00b6ff'][i%6])
  if(i%4===0)disk(x+k*.28,y-k*.23,k*.53,'#b1e7ff')
 }
 g.globalCompositeOperation='lighter'
 for(let i=0;i<460;i++){
  const a=rnd()*tau,r=90+rnd()*143
  g.globalAlpha=.04+.36*rnd()
  g.lineWidth=.6+1.9*rnd()
  g.strokeStyle='#65caff'
  g.beginPath();g.moveTo(r*cos(a),r*sin(a))
  g.quadraticCurveTo(r*.78*cos(a+.23),r*.78*sin(a+.23),r*.61*cos(a+.21),r*.61*sin(a+.21))
  g.stroke()
 }
 g.globalAlpha=.82
 for(let j=0;j<3;j++)wash(12,0,130,'#ff5897a3','#db6ae44d','#954bea00')
 g.globalCompositeOperation='source-over'
 g.rotate(-.46)
 for(let j=0;j<510;j++){
  const a=rnd()*tau,r=sqrt(rnd()),x=(38+5*cos(4*a))*r*cos(a)+7,y=73*r*sin(a)
  g.globalAlpha=.38+ .6*rnd()
  disk(x+5*sin(y*.07),y,2+6*rnd(),['#ff6797','#8f55aa','#ffa0bf','#ee528c','#ffbced'][j%5])
 }
 g.globalCompositeOperation='lighter'
 for(let i=0;i<102;i++)disk(4+29*cos(i)*rnd(),66*sin(i)*rnd(),1+6*rnd(),'#ffdaca8a')
 g.restore()
 g.globalCompositeOperation='source-over'
 // Lit air at the far corners softens the projection.
 for(let i=0;i<17;i++){
  const a=tau*rnd(),x=512+411*cos(a),y=288+239*sin(a)
  wash(x,y,11+rnd()*52,'#e7bfe533','#ffc0da11','#a789c200')
 }
 // The second exposure leaves the blue outer membrane and the rose core
 // in separate channels. Preserve saturation under ACES highlight rolloff.
 g.translate(513,288)
 g.globalCompositeOperation='multiply'
 const dye=g.createRadialGradient(0,0,0,0,0,242)
 for(const [t,c] of [[0,'#ffffff'],[.189,'#ffeaf5'],[.39,'#27c0ff'],[.68,'#0bc0ff'],[.88,'#26daff'],[1,'#ffffff']])dye.addColorStop(t,c)
 disk(0,0,242,dye)
 return g
}

function presenter(image){
 const g=surface(1280,800)
 const rect=(x,y,w,h,c,r=0)=>{
  g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
 }
 function text(s,x,y,size,c='#c6d1e5'){
  g.fillStyle=c;g.font=size+'px system-ui';g.fillText(s,x,y)
 }
 const sky=g.createLinearGradient(980,0,1278,750)
 sky.addColorStop(0,'#62b8f8');sky.addColorStop(.54,'#235089');sky.addColorStop(1,'#14243d')
 rect(0,0,1280,800,sky)
 rect(0,0,1280,26,'#080d1ca4')
 text('Studio     File     Edit     View     Sequence     Window',13,19,15,'#fff')
 text('21:14',1217,19,15,'#fff')
 rect(0,26,1180,763,'#111421',10)
 rect(0,26,1180,38,'#292f3f',8)
 for(let i=0;i<3;i++)rect(14+19*i,39,12,12,['#f0857b','#ecc879','#63c590'][i],6)
 text('Light studies   /   Fluorescence',479,51,16)
 rect(0,64,245,725,'#1c2230')
 text('COLLECTIONS',24,100,14,'#9faac6')
 const nav=['All media','Recent','Markers','Stills','Compositions','Afterglow','Radiance','Infrared','Fluorescence','Diffraction','Liquid','Particles','Archive']
 for(let i=0;i<nav.length;i++){
  const y=133+35*i+(i>4?23:0)
  if(i===8)rect(10,y-21,225,31,'#39486f',6)
  rect(26,y-13,17,12,i<5?'#9fadbf':'#6283c5',2)
  text(nav[i],55,y,17)
 }
 rect(257,76,678,438,'#070b14')
 g.drawImage(image.canvas,257,100,678,382)
 text('00:02:26:17',273,503,15)
 text('Fit    57%     ◀    ▶    ▶▶',766,503,15)
 rect(947,64,233,455,'#202637')
 for(let i=0;i<6;i++){
  const y=96+i*66
  text(['Brightness','Exposure','Contrast','Saturation','Highlights','Shadows'][i],963,y,16)
  rect(965,y+19,179,4,'#43506c',2)
  rect(965,y+19,92+42*sin(6.91*i),4,'#75b3e4',2)
  rect(1055+42*sin(6.91*i),y+15,12,12,'#dce5f6',6)
 }
 rect(262,531,907,236,'#1b2334',6)
 for(let i=0;i<12;i++){
  text('0'+Math.floor(i/6)+':'+String(i%6)+'0',274+i*76,553,13)
  rect(277+i*76,561,1,184,'#434960')
 }
 for(let i=0;i<7;i++){
  const x=273+126*i
  rect(x,570,123,75,'#37507b',3)
  g.drawImage(image.canvas,x+2,578,119,65)
  rect(x,650,123,21,i%2?'#305d9d':'#4272aa',2)
  rect(x,676,123,50,'#2c504f',2)
  for(let j=0;j<60;j++){
   const h=3+20*Math.abs(sin(i*6.92+j*.18)*sin(j*164.31))
   rect(x+3+2*j,702-h,1,h*2,'#73c8bc')
  }
 }
 rect(596,557,2,181,'#ff986e')
 const reflection=g.createLinearGradient(20,750,1035,0)
 reflection.addColorStop(0,'#17274700');reflection.addColorStop(.82,'#98c6ee11');reflection.addColorStop(1,'#afcee336')
 rect(0,0,1280,800,reflection)
 return map(g)
}

function keyboard(stand,tk,z){
 const g=surface(1200,480)
 const rows=[
  ['esc','☼','◉','▤','⌕','◖','☾','◀','▷','▶','◁','–','+','●'],
  ['~','1','2','3','4','5','6','7','8','9','0','−','=','delete'],
  ['tab','Q','W','E','R','T','Y','U','I','O','P','[',']','/'],
  ['caps','A','S','D','F','G','H','J','K','L',';',"'","return"],
  ['shift','Z','X','C','V','B','N','M',',','.','/','shift'],
  ['fn','ctrl','opt','cmd',' ','cmd','opt','◀','↕','▶']
 ]
 for(const [i,row] of rows.entries()){
  let offset=0
  const units=row.map((k,j)=>i===0?15/14:k===' '?5.55:k==='cmd'?1.33:
    k==='shift'?2.5:k==='return'?2.2:k==='caps'?1.8:k==='delete'?2:
    i===2&&(j===0||j===13)?1.5:1)
  const scale=1200/units.reduce((a,b)=>a+b)
  for(const [j,k] of row.entries()){
   const width=scale*units[j],x=offset+width*.5,y=i*80+40
   offset+=width
   tk.box([(x-600)*.00024,.052+(240-y)*.00024,z+.00062],[(width-7)*.00024,.0174,.0017],0x1b1e24,'satin')
   g.fillStyle='#d3d9e0'
   g.font=(k.length>1?15:25)+'px system-ui';g.textAlign='center';g.fillText(k,x,y+8)
  }
 }
 const material=new T.MeshBasicMaterial({map:map(g),name:'Backlight · keyboard',alphaTest:.12,color:0xadafb4})
 const legends=new T.Mesh(new T.PlaneGeometry(.288,.1152),material)
 legends.rotation.x=-PI/2
 legends.position.set(0,z+.00168,-.052)
 legends.name='Laser-etched legends';stand.add(legends)
}

function laptop(stand,image){
 const tk=tools(stand)
 const {box,lathe,band,cylinder,ball}=tk
 // Ebonised wood spindle and weighted bell foot.
 lathe([0,0,.002],[[0,0],[.18,0],[.185,.009],[.184,.022],[.16,.036],[.159,.043],
  [.137,.05],[.105,.053],[.078,.078],[.042,.131],[.042,.154],[.031,.164],[.028,.212],
  [.041,.256],[.041,.287],[.031,.308],[.025,.333],[.022,.445],[.021,.598],[.027,.682],
  [.035,.706],[.039,.726],[.037,.747],[.026,.766],[.021,.796],[.029,.833],[.039,.862],
  [.04,.893],[.036,.919],[.024,.942],[.026,.961],[.039,.985],[.042,1.002],[.039,1.016],
  [.029,1.034],[.035,1.062],[.07,1.081],[.116,1.109],[.17,1.128],[.186,1.132],
  [.187,1.141],[.181,1.146],[0,1.146]],black,'satin',44)
 for(const [h,r] of [[.055,.109],[.164,.035],[.312,.029],[.756,.031],[.793,.025],[.948,.026],[.953,.029],[.964,.032],[1.02,.036],[1.032,.032],[1.115,.129]])band([0,0,h],r,.0038,graphite,'satin')
 const z=1.163
 for(const s of [-1,1])for(const t of [-1,1])cylinder([s*.102,t*.085,z-.0155],.008,.003,black,'satin',12)
 box([0,0,z-.0074],[.356,.247,.0137],0x838e9b,'metal',.005)
 box([0,0,z-.001],[.355,.246,.002],0x8d98a5,'satin',.001)
 box([0,-.063,z+.00012],[.154,.1,.00028],0x4b5360,'satin')
 box([0,-.063,z+.00029],[.152,.098,.00029],0x858e9a,'satin')
 box([0,.052,z+.00006],[.29,.116,.00032],0x3a414b,'satin')
 box([0,-.122,z-.001],[.074,.002,.0028],graphite,'satin')
 for(const s of [-1,1]){
  for(let i=0;i<7;i++)box([s*(.152+i*.0024),.052,z+.00008],[.00117,.11,.0003],0x45505a,'satin')
  cylinder([s*.123,.116,z+.0018],.0045,.047,black,'satin',12,[0,PI/2,0])
  for(let i=0;i<2;i++)box([s*.178,.079-i*.019,z-.007],[.0008,.009,.0039],black,'satin')
 }
 keyboard(stand,tk,z)
 const a=.229,h=.23,hinge=.116
 const pos=(u,v)=>[0,hinge+u*sin(a)-v*cos(a),z+.003+u*cos(a)+v*sin(a)]
 box(pos(h/2,0),[.355,.0068,h],0x7e848e,'metal',.0028,[-a,0,0])
 box(pos(h/2,.00336),[.354,.0007,h-.001],0x13171d,'glaze',0,[-a,0,0])
 box(pos(h-.006,.0043),[.035,.0015,.011],black,'satin',0,[-a,0,0])
 ball(pos(h-.006,.005),[.002,.001,.002],0x32465b,'glaze')
 tk.flush()
 // LCD and UI sit just inside the bezel. The hinge and image share
 // a single pivot so the opening angle remains editable.
 const display=new T.Mesh(new T.PlaneGeometry(.342,.21375),
  new T.MeshStandardMaterial({name:'Portable display',roughness:.36,color:0x0f151a,
   emissive:0xffffff,emissiveMap:presenter(image),emissiveIntensity:.91}))
 const [x,y,w]=pos(h/2+.0007,.00396)
 display.position.set(x,w,-y);display.rotation.x=-a
 display.name='Presenter · desktop';stand.add(display)
}

export function projection(model){
 const layer=prefix=>model.children.find(o=>o.name.startsWith(prefix))||model
 const stand=new T.Group()
 stand.name='Projection station'
 stand.position.set(station[0],0,-station[1])
 stand.rotation.y=angle
 layer('10').add(stand)
 const image=plate()
 laptop(stand,image)
 // The cloth face of the retractable screen in shell.py is at X 33.4345.
 const illuminated=new T.Mesh(new T.PlaneGeometry(3.263,1.836),
  new T.MeshStandardMaterial({name:'Projection · matte screen',roughness:.95,color:0x686969,
    emissive:0xffffff,emissiveMap:map(image),emissiveIntensity:1.01}))
 illuminated.name='Projection · Fluorescence'
 illuminated.rotation.y=-PI/2
 illuminated.position.set(33.432,2.302,-3.15)
 layer('07').add(illuminated)
 const lens=new T.Mesh(new T.CircleGeometry(.032,24),new T.MeshBasicMaterial({color:0xb3e7ff,name:'Projector light'}))
 lens.rotation.y=PI/2
 lens.position.set(30.856,3.84,-3.043)
 layer('15').add(lens)
 return {id:'Projection',name:'Projection',pos:[26.43,.944,1.467],target:[33.431,3.42,1.79],lens:19,dusk:true}
}
