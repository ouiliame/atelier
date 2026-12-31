import * as T from 'three'
import {snackStand,pantry} from './snacks.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Furnishings follow the local metre coordinates of the corresponding Blender
// modules in src/. Bake into a few vertex-coloured meshes for each room.
const {PI,cos,sin}=Math, tau=2*PI
const V=(...p)=>new T.Vector3(...p)
const chalk=0xf1e6d2, ink=0x282728, clay=0x9b4b2f, gold=0xb98b52, silver=0xc8c9c8
const finishes={
  display:[.25,0], lights:[.34,0], glaze:[.23,.07], metal:[.26,.87], paper:[.71,0], cloth:[.93,0], satin:[.39,.16],
}
export function tools(anchor) {
  let base=new T.Matrix4().makeRotationX(-PI/2)
  const bins=new Map(), zero=[0,0,0]
  function at(p,yaw,draw) {
    const old=base
    base=old.clone().multiply(new T.Matrix4().makeRotationZ(yaw).setPosition(...p))
    draw()
    base=old
  }
  function add(g,c,m='satin',p=zero,rot=zero) {
    g.deleteAttribute('uv')
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)).setPosition(...p))
    g.applyMatrix4(base)
    if(!g.attributes.color){
      const color=new T.Color(c)
      const a=new Float32Array(g.attributes.position.count*3)
      for(let i=0;i<a.length;i+=3)color.toArray(a,i)
      g.setAttribute('color',new T.BufferAttribute(a,3))
    }
    if(!bins.has(m))bins.set(m,[])
    bins.get(m).push(g)
  }
  function box(p,size,c,m,r=0,rot=zero) {
    const g=r?new RoundedBoxGeometry(...size,1,r):new T.BoxGeometry(...size)
    add(g,c,m,p,rot)
  }
  function lathe(p,rz,c,m='glaze',n=24) {
    const g=new T.LatheGeometry(rz.map(v=>new T.Vector2(...v)),n)
    add(g.rotateX(PI/2),c,m,p)
  }
  function cylinder(p,r,h,c,m,n=16,rot=zero){
    add(new T.CylinderGeometry(r,r,h,n).rotateX(PI/2),c,m,p,rot)
  }
  function ball(p,r,c,m,rot=zero,n=14) {
    add(new T.SphereGeometry(1,n,Math.ceil(n*.64)).scale(...r),c,m,p,rot)
  }
  function cord(pts,r,c,m,n=0,loop=false) {
    const curve=new T.CatmullRomCurve3(pts.map(p=>V(...p)),loop)
    add(new T.TubeGeometry(curve,n||pts.length*3,r,6,loop),c,m)
  }
  function band(p,r,h,c,m) {
    add(new T.TorusGeometry(r,h,5,24),c,m,p)
  }
  function flush(){
    for(const [finish,list] of bins){
      const [roughness,metalness]=finishes[finish]
      const mat=finish==='display'
        ? new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
        : new T.MeshStandardMaterial({roughness,metalness,vertexColors:true,side:T.DoubleSide})
      if(finish==='lights'){
        mat.emissive.setRGB(.28,.38,.49)
        mat.emissiveIntensity=1.4
        mat.toneMapped=false
      }
      mat.name='Atelier '+finish
      const mesh=new T.Mesh(mergeGeometries(list,false),mat)
      mesh.name=anchor.name+' • Details • '+finish
      mesh.receiveShadow=mesh.castShadow=true
      anchor.add(mesh)
      list.forEach(g=>g.dispose())
    }
  }
  return {at,add,box,lathe,cylinder,ball,cord,band,flush}
}

function readingGlasses({cord,ball}) {
  const frame=0x846342
  for(const s of [-1,1]){
    const rim=Array.from({length:16},(_,i)=>{
      const a=i*tau/16
      return [s*(.034+.028*cos(a)),.020*sin(a),.007+.004*cos(a)]
    })
    cord(rim,.00156,frame,'metal',24,true)
    cord([[s*.061,.004,.011],[s*.062,.016,.018],[s*.035,.04,.015],[-s*.014,.054,.01],[-s*.045,.051,.008]],.0014,frame,'metal')
    ball([s*.062,0,.012],[.003,.003,.003],ink,'glaze',undefined,8)
  }
  cord([[-.007,.002,.004],[0,.008,.006],[.007,.002,.004]],.0014,frame,'metal')
}

