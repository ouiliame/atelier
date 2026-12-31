// Surface response for the Atelier's metre-scale glTF. Retain the original
// photography, tangent frames, dyed colours and packed roughness channels.
import * as T from 'three'

const tiles = new Map(), prepared = new WeakSet()
const clamp = x => Math.max(0, Math.min(1, x))

// Periodic value fields. Interpolate in two passes, with wrap on both axes.
// Synthesized once on the CPU, never per pixel in the animation loop.
function field(n,w,h,random){
  const grid = Float32Array.from({length:w*h}, random)
  const tmp = new Float32Array(n*h), out = new Float32Array(n*n)
  for(let i=0;i<n;i++){
    const x = i*w/n, a = Math.floor(x), b = (a+1)%w
    const f = x-a, t = f*f*(3-2*f)
    for(let j=0;j<h;j++) tmp[j*n+i] = grid[j*w+a]*(1-t)+grid[j*w+b]*t
  }
  for(let j=0;j<n;j++){
    const y = j*h/n, a = Math.floor(y), b = (a+1)%h
    const f = y-a, t = f*f*(3-2*f)
    for(let i=0;i<n;i++) out[j*n+i] = tmp[a*n+i]*(1-t)+tmp[b*n+i]*t
  }
  return out
}

// One packed tile per material family. RG are signed height derivatives,
// B is local density / pigment, A is wear. All channels blur to stable
// means at distance. The two wood axes follow the source veneer grain.
function tile(kind,anisotropy){
  if(tiles.has(kind))return tiles.get(kind)
  const n = kind==='weather'?512:256
  const bytes = new Uint8ClampedArray(n*n*4), depth = new Float32Array(n*n)
  let seed=0x71e501
  const rand=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/2147483648-1
  }
  const noise=(w,h=w)=>field(n,w,h,rand)
  const a=noise(6), b=noise(23), c=noise(86)
  const fibre=kind==='wood'||kind==='steel'
  const d=fibre?noise(115,12):noise(124)
  const e=fibre?noise(37,4):noise(46)
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k++){
    const p=rand(),q=rand()
    let h,ink,wear
    if(kind==='weather'){
      // Broad mineral staining, traffic paths, pits and finish wear.
      bytes[k*4]   =128+83*(a[k]+.42*b[k]+.23*c[k]+.16*d[k])
      bytes[k*4+1] =128+78*(e[k]+.59*d[k]+.29*q)
      bytes[k*4+2] =128+90*(b[k]+.48*c[k]+.25*p)
      bytes[k*4+3] =128+106*p
      continue
    }else if(kind==='wood'){
      const grain = Math.sin((x+.87*a[k]+.44*b[k])*Math.PI*.5)
      const pore = clamp((d[k]-.42)*3)
      h=.27*grain+.44*d[k]+.21*e[k]+.12*p-.54*pore
      ink=.41*e[k]+.30*d[k]+.19*grain+.13*p-.55*pore
      wear=.42*d[k]+.68*e[k]+.22*c[k]
    }else if(kind==='steel'){
      const line = Math.sin(x*Math.PI*.875+.35*b[k])
      h=.52*d[k]+.3*line+.13*q
      ink=.34*d[k]+.28*e[k]+.23*line
      wear=.63*d[k]+.42*e[k]+.21*p
    }else if(kind==='cloth'){
      const warp=Math.cos((x+.15*b[k])*Math.PI/2)
      const weft=Math.cos((y+.15*a[k])*Math.PI/2)
      const stitch=warp*weft
      h=.44*stitch+.22*warp+.18*weft+.27*p+.18*c[k]
      ink=.58*stitch+.24*b[k]+.35*p
      wear=.42*c[k]+.57*e[k]+.25*q
    }else if(kind==='pile'){
      const loop=Math.cos((x+.27*d[k])*Math.PI/2)*Math.cos(y*Math.PI/4)
      h=.46*loop+.57*p+.36*c[k]
      ink=.35*loop+.34*c[k]+.27*e[k]+.49*q
      wear=.53*b[k]+.48*e[k]+.25*p
    }else if(kind==='stone'){
      const crystal=clamp((c[k]+.48*d[k]+.48*p-.64)*2)
      h=.23*d[k]+.29*p+.25*crystal
      ink=crystal*1.18+.2*q+.17*e[k]-.13
      wear=.65*b[k]+.32*d[k]+.19*q
    }else{
      const pit=clamp((c[k]+.37*b[k]+.24*p-.61)*4)
      h=.38*c[k]+.35*q+.44*e[k]-.94*pit
      ink=.35*e[k]+.28*b[k]+.24*p+.21*d[k]-.68*pit
      wear=.47*a[k]+.42*e[k]+.36*c[k]+.31*pit
    }
    depth[k]=h
    bytes[k*4+2]=128+104*ink
    bytes[k*4+3]=128+103*wear
  }
  if(kind!=='weather'){
    const mask=n-1
    for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k++){
      bytes[k*4]=128+115*(depth[y*n+((x-1)&mask)]-depth[y*n+((x+1)&mask)])
      bytes[k*4+1]=128+115*(depth[((y-1)&mask)*n+x]-depth[((y+1)&mask)*n+x])
    }
  }
  const t=new T.DataTexture(new Uint8Array(bytes.buffer),n,n,T.RGBAFormat)
  t.name='Atelier / '+kind
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.anisotropy=Math.min(anisotropy,4)
  t.needsUpdate=true
  tiles.set(kind,t)
  return t
}

