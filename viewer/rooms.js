// The five side rooms from the walk-through. Positions and camera targets use
// the source survey's Z-up metre coordinates, like the rest of the room presets.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {tools} from './decor.js'

const {sin,cos,PI,abs}=Math,tau=2*PI
const black=0x262528,coal=0x17181a,silver=0xbdbec0,cream=0xeee7d8,oak=0xb1855d
const mustard=0xe7a321,seafoam=0x91bfbb,walnut=0x805942
const cameras=[
 {id:'Conference',name:'Brick conference room',pos:[4.203,2.92,1.41],target:[1.51,1.11,1.11],lens:16},
 {id:'Marigold',name:'Yellow sofa',pos:[33.824,2.287,1.146],target:[35.49,.739,.962],lens:15.7},
 {id:'Huddle',name:'Meeting room',pos:[33.806,2.733,1.31],target:[35.714,4.008,1.135],lens:15.4},
 {id:'Office',name:'Corner office',pos:[44.03,.44,1.391],target:[47.68,3.38,1.28],lens:19},
 {id:'Booth',name:'Window booth',pos:[46.31,7.32,1.243],target:[48.18,8.61,.928],lens:15.7}
]

// Keep the source's real-scale timber and masonry maps in the new modules.
function boards(root,library){
 return (key,p,size,bevel=0)=>{
  const g=bevel?new RoundedBoxGeometry(...size,2,bevel):new T.BoxGeometry(...size)
  const {position:v,uv,normal:n}=g.attributes
  const tile=key==='brick'?2.86:key==='walnut'?1.34:1.52
  for(let i=0;i<v.count;i++){
   const nx=abs(n.getX(i)),ny=abs(n.getY(i)),nz=abs(n.getZ(i))
   const pair=nx>ny&&nx>nz?[1,2]:ny>nz?[0,2]:[0,1]
   if(key!=='brick'&&size[pair[0]]>size[pair[1]])pair.reverse()
   const [a,b]=pair
   uv.setXY(i,(v.getComponent(i,a)+p[a])/tile,1-(v.getComponent(i,b)+p[b])/tile)
  }
  const o=new T.Mesh(g,library.get(key)||new T.MeshStandardMaterial({color:key==='brick'?0xa06d58:oak}))
  o.position.set(p[0],p[2],-p[1]);o.rotation.x=-PI/2
  o.castShadow=o.receiveShadow=true;o.name=root.name+' · '+key;root.add(o)
 }
}

// Chairs face +Y. Moulded seats flare into a curved shell and continuous rim.
function chair(t,p,yaw,color,arm=false){
 const {at,box,add,cord}=t
 at(p,yaw,()=>{
  const edge=arm?.278:.226
  box([0,.016,.44],[edge*1.97,.431,.064],color,'satin',.031)
  for(const x of [-1,1])for(const y of [-1,1]){
   const a=x*edge
   cord([[a*.91,y*.201,0],[a*.795,y*.177,.211],[a*.715,y*.155,.419]],.011,arm?coal:color,'satin',3)
   box([a*.91,y*.201,.01],[.023,.024,.017],black)
  }
  const g=new T.PlaneGeometry(1,1,38,12),v=g.attributes.position
  const rim=[]
  for(let i=0;i<v.count;i++){
   const u=v.getX(i)*2,h=v.getY(i)+.5,a=u*(arm?1.88:1.28)
   const z=.415+h*((arm?.419:.43)-(arm?.222:.07)*abs(u)**4)
   const x=edge*(1-.135*h+.08*sin(h*PI))*sin(a)
   const y=(arm?.242:.203)*(1-cos(a))-.187-.072*h+.022*sin(h*PI)
   v.setXYZ(i,x,y,z)
   if(h>.998)rim.push([x,y,z])
  }
  g.computeVertexNormals();add(g,color,'satin')
  cord(rim,.01,color,'satin',30)
 })
}
function executive(t,p,yaw){
 const {at,box,cylinder,cord}=t
 at(p,yaw,()=>{
  cylinder([0,0,.253],.026,.351,coal)
  cylinder([0,0,.314],.017,.193,silver,'metal')
  for(let j=0;j<5;j++){
   const a=tau*j/5,x=.284*cos(a),y=.284*sin(a)
   cord([[0,0,.144],[x*.82,y*.82,.082],[x,y,.074]],.016,silver,'metal',4)
   cylinder([x,y,.035],.033,.045,coal,'satin',12,[PI/2,0,a])
  }
  box([0,0,.454],[.523,.487,.101],0x3d3d42,'satin',.05)
  for(const s of [-1,1]){
   cord([[.234*s,.167,.432],[.264*s,.169,.578],[.265*s,.093,.642],[.265*s,-.213,.64],[.236*s,-.249,.46]],.017,silver,'metal')
   box([s*.262,-.05,.65],[.046,.303,.04],black,'satin',.018)
  }
  for(let j=0;j<3;j++)box([0,-.226-j*.019,.551+.14*j],[.524,.092,.146],0x3f3f45,'satin',.038,[.135,0,0])
 })
}