function vessel({lathe,band},c) {
  lathe([0,0,0],[[0,0],[.034,0],[.039,.003],[.041,.012],[.046,.019],[.056,.044],
    [.057,.06],[.058,.062],[.057,.065],[.054,.064],[.052,.044],[.043,.022],[.035,.012],[0,.01]],c)
  band([0,0,.061],.057,.0018,0xcba361,'metal')
  band([0,0,.003],.037,.0025,0xa46d48,'paper')
}

function coffee({lathe,band,cord,cylinder},color) {
  lathe([0,0,0],[[0,0],[.027,0],[.032,.002],[.033,.008],[.037,.023],[.037,.063],[.038,.078],
    [.0375,.081],[.034,.081],[.034,.074],[.032,.018],[.027,.009],[0,.009]],color)
  band([0,0,.004],.031,.002,0xc19f73,'paper')
  cord([[.034,0,.064],[.055,0,.065],[.065,0,.05],[.06,0,.031],[.035,0,.019]],.005,color,'glaze')
  cylinder([0,0,.063],.034,.0015,0x311911,'glaze',24)
  band([0,0,.0635],.0322,.0014,0xa46537,'glaze')
}

function islandDetail(Tk) {
  const {lathe,band,cord,cylinder,at,ball,box}=Tk
  // The screen-left edge of the bar faces the carpet. A kraft caddy,
  // folded paper handles and a pair of amber dispensers sit by the orchids.
  at([-.271,-.142,0],.084,()=>{
    const kraft=0xc29b6a
    box([0,0,.057],[.187,.141,.114],kraft,'paper',.003)
    for(const s of [-1,1]){
      box([s*.093,0,.086],[.004,.137,.081],0xcbad83,'paper',.001)
      box([0,s*.07,.115],[.186,.003,.025],0xc7a678,'paper',.001)
      const a=s*.046
      // Two folded paper handles rise above a rectangular slot.
      cord([[-.048,a,.114],[-.041,a,.171],[0,a,.184],[.043,a,.171],[.048,a,.114]],.004,kraft,'paper')
      cylinder([s*.045,.002,.117],.038,.026,0xf3e1c1,'paper')
      cylinder([s*.045,.002,.133],.039,.01,ink,'satin')
      cylinder([s*.045,.002,.14],.034,.006,0x43413c,'satin')
    }
    box([0,-.073,.061],[.064,.001,.037],0xe4c49d,'paper')
    cylinder([0,-.074,.061],.012,.002,0x305a50,'paper',20,[PI/2,0,0])
  })
  for(const [x,y,h,dir] of [[-.247,.359,.152,.33],[-.12,.348,.133,-.51]]){
    at([x,y,0],dir,()=>{
      lathe([0,0,0],[[0,0],[.029,0],[.034,.003],[.035,.01],[.035,h-.041],[.031,h-.028],[.017,h-.019],[.015,h],[0,h]],0x672d0c)
      cylinder([0,0,h*.416],.0353,h*.441,0xe9d1a7,'paper',24)
      band([0,0,h*.538],.0354,.0015,0xb48144,'metal')
      cylinder([0,0,h-.003],.019,.02,ink,'satin')
      cylinder([0,0,h+.019],.006,.026,silver,'metal')
      box([0,-.014,h+.032],[.019,.057,.009],ink,'satin',.003)
    })
  }
  // Extend the bowl's three oranges into a loose, asymmetrical pile.
  at([.085,.834,.096],0,()=>{
    for(const [x,y,z,r,c] of [
      [.054,.064,.008,.036,0xb45a20],[.053,-.067,.008,.039,0xcc541d],
      [-.079,-.002,.013,.039,0xd79e2f],[.006,.003,.061,.042,0xb4351d],
      [-.059,.053,.062,.037,0xe48a18],[-.056,-.053,.059,.038,0xb64221]]){
      ball([x,y,z],[r,r*.99,r*.945],c,'satin')
      ball([x+.004,y-.005,z+r*.935],[.006,.006,.002],0x664219,'paper',undefined,7)
    }
  })
  at([.359,.683,0],-.31,()=>readingGlasses(Tk))
  // Keep the A-frame card and add its printed border and three-arch insignia.
  at([.237,1.296,.113],PI/2,()=>{
    const print=(x,h)=>[x,-.0034+h*.097,h]
    for(const s of [-1,1]){
      box(print(s*.056,0),[.001,.0006,.17],gold,'paper',0,[-.097,0,0])
      box(print(0,s*.085),[.111,.0006,.001],gold,'paper')
    }
    for(const i of [-1,0,1])cord([[-.009,.01],[-.009,.036],[0,.044],[.009,.036],[.009,.01]]
      .map(([x,h])=>print(x+i*.02,h)),.0011,clay,'paper')
    for(const [i,width] of [.04,.077,.071,.053].entries()){
      box(print(0,-.013-i*.008),[width,.001,.0014],0x624132,'paper')
    }
  })
  // Slender steel pulls and aluminium kick reveals along the aisle.
  for(let i=0;i<4;i++) {
    const y=(i-1.5)*.79
    for(const dy of [-.198,.198]){
      const a=y+dy
      cord([[-.544,a-.084,-.093],[-.579,a-.084,-.093],[-.579,a+.084,-.093],[-.544,a+.084,-.093]],.0047,silver,'metal',12)
    }
  }
  // Split an otherwise featureless white end panel along its joinery.
  for(const s of [-1,1]){
    box([-.361,s*1.6351,-.485],[.0021,.001,.915],0xa59f94,'paper')
    box([.007,s*1.6351,-.938],[1.079,.001,.002],0xc1b7a9,'paper')
  }
}

