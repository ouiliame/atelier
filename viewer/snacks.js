// Window pantry, counter fixture. Y up, +Z toward the kitchen aisle.
// The assortment, fold patterns and wrapper lettering are illustrative.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {sin,cos,PI,pow,abs,min,max}=Math,tau=PI*2
const flavors=[
 ['#9c2829','#ee9056','#fff1ce','Cherry','DRIED FRUIT'],
 ['#63ad97','#cedb59','#fdf4d1','Pear','FRUIT CRISPS'],
 ['#dd6b20','#ffe476','#fff3ce','Mango','DRIED FRUIT'],
 ['#325041','#b7cf66','#fff1d0','Sea salt','PEPITAS'],
 ['#332a32','#efe2c9','#f6e3b1','Cacao','OAT BITES'],
 ['#d4c939','#f6e581','#322d18','Lemon','CORN CRISPS'],
 ['#f5e6be','#9d5335','#4b2319','Almond','OAT BAR']
]
function surface(w,h){
 const el=document.createElement('canvas');el.width=w;el.height=h
 return el.getContext('2d')
}
function texture(c,name){
 const t=new T.CanvasTexture(c.canvas)
 t.name=name;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
function ellipse(c,x,y,a,b,angle,color){
 c.beginPath();c.ellipse(x,y,a,b,angle,0,tau);c.fillStyle=color;c.fill()
}
function card(){
 const c=surface(840,1100)
 c.fillStyle='#faedd4';c.fillRect(0,0,840,1100)
 c.fillStyle='#4d252b';c.textAlign='center'
 c.font='24px Georgia,serif';c.fillText('T H E   A T E L I E R',420,165)
 c.font='112px Georgia,serif';c.fillText('Vegan',420,348)
 // Printed botanical rosette on the cream identification card.
 c.translate(420,724)
 for(let i=0;i<9;i++){
  c.rotate(tau/9)
  ellipse(c,0,-79,71,101,0,'#581f32')
  for(let k=-7;k<=7;k++){
   c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(k*10,-86,k*7,-157+abs(k)*3)
   c.lineWidth=1.8;c.strokeStyle='#b47472';c.stroke()
  }
 }
 for(let i=0;i<52;i++){
  const r=6+4.8*Math.sqrt(i)
  ellipse(c,r*cos(i*2.4),r*sin(i*2.4),3.8,4.7,i,'#ebbb7e')
 }
 return texture(c,'The Atelier · Vegan')
}
function print(){
 const c=surface(1536,1024)
 for(const [i,[base,fruit,ink,name,kind]] of flavors.entries()){
  c.save();c.translate((i%4)*384,Math.floor(i/4)*512)
  c.fillStyle=base;c.fillRect(0,0,384,512)
  for(let k=0;k<42;k++){
   c.globalAlpha=.186;ellipse(c,20+(k*73%341),29+(k*223%448),4,11,k*1.27,ink)
  }
  c.globalAlpha=1
  c.fillStyle=ink;c.textAlign='center';c.font='bold 16px Arial,sans-serif';c.fillText('F I E L D   /   S F',192,79)
  c.font='italic bold 74px Georgia,serif';c.fillText(name,192,167,314)
  c.font='bold 18px Arial,sans-serif';c.fillText(kind,192,201)
  c.save();c.translate(192,319);c.rotate(-.42)
  ellipse(c,0,0,83,90,0,fruit)
  for(let k=0;k<8;k++){
   c.rotate(tau/8);ellipse(c,0,-44,13,31,0,base)
  }
  c.restore()
  ellipse(c,247,236,49,14,-.47,'#354c2a');ellipse(c,176,239,27,11,.65,'#54743a')
  c.fillStyle=ink;c.font='16px Arial,sans-serif';c.fillText('NET WT   1 OZ   •   28 g',192,452)
  for(let s=0;s<2;s++){
   const y=s?481:15
   c.fillStyle='#ffffff2c';c.fillRect(0,y,384,16)
   for(let t=0;t<384;t+=5)c.fillRect(t,y,2,15)
  }
  c.restore()
 }
 return texture(c,'Fruit, seeds and oat bites · foil')
}
// Gravity and the crimped seals set the silhouette. Each side has independent
// tension ripples, a wider pinched shoulder and a compressed gusset.
function wrapper(i,flavor,w,h,depth){
 const p=[],uv=[],indices=[],colors=[],nx=16,ny=22
 for(const sign of [1,-1]){
  for(let j=0;j<=ny;j++)for(let k=0;k<=nx;k++){
   const u=k/nx,v=j/ny,x=u*2-1,y=v*2-1,n=p.length/3
   const d=min(v,1-v)
   const crimp=d<.054,fold=sin(11*x+i*3+6*y)+.55*sin(22*x-3*y+i)
   const fill=pow(max(0,1-x*x),.43)*pow(max(0,sin(PI*max(0,min(1,(v-.05)/.9)))),.32)
   const pressure=.96+.095*fold*(.3+.7*y*y)+.046*sin(24*v+i+4*x)*abs(x)
   const z=sign*(.00045+depth*fill*pressure/2)+.0015*sin(5*x+i)*y*y+.0011*sin(12*v+i+x*2)+
    (crimp?.00038*cos(x*24):.00094*fold)
   p.push(w*.5*x*(.89+.11*y*y)+.0028*sin(v*7+i),y*h*.5+.0023*sin(i*7+x*4)+.0011*cos(k*PI)*Number(d===0),z)
   uv.push((flavor%4+.012+u*.976)/4,1-(Math.floor(flavor/4)+.012+(1-v)*.976)/2)
   const a=(crimp?.81:1)*(.83+.17*v)*(.9+.08*fill+.032*fold)
   colors.push(a,a,a)
   if(j&&k){
    const A=n-nx-2,B=n-nx-1,C=n-1
    if(sign>0)indices.push(A,B,n,A,n,C)
    else indices.push(A,n,B,A,C,n)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals()
 return g
}
export const pantry={x:.331,y:4.352,surface:.915}
export const snacksView={id:'Snacks',name:'Vegan snacks',pos:[25.77,12.44,1.39],target:[25.957,13.42,1.033],lens:36}
export function snackStand(){
 const root=new T.Group();root.name='Vegan snacks'
 const trays=[],products=[],trim=[]
 function piece(g,material,name){
  const mesh=new T.Mesh(g,material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh);return mesh
 }
 function box(arr,x,y,z,w,h,d,r=.002){
  arr.push(new RoundedBoxGeometry(w,h,d,1,r).translate(x,y,z))
 }
 // Two independent steps, divided in the middle, with rolled edges.
 function bin(x,w,level){
  const y=.006+level*.132,z=.084-level*.181,d=.177
  box(trays,x,y,z,w,.009,d)
  box(trays,x,y+.024,z+d/2,w,.049,.0055)
  box(trays,x,y+.051,z-d/2,w,.104,.0055)
  for(const offset of [-1,0,1]){
   const path=new T.Shape()
   path.moveTo(-d/2,0);path.lineTo(d/2,0);path.lineTo(d/2,.046)
   path.bezierCurveTo(.01,.05,.02,.104,-d/2,.104);path.closePath()
   trays.push(new T.ExtrudeGeometry(path,{depth:.003,bevelThickness:.001,bevelSize:.001,bevelSegments:2,curveSegments:7})
     .rotateY(PI/2).translate(x+offset*(w-.006)*.5-.0015,y,z))
  }
  if(level)for(const s of [-1,1])box(trays,x+s*(w*.5-.009),.07,z,.011,.14,.156)
 }
 for(const level of [0,1]){
  bin(0,.489,level);bin(-.382,.245,level)
 }
 let count=0
 const pack=(f,w,h,d,x,y,z,rx,ry,rz)=>{
  const g=wrapper(count++,f,w,h,d)
  g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')))
  g.computeBoundingBox();g.translate(x,y-g.boundingBox.min.y,z);products.push(g)
 }
 const rows=[[0,1,3,2],[1,1,2,2],[0,1,3,2]]
 for(let row=0;row<3;row++)for(let col=0;col<4;col++){
  const k=row*4+col
  pack(rows[row][col],.106,.157+.019*sin(k*3.68+2),.039,(col-1.5)*.119,.143,-.141+row*.047,
    -.12+.046*cos(k),.12*sin(k*8),.075*cos(k*5))
 }
 for(const side of [-1,1])for(let j=0;j<2;j++)for(let stack=0;stack<(side===1&&j?1:2);stack++){
  const x=side*.12+(j-.5)*.105
  pack(side===1?5:stack===j?4:6,.097,.153,.033,x,.011+.032*stack,.079,-1.43+.05*sin(x*86),.112*sin(j*7+stack+side),0)
 }
 // Sparse adjacent box and carton, with the counter visible around it.
 pack(6,.098,.137,.031,-.443,.011,.084,-1.46,.057,.04)
 box(trim,-.63,.07,-.043,.115,.131,.086,.003)
 pack(0,.102,.169,.035,-.623,.004,-.114,-.09,.17,-.11)
 pack(4,.092,.126,.037,-.628,.004,.077,-1.34,-.16,0)
 piece(mergeGeometries(trays),new T.MeshStandardMaterial({color:0x232225,roughness:.36,metalness:.09}),'Stackable black trays')
 piece(mergeGeometries(products),new T.MeshStandardMaterial({map:print(),vertexColors:true,roughness:.355,metalness:.135,side:T.DoubleSide}),'Crimped pouches')
 piece(mergeGeometries(trim),new T.MeshStandardMaterial({color:0xd39a55,roughness:.62}),'Paper carton')
 const acrylic=[]
 box(acrylic,-.627,.004,-.018,.167,.007,.332)
 for(const s of [-1,1]){
  box(acrylic,-.627+s*.082,.041,-.018,.004,.081,.332)
  box(acrylic,-.627,.041,-.018+s*.165,.167,.081,.004)
 }
 const x=.383,z=-.061
 box(acrylic,x,.004,z,.193,.008,.084)
 box(acrylic,x,.016,z+.016,.188,.025,.006)
 box(acrylic,x,.017,z+.002,.188,.027,.006)
 const glass=new T.MeshStandardMaterial({color:0xc6d3d4,roughness:.15,transparent:true,opacity:.39,depthWrite:false})
 piece(mergeGeometries(acrylic),glass,'Clear acrylic')
 const paper=piece(new T.PlaneGeometry(.179,.237),new T.MeshStandardMaterial({map:card(),roughness:.67,side:T.DoubleSide}),'Vegan • counter card')
 paper.rotation.x=-.096
 paper.position.set(x,.128,z-.002)
 return root
}
