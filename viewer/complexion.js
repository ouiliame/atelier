// Photographic albedo on the MakeHuman chart, with a single small mipmapped
// tile for pores and sebaceous variation. All dimensions below are in mm.
import * as T from 'three'
import data from './heads-data.js'
const maps=[],ready=[]
export const portraitsReady=()=>Promise.all(ready)
const inputs=new WeakMap()
export const portraitInputs=material=>inputs.get(material)
let detail
function pores(){
 if(detail)return detail
 const n=256,pixels=new Uint8Array(n*n*4)
 let seed=725
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const data=Float32Array.from({length:n*n},()=>rand()*.35)
 for(let j=0;j<5300;j++){
  const x=Math.floor(rand()*n),y=Math.floor(rand()*n),r=.27+rand()*1.6
  for(let i=-2;i<=2;i++)for(let k=-2;k<=2;k++){
   data[((y+k+n)%n)*n+(x+i+n)%n]+=.56*Math.exp(-(i*i+k*k)/r)
  }
 }
 for(let k=0;k<data.length;k++){
  const x=k%n,y=(k/n)|0
  const v=(u,w)=>data[((y+w+n)%n)*n+(x+u+n)%n]
  pixels.set([127+(v(1,0)-v(-1,0))*47,127+(v(0,1)-v(0,-1))*47,Math.min(255,data[k]*260),rand()*255],k*4)
 }
 detail=new T.DataTexture(pixels,n,n)
 detail.wrapS=detail.wrapT=T.RepeatWrapping
 detail.magFilter=T.LinearFilter;detail.minFilter=T.LinearMipmapLinearFilter
 detail.generateMipmaps=true;detail.needsUpdate=true
 return detail
}
function texture(n){
 if(maps[n])return maps[n]
 const image=new T.Texture()
 if(typeof document!=='undefined'){
  // A renderer may draw before portraitsReady() resolves. Keep the base
  // colour available from the first frame, including in standalone embeds.
  const swatch=document.createElement('canvas')
  swatch.width=swatch.height=1
  const ctx=swatch.getContext('2d')
  ctx.fillStyle='#'+data.tone[n].toString(16).padStart(6,'0')
  ctx.fillRect(0,0,1,1);image.image=swatch;image.needsUpdate=true
  const img=new Image()
  img.src=data.maps[n]
  ready.push(img.decode().then(()=>{
   // A first frame may have allocated immutable 1×1 WebGL storage already.
   // Drop it before promoting the swatch to a full-size photograph.
   image.dispose()
   image.source=new T.TextureSource(img)
   image.needsUpdate=true
  }))
 }
 image.name='Complexion '+(n+1)
 image.colorSpace=T.SRGBColorSpace
 image.anisotropy=4
 return maps[n]=image
}
// Resident meshes can be assembled only when a camera reaches them. Queue
// the small shared portrait set before portraitsReady() so even an offline
// first-frame capture never sees a placeholder skin.
export function preloadComplexions(){
 for(let i=0;i<data.maps.length;i++)texture(i)
}
export function complexion(n,a,gaze){
 const mat=new T.MeshStandardMaterial({name:'Atelier skin '+n,vertexColors:true,map:texture(n),roughness:.53})
 const tint=new T.Color(a.hair)
 const characteristics=new T.Vector4(a.fem?1:0,a.beard?1:0,a.i*7.31,a.kind==='jacket'||a.kind==='plaid'?1:0)
 inputs.set(mat,{tint,traits:characteristics,gaze})
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{poreTile:{value:pores()},gaze:{value:gaze},browTint:{value:tint},traits:{value:characteristics}})
  const vary='varying vec4 anatomyUV; varying vec3 rest;\n'
  shader.vertexShader=vary+'attribute vec4 anatomy;\n'+shader.vertexShader.replace('#include <morphtarget_vertex>',`#include <morphtarget_vertex>
   rest=position*1000.;
   anatomyUV=anatomy;
   if(anatomy.w>.5){
    anatomyUV.xy+=(transformed-position).xy*1000.;
    #ifdef USE_MORPHTARGETS
     anatomyUV.w+=morphTargetInfluences[0];
    #endif
   }`)
  shader.fragmentShader=vary+`
   uniform sampler2D poreTile;
   uniform vec4 gaze,traits;
   uniform vec3 browTint;
   float softZone(float t,float w){return exp(-t*t/(w*w));}
  `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float shine=.0,lit=.0;
   vec4 pores=texture2D(poreTile,vMapUv*vec2(4.9,9.5));
   vec4 grain=texture2D(poreTile,vMapUv*vec2(15.,28.));
   float h=abs(rest.x);
   if(anatomyUV.w>.5){
    // Iris, limbus and pupil are shaded continuously across a curved
    // cornea stitched around the eyelids. Both gaze axes are binocular.
    vec2 q=anatomyUV.xy-gaze.xy;
    q.x+=sign(rest.x)*.25;
    float r=length(q),aa=max(.08,fwidth(r)*.54);
    float phi=atan(q.y,q.x);
    float fibres=sin(phi*61.+.8*sin(phi*14.)+.34*r)+.68*sin(phi*108.-r*.6);
    float striae=1.+.18*fibres*(1.-smoothstep(.06,.47,aa));
    vec3 iris=vColor.rgb*striae*(1.14+.33*softZone(r-3.4,1.));
    iris=mix(iris,vec3(.014,.010,.009),smoothstep(4.55,5.67,r));
    iris=mix(vec3(.003,.002,.002),iris,smoothstep(gaze.z-aa,gaze.z+aa,r));
    float rim=smoothstep(5.43-aa,5.63+aa,r);
    float v=anatomyUV.z;
    vec3 white=mix(vec3(.49,.409,.35),vec3(.326,.139,.103),smoothstep(6.,13.,abs(q.x)));
    diffuseColor.rgb=mix(iris,white,rim)*(.65+.35*smoothstep(.01,.21,v))*(1.-.66*smoothstep(.47,1.,v));
    lit=.89*softZone(length(q-vec2(-1.74,1.41)),.53)+.19*softZone(length(q-vec2(-.55,1.69)),.32);
    lit*=smoothstep(0.,.3,v)*(1.-smoothstep(.68,1.,v));
    float shut=smoothstep(1.76,1.98,anatomyUV.w);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.032,.016,.013),shut);
    lit*=1.-shut;
    shine=.29*(1.-shut);
   }else if(anatomyUV.w<-.5){
    // Soft, recessed oral cavity, with the upper teeth only visible in speech.
    float x=anatomyUV.x,v=anatomyUV.y;
    float teeth=smoothstep(.47,.82,gaze.w)*smoothstep(.56,.67,v+.23*softZone(x,.4))*(1.-smoothstep(.47,.78,x));
    diffuseColor.rgb=vec3(.039,.006,.008)+vec3(.21,.17,.13)*teeth*(.79+.17*smoothstep(.01,.055,abs(fract(x*2.95)-.5)));
   }else{
    // Some source charts include a close-cropped dark scalp. Tint only
    // those pixels so the undercut meets the hair above each ear.
    float temple=(1.-smoothstep(-21.,31.,rest.z))*(1.-smoothstep(62.,74.,h)*softZone(rest.y+13.,16.))*smoothstep(-58.,-17.,rest.y);
    float undercut=temple*(1.-smoothstep(.018,.078,diffuseColor.r));
    diffuseColor.rgb=mix(diffuseColor.rgb,browTint*(.34+.37*grain.b),undercut);
    float pigment=.93+.093*pores.b+.058*grain.a;
    float front=smoothstep(46.,74.,rest.z);
    float cheeks=softZone(h-37.,21.)*softZone(rest.y+24.,16.)*front;
    float lip=softZone(h,22.)*softZone(rest.y+62.,7.6)*front;
    float flush=.094*cheeks+.116*lip;
    diffuseColor.rgb*=vec3(1.+flush,1.-flush*.64,1.-flush*.38)*pigment;
    shine=.064*front*softZone(h,15.)+.16*lip+.043*(grain.b-.5);
    // Brows are rooted in the moving brow ridge, stroked toward the temple.
    float t=clamp((h-12.)/40.,.0,1.);
    float y=rest.y-(12.7+1.24*sin(traits.z)+(4.63+traits.x*1.95)*sin(t*2.86)-1.5*t*t-3.*traits.w*(1.-t));
    float hairline=h*9.-y*mix(.68,5.,t)+1.64*sin(h*3.72+traits.z);
    float stroke=.54+.46*sin(hairline)*(1.-smoothstep(.8,3.,fwidth(hairline)));
    float width=(3.62-.77*traits.x)*(1.-.71*t*t);
    float brush=smoothstep(11.5,17.,h)*(1.-smoothstep(44.,53.,h))*softZone(y,width)*front;
    float brow=clamp(brush*(.49+.64*stroke),.0,.97);
    vec3 rootBrown=mix(vec3(.014,.007,.004),min(browTint,vec3(.093,.054,.029)),.32);
    diffuseColor.rgb=mix(diffuseColor.rgb,rootBrown,brow);
    if(traits.y>.5){
     float contour=smoothstep(55.,77.,-rest.y+h*.77)*(1.-smoothstep(48.,63.,h))*smoothstep(16.,40.,-rest.y);
     float moustache=softZone(rest.y+49.+h*.2,5.6)*softZone(h,21.);
     float beard=min(1.,contour+moustache)*smoothstep(28.,57.,rest.z)*(1.-lip);
     diffuseColor.rgb=mix(diffuseColor.rgb,rootBrown*(.85+grain.b),beard*(.36+.41*pores.a));
    }
   }`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor-=shine;`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    if(abs(anatomyUV.w)<.5)normal=normalize(normal+vec3((pores.rg-.5)*.21+(grain.rg-.5)*.19,0.));`)
   .replace('#include <opaque_fragment>',`
    float edgeSkin=1.-abs(dot(normal,normalize(vViewPosition)));
    outgoingLight+=.126*diffuseColor.rgb*vec3(1.,.38,.19)*edgeSkin*edgeSkin+vec3(.89,.94,1.)*lit;
    #include <opaque_fragment>`)
 }
 return mat
}
