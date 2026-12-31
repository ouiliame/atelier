import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {tools} from './decor.js'
const {PI,sin,cos,abs,sqrt,exp,max,min}=Math,tau=2*PI
const bell=(x,d)=>exp(-x*x/(d*d))
const blend=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const V=(...p)=>new T.Vector3(...p)
const name=o=>o.userData.name||o.name.replaceAll('_',' ')

function noiseTexture(weave){
 const n=256,data=new Uint8Array(n*n*4)
 let seed=98231
 function noise(){return (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=4*(n*j+i)
  if(weave){
   const a=tau*i/n,b=tau*j/n
   const slub=sin(11*a+sin(3*b))+sin(14*b+sin(2*a))
   const warp=sin(64*a+.25*sin(22*b)),weft=cos(70*b+.25*cos(12*a))
   const thread=.47*(warp+weft)+.41*warp*weft+.17*slub
   data[k]=data[k+1]=data[k+2]=max(0,min(255,184+38*thread+43*noise()))
  }else{
   for(let c=0;c<3;c++)data[k+c]=noise()*255
  }
  data[k+3]=255
 }
 const tex=new T.DataTexture(data,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}
function textile(map,color,label){
 return new T.MeshStandardMaterial({name:'Atelier fabric · '+label,color,map,bumpMap:map,bumpScale:.00128,
   vertexColors:true,side:T.DoubleSide,roughness:.884})
}
function fabricGrid(m,n,uvWidth,uvHeight,point,loop=false){
 const g=new T.BufferGeometry(),pos=[],tint=[],uv=[],indices=[]
 for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
  const u=i/m,v=j/n
  const [x,y,z,shade]=point(u,v,i,j)
  pos.push(x,y,z);tint.push(shade,shade,shade);uv.push(uvWidth*u,uvHeight*v)
  if(i*j){
   const k=j*(m+1)+i
   indices.push(k-m-2,k-m-1,k,k-m-2,k,k-1)
  }
 }
 for(const [key,data,size] of [['position',pos,3],['color',tint,3],['uv',uv,2]])
  g.setAttribute(key,new T.Float32BufferAttribute(data,size))
 g.setIndex(indices)
 g.computeVertexNormals()
 if(loop){
  const normal=g.attributes.normal
  for(let j=0;j<=n;j++){
   const k=j*(m+1)
   const avg=V().fromBufferAttribute(normal,k).add(V().fromBufferAttribute(normal,k+m)).normalize()
   normal.setXYZ(k,...avg);normal.setXYZ(k+m,...avg)
  }
 }
 return g
}

// Tension fans out from the tied corners. Ease at the bottom of the pad
// collects into larger diagonal folds. The top turns back under the binding.
function wrap(){
 const sections=[]
 const edge=(y,r,shade=1)=>sections.push([y,r,shade])
 edge(0,-.049,.54);edge(-.002,-.018,.78);edge(.001,-.004,.87);edge(.006,.003)
 edge(.012,.005);edge(.018,.004);edge(.022,.002,.88);edge(.024,-.002,.59);edge(.028,-.001,.75)
 for(let j=0;j<=70;j++)edge(.036+.929*j/70,0)
 edge(.968,-.004,.69);edge(.972,-.002,.79);edge(.975,.004);edge(.982,.006)
 edge(.989,.006);edge(.992,.003,.83);edge(.994,.001,.59);edge(.997,.003);edge(1,0)
 edge(.999,-.016,.88);edge(.996,-.05,.63)
 return fabricGrid(80,sections.length-1,18,9.5,(u,v,i,j)=>{
  const [t,lip,ao]=sections[j],a=u*tau
  // Rounded square with broad flat faces and softened corner radii.
  const x=sin(a),z=cos(a),r=1/(x**12+z**12)**(1/12)
  const corner=sin(2*a)**6,load=sin(a*4-.2)
  const settle=.011*sin(3*a+.7)+.005*cos(7*a)-.016*corner
  const y=.749+1.225*t+settle*(.7+.52*cos(6*t))+.007*sin(4*a+7*t)
  const y1=t-.093*sin(a*3+3*t)-.022*cos(5*a-2*t)
  const compression=.21+.78*bell(t-.244,.18)+.21*bell(t-.844,.11)
  const fold=sin(72*y1+.8*cos(a*7+t*13))+.6*sin(106*y1+sin(a*3))+.33*cos(137*y1-1.3*a)
  const crease=.012*bell(t-.294-.106*load,.017)+.008*bell(t-.83+.052*load,.014)
  const ripple=fold*.0078*compression*(1-.52*corner)+crease
  const hem=.004*sin(9*a+.37)+.003*cos(19*a)
  const drape=ripple*(.25+.75*sin(t*PI))+lip+.008*bell(t-.13,.104)+hem*(1-.6*sin(t*PI))
  const lapped=bell(sin(a-.57),.043)
  const shade=ao*(1+.102*min(0,fold)*compression-.18*lapped)
  return [(r*.313+drape)*x,y,(r*.325+drape)*z,shade]
 },true)
}

function tablecloth(phase){
 // A loose, floor-length skirt over a bound top. Narrow pleats above
 // the gather open into flutes and small folds under the hem.
 const sections=[[.03,-.009,.62],[.011,-.006,.76],[.008,-.002,.91],[.01,.001,1],[.015,.002,1],
  [.019,0,.89],[.022,-.001,.75]]
 for(let i=0;i<20;i++)sections.push([.029+.79*i/19,0,1])
 sections.push([.84,-.005,.77],[.849,-.004,.75],[.855,0,.84],[.873,0,1],[.99,0,1],
   [1.068,0,1],[1.088,0,1],[1.1,-.001,1],[1.105,-.008,1],[1.105,-.012,1])
 const skirt=fabricGrid(156,sections.length-1,19,8.3,(u,v,i,j)=>{
  const [h,lip,ao]=sections[j],s=1-blend((h-.68)/.24),a=tau*u
  const angle=a+.009*sin(a*4+phase)*h+.013*sin(a*6+2*h+phase)*(1-h)
  const k=23*angle+sin(3*a)+phase
  const pleat=.019*cos(k)+.009*sin(2*k)+.012*sin(a*9+h*2+phase)
  const slack=.013*cos(a*7+phase)+.018*max(0,sin(5*a))
  const r=.41+lip+s*(pleat+slack*(1-h)**4)-.052*bell(h-.817,.173)
  const y=h+s*bell(h,.16)*(.008+.007*cos(8*a+.8)+.004*sin(13*a))
  return [r*sin(a),y,r*cos(a),ao*(1+s*.154*cos(k)-.26*bell(h-.01,.043))]
 },true)
 // The horizontal table surface has its own planar grain. Collapsing the
 // side UVs into a pole would leave invalid tangent normals at its centre.
 const top=new T.CircleGeometry(.399,156).rotateX(-PI/2).translate(0,1.105,0)
 const uv=top.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*5.94,uv.getY(i)*5.94)
 top.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(uv.count*3).fill(1),3))
 return mergeGeometries([skirt,top])
}
function gathering(a,b,drop,width,phase){
 const start=V(...a),end=V(...b),span=end.clone().sub(start)
 const length=span.length(),normal=V(span.z,0,-span.x).normalize()
 const middle=t=>start.clone().lerp(end,t).add(V(0,-drop*(1-(2*t-1)**2),0))
 const drape=fabricGrid(Math.ceil(length*9),34,length*4.5,width*5,(t,u)=>{
  const hang=sin(PI*t),bend=sin(2*PI*t+phase)
  const gather=.28+.91*hang**.53
  const fold=u*9*PI+.51*sin(3*PI*t+phase)+.33*sin(6.28*u)*bend
  const hem=bell(u,.019)+bell(1-u,.019)
  const r=(.035*sin(fold)+.009*sin(fold*2)+.008*sin(fold*.5+10*t)+hem*.008)*(.56+.54*hang)
  const p=middle(t).addScaledVector(normal,r+.08*hang*bend)
  p.y+=width*((u-.53)*gather+.015*sin(fold+1)+.023*sin(4*PI*t+u)*hang)
  return [...p,.88+.1*sin(fold)-.2*hem+.084*hang]
 })
 return {drape,middle,normal}
}
function silks(model,cloth){
 const layer=model.children.find(o=>o.name.startsWith('14'))
 if(!layer)return
 const blue= textile(cloth,0x3a434f,'graphite voile'),red=textile(cloth,0xaa1f34,'carmine voile')
 const fixed=layer.children.find(o=>name(o).includes('Fixed'))
 const tea=layer.children.find(o=>name(o)==='Silks')
 if(fixed?.isMesh){
  const panels=[.17,5.12,10.65,16.2].slice(1).map((b,i)=>
   gathering([[.17,5.12,10.65][i],4.37,-20.06],[b,4.37,-20.06],.516,.412,i+2).drape)
  fixed.geometry=mergeGeometries(panels);fixed.material=blue
 }
 if(!tea)return
 const spans=[
  [[-.6,4.66,-5.28],[6.02,4.54,1.1]],
  [[5.94,4.46,-5.29],[-5.37,4.765,4.52]],
  [[5.92,4.02,-5.23],[.87,4.533,1.35]]
 ].map(([a,b],i)=>gathering(a,b,.953-.064*i,.32,i))
 tea.clear()
 const mesh=new T.Mesh(mergeGeometries(spans.map(s=>s.drape)),red)
 mesh.name='Tea lounge · gathered silks'
 tea.add(mesh)
 const {middle,normal}=spans[0],tk=tools(tea)
 const hem=t=>{
  const p=middle(t).addScaledVector(normal,.074+.08*sin(PI*t)*sin(tau*t))
  return [p.x,-p.z,p.y-.08-.126*sin(PI*t)**.53]
 }
 tk.cord(Array.from({length:48},(_,i)=>hem(i/47)),.0037,0x977454,'metal',74)
 for(let k=0;k<59;k++){
  const [x,y,z]=hem((k+.5)/59)
  tk.cylinder([x,y,z-.007],.007,.019,0x694721,'metal',6)
  tk.ball([x,y,z-.022],[.011,.011,.014],0xffb658,'lights',undefined,8)
 }
 tk.flush()
 for(const p of tea.children)if(p.material.name==='Atelier lights'){
  p.material.emissive.setRGB(2.35,.97,.19);p.material.emissiveIntensity=2.8
 }
}