function kitchen(Tk) {
  const {at,box,lathe,cylinder,cord,band,ball}=Tk
  serviceDetails(Tk)
  at([2.82,1.93,.958],0,()=>islandDetail(Tk))
  // Upper shelf. Low, thick-walled pitchers, stacked bowls and covered jars.
  at([.93,5.35,2.102],0,()=>{
    at([-.699,-.003,0],-.45,()=>{
      const glaze=0x324d4e
      lathe([0,0,0],[[0,0],[.052,0],[.064,.007],[.074,.056],[.055,.101],[.048,.158],
        [.048,.186],[.061,.216],[.058,.219],[.054,.216],[.044,.189],[.044,.157],[.05,.104],[.062,.045],[0,.012]],glaze)
      cord([[.051,0,.172],[.085,0,.166],[.106,0,.12],[.094,0,.062],[.065,0,.045]],.009,glaze,'glaze')
      band([0,0,.013],.065,.003,0xba946a,'paper')
    })
    for(let i=0;i<4;i++) at([-.107,-.014,.022*i],0,()=>vessel(Tk,i%2?0x1f363d:0x627c7d))
    for(const [x,h] of [[.06,.186],[.198,.132]]){
      lathe([x,0,0],[[0,0],[.047,0],[.052,.005],[.053,h-.02],[.05,h-.013],[.045,h-.01],[.044,h],[0,h]],0xc09e7a)
      cylinder([x,0,h+.002],.049,.015,0x46352c,'satin')
      ball([x,0,h+.015],[.014,.014,.011],0x69482e,'satin')
    }
  })
  // Beside the microwave, hand-thrown cups and a smooth pouring kettle.
  at([.766,5.153,.915],-.26,()=>{
    const teal=0x20383e
    lathe([0,0,0],[[0,0],[.078,0],[.087,.008],[.085,.036],[.078,.096],
      [.061,.159],[.057,.164],[0,.164]],teal)
    cylinder([0,0,.166],.056,.009,0x182329,'satin')
    ball([0,0,.18],[.019,.019,.012],gold,'metal')
    cord([[-.077,0,.038],[-.11,0,.06],[-.127,0,.154],[-.158,0,.19]],.009,silver,'metal')
    cord([[.051,0,.141],[.11,0,.144],[.131,0,.091],[.118,0,.055],[.079,0,.034]],.012,teal,'satin')
  })
  at([.923,4.971,.915],-.63,()=>coffee(Tk,0xb5754f))
  at([1.686,5.152,.915],.28,()=>coffee(Tk,0xa7c6bf))
  at([.48,1.743,.915],.17,()=>coffee(Tk,0x426264))
  // Equipment doors are inset in dark reveals with a separate compressor
  // valance, tiny temperature gauges, seam strips and a pair of strike plates.
  for(const [x,w,y] of [[2.854,1.381,4.681],[3.968,.759,4.74]]){
    box([x,y-.004,2.051],[w-.021,.012,.021],0x454343,'metal',.003)
    box([x,y-.009,2.065],[w-.018,.024,.011],silver,'metal',.002)
    box([x-w*.335,y-.01,2.094],[.143,.017,.038],0x252727,'satin',.003)
    for(let i=0;i<4;i++)box([x-w*.335-.046+.028*i,y-.02,2.094],[.017,.003,.013],i===0?gold:silver,'metal')
    const gx=x+w*.382
    cylinder([gx,y-.013,2.009],.029,.017,ink,'satin',20,[PI/2,0,0])
    cylinder([gx,y-.023,2.009],.023,.006,chalk,'glaze',20,[PI/2,0,0])
    box([gx+.004,y-.027,2.012],[.025,.003,.0024],clay,'satin',0,[0,-.5,0])
  }
  for(const s of [-1,1]){
    for(const h of [.494,1.847])box([2.854+s*.677,4.675,h],[.031,.043,.116],silver,'metal',.005)
    box([3.968+s*.338,4.724,1.125],[.009,.012,1.66],silver,'metal')
  }
  for(let j=0;j<5;j++)for(let i=0;i<5;i++){
    const x=3.968+(i-2)*.119,y=4.911,h=.307+.31*j
    cylinder([x,y,h+.08],.0423,.045,(i+j)%3?0xe8dfce:0x324c59,'paper',12)
    cylinder([x,y,h+.022],.0423,.005,silver,'metal',12)
  }
  for(const [x,z] of [[.562,1.127],[1.854,1.157]]){
    box([x,5.474,z],[.088,.019,.13],0xe3dfd0,'satin',.003)
    for(const d of [-.026,.026])for(const s of [-.009,.009])
      box([x+s,5.463,z+d],[.004,.003,.015],ink,'paper')
  }
  // A wall-mounted steel bar shades the open shelves and links the
  // suspended task lights seen in the coffee bar reference.
  box([2.229,4.633,3.293],[4.28,.043,.055],ink,'satin',.004)
  for(const x of [.164,2.154,4.261]){
    box([x,5.062,3.293],[.035,.844,.038],ink,'satin',.003)
    box([x,5.475,3.293],[.105,.018,.109],0x464543,'satin',.003)
  }
  for(const x of [.581,1.536,3.198,4.076]){
    cylinder([x,4.633,3.185],.03,.168,ink,'satin')
    lathe([x,4.633,3.02],[[.069,0],[.07,.006],[.042,.069],[.028,.088],[0,.088]],0xd9d1c2,'satin')
    cylinder([x,4.633,3.022],.06,.008,0xffdf96,'display')
  }
}


