// Reuse one HDR, mipmapped reflection for the dominant polished surface.
// The clip plane coincides with the stone counter or the parquet.
import * as T from 'three'
export function reflector(renderer){
 const buffer=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const lens=new T.PerspectiveCamera(),dir=new T.Vector3()
 const clip=new T.Plane(),c=new T.Vector4(),q=new T.Vector4()
 const projection=new T.Matrix4()
 const uniforms={silver:{value:null},mirrorPlane:{value:-1},mirrorView:{value:projection}}
 function capture(scene,camera,fast,settings,w,h){
  uniforms.silver.value=null
  uniforms.mirrorPlane.value=-1.
  const level=settings.counter||0
  if(camera.position.y<level+.09||fast)return
  const x=Math.min(1280,Math.ceil(w*.5))
  buffer.setSize(x,Math.ceil(h*x/w))
  camera.getWorldDirection(dir)
  lens.position.copy(camera.position);lens.position.y=2*level-lens.position.y
  dir.y=-dir.y
  lens.up.set(0,1,0).applyQuaternion(camera.quaternion);lens.up.y*=-1
  lens.lookAt(dir.add(lens.position))
  lens.updateMatrixWorld()
  lens.projectionMatrix.copy(camera.projectionMatrix)
  projection.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
  clip.normal.set(0,1,0);clip.constant=-level-.003
  clip.applyMatrix4(lens.matrixWorldInverse)
  c.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant)
  const p=lens.projectionMatrix.elements
  q.set(Math.sign(c.x)/p[0],Math.sign(c.y)/p[5],-1,(1+p[10])/p[14])
  c.multiplyScalar(2/c.dot(q))
  p[2]=c.x;p[6]=c.y;p[10]=c.z+1;p[14]=c.w
  lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
  renderer.setRenderTarget(buffer)
  renderer.render(scene,lens)
  uniforms.silver.value=buffer.texture
  uniforms.mirrorPlane.value=level
 }
 return {uniforms,capture}
}