// [pattern, repeats per metre U/V, slope gain, pigment gain].
const recipe={
  boards:['wood',4.7,1.7,.036,.28],
  oak:['wood',6.7,2.5,.042,.25],
  teak:['wood',7.4,2.7,.046,.27],
  walnut:['wood',6.9,2.9,.04,.26],
  brick:['mineral',4.1,4.1,.105,.30],
  lime:['mineral',4.7,4.7,.095,.26],
  cast:['mineral',3.2,3.2,.096,.32],
  slab:['mineral',3.5,3.5,.078,.28],
  stone:['stone',4.5,4.5,.009,.75],
  rug:['pile',3.8,3.8,.17,.42],
  carpet:['pile',4.6,4.6,.19,.58],
  steel:['steel',4.7,2.3,.019,.115],
  chrome:['steel',5.6,2.5,.003,.03],
  brass:['steel',5.2,1.8,.014,.11],
  copper:['steel',5.2,1.9,.024,.18],
  zinc:['steel',3.9,2.6,.028,.15],
  black:['mineral',8,8,.018,.09],
  iron:['mineral',6,6,.035,.14],
  mesh:['cloth',6,6,.14,.48],
  ceramic:['mineral',9,9,.002,.024],
  paper:['mineral',8,8,.035,.09]
}
for(const name of ['white','ink','snow','Portland'])recipe[name]=['mineral',6.3,6.3,.023,.076]
for(const name of ['linen','swag','garnet','coal','wine','rose','velvet','seat twill','Shot silk'])recipe[name]=['cloth',9,9,.12,.34]
for(const name of ['onyx','ochre','umber'])recipe[name]=['hide',8,8,.061,.16]
for(const name of ['rubber','polyamide','caster tread','lift laminate'])recipe[name]=['mineral',9,9,.019,.10]

const uniforms=/* glsl */`
uniform sampler2D atelierDetail;
uniform sampler2D atelierWeather;
uniform vec4 atelierFinish;
float atHash(float x){
  vec3 v=fract(vec3(x)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
`