function book({box},w,d,h,color){
  box([.001,0,h*.5],[w-.005,d-.005,h-.005],0xe4dbc6,'paper')
  for(const z of [.0016,h-.0016])box([0,0,z],[w,d,.0032],color,'paper',.001)
  box([-.5*w,0,h*.5],[.005,d,h],color,'paper',.002)
  for(const s of [-1,1])box([-.5*w,s*d*.43,h*.5],[.006,.004,h+.0005],gold,'metal')
  box([w*.31,-d*.47,h*.41],[.009,.06,.0015],0xb2753c,'paper')
}
function throwBlanket({add,cord}){
  // A ribbed throw folded over the back and down one side of the sofa.
  const contour=new T.CatmullRomCurve3([
    [.523,.649],[.514,.813],[.46,.888],[.376,.935],[.298,.927],[.226,.875],
    [.172,.799],[.129,.693],[.1,.587],[.071,.522],[0,.491],[-.114,.489]
  ].map(([y,z])=>V(0,y,z)))
  function point(u,v){
    const p=contour.getPointAt(v),d=contour.getTangentAt(v)
    const fold=.012*sin(21*u+6*v)+.006*cos(u*42-v*9)
    const rib=.004*(1+cos(16*tau*u+sin(17*v)*.6))
    const x=.288+(u-.5)*.533+.05*sin(v*4.72)
    const lift=.008+fold+rib-.037*Math.pow(2*u-1,2)*sin(PI*v)**2
    return [x,p.y+lift*d.z+.016*sin(u*9)*v,p.z-lift*d.y-.063*Math.pow(v,8)*(u-.5)]
  }
  const vertices=[],indices=[],colors=[],w=64,h=38
  const red=new T.Color(0xaf1e27)
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
    const k=vertices.length/3
    const u=i/w,v=j/h
    vertices.push(...point(u,v))
    colors.push(...red.clone().multiplyScalar(.89+.11*cos(16*tau*u+.6*sin(17*v))).toArray())
    if(i&&j)indices.push(k-w-2,k-w-1,k,k-w-2,k,k-1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices);g.computeVertexNormals()
  add(g,0,'cloth')
  for(const s of [0,1]){
    cord(Array.from({length:21},(_,i)=>point(i/20,s)),.006,0x91212a,'cloth')
    cord(Array.from({length:29},(_,i)=>point(s,i/28)),.007,0x9e1924,'cloth')
  }
  for(let i=0;i<18;i++){
    const [x,y,z]=point((i+.5)/18,0)
    cord([[x,y,z],[x+.003,y+.003,z-.026],[x+.003*sin(i),y,z-.056-.007*sin(i)]],.003,0xb3333d,'cloth',4)
  }
}
function salon(tk){
  const {at,box,cylinder,cord}=tk
  at([2.97,5.65,.001],-.03,()=>throwBlanket(tk))
  at([2.99,3.49,.4175],0,()=>{
    at([.17,-.084,0],.13,()=>book(tk,.239,.304,.027,0x25423d))
    at([.177,-.057,.028],-.045,()=>{
      book(tk,.208,.239,.019,0xb76736)
      for(let i=0;i<4;i++)box([-.017+i*.02,.039,.0196],[.009,.102-.014*i,.0008],0xf2ce96,'paper')
    })
    at([-.244,.161,0],0,()=>{
      cylinder([0,0,.003],.059,.006,0x95643e,'paper',24)
      at([0,0,.006],1.8,()=>coffee(tk,0xf2eadb))
    })
  })
  at([4.738,1.974,.549],-.21,()=>readingGlasses(tk))
  // The dark brass lanterns have bent metal tracery and a wax core.
  for(const [x,y] of [[7.27,2.699],[7.27,4.714],[10.1,3.43]]){
    at([x,y,.79],0,()=>{
      for(const s of [-1,1]){
        cord([[-.05,.052*s,.002],[0,.052*s,.104],[.05,.052*s,.002]],.0023,0x6e5136,'metal')
        cord([[.052*s,-.05,.003],[.052*s,0,.105],[.052*s,.05,.003]],.0023,0x6e5136,'metal')
      }
    })
  }
}
function workstation(tk){
  const {at,box,cord,lathe,cylinder}=tk
  at([1.46,-.327,.74],.034,()=>{
    box([0,0,.005],[.215,.28,.01],0x593727,'paper',.003)
    box([.002,0,.012],[.209,.274,.006],0xede5d2,'paper')
    for(let i=0;i<17;i++){
      const a=(i-8)*.015
      cord([[-.092,a,.014],[-.10,a,.022],[-.111,a,.018],[-.113,a,.003],[-.098,a,.002]],.0012,0x242326,'metal',8)
      box([.008,a,.0154],[.161,.00065,.0004],0xc5b59b,'paper')
    }
    at([.032,0,.016],-.36,()=>{
      cylinder([0,0,.005],.0042,.156,0xa94532,'satin',8,[PI/2,0,0])
      cylinder([0,.069,.005],.0045,.01,silver,'metal',8,[PI/2,0,0])
      cord([[0,-.078,.005],[0,-.084,.005],[0,-.088,.005]],.002,ink,'satin',3)
    })
  })
  at([1.413,.081,.74],-.14,()=>{
    const blue=0x344d56
    lathe([0,0,0],[[0,0],[.038,0],[.042,.005],[.043,.015],[.043,.181],[.041,.193],[.027,.211],[.026,.228],[0,.228]],blue,'satin')
    cylinder([0,0,.226],.029,.015,silver,'metal',24)
    cylinder([0,0,.241],.03,.021,ink,'satin',24)
    cord([[-.022,0,.246],[-.016,0,.265],[.019,0,.267],[.03,0,.244]],.004,ink,'satin')
  })
  cord([[1.398,.047,.687],[1.726,.139,.561],[1.768,.218,.162],[1.821,.261,.045],[1.911,.312,.014],
    [2.108,.658,.007],[2.371,1.311,.01],[2.2,2.154,.011],[1.874,2.612,.008],[1.553,2.945,.012],[1.46,3.041,.054]],
    .009,0x282626,'satin',36)
}

