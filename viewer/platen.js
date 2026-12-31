import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Coated spring steel. Screen printing and powder share a plane so a grazing
// nozzle can always use the local origin as its exact contact point.
function coating(){
  if(typeof document==='undefined') return new T.MeshStandardMaterial({color:0xa3824f,roughness:.45,metalness:.48})
  const n=256, tile=document.createElement('canvas'), face=document.createElement('canvas')
  tile.width=tile.height=n
  face.width=face.height=n*4
  const brush=tile.getContext('2d'), ink=face.getContext('2d'), pixels=brush.createImageData(n,n)
  const normal=new Uint8Array(n*n*4), heights=new Float32Array(n*n)
  let seed=87623
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let k=0;k<heights.length;k++) heights[k]=rand()+rand()-1
  const h=(x,y)=>heights[(x&255)+n*(y&255)]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(x+n*y), d=34*h(x,y)+7*(h(x-1,y)+h(x,y-1))+2.8*Math.sin(2*Math.PI*(3*x+y)/n)
    pixels.data[i]=147+d; pixels.data[i+1]=113+d*.89; pixels.data[i+2]=63+d*.72; pixels.data[i+3]=255
    normal[i]=128+39*(h(x-1,y)-h(x+1,y))
    normal[i+1]=128+39*(h(x,y+1)-h(x,y-1))
    normal[i+2]=250; normal[i+3]=255
  }
  brush.putImageData(pixels,0,0)
  ink.fillStyle=ink.createPattern(tile,'repeat')
  ink.fillRect(0,0,face.width,face.height)
  ink.translate(face.width/2,face.height/2)
  ink.scale(face.width/248,face.height/248)
  ink.strokeStyle=ink.fillStyle='rgba(255,241,199,.85)'
  ink.lineWidth=.31
  function line(...p){
    ink.beginPath(); ink.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2) ink.lineTo(p[i],p[i+1])
    ink.stroke()
  }
  for(let s of [-1,1]){
    for(let i=-110;i<=110;i+=5) line(s*120,i,s*(i%20?118.6:117),i)
    for(let t of [-1,1]) line(106*s,115*t,115*s,115*t,115*s,106*t)
    for(let i=-100;i<=100;i+=20) line(i,-120,i,-118)
    line(75*s,-120,78*s,-116,72*s,-116,75*s,-120)
  }
  ink.textAlign='left'; ink.font='bold 3.5px sans-serif'
  ink.fillText('TEXTURED PEI',-107,119.5)
  ink.font='2.8px monospace'; ink.fillText('248 × 248 mm',-77,119.5)
  ink.textAlign='right'; ink.fillText('HOT SURFACE',107,119.5)
  line(78,121,82,114,86,121,78,121)
  for(let i=-1;i<=1;i++)line(82+i,119.7,82.3+i,119,81.9+i,118.4,82+i,117.7)
  for(let i=-45;i<=65;i+=5) line(i,120,i,i%20?119:117)
  const map=new T.CanvasTexture(face), normals=new T.DataTexture(normal,n,n)
  map.colorSpace=T.SRGBColorSpace; map.anisotropy=4
  normals.wrapS=normals.wrapT=T.RepeatWrapping; normals.repeat.set(4,4)
  normals.flipY=true; normals.generateMipmaps=true
  normals.minFilter=T.LinearMipmapLinearFilter; normals.magFilter=T.LinearFilter; normals.needsUpdate=true
  return new T.MeshStandardMaterial({name:'Sintered bronze PEI',map,normalMap:normals,normalScale:new T.Vector2(.65,.65),metalness:.46,roughness:.43})
}

const upwards=new T.Matrix4().set(0,1,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,1)
function outline(depth,width,r,bore=false){
  const x=depth/2,z=width/2, s=new T.Shape()
  s.moveTo(-z+r,-x); s.lineTo(z-r,-x); s.quadraticCurveTo(z,-x,z,-x+r)
  s.lineTo(z,x-r); s.quadraticCurveTo(z,x,z-r,x)
  s.lineTo(-z+r,x); s.quadraticCurveTo(-z,x,-z,x-r)
  s.lineTo(-z,-x+r); s.quadraticCurveTo(-z,-x,-z+r,-x)
  if(bore) for(const side of [-1,1]){
    const hole=new T.Path()
    // 12-sided bore contracts at the inner bevel. Allow for its apothem
    // and the largest (1.2 mm) bevel to clear a 5 mm radius lead screw.
    hole.absarc(144*side,-128,(5.25+1.2)/Math.cos(Math.PI/12),0,Math.PI*2,true); s.holes.push(hole)
  }
  return s
}