function notes(t,x,y,z){
 t.at([x,y,z],.19,()=>{
  t.box([0,0,.01],[.162,.21,.02],0x4e3942,'paper',.004)
  t.box([.004,0,.021],[.159,.207,.006],cream,'paper')
  for(let j=0;j<17;j++)t.box([0,.09-j*.011,.0245],[.14,.0006,.0005],0xb4b6aa)
  t.cylinder([-.025,-.03,.03],.005,.147,0x283447,'satin',8,[PI/2,0,.64])
 })
 t.at([x-.198,y+.01,z],-.61,()=>{
  t.lathe([0,0,0],[[0,0],[.034,0],[.04,.013],[.043,.081],[.039,.081],[.038,.064],[0,.064]],cream)
  t.cylinder([0,0,.067],.038,.004,0x442719,'satin',24)
  t.cord([[-.038,0,.069],[-.068,0,.051],[-.042,0,.016]],.005,cream,'glaze')
 })
}
function board(t,w,h){
 t.box([0,0,0],[w+.024,.025,h+.024],silver,'metal',.01)
 t.box([0,-.017,0],[w,.012,h],0xecece8,'glaze',.004)
 for(let i=0;i<5;i++)t.cylinder([w/2-.029,-.028,.04-.042*i],.015,.012,[0x8c2931,black,0x336884,0x3d794f,0xc54128][i],'satin',14,[PI/2,0,0])
 t.box([-.16,-.049,-.5*h],[.404,.071,.013],silver,'metal',.005)
 for(let i=0;i<3;i++)t.cylinder([-.26+i*.102,-.047,-h/2+.017],.009,.096,i===1?0x154675:black,'satin',12,[0,PI/2,0])
 t.ball([-w/2+.045,-.032,-.06],[.038,.023,.063],0x353b86)
}
function screen(t,w){
 const h=w*.568
 t.box([0,0,0],[w,.06,h],coal,'satin',.019)
 t.box([0,-.031,0],[w-.039,.009,h-.04],0x262a31,'glaze',.004)
 t.box([0,-.009,h/2+.024],[.079,.041,.046],black,'satin',.011)
 t.cylinder([0,-.032,h/2+.024],.014,.012,0x3a485b,'glaze',12,[PI/2,0,0])
 t.box([.206,.041,-1.094],[.226,.032,.107],black,'satin',.008)
 for(let j=0;j<3;j++){
  const x=.133+j*.071
  t.box([x,.009,-1.094],[.037,.051,.041],coal,'satin',.006)
  t.cord([[j*.067,.02,-.229],[j*.08,.033,-.519],[.123+j*.078,.022,-.799],[x,-.052,-1.066],[x,-.015,-1.094]],.0045,coal)
 }
}
function conference(t,wood){
 const {at,box}=t
 wood('brick',[2.24,.046,2.14],[4.43,.042,4.28])
 for(const y of [.392,2.94])box([.053,y,1.863],[.094,.35,3.725],black,'paper')
 wood('oak',[2.31,1.57,.761],[2.525,.976,.069],.008)
 for(const s of [-1,1]){
  box([2.31+s*1.139,1.57,.37],[.03,.862,.7],0x343437,'metal',.004)
  for(const q of [-1,1])executive(t,[2.31+.596*q,1.57+s*.763,.012],(s>0?PI:0)+.119*q*s)
 }
 notes(t,2.996,2.067-.211,.797)
 at([2.34,1.545,.795],.07,()=>{
  t.cylinder([0,0,.018],.091,.037,black,'satin',32)
  t.band([0,0,.037],.073,.003,0x5c899c)
  for(let i=0;i<30;i++)t.cylinder([.06*cos(i*tau/30),.06*sin(i*tau/30),.037],.003,.002,coal)
 })
}