export function decor(model) {
  // Keep the additions inside each existing module, including in cutaway mode.
  const modules = new Map([['Kitchen',kitchen],['Salon',salon],['Bench 04',workstation]])
  const anchors=[]
  model.traverse(o=>{
    const name=o.userData.name||o.name.replaceAll('_',' ')
    if(modules.has(name))anchors.push([o,modules.get(name)])
  })
  for(const [anchor,draw] of anchors){
    if(draw===kitchen){
      // The walkthrough shows the later pantry setup. Replace the simplified baked
      // geometry only when the detailed stand is ready to take its place.
      const rack=snackStand()
      rack.position.set(pantry.x,pantry.surface,-pantry.y)
      rack.rotation.y=PI/2
      serviceLayout(anchor,rack)
      anchor.add(rack)
    }
    const kit=tools(anchor)
    draw(kit)
    kit.flush()
  }
}


// The walkthrough shows a six-place, folded walnut bar and a built-in
// microwave. Filter only those previous fittings inside the kitchen module,
// whose source glTF batches objects by material rather than by furniture.
function serviceLayout(anchor,rack){
  for(const o of anchor.children){
    if(!o.isMesh)continue
    const name=o.material.name
    if(name==='steel'||name==='stone'){
      const m=o.material=o.material.clone()
      if(name==='steel'){
        m.color.setHex(0xb7bdc0);m.roughness=.184;m.metalness=.94
      }else{
        m.color.setHex(0x100f11);m.roughness=.089;m.metalness=.075
      }
    }
    const packets=['Amber','Tomato','Tea tin','Leaf green','Mint PLA','black'].includes(name)
    const oldCard=['paper','oak'].includes(name)
    if(!packets&&!oldCard&&!['Portland','onyx','steel','Indicator','stone','rubber','chrome'].includes(name))continue
    const g=o.geometry, p=g.attributes.position, ii=g.index
    const keep=[]
    for(let i=0;i<(ii?ii.count:p.count);i+=3){
      const a=ii?ii.getX(i):i,b=ii?ii.getX(i+1):i+1,c=ii?ii.getX(i+2):i+2
      const x=(p.getX(a)+p.getX(b)+p.getX(c))/3
      const y=-(p.getZ(a)+p.getZ(b)+p.getZ(c))/3
      const z=(p.getY(a)+p.getY(b)+p.getY(c))/3
      if(rack&&packets&&x>.082&&x<.54&&y>3.958&&y<4.716&&z>.914&&z<1.208)continue
      if(rack&&oldCard&&x>.12&&x<.25&&y>4.662&&y<4.879&&z>.914&&z<1.20)continue
      if(x>3.25&&y>.53&&y<3.34&&z<.875)continue
      if(x>1.012&&x<1.53&&y>4.98&&y<5.43&&z>.917&&z<1.222)continue
      if(x>.718&&x<1.445&&y>4.846&&y<4.94&&z<.88&&name==='steel')continue
      keep.push(a,b,c)
    }
    if(keep.length!==(ii?ii.count:p.count))g.setIndex(keep)
  }
}
function barSeat({add,box,cord,cylinder},i){
  const walnut=[0x5d3624,0x4f2d20,0x643823][i%3],frame=0x393437
  // Sloped angular wings, with a slight V fold through the back.
  const row=[
    [-.13,-.215,.658],[.129,-.242,.669],[.206,-.178,.668],[.204,0,.652],
    [.206,.178,.668],[.129,.242,.669],[-.13,.215,.658]
  ],top=[
    [-.13,-.215,.683],[.19,-.253,.793],[.253,-.143,.94],[.245,0,.941],
    [.253,.143,.94],[.19,.253,.793],[-.13,.215,.683]
  ]
  for(let j=0;j<6;j++){
    const a=row[j],b=row[j+1],c=top[j+1],d=top[j]
    const inside=([x,y,z])=>[x-.009,y*.955,z]
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute([a,b,c,d,...[a,b,c,d].map(inside)].flat(),3))
    geo.setIndex([0,1,2,2,3,0,4,7,6,6,5,4,2,6,7,7,3,2,0,4,5,5,1,0])
    const flat=geo.toNonIndexed()
    flat.computeVertexNormals()
    const shade=new T.Color(walnut).multiplyScalar([.95,.73,.89,1.14,.81,.93][j])
    add(flat,shade,'satin')
  }
  cord([[.201,0,.654],[.235,0,.833],[.246,0,.94]],.0013,0x382217,'paper',5)
  box([-.013,0,.655],[.425,.439,.038],walnut,'satin',.017)
  box([0,0,.624],[.302,.341,.023],frame,'metal',.008)
  for(const a of [-1,1]){
    for(const b of [-1,1]){
      cord([[.185*a,.171*b,.01],[.161*a,.145*b,.578],[.135*a,.145*b,.628]],.0095,frame,'metal',7)
      cylinder([.185*a,.171*b,.009],.012,.018,ink,'satin',10)
    }
  }
  cord([[-.184,-.135,.211],[-.179,-.165,.211],[.151,-.165,.211],[.179,-.142,.211],
    [.179,.146,.211],[.151,.165,.211],[-.161,.165,.211],[-.184,.146,.211]],.009,frame,'metal',16,true)
}
function serviceDetails(kit){
  const {at,box,cord,cylinder,lathe,band}=kit
  for(let i=0;i<6;i++)at([3.549+.013*sin(i*5),1.93+(i-2.5)*.514,0],.046*sin(i*7),()=>barSeat(kit,i))
  for(const [y,base] of [[1.36,2.97],[3.82,1.983]]){
    box([.106,y,(base+4.43)/2],[.026,2.129,4.43-base],0x1d1b1c,'cloth',.003)
    box([.112,y,base],[.056,2.114,.044],0x191819,'satin',.004)
    cylinder([.116,y,4.39],.049,2.133,0x272629,'satin',18,[PI/2,0,0])
    const b=y-.989
    cord([[.128,b,3.93],[.128,b,3.61],[.128,b,2.529],[.128,b+.014,2.49],[.128,b+.024,2.53],
      [.128,b+.024,3.71],[.128,b+.024,3.93]],.0025,0x665d54,'metal')
  }
  // Built-in microwave: deep reveal, satin trim, glass panel and keypad.
  at([1.08,4.917,.672],0,()=>{
    box([0,-.005,0],[.713,.019,.395],chalk,'paper',.005)
    box([0,-.019,.009],[.65,.019,.355],0x191818,'satin',.004)
    box([0,-.028,.007],[.582,.043,.312],silver,'metal',.008)
    box([-.062,-.05,.007],[.366,.006,.249],0x15151c,'glaze',.005)
    box([.226,-.05,.006],[.091,.007,.254],0x171721,'satin',.004)
    box([.228,-.055,.096],[.067,.003,.035],0x405156,'glaze')
    for(let i=0;i<7;i++)for(let s of [-1,1])
      box([.225+s*.02,-.055,.054-.025*i],[.034,.004,.019],i===6?(s===1?0x50816d:clay):0xa8a39e,'satin',.001)
    box([.15,-.061,.01],[.021,.032,.157],ink,'satin',.004)
    box([0,-.015,-.319],[.744,.02,.248],0xe9e8e5,'paper',.003)
    box([0,-.047,-.26],[.287,.013,.013],silver,'metal',.003)
    for(const s of [-1,1])box([s*.089,-.034,-.26],[.011,.03,.011],silver,'metal')
  })
  // Four colour coded waste streams viewed from across the aisle.
  for(let i=0;i<4;i++){
    const c=[0x3c3432,0x22679d,0x367553,0x387a60][i]
    at([2.266,.745+.79*i,.674],-PI/2,()=>{
      box([0,0,0],[.306,.004,.328],0xeae5d8,'paper',.002)
      for(const s of [-1,1]){
        box([0,-.003,s*.133],[.286,.005,.045],c,'paper')
        for(let k=-2;k<=2;k++)box([k*.038,-.006,s*.133],[.031,.002,.013],chalk,'paper')
      }
      for(let k=0;k<6;k++){
        const x=(k%3-1)*.086,z=k<3?.042:-.036
        box([x,-.005,z],[.038+(k%2)*.018,.002,.044],k%2?0xb79776:0x76817d,'paper',0,[0,k*.3,0])
        box([x,-.007,z-.03],[.049,.001,.005],ink,'paper')
      }
    })
  }
  for(let i=0;i<4;i++)at([.44,.878+.202*i,.915],-.065+.047*i,()=>{
    lathe([0,0,0],[[0,0],[.073,0],[.08,.019],[.079,.292],[.069,.308],[0,.308]],silver,'metal',32)
    for(const z of [.019,.301])cylinder([0,0,z],.082,.031,0x151418,'satin',24)
    lathe([0,0,.316],[[.08,0],[.071,.028],[.042,.042],[.023,.047],[0,.047]],ink,'satin')
    box([.086,0,.31],[.067,.036,.023],ink,'satin',.004)
    cylinder([.106,0,.287],.009,.028,ink,'satin',10)
    cord([[-.02,-.08,.286],[-.021,-.089,.354],[.002,0,.397],[-.021,.089,.354],[-.02,.08,.286]],.007,ink,'satin')
    box([.01,0,.364],[.129,.029,.017],0x262429,'satin',.005,[0,.35,0])
    band([0,0,.058],.079,.002,0x755642,'metal')
  })
  // Keep the appliances on the return under the shelves, clear of the
  // window pantry. The two runs have perpendicular front edges.
  at([1.268,5.192,.915],-PI/2,()=>{
    box([0,0,.148],[.334,.428,.29],silver,'metal',.012)
    box([.168,-.037,.148],[.012,.332,.251],0x171717,'glaze',.004)
    box([.176,-.037,.131],[.008,.284,.166],0x263139,'glaze',.004)
    box([.193,-.037,.258],[.031,.332,.026],ink,'satin',.006)
    for(let j=0;j<3;j++) {
      cylinder([.183,.169,.061+.081*j],.025,.037,ink,'satin',18,[0,PI/2,0])
      cylinder([.203,.169,.061+.081*j],.019,.004,silver,'metal',18,[0,PI/2,0])
    }
    cord([[-.137,.187,.05],[-.249,.192,.024],[-.264,.347,.011],[-.198,.421,.018]],.004,ink,'satin')
  })
  at([.357,5.198,.915],-PI/2,()=>{
    box([0,0,.092],[.297,.343,.179],silver,'metal',.018)
    box([0,0,.015],[.288,.347,.026],ink,'satin',.008)
    for(const s of [-1,1]){
      box([.147,s*.079,.098],[.021,.131,.15],ink,'satin',.007)
      box([.16,s*.079,.125],[.008,.008,.081],silver,'metal')
      box([.176,s*.079,.148],[.032,.052,.014],0x313237,'satin',.004)
      cylinder([.164,s*.079,.058],.023,.022,silver,'metal',16,[0,PI/2,0])
      for(const t of [-1,1]){
        box([0,s*.079+t*.031,.182],[.214,.044,.005],ink,'satin',.002)
      }
    }
  })
  for(let i=0;i<2;i++){
    const y=3.318+i*.569
    box([.641,y,.703],[.016,.41,.102],0x464847,'satin',.003)
    for(let k=0;k<6;k++)box([.652,y-.146+.05*k,.694],[.008,.033,.018],silver,'metal',.002)
    box([.652,y+.129,.73],[.008,.076,.013],0x80aaa1,'glaze')
  }
  for(let i=0;i<3;i++){
    const y=1.979+i*.413
    box([.619,y,.449],[.03,.409,.605],0xf2f0ee,'paper',.002)
    box([.653,y,.634],[.018,.21,.011],silver,'metal',.003)
    for(const s of [-1,1])box([.644,y+s*.084,.634],[.032,.011,.011],silver,'metal')
  }
  // Shelf trims and small cable servicing the counter.
  for(let i=0;i<3;i++){
    const z=1.44+i*.327
    box([.93,5.202,z],[1.717,.01,.055],silver,'metal',.003)
    box([.164,5.194,z],[.11,.005,.022],0xdddccc,'satin')
    for(let k=0;k<4;k++)box([.126+k*.021,5.19,z],[.013,.002,.009],0x435462,'satin')
  }
  cord([[1.854,5.47,1.135],[1.84,5.295,1.16],[1.674,5.248,1.119],[1.53,5.278,.938]],.004,0xc6c1b8,'satin')
}
