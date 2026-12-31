// The first surface above the boards gives a continuous approximation of the
// open space below tables and chairs. Cache it per layer selection. Moving feet
// are separate so playback never has to regenerate the floor map.
import * as T from 'three'
export function contactMap(renderer,model,layers,duel,materials,coarse){
 const w=coarse?1024:2048,h=w/2
 const depth=new T.DepthTexture(w,h)
 const map=new T.WebGLRenderTarget(w,h,{depthTexture:depth})
 const camera=new T.OrthographicCamera(-24.5,24.5,10.225,-10.225,.01,2.01)
 camera.position.set(24.5,.047,-10.225)
 camera.up.set(0,0,1)
 camera.lookAt(24.5,1,-10.225)
 const silhouette=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const scene=new T.Scene()
 scene.overrideMaterial=silhouette
 const speakers=duel.root.children.flatMap(person=>person.children.filter(part=>part.name.endsWith('_Foot')))
 const shoe=Array.from({length:4},()=>new T.Vector3(0,8,0))
 const values={under:{value:depth},shoe:{value:shoe}}
 const floor=layers[0].obj
 const excluded=[]
 model.traverse(o=>{
  if(o.isMesh&&o.visible&&[o.material].flat().some(m=>m.transparent||m.name==='rug'))excluded.push(o)
 })
 for(const m of materials){
  if(!['boards','carpet','rug'].includes(m.name))continue
  const base=m.onBeforeCompile
  const prior=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>prior+'|Atelier floor'
  m.onBeforeCompile=(shader,context)=>{
   base(shader,context)
   Object.assign(shader.uniforms,values)
   shader.fragmentShader=shader.fragmentShader
    .replace('void main() {',ambient+'\nvoid main() {')
    .replace('#include <opaque_fragment>',`
     if(roomPosition.y<.11){
      outgoingLight*=ground(roomPosition);
     }
     #include <opaque_fragment>`)
  }
 }
 let previous=''
 function update(withFurniture=true){
  duel.root.updateMatrixWorld(true)
  for(const [i,pt] of shoe.entries()){
   if(duel.root.visible&&speakers[i]&&!duel.cached){
    pt.set(0,0,.043).applyMatrix4(speakers[i].matrixWorld)
   }else pt.y=8
  }
  const key=layers.filter(group=>group.obj!==duel.root).map(group=>group.obj.visible?1:0).join('')+Number(!!model.userData.salonParty)
  if(previous===key||!withFurniture)return
  previous=key
  const visible=floor.visible,parent=model.parent,flags=excluded.map(o=>o.visible)
  floor.visible=false
  for(const o of excluded)o.visible=false
  scene.add(model)
  renderer.setRenderTarget(map)
  renderer.render(scene,camera)
  renderer.setRenderTarget(null)
  parent.add(model)
  floor.visible=visible
  excluded.forEach((o,i)=>o.visible=flags[i])
 }
 return {update}
}
const ambient=/* glsl */`
uniform sampler2D under;
uniform vec3 shoe[4];
float ground(vec3 p){
 vec2 size=vec2(49.,20.45);
 vec2 uv=vec2(p.x,p.z+20.45)/size;
 float total=0.;
 vec2 dir=vec2(1.,0.);
 for(int i=0;i<20;i++){
  float k=(float(i)+.5)/20.;
  float dist=.012+.62*k*k;
  float h=texture2D(under,uv+dir*dist/size).x;
  total+=(1.-smoothstep(.42,.95,h))*exp(-h*2.5-dist*1.7);
  dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
 }
 float shade=1.-min(total*.055,.62);
 for(int i=0;i<4;i++){
  vec3 s=p-shoe[i];
  float h=clamp((s.y+.265)*6.,0.,1.);
  float r=dot(s.xz*s.xz,vec2(1.68,.62));
  shade*=1.-.64*h*exp(-r*62.)-.24*exp(-r*7.)*smoothstep(-1.,-.095,s.y);
 }
 return shade;
}`
