import * as T from 'three'
import {spiral,winding,path,layers,top} from './filament.js'
import {hotend} from './hotend.js'
import {platen} from './platen.js'
import {tools} from './decor.js'
const {PI,sin,cos}=Math

// Replace the original stationary part, tool and stage as a single unit.
// Keep the shell, four spools, control pad, fixed columns and door intact.
function cabinet(model){
 let workshop
 model.traverse(o=>{if(o.name.replaceAll('_',' ')==='Print workshop'&&o.children.length)workshop=o})
 const changed=[]
 for(const mesh of workshop?.children||[]){
  if(!mesh.isMesh)continue
  const name=mesh.material.name,g=mesh.geometry
  if(!['black','Portland','brass','steel','Mint PLA','white','chrome'].includes(name))continue
  const p=g.attributes.position,idx=g.index.array,keep=[]
  function inside(i){
   // Only the obsolete horizontal bars. Retain both vertical screws.
   if(name==='chrome')return Math.abs(p.getY(i)-1.124)<.00525&&
    Math.abs(Math.abs(p.getX(i)+1.287)-.151)<.0052&&Math.abs(p.getZ(i)+.49)<.14
   return Math.abs(p.getX(i)+1.287)<.18&&Math.abs(p.getZ(i)+.49)<.156&&
    p.getY(i)>1.054&&p.getY(i)<1.192
  }
  for(let i=0;i<idx.length;i+=3){
   const a=idx[i],b=idx[i+1],c=idx[i+2]
   if(!(inside(a)&&inside(b)&&inside(c)))keep.push(a,b,c)
  }
  if(keep.length===idx.length)continue
  const shell=new T.BufferGeometry()
  for(const [k,v] of Object.entries(g.attributes))shell.setAttribute(k,v)
  shell.setIndex(keep)
  changed.push(on=>mesh.geometry=on?shell:g)
 }
 if(!changed.length)throw Error('No FDM enclosure found in the workshop layer')
 return on=>changed.forEach(toggle=>toggle(on))
}
function spool(root){
 const reel=new T.Group()
 reel.name='Spool • copper silk'
 reel.position.set(.02,.302,.1335)
 const kit=tools(reel)
 kit.cylinder([0,0,0],.092,.07,0xbb521c,'satin',72,[PI/2,0,0])
 for(let j=-16;j<=16;j++)kit.band([0,j*.002,0],.092,.00064,0xc35926,'satin',[PI/2,0,0])
 for(const r of [.096,.056,.032,.018]){
  kit.cylinder([0,-.042+(r-.096)*.097,0],r,.004,r===.032?0xb35320:0x323234,'satin',64,[PI/2,0,0])
 }
 for(let j=0;j<12;j++){
  const a=j*PI/6
  kit.box([.073*sin(a),-.044,.073*cos(a)],[.019,.001,.026],0x15191c,'satin',.0003,[0,a,0])
 }
 kit.flush();root.add(reel)
 return reel
}