// Reproject brick across piers, spandrels and aprons. Each was authored
// separately, but all of their courses should meet at window corners.
const masonry=/* glsl */`
vec3 atWP=cameraPosition-mat3(transpose(viewMatrix))*vViewPosition;
vec3 atFace=normalize(mat3(transpose(viewMatrix))*vNormal);
vec2 atWall=abs(atFace.x)>.7?vec2(atWP.z*sign(atFace.x),-atWP.y):
            abs(atFace.z)>.7?vec2(-atWP.x*sign(atFace.z),-atWP.y):atWP.xz;
vec2 atUV=atWall*AT_BRICK_SCALE;
vec2 atDX=dFdx(atUV), atDY=dFdy(atUV);
`

// Boards_Diffuse has thirteen boards per tile, the first joint at u=.004.
// Vary each plank independently. Explicit gradients keep mip selection
// continuous through the discontinuities at each staggered butt joint.
const planks=/* glsl */`
vec2 atOrig=vMapUv;
float atX=atOrig.x*13.-.055;
float atStrip=floor(atX);
float atLength=1.07+.86*atHash(atStrip+9.);
float atY=atOrig.y/atLength+atHash(atStrip+17.);
float atID=atStrip+153.2*floor(atY);
float atLight=atHash(atID+18.)-.5;
float atRow=floor(atHash(atID+41.)*13.);
vec2 atUV=atOrig+vec2((atRow-atStrip)/13.,atHash(atID+32.));
vec2 atDX=dFdx(atOrig), atDY=dFdy(atOrig);
vec2 atFoot=max(fwidth(atOrig)*1.65,vec2(.0001));
vec2 atEdge=(fract(vec2(atX,atY))-.5);
vec2 atWidth=(.5-abs(atEdge))*vec2(1.65/13.,1.65*atLength);
vec2 atSeam=(1.-smoothstep(vec2(0.),vec2(.0017)+atFoot*.72,atWidth))*
             (.0017/(.0014+atFoot*.52));
float atCrack=max(atSeam.x*.68,atSeam.y);
`

function resample(shader,coords){
  // PBR layers all use the same offset, including any future changes to
  // Three's standard normal-map decoding. Leave the stock shader intact.
  const chunks=[
    ['map_fragment','map','vMapUv'],
    ['roughnessmap_fragment','roughnessMap','vRoughnessMapUv'],
    ['normal_fragment_maps','normalMap','vNormalMapUv']
  ]
  for(const [part,map,uv] of chunks){
    const code=T.ShaderChunk[part].replaceAll('texture2D( '+map+', '+uv+' )','textureGrad('+map+',atUV,atDX,atDY)')
    shader.fragmentShader=shader.fragmentShader.replace('#include <'+part+'>',(part==='map_fragment'?coords:'')+code)
  }
}