export function platen(root){
  const bed=new T.Group()
  bed.name='Removable print deck'
  root.add(bed)
  // Fabricate in mm, bake to metres once, leave parent scale at unity.
  function add(g,m,name){
    const o=new T.Mesh(g.scale(.001,.001,.001),m)
    o.name=name; o.castShadow=o.receiveShadow=true; bed.add(o)
  }
  const top=outline(248,248,4), sheet=new T.ShapeGeometry(top,6)
  const uv=sheet.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+uv.getX(i)/248,.5+uv.getY(i)/248)
  add(sheet.applyMatrix4(upwards),coating(),'Powder-coated build surface')
  const cast=[], alloy=[]
  const graphite=0x242527, rubber=0x111216, nickel=0xb6b5af, brass=0xb88d50
  function part(batch,g,color,x=0,y=0,z=0){
    if(g.index) g=g.toNonIndexed()
    g.deleteAttribute('uv')
    const c=new T.Color(color), values=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<values.length;i+=3)c.toArray(values,i)
    g.setAttribute('color',new T.BufferAttribute(values,3))
    batch.push(g.translate(x,y,z))
  }
  function box(batch,color,x,y,z,dx,dy,dz,r=0){
    part(batch,r?new RoundedBoxGeometry(dx,dy,dz,1,r):new T.BoxGeometry(dx,dy,dz),color,x,y,z)
  }
  function slab(batch,color,shape,y,h,b,openTop=false){
    const g=new T.ExtrudeGeometry(shape,{depth:h-2*b,curveSegments:6,bevelEnabled:!!b,bevelSegments:1,bevelSize:b,bevelThickness:b})
    // Omit the upper skin under the printed finish. Even a small offset
    // z-fights in wide room shots with a distant camera.
    if(openTop){
      const keep=[]
      for(let i=0;i<g.attributes.normal.count;i+=3)if(g.attributes.normal.getZ(i)<.99)keep.push(i,i+1,i+2)
      g.setIndex(keep)
    }
    part(batch,g.applyMatrix4(upwards),color,0,y-h+b,0)
  }
  function disk(batch,color,x,y,z,r,h,n=20){
    part(batch,new T.CylinderGeometry(r,r,h,n),color,x,y,z)
  }
  function ring(x,z,profile,color){
    part(alloy,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),24),color,x,0,z)
  }
  function socket(x,y,z){
    disk(alloy,nickel,x,y+.36,z,2.35,.72,16)
    disk(cast,rubber,x,y+.74,z,1.17,.07,6)
  }
  slab(alloy,0xccab75,top,0,.775,0,true)
  slab(cast,rubber,outline(248,248,4),-.775,1.75,.18,true)
  slab(alloy,0x747579,outline(253,253,5),-2.525,3.7,.36)
  slab(cast,graphite,outline(254,254,5),-6.225,5.5,.65)
  // In the top travel position the two fixed side guides pass 9 mm
  // below the print plane. Keep the entire outer carriage below that.
  slab(cast,0x323438,outline(304,316,11,true),-19,5,.5)
  slab(cast,graphite,outline(301,313,11,true),-24,24,1.2)
  slab(cast,0x17181a,outline(303,315,11,true),-48,5,.6)
  for(const s of [-1,1]){
    const z=s*144
    ring(-128,z,[[10,-55],[12,-54],[12,-53],[5.65,-53],[5.65,-19],[12,-19],[12,-17.5],[11,-17],[8,-17],[8,-16],[7.5,-15.5],[5.25,-15.5],[5.25,-55],[10,-55]],brass)
    for(const dx of [-9,9]) socket(-128+dx,-17,z)
    // Finger tabs integral with the spring sheet, locating stops at the rear.
    box(alloy,0xba955d,-130,-.57,s*75,15,.93,34,.46)
    for(let j=0;j<3;j++)box(alloy,0x82643f,-130-2.3*j,-.09,s*75,.64,.09,24)
    box(cast,rubber,128.5,-4.6,s*75,9,8.4,30,1.3)
    for(const dz of [-10,10])socket(128.5,-1.25,s*75+dz)
    for(let i=0;i<10;i++) box(cast,rubber,-150.75,-36,s*(35+i*8),.56,11,3,.28)
    for(const side of [-1,1]){
      const x=side*108,w=s*107
      disk(alloy,nickel,x,-15.3,w,2.9,8)
      const spiral=[]
      for(let j=0;j<=48;j++)spiral.push(new T.Vector3(5*Math.cos(j*Math.PI/8),-11.85-j*.15,5*Math.sin(j*Math.PI/8)))
      part(alloy,new T.TubeGeometry(new T.CatmullRomCurve3(spiral),48,.83,6),brass,x,0,w)
      disk(alloy,nickel,x,-54,w,7.8,2)
      disk(cast,0x303033,x,-58,w,14,6,32)
      for(let j=0;j<24;j++){
        const a=j*Math.PI/12
        part(cast,new T.BoxGeometry(1.7,5.8,2).rotateY(a),rubber,x+14*Math.cos(a),-58,w-14*Math.sin(a))
      }
      disk(alloy,brass,x,-61.6,w,4,1.4,6)
      disk(cast,rubber,x,-62.4,w,1.8,.4,6)
      socket(side*142,-19,s*112)
      socket(side*94,-19,s*142)
    }
  }
  for(const [batch,name,metalness,roughness] of [[cast,'Graphite heater carriage',.26,.47],[alloy,'Spring steel and bronze bearings',.75,.29]]){
    add(mergeGeometries(batch),new T.MeshStandardMaterial({name,vertexColors:true,metalness,roughness}),name)
  }
  return bed
}