function chamber(root){
 const k=tools(root)
 const graphite=0x262b31
 for(const sign of [-1,1]){
  // Tie both front Z screws into the upper deck and motor plinth.
  k.box([-.128,.144*sign,.081],[.031,.027,.018],graphite,'satin',.002)
  k.cylinder([-.128,.144*sign,.072],.007,.003,0x80705b,'metal',24)
  k.box([-.128,.144*sign,-.232],[.042,.039,.022],graphite,'satin',.003)
  k.cylinder([-.128,.144*sign,-.219],.008,.003,0x858993,'metal',24)
  // Recessed upper light channel.
  k.box([-.161,.078*sign,.079],[.012,.156,.018],0x21262a,'satin',.001)
  k.box([-.16,.078*sign,.069],[.009,.147,.002],0xe3f9ff,'lights')
  k.box([.157,.119*sign,-.066],[.008,.041,.238],graphite,'satin',.003)
  for(let j=0;j<28;j++)k.box([.1524,.119*sign,.028-.0068*j],[.0018,.033,.0031],0x0a0f13,'satin',.00065)
  for(const y of [.037,-.168])for(const dz of [-.012,.012])
   k.cylinder([.152,.119*sign+dz,y],.00167,.002,0x9a9487,'metal',8,[0,Math.PI/2,0])
 }
 k.flush()
 // A monochrome panel tracks the same winding count as the live mechanism.
 if(typeof document==='undefined')return ()=>{}
 const canvas=document.createElement('canvas')
 canvas.width=320;canvas.height=168
 const ctx=canvas.getContext('2d')
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 const screen=new T.Mesh(new T.PlaneGeometry(.078,.041),new T.MeshBasicMaterial({map:tex,toneMapped:false}))
 screen.name='Printer • controller'
 screen.position.set(-.236,.144,-.134);screen.rotation.order='ZYX';screen.rotation.z=.21;screen.rotation.y=-PI/2
 root.add(screen)
 let old=-1
 return turns=>{
  const pc=Math.floor(turns/layers*100)
  if(pc===old)return
  old=pc
  ctx.fillStyle='#0d1c24';ctx.fillRect(0,0,320,168)
  ctx.fillStyle='#bae4e1';ctx.font='bold 25px monospace'
  ctx.fillText(pc===100?'DONE':'PRINTING',18,36)
  ctx.font='bold 50px monospace';ctx.fillText(pc+'%',17,99)
  ctx.fillStyle='#83a5ad';ctx.font='bold 22px monospace'
  ctx.fillText('PLA',196,61);ctx.fillText('215°C',196,96)
  ctx.fillStyle='#33454a';ctx.fillRect(17,124,280,15)
  ctx.fillStyle='#ef9953';ctx.fillRect(17,124,pc*2.8,15)
  tex.needsUpdate=true
 }
}
// The desktop compositor draws machinery separately to reuse the room image.
// Bake the two LED bars into only these materials. No extra room-wide lights.
function illuminate(root){
 const used=new Set()
 root.traverse(o=>{
  const m=o.material
  if(!m?.isMeshStandardMaterial||used.has(m))return
  used.add(m)
  const prev=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'|printer-led'
  m.onBeforeCompile=(s,c)=>{
   prev.call(m,s,c)
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 posP=cameraPosition-transpose(mat3(viewMatrix))*vViewPosition-vec3(21.06,1.103,-16.563);
    vec3 nP=normalize(transpose(mat3(viewMatrix))*normal);
    vec3 toEye=normalize(transpose(mat3(viewMatrix))*vViewPosition);
    for(int q=0;q<2;q++){
     vec3 toBar=vec3(-.108,.074,(q==0?.116:-.116))-posP;
     vec3 l=normalize(toBar),h=normalize(l+toEye);
     float spec=pow(max(dot(h,nP),0.),mix(130.,9.,roughnessFactor));
     vec3 direct=q==0?vec3(1.,.86,.72):vec3(.83,.93,1.);
     float d=clamp(.028/(.009+dot(toBar,toBar)),0.,2.);
     outgoingLight+=direct*d*max(0.,dot(l,nP))*(.88*diffuseColor.rgb+spec*(.1+.55*metalnessFactor));
    }
    #include <opaque_fragment>`)
  }
 })
}
export function printerUnit(model,macro=false){
 const root=new T.Group()
 root.position.set(21.06,1.103,-16.563)
 root.name='Print workshop • CoreXY'
 const setActive=cabinet(model),progress=chamber(root)
 const {slider,head,update}=hotend(root)
 const bed=platen(root),print=spiral(bed,macro),reel=spool(root)
 // Filament occupies the open bore and flattens into the last winding.
 const melt=new T.Mesh(new T.CylinderGeometry(.00022,.00029,.00079,20),
  new T.MeshStandardMaterial({color:0xd45f1d,roughness:.21}))
 melt.position.y=.03021
 head.add(melt)
 if(!macro)illuminate(root)
 const target=new T.Vector3()
 // The fixed-height nozzle is at Y=.030. Lift clearance before leaving
 // the part, so the travel move cannot drag the tip through the rim.
 function pose(turn,t,lift=0,park=0){
  path(turn,target)
  melt.visible=lift<.00015
  bed.position.y=.030-top(turn)-lift
  slider.position.x=T.MathUtils.lerp(target.x,.088,park)
  head.position.z=T.MathUtils.lerp(target.z,-.099,park)
  reel.rotation.z=winding(turn)
  progress(turn)
  print.deposit(turn)
  update(t)
 }
 const center=new T.Vector3(21.06,1.155,-16.563)
 const bound=new T.Sphere(center,.54)
 function live(t,frustum,camera){
  root.visible=frustum.intersectsSphere(bound)
  if(!root.visible)return
  const near=camera.position.distanceToSquared(center)<36
  if(!near)return
  // A physical pass takes several seconds. Never reverse or instantly
  // un-print the vessel when a visitor leaves the tab open.
  const turns=301.864+t/4.6
  if(turns<layers)pose(turns,t)
  else{
   const sec=(turns-layers)*4.6
   pose(layers,t,.004*T.MathUtils.smoothstep(sec,0,.28)+.018*T.MathUtils.smoothstep(sec,.7,2.2),
    T.MathUtils.smoothstep(sec,.32,1))
  }
 }
 pose(301.864,0)
 return {root,setActive,pose,live,bed,slider,head,reel}
}