const detail=/* glsl */`
{
  vec3 atPoint=cameraPosition-mat3(transpose(viewMatrix))*vViewPosition;
  vec3 atN=normalize(mat3(transpose(viewMatrix))*nonPerturbedNormal);
  vec3 atAbs=abs(atN);
  bool atTop=atAbs.y>max(atAbs.x,atAbs.z);
  vec3 atAcross=atTop||atAbs.z>atAbs.x?vec3(1.,0.,0.):vec3(0.,0.,1.);
  vec3 atDown=atTop?vec3(0.,0.,1.):vec3(0.,-1.,0.);
  vec2 atXY=vec2(dot(atPoint,atAcross),dot(atPoint,atDown));
  vec2 atUVFine=atXY;
  vec3 atU=mat3(viewMatrix)*atAcross;
  vec3 atV=mat3(viewMatrix)*atDown;
  #if defined(AT_WOOD) || defined(AT_BOARDS)
    atU=tbn[0]; atV=tbn[1];
    #ifdef AT_BOARDS
      atUVFine=vMapUv*1.65;
    #elif defined(AT_WALNUT)
      atUVFine=vMapUv.yx*1.34;
      atU=tbn[1]; atV=tbn[0];
    #else
      atUVFine=vMapUv*1.52;
    #endif
  #elif defined(AT_STEEL)
    atUVFine=atXY.yx;
    vec3 tmp=atU; atU=atV; atV=tmp;
  #elif defined(AT_CLOTH) && defined(USE_NORMALMAP_TANGENTSPACE)
    atUVFine=vNormalMapUv*.245;
    atU=tbn[0]; atV=tbn[1];
  #endif
  vec4 atFine=texture2D(atelierDetail,atUVFine*atelierFinish.xy)-.5;
  vec4 atAge=texture2D(atelierWeather,mat2(.115,.071,-.071,.115)*atXY+atPoint.y*.056)-.5;
  vec4 atMid=texture2D(atelierWeather,atXY*.86)-.5;
  float atTint=1.+atFine.b*atelierFinish.w;
  vec2 atSlope=atFine.rg*atelierFinish.z;
  float atView=1.-abs(dot(normalize(vViewPosition),nonPerturbedNormal));
  float atRim=atView*atView*atView;
  #if defined(AT_BOARDS)
    // Old varnish, polished traffic lanes and worn-through grain.
    float worn=1.-smoothstep(.016,.18,diffuseColor.r);
    float finish=smoothstep(.02,.33,atMid.r+.53*atAge.r-.21*atFine.a);
    float roll=sin(atX*6.2831853);
    atSlope+=atSeam*sign(atEdge)*.14+vec2(.008*roll+.006*atLight,0.);
    atTint*=1.+.32*atLight+.23*atAge.r+.18*atMid.b-.47*atCrack;
    diffuseColor.rgb*=mix(vec3(.96,.93,1.13),vec3(.88,.86,.98),finish);
    roughnessFactor=clamp(.216+(roughnessFactor-.255)*.68+.084*finish+
                    .041*atFine.a+.056*atLight+.109*worn+.23*atCrack,.154,.65);
  #elif defined(AT_BRICK)
    float clay=smoothstep(.16,.58,(diffuseColor.r-diffuseColor.b)/max(.04,diffuseColor.r));
    float lime=smoothstep(.11,.39,atAge.r+.44*atAge.b+.33*atMid.r+.25*atFine.b);
    float pits=clamp(length(mapN.xy)*1.5,0.,1.);
    atTint*=1.+.31*atAge.r+.18*atMid.r+.13*atAge.b-.19*pits;
    #ifdef AT_LIME
      diffuseColor.rgb*=mix(vec3(1.07,1.025,1.),vec3(.9,.75,.68),clay*(1.-lime));
    #else
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.95,.85,.89),clay);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.419,.338),(.075+.32*lime)*clay);
    #endif
    roughnessFactor=clamp(.85-.135*clay+.083*atFine.a+.145*atMid.g+.07*pits,.59,.99);
  #elif defined(AT_CAST)
    atTint*=1.+atAge.r*.41+atMid.r*.31+atAge.g*.18+atMid.b*.14;
    diffuseColor.rgb*=vec3(1.15,1.19,1.24);
    #ifdef AT_COLUMN
      diffuseColor.rgb*=vec3(1.4,1.52,1.7);
      atTint*=.85+.15*smoothstep(.02,.75,atPoint.y);
    #endif
    roughnessFactor=.81+.17*atMid.b+.14*atFine.a;
  #elif defined(AT_WOOD)
    float grain=atFine.b+.4*atMid.g;
    atTint*=1.+.21*atAge.r+.11*atMid.r+.17*grain;
    #ifdef AT_WALNUT
      diffuseColor.rgb*=vec3(1.23,1.105,.99);
    #else
      diffuseColor.rgb*=vec3(1.13,1.13,1.14);
    #endif
    roughnessFactor=clamp(roughnessFactor-.03+.13*atFine.a+.071*atMid.r,.28,.64);
  #elif defined(AT_STONE)
    float sparkle=smoothstep(.15,.35,atFine.b);
    diffuseColor.rgb+=vec3(.017,.015,.014)*sparkle;
    atTint*=1.+.29*atMid.r+.26*atAge.b;
    roughnessFactor=clamp(.139+.061*atMid.r+.065*atFine.a+.06*atAge.r,.082,.24);
    metalnessFactor=0.;
  #elif defined(AT_STEEL)
    atTint*=1.+atMid.r*.12+atAge.r*.11;
    roughnessFactor*=1.+.40*atFine.a+.19*atMid.b+.12*atAge.r;
  #elif defined(AT_PILE)
    float nap=.41*atAge.r+.27*atMid.r+.23*atMid.b;
    atTint*=1.+.68*nap+.21*atRim;
    roughnessFactor=.91+.125*atFine.a+.074*atAge.r;
    diffuseColor.rgb+=vec3(.013,.012,.012)*atRim;
  #elif defined(AT_CLOTH)
    atTint*=1.+.16*atMid.r+.15*atAge.b+.24*atRim;
    diffuseColor.rgb+=vec3(.018,.016,.015)*atRim;
    roughnessFactor+=.12*atFine.a+.12*atMid.r;
  #elif defined(AT_HIDE)
    atTint*=1.+.23*atAge.r+.22*atMid.b;
    roughnessFactor=clamp(roughnessFactor+.168*atMid.r+.083*atAge.r+.13*atFine.a,.23,.54);
  #else
    atTint*=1.+.10*atAge.r+.076*atMid.r;
    roughnessFactor*=1.+.13*atMid.r+.12*atFine.a;
  #endif
  diffuseColor.rgb*=max(.22,atTint);
  vec3 atDelta=atU*atSlope.x+atV*atSlope.y;
  normal=normalize(normal+atDelta-nonPerturbedNormal*dot(atDelta,nonPerturbedNormal));
  roughnessFactor=clamp(roughnessFactor,.065,1.);
}
`