// Sewn edges and cushion faces use the same loft. Bias the angular samples
// toward the corners and keep the small pinch folds close to the piping.
function cushion(t,p,size,color,rotation){
 const points=[],idx=[],welt=[],n=64
 const [w,d,h]=size.map(s=>s*.5)
 const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)).setPosition(...p)
 const profile=[[-1,.005],[-.989,.342],[-.942,.658],[-.854,.841],[-.677,.927],[-.54,.961],[-.27,.985],[-.13,.982],[0,1],[.13,.983],[.27,.981],[.54,.96],[.68,.936],[.854,.84],[.942,.656],[.988,.335],[1,.005]]
 for(let j=0;j<profile.length;j++){
  const [height,r]=profile[j]
  for(let i=0;i<n;i++){
   const a=i*tau/n,u=cos(a),v=sin(a)
   const round=.083+.9*(1-r)**2
   const sx=u/Math.sqrt(u*u+round*v*v),sy=v/Math.sqrt(v*v+round*u*u)
   const wave=sin(11*sx+14*sy+height)*cos(5*u+2*p[0])
   const pinch=(.0053*wave+.0028*cos(29*sy+15*sx-height))*r**6
   const q=new T.Vector3(sx*(w*r+pinch),sy*(d*r+pinch),height*h+r**4*(.0053*wave+.003*sin(5*sy)))
   q.applyMatrix4(matrix)
   points.push(q.x,q.y,q.z)
   if(height===0)welt.push(q.toArray())
   if(j){
    const k=j*n+i,l=j*n+(i+1)%n
    idx.push(k-n,l-n,k,k,l-n,l)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(idx);g.computeVertexNormals()
 t.add(g,color,'cloth');t.cord(welt,.0048,0xcc891c,'cloth',80,true)
}
function settee(t,wood){
 const {at,box,ball,cord}=t
 wood('brick',[34.286,.037,1.659],[1.124,.025,3.314])
 wood('brick',[36.475,.037,1.659],[.118,.025,3.314])
 wood('brick',[35.622,.037,.493],[1.554,.025,.985])
 wood('oak',[35.164,.777,.226],[1.964,.859,.05],.014)
 at([35.164,.777,0],0,()=>{
  for(const s of [-1,1]){
   for(const y of [-.294,.286])box([s*.983,y,.311],[.032,.031,.596],black,'satin',.006)
   box([s*.955,0,.506],[.045,.821,.274],0xd3a775,'satin',.012)
   cushion(t,[s*.462,0,.343],[.952,.859,.211],mustard,[0,.009*s,0])
   cushion(t,[s*.438,-.273,.626],[.944,.537,.304],0xe9a52a,[PI/2+.137,.015*s,.036*s])
   cushion(t,[s*.82,.072,.579],[.425,.692,.266],0xf0ad2e,[.018,PI/2-.101*s,0])
  }
  box([0,-.402,.514],[1.922,.033,.511],oak,'satin',.011)
 })
 at([36.495,1.252,1.623],-PI/2,()=>{
  box([0,0,0],[1.208,.04,.871],black)
  box([0,-.023,0],[1.176,.013,.84],cream)
  box([0,-.031,0],[1.1,.004,.775],0x27242b,'paper')
  for(let i=0;i<10;i++)box([.054*(i-4),-.035,-.324],[.033,.003,.107],0x803a76,'paper',0,[0,(4-i)*.087,0])
  // Graphic still life, two leafy stems and red berries in a clear bottle.
  for(const [x,h] of [[-.325,.111],[.412,-.032]]){
   cord([[x,-.039,-.374],[x+.028,-.042,h-.154],[x,-.042,h]],.007,0x705740)
   for(let i=0;i<10;i++){
    const a=i*2.399
    ball([x+.107*sin(a),-.043,h+.093*cos(a)],[.023,.003,.112],i%2?0x49a367:0x81c993,'paper',[0,a+.34,0])
   }
  }
  for(let i=0;i<4;i++){
   const x=.131+.104*cos(i*2.35),z=.122+.127*sin(i*2.47)
   cord([[.207,-.046,-.259],[.197,-.046,-.062],[x,-.046,z]],.003,0x96584d)
   for(let j=0;j<9;j++)ball([x+.061*cos(j*2.4),-.05,z+.053*sin(j*1.9)],[.019,.006,.023],j%3?0xcc293f:0xdc574d,'paper')
  }
  cord([[.133,-.056,-.314],[.13,-.056,-.149],[.175,-.056,-.12],[.179,-.056,-.077],[.216,-.056,-.077],[.219,-.056,-.121],[.275,-.056,-.152],[.276,-.056,-.315]],.004,cream,'paper',25,true)
 })
 at([35.06,2.348,1.47],0,()=>screen(t,1.32))
 box([36.532,1.239,.146],[.032,2.306,.282],coal)
 cord([[36.501,.122,.359],[36.501,1.34,.359],[36.501,2.201,.359]],.009,silver,'metal')
 box([36.494,2.174,.364],[.035,.118,.112],silver,'metal')
 for(const q of [-1,1])for(const s of [-1,1])ball([36.473,2.175+q*.025,.363+s*.024],[.009,.016,.016],coal)
}
function meeting(t,wood){
 const {box,at}=t
 box([35.137,4.825,1.616],[2.848,.023,3.214],0x49474a,'paper')
 at([35.122,4.75,1.454],0,()=>screen(t,1.496))
 at([36.52,3.655,1.521],-PI/2,()=>board(t,1.892,1.179))
 wood('walnut',[35.942,3.765,.749],[.796,1.431,.048],.006)
 for(const q of [-1,1])for(const s of [-1,1]){
  box([35.942+.366*q,3.765+.685*s,.37],[.048,.048,.721],walnut,'paper',.004)
 }
 chair(t,[35.353,3.786,.012],-1.44,seafoam)
 chair(t,[35.983,2.873,.012],-.08,0xa1c1ae)
 notes(t,35.96,3.831,.775)
}
function office(t,wood){
 const {at,box,cylinder,cord,ball}=t
 wood('brick',[46.294,.04,2.158],[5.3,.053,4.316])
 wood('carpet',[46.291,2.326,.005],[5.286,4.545,.01])
 at([46.36,.104,1.462],PI,()=>board(t,3.99,1.35))
 box([47.492,4.584,1.62],[2.823,.059,3.24],0xe7e4e2,'paper')
 box([47.492,4.538,.084],[2.823,.041,.168],cream)
 // Six graphic prints on the partition. Each uses cut paper silhouettes,
 // highlights and an ink border in the palette of the corresponding panel.
 const prints=[0x38445b,0x334053,0xe2dad1,0x162939,0xd3c1a6,0xbd3332]
 for(let i=0;i<6;i++)at([46.641+(i%3)*.823,4.511,1.354+1.066*Math.floor(i/3)],0,()=>{
  box([0,0,0],[.746,.037,1.019],black,'satin',.006)
  box([0,-.021,0],[.701,.007,.968],cream,'paper')
  box([0,-.027,0],[.673,.005,.936],prints[i],'paper')
  for(let j=0;j<11;j++){
   const k=j/10
   box([-.267+.053*j,-.031,.201*sin(i*2+j)],[.023,.002,.35],j%3?0x616774:0xb69e84,'paper',0,[0,.16*(i-3),0])
  }
  ball([.046,-.034,.115],[.215,.003,.215],i<3?0xa68164:0xe1c37b,'paper')
  for(let j=0;j<2;j++){
   const x=.083*cos(i*2.4)+.134*j,z=-.014+.13*j
   ball([x,-.038,z],[.114-.03*j,.004,.153-.037*j],0x21232d,'paper',[0,j?.1:-.12,0])
   ball([x,-.038,z-.232],[.188-j*.073,.004,.148],0x21232d,'paper')
  }
  box([-.04,-.05,-.364],[.5,.006,.032],cream,'paper')
  for(let j=0;j<3;j++)box([0,-.05,-.396-.014*j],[.36-.062*j,.005,.006],cream,'paper')
 })
 at([46.741,2.536,.012],.22,()=>{
  cylinder([-.758,0,.008],.103,.015,silver,'metal',32)
  cylinder([-.758,0,.017],.034,.005,coal)
  for(let j=0;j<7;j++){
   const pts=[[-.754,0,.017],[-.698,.018*j,.047],[-.214,.034*j,.018]]
   for(let i=0;i<14;i++)pts.push([.115+.201*sin(j+.6*i),.176*cos(j+.61*i),.027+.016*sin(2.23*i+j)])
   const x=.38+.223*sin(j),y=.31*cos(j)
   pts.push([x,y,.017])
   cord(pts,j%2?.0054:.0046,j===5?0xa19d96:black,'satin',43)
   box([x,y,.014],[.048,.024,.019],coal,'satin',.002)
   box([x+.03,y,.014],[.015,.017,.009],silver,'metal')
  }
 })
}
function booth(t){
 const {at,box,cylinder,cord,ball,band}=t
 at([47.516,8.532,0],0,()=>{
  cylinder([0,0,.739],.47,.029,coal,'satin',56)
  cylinder([0,0,.749],.469,.019,0xe4e3dc,'satin',56)
  cylinder([0,0,.387],.028,.686,cream,'satin')
  for(let k=0;k<4;k++){
   const x=.281*cos(k*PI/2+.32),y=.281*sin(k*PI/2+.32)
   cord([[0,0,.154],[.21*x,.21*y,.126],[x,y,.035]],.019,cream,'satin',5)
   cylinder([x,y,.02],.022,.021,black)
  }
  chair(t,[-.687,-.045,.011],-1.18,0xc17839,true)
  chair(t,[.698,.039,.011],1.862,0xc07631,true)
  cylinder([0,0,3.897],.007,2.936,black)
  ball([0,0,2.475],[.078,.078,.078],0xb89254,'metal')
  for(let k=0;k<9;k++){
   const a=k*2.4,x=.337*cos(a),y=.337*sin(a),z=2.46+.227*sin(1.382*k)
   cord([[0,0,2.476],[x*.5,y*.5,(z+2.476)*.5],[x,y,z]],.009,0xbe8c4c,'metal')
   ball([x,y,z],[.042,.042,.042],0xffcf8b,'lights')
   for(let s=0;s<3;s++)band([x,y,z+.039*(s-1)],s===1?.078:.063,.003,0xbe8c4c,'metal')
   for(const s of [-1,1])cord([[x,y,z+.072],[x+.074*s,y,z+.021],[x+.074*s,y,z-.02],[x,y,z-.072]],.003,0xbe8c4c,'metal')
  }
 })
}

export function rooms(model){
 const mats=new Map()
 let layer
 model.traverse(o=>{
  const key=o.userData.name||o.name.replaceAll('_',' ')
  if(/^07[ _·.]/.test(key))layer=o
  if(o.material?.name)mats.set(o.material.name,o.material)
  // The GLB assigns one generic desk per booth. Substitute only these
  // four placeholder instances before the viewer batches the workspace.
  if(/^Huddle table/.test(key)){
   const {x,z}=o.position
   // GLTFLoader also names the individual material primitives after
   // their parent. Only a placed module has a nonzero local translation.
   if((x>0&&x<4.52)||(x>33&&x<36.62&&-z<4.91)||(x>46&&-z>7.11))o.visible=false
  }
 })
 if(!layer)return []
 if(layer.getObjectByName('Corner office'))return cameras
 for(const [i,draw] of [conference,settee,meeting,office,booth].entries()){
  const part=new T.Group()
  part.name=cameras[i].name
  const t=tools(part)
  draw(t,boards(part,mats));t.flush();layer.add(part)
 }
 return cameras
}
