// Bake per-person shader features to a standard glTF material for export.
// The eyelid, jaw, smile and brow morphs keep their original vertex order.
import * as T from 'three'
import {portraitInputs} from './complexion.js'
const {abs,sin,exp,atan2,min,max,floor,ceil,hypot}=Math
const bell=(x,w)=>exp(-x*x/(w*w))
const smooth=T.MathUtils.smoothstep
const srgb=x=>255*(x<.0031308?12.92*x:1.055*max(0,x)**(1/2.4)-.055)

// Paint in UV space so even the fine ends of the brows follow their skin.
function pigment(g,image,w,h,{traits,tint}){
 const {position:p,uv,anatomy}=g.attributes,index=g.index.array
 const ink=[tint.r,tint.g,tint.b].map((c,i)=>srgb([.0095,.0048,.0027][i]+.32*min(c,[.093,.054,.029][i])))
 const sx=k=>uv.getX(k)*w-.5,sy=k=>(1-uv.getY(k))*h-.5
 for(let j=0;j<index.length;j+=3){
  const a=index[j],b=index[j+1],c=index[j+2]
  if(anatomy.getW(a)||max(p.getZ(a),p.getZ(b),p.getZ(c))<.027||min(p.getY(a),p.getY(b),p.getY(c))>.034)continue
  const ax=sx(a),bx=sx(b),cx=sx(c),ay=sy(a),by=sy(b),cy=sy(c)
  const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
  if(abs(det)<1e-8)continue
  for(let v=ceil(min(ay,by,cy));v<=max(ay,by,cy);v++)for(let u=ceil(min(ax,bx,cx));u<=max(ax,bx,cx);u++){
   const i=((by-cy)*(u-cx)+(cx-bx)*(v-cy))/det
   const k=((cy-ay)*(u-cx)+(ax-cx)*(v-cy))/det,l=1-i-k
   if(min(i,k,l)<-1e-6)continue
   const coord=axis=>1000*(i*p.getComponent(a,axis)+k*p.getComponent(b,axis)+l*p.getComponent(c,axis))
   const x=abs(coord(0)),y=coord(1),z=coord(2)
   const t=min(1,max(0,(x-12)/40))
   const byRoot=y-(12.7+1.24*sin(traits.z)+(4.63+traits.x*1.95)*sin(t*2.86)-1.5*t*t-3*traits.w*(1-t))
   const width=(3.62-.77*traits.x)*(1-.71*t*t)
   const stroke=.79+.17*sin(x*9-byRoot*(.68+t*4.32)+1.64*sin(x*3.72+traits.z))
   const brow=smooth(x,11.5,17)*(1-smooth(x,44,53))*bell(byRoot,width)*smooth(z,46,74)*stroke
   const lip=bell(x,22)*bell(y+62,7.6)*smooth(z,46,74)
   const beard=smooth(-y+x*.77,55,77)*(1-smooth(x,48,63))*smooth(-y,16,40)
   const moustache=bell(y+49+x*.2,5.6)*bell(x,21)
   const noise=sin(u*13.428+v*17.09)*47119
   const stubble=traits.y*min(1,beard+moustache)*smooth(z,28,57)*(1-lip)*(.26+.36*(noise-floor(noise)))
   const blush=.047*bell(x-37,21)*bell(y+24,16)*smooth(z,46,74)+.066*lip
   const amount=max(brow,stubble)
   for(let ch=0;ch<3;ch++){
    const q=(v*w+u)*4+ch
    image[q]=image[q]*(1-amount)*(1+blush*[1,-.65,-.4][ch])+ink[ch]*amount
   }
  }
 }
}

function chart(o,params){
 const g=o.geometry
 const {anatomy,uv,color}=g.attributes
 const source=o.material.map.image
 const w=source.width,h=source.height
 if(w<64)throw new Error('Call portraitsReady() before baking the face textures.')
 const scale=w/40,height=h+ceil(scale*20)+24
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=height
 const ctx=canvas.getContext('2d')
 ctx.drawImage(source,0,0)
 const pixels=ctx.getImageData(0,0,w,height)
 const rgb=pixels.data
 pigment(g,rgb,w,h,params)
 const ox=w*.5,oy=h+scale*10
 let iris
 for(let i=0;i<anatomy.count;i++){
  const kind=anatomy.getW(i)
  if(kind>.5){
   if(!iris)iris=[color.getX(i),color.getY(i),color.getZ(i)]
   uv.setXY(i,(ox+anatomy.getX(i)*scale)/w,1-(oy-anatomy.getY(i)*scale)/height)
   const v=anatomy.getZ(i),shade=(.65+.35*smooth(v,.01,.21))*(1-.66*smooth(v,.47,1))
   color.setXYZ(i,shade,shade,shade)
  }else if(kind<-.5){
   uv.setXY(i,.5,11/height)
   color.setXYZ(i,.039,.006,.008)
  }else uv.setY(i,1-(1-uv.getY(i))*h/height)
 }
 const {gaze}=params
 for(let v=h;v<height;v++)for(let u=0;u<w;u++){
  const x=(u+.5-ox)/scale-gaze.x,y=(oy-v-.5)/scale-gaze.y
  const r=hypot(x,y),a=atan2(y,x)
  const fibres=1+.18*(sin(a*61+.8*sin(a*14)+.34*r)+.68*sin(a*108-r*.6))
  const pupil=smooth(r,gaze.z-.06,gaze.z+.06),ring=smooth(r,4.55,5.67),rim=smooth(r,5.34,5.64)
  const shine=.88*bell(hypot(x+1.74,y-1.41),.53)+.25*bell(hypot(x+.55,y-1.69),.32)
  const q=(v*w+u)*4
  for(let j=0;j<3;j++){
   const pigment=iris[j]*fibres*(1.14+.33*bell(r-3.4,1))
   const inner=.003*(1-pupil)+(pigment*(1-ring)+.011*ring)*pupil
   const white=[.49,.409,.35][j]*(1-[.44,.69,.74][j]*smooth(abs(x),6,13))
   rgb[q+j]=v>=height-22?255:srgb(inner*(1-rim)+white*rim+shine)
  }
  rgb[q+3]=255
 }
 ctx.putImageData(pixels,0,0)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.name=o.name+' · skin and iris atlas'
 o.material=new T.MeshStandardMaterial({name:o.material.name,vertexColors:true,map,roughness:.53})
 uv.needsUpdate=color.needsUpdate=true
 g.deleteAttribute('anatomy')
}

export function bakeFaces(scene){
 scene.traverse(o=>{
  if(!o.isMesh||!o.geometry.attributes.anatomy)return
  const params=portraitInputs(o.material)
  if(params)chart(o,params)
 })
}