export function finishes(m,renderer){
  if(!m?.isMeshStandardMaterial||prepared.has(m))return
  const key=m.name, props=recipe[key]
  if(!props)return
  const [kind,s,t,relief,density]=props
  const aniso=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  const flags={}
  if(key==='boards')flags.AT_BOARDS=1
  else if(key==='brick'||key==='lime'){
    flags.AT_BRICK=1
    flags.AT_BRICK_SCALE=key==='brick'?'0.387597':'0.478469'
    if(key==='lime')flags.AT_LIME=1
  }else if(key==='cast'||key==='slab'){
    flags.AT_CAST=1
    if(key==='cast')flags.AT_COLUMN=1
  }else if(kind!=='mineral')flags['AT_'+kind.toUpperCase()]=1
  if(key==='walnut')flags.AT_WALNUT=1
  if((flags.AT_BOARDS||flags.AT_BRICK||flags.AT_WOOD)&&!(m.map&&m.normalMap))return
  prepared.add(m)
  for(const tex of [m.map,m.normalMap,m.roughnessMap]){
    if(tex&&tex.anisotropy<aniso)tex.anisotropy=aniso
  }
  if(m.normalMap){
    const strength=({boards:1.2,brick:1.14,lime:1.22,slab:1.2,cast:1.23,oak:1.11,walnut:1.18,carpet:.73})[key]
    if(strength)m.normalScale.set(strength,strength)
  }
  const values={
    atelierDetail:{value:tile(kind,aniso)},
    atelierWeather:{value:tile('weather',aniso)},
    atelierFinish:{value:new T.Vector4(s,t,relief,density)}
  }
  const base=m.onBeforeCompile, previous=m.customProgramCacheKey()
  m.defines={...m.defines,...flags,AT_FINISH:1}
  m.customProgramCacheKey=()=>previous+'|atelier-finish-v1|'+JSON.stringify(flags)
  m.onBeforeCompile=function(shader,context){
    base.call(this,shader,context)
    Object.assign(shader.uniforms,values)
    if(flags.AT_BOARDS||flags.AT_BRICK)resample(shader,flags.AT_BOARDS?planks:masonry)
    shader.fragmentShader=uniforms+shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',detail+'\n#include <clearcoat_normal_fragment_begin>')
  }
  m.needsUpdate=true
}