// The two slim dark frames in the film are illuminated mirror fountains.
// Warm sources under the hood and behind the stones catch thin streams
// falling down the glass. Only the two water surfaces sample this shader.
function flowSurface(time){
 const m=new T.MeshStandardMaterial({name:'Waterfall · bronze glass',roughness:.125,metalness:.85,color:0x644a36})
 const noise=noiseTexture(false)
 m.customProgramCacheKey=()=> 'atelier-rippling-water-1'
 m.onBeforeCompile=shader=>{
  shader.uniforms.flowTime=time
  shader.uniforms.flowNoise={value:noise}
  shader.vertexShader='varying vec2 fallCoords;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nfallCoords=uv;')
  shader.fragmentShader='varying vec2 fallCoords; uniform sampler2D flowNoise; uniform float flowTime;\n'+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 p=fallCoords;
    float wash=flowTime*.243;
    float lateral=p.x+.004*sin(41.*p.y+wash*2.)+.002*sin(117.*p.y+wash*5.);
    vec3 corrugation=texture2D(flowNoise,vec2(lateral*.42,.12*(p.y+wash))).rgb-.5;
    vec3 drips=texture2D(flowNoise,vec2(p.x*.62,1.17*(p.y+wash*1.36))).rgb-.5;
    float trough=exp(-p.y*11.5);
    vec3 rings=texture2D(flowNoise,vec2(p.x*.29,p.y*2.2-wash*.6)).rgb-.5;
    float streak=sin(102.*lateral+corrugation.y+1.04*sin(73.*p.x));
    vec2 gradient=vec2(streak*.025+corrugation.x*.156+drips.r*.061,drips.g*.129+corrugation.y*.076)+rings.xy*trough*.66;
    normal=normalize(normal+mat3(viewMatrix)*vec3(gradient,0.));
    float warmRim=.44*exp(-16.*(1.-p.y))+.67*trough;
    vec2 r=reflect(normalize(-vViewPosition),normal).xy;
    float glare=pow(max(0.,cos(8.7*r.x+3.13*r.y)),7.);
    float segment=pow(max(0.,cos(102.*lateral+corrugation.g)),16.);
    float spark=pow(clamp(.21+drips.r+corrugation.b+trough*rings.r,0.,1.),3.);
    float glimmer=pow(clamp(sin((p.y+wash)*47.+floor(p.x*16.)*3.117),0.,1.),12.);
    vec3 warm=vec3(1.,.614,.301);
    totalEmissiveRadiance+=warm*(.017+.139*glare+.052*segment+warmRim*(.54+streak*.24)+.47*segment*glimmer);
    totalEmissiveRadiance+=vec3(1.,.79,.53)*spark*(.34+1.72*trough+.84*segment);
  `)
 }
 return m
}
function fountain(layer,material,events){
 const frame=new T.Group()
 frame.name=events?'Events · waterfall light':'Salon · waterfall light'
 if(events)frame.position.set(39.08,0,-9.752)
 else frame.position.set(32.598,0,-.268)
 frame.rotation.y=PI+(events?0:.082)
 layer.add(frame)
 const t=tools(frame),black=0x191718
 const w=events?.488:.524,top=events?1.966:1.807,low=.268,face=.081
 if(events){
  t.box([0,0,1.036],[.602,.136,2.072],black,'satin',.009)
  t.box([0,-.093,1.986],[.609,.096,.137],black,'satin',.009)
  t.box([0,-.123,.129],[.622,.288,.258],black,'satin',.009)
 }
 const field=new T.Mesh(new T.PlaneGeometry(w,top-low),material)
 field.name='Cascading water'
 field.position.set(0,(top+low)/2,face)
 frame.add(field)
 const depth=-face-.008
 for(const s of [-1,1]){
  t.box([s*(w/2+.005),depth,(top+low)/2],[.011,.012,top-low],0x372519,'metal',.002)
  t.box([0,depth,s===1?top-.014:low+.007],[w,.011,.013],0xffbf7a,'lights')
 }
 // The fall breaks into independent beads at the edge of the dark tray.
 t.box([0,-.167,.261],[.54,.16,.009],0x493724,'glaze')
 for(let j=0;j<48;j++){
  const p=[(j%12-5.5)*.044+.006*cos(j),-.112-.036*Math.floor(j/12),.266+.005*sin(j*7)]
  if(!events&&j%3!==0)continue
  t.ball(p,[.022+.003*cos(j),.017,.011+.005*sin(j*.73)],[0xb29a73,0x938b7d,0xf2ddb1,0xffedc9][(j*7)%4],'glaze',[.21,.31,cos(j*7)],8)
 }
 for(let i=0;i<16;i++){
  const x=(i-7.5)*w/16
  t.ball([x,depth-.003,top-.025],[.007,.006,.007],0xffb764,'lights',undefined,6)
  for(let j=0;j<6;j++){
   const h=low+.017+(top-low-.06)*(j+.47+.38*cos(3.1*i+j*2.92))/6
   t.ball([x+.002*sin(j),-face-.001,h],[.0016,.0019,.0036+.002*sin(j+i)],0x9e795d,'glaze',undefined,5)
  }
 }
 t.flush()
 for(const mesh of frame.children)if(mesh.material.name==='Atelier lights'){
  mesh.material.emissive.setRGB(1.78,.82,.25);mesh.material.emissiveIntensity=2.5
 }
 return field
}

export const wrappedColumn=({x,z})=>x<17&&(x<13||-z<9)

export function drapery(model){
 const fabric=noiseTexture(true),padding=textile(fabric,0xf3e9d9,'gathered linen')
 const sleeves=[wrap(),wrap().rotateY(PI)]
 const velvet=textile(fabric,0x962343,'velvet'),linen=textile(fabric,0xf7ecd9,'damask')
 let id=0
 // The exported column reuses the same linen submesh for every shaft.
 // Match the wrapped structural bays selected by the original survey.
 for(const column of model.children.find(o=>o.name.startsWith('03'))?.children||[]){
  if(!name(column).startsWith('Concrete column'))continue
  const pad=column.children.find(o=>o.material?.name==='linen')
  if(!pad)continue
  if(!wrappedColumn(column.position)){pad.removeFromParent();continue}
  pad.geometry=sleeves[id++%2]
  pad.material=padding
  pad.name='Tailored column wrap'
 }
 for(const table of model.children.find(o=>o.name.startsWith('12'))?.children||[]){
  if(!name(table).startsWith('Cocktail table'))continue
  const skirt=table.isMesh?table:table.children.find(o=>o.material?.name==='velvet')
  if(!skirt)continue
  skirt.geometry=tablecloth(table.position.x)
  skirt.material=skirt.material.name==='velvet'?velvet:linen
 }
 silks(model,fabric)
 const time={value:0},material=flowSurface(time)
 const panels=[fountain(model.children.find(o=>o.name.startsWith('10'))||model,material,false),
  fountain(model.children.find(o=>o.name.startsWith('07'))||model,material,true)]
 model.updateMatrixWorld(true)
 for(const p of panels)p.geometry.computeBoundingSphere()
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),pos=new T.Vector3()
 // Keep each opaque water sheet in the live pass. The immobile basin,
 // bezel and bulbs remain in the cached room, including the bulb bloom.
 const parents=panels.map(p=>p.parent)
 const group=new T.Group()
 group.name='Moving water'
 return {
  group,
  attach(scene){
   scene.add(group)
   for(const p of panels){
    group.attach(p)
    p.castShadow=false
   }
  },
  update(t,camera){
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   let active=false
   for(let i=0;i<panels.length;i++){
    const p=panels[i],frame=parents[i]
    p.visible=frame.visible&&frame.parent.visible
    if(p.visible&&camera.position.distanceToSquared(p.getWorldPosition(pos))<=69&&frustum.intersectsObject(p))active=true
   }
   if(active)time.value=t
   return active
  }
 }
}
