import {tools} from './decor.js'
import {axis} from './solar.js'
import * as T from 'three'
const a=T.MathUtils.degToRad(axis), C=Math.cos(a), S=Math.sin(a)
// East/north in the survey, m NAVD88. The loft occupies the top floor.
// The sill datum and the plan centre are estimates from the lease drawing.
export function world(e,n,h){
 return new T.Vector3(24.5-e*C+n*S,h-39.5,-10.225+e*S+n*C)
}
// Frame the actual windows. The Federal Building is visible in the opening
// above the thermal carafes and the hills clear the low roofs facing Minna.
export const sunsetView={id:'Sunset',name:'Sunset',sky:'sunset',pos:[.082,14.666,1.621],target:[-.518,15.306,1.631],lens:38}
export const kitchenSunset={id:'KitchenSunset',name:'Coffee bar',sky:'sunset',pos:[22.004,11.11,1.686],target:[22.255,12.11,1.665],lens:24}
export const federalView={id:'Federal',name:'Federal Building',sky:'sunset',pos:[22.16,11.606,1.682],target:[22.48,12.606,1.759],lens:63}
export const skylineView={id:'Skyline',name:'Mission Street',sky:'amber',pos:[48.66,11.94,1.578],target:[49.82,11.78,1.66],lens:34}
export const waterfallView={id:'Waterfall',name:'Waterfall',sky:'dusk',pos:[31.22,2.36,1.26],target:[32.45,.32,.943],lens:22}
export function transom(model){
 const root=model.children.find(o=>/^02/.test(o.name))
 // The narrow top light in the left bay tilts into the room.
 const holder=new T.Group()
 root.add(holder)
 const {box,cylinder,flush}=tools(holder),edge=0x282828
 const w=.659,h=.565,lift=.082
 const x=22.91,y=13.751,z=1.717
 for(const i of [-1,1]){
  box([x+i*(w/2-.027),y-lift/2,z+h/2],[.054,.044,h+.007],edge,'satin',.004,[Math.atan2(lift,h),0,0])
  box([x,y-(i+1)*lift/2,z+(h-.047)*(i+1)/2+.0235],[w,.046,.047],edge,'satin',.003)
 }
 cylinder([x,y-lift-.029,z+h-.019],.017,.032,0x896742,'metal',16,[Math.PI/2,0,0])
 box([x+.009,y-lift-.057,z+h-.073],[.014,.023,.119],0x544035,'metal',.003,[.09,-.17,0])
 flush()
}
