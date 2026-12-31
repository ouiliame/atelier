// Apparent hour angle from Julian centuries since J2000. NOAA solar calculator,
// gml.noaa.gov/grad/solcalc/solareqns.PDF. World +Z looks 45.36° true.
// Astronomical altitude is geometric, with refraction only in the drawn disc.
import {origin} from './sf-data.js'
const rad=Math.PI/180,{sin,cos,asin,acos,atan2}=Math
export const axis=45.36
export const defaultDate='2026-12-29'
const zone=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hourCycle:'h23',hour:'numeric'})
const [lat,lon]=origin
const limit=v=>Math.max(0,Math.min(1,v))
function step(a,b,x){const t=limit((x-a)/(b-a));return t*t*(3-2*t)}
export function solar(date,minute){
 const day=Date.parse(date+'T00:00:00Z')
 // The editor only spans 04:00 to 22:00, after either DST transition.
 const zoneHours=+zone.format(day+20*3600000)-20
 const T=((day/86400000)+(minute/60-zoneHours)/24-10957.5)/36525
 const L=(280.46646+T*(36000.76983+.0003032*T))%360 *rad
 const m=(357.52911+T*(35999.05029-.0001537*T))*rad
 const e=.016708634-T*(.000042037+.0000001267*T)
 const C=sin(m)*(1.914602-T*(.004817+.000014*T))+sin(2*m)*(.019993-.000101*T)+sin(3*m)*.000289
 const w=(125.04-1934.136*T)*rad
 const lambda=L+(C-.00569-.00478*sin(w))*rad
 const ob=(23+(26+(21.448-T*(46.815+T*(.00059-.001813*T)))/60)/60+.00256*cos(w))*rad
 const dec=asin(sin(ob)*sin(lambda)), y=Math.tan(ob/2)**2
 const eq=4/rad*(y*sin(2*L)-2*e*sin(m)+4*e*y*sin(m)*cos(2*L)-.5*y*y*sin(4*L)-1.25*e*e*sin(2*m))
 const noon=720-4*lon-eq+60*zoneHours,ha=(minute-noon)*rad/4
 const phi=lat*rad
 const altitude=asin(sin(phi)*sin(dec)+cos(phi)*cos(dec)*cos(ha))/rad
 const azimuth=(360+atan2(-cos(dec)*sin(ha),cos(phi)*sin(dec)-sin(phi)*cos(dec)*cos(ha))/rad)%360
 return {zoneHours,noon,dec,altitude,azimuth,bearing:axis-azimuth}
}
export const skies={
 morning:{name:'Morning',angle:11,mist:94,glow:91,ev:0,fog:.045,clouds:31},
 high:{name:'Sunbreak',angle:29,mist:52,glow:67,ev:-8,fog:.032,clouds:22},
 pearl:{name:'Dawn',angle:-2.7,mist:79,glow:95,ev:8,fog:.069,clouds:48},
 amber:{name:'Golden hour',angle:7.1,pm:true,mist:98,glow:97,ev:0,fog:.06,clouds:35},
 sunset:{name:'Sunset',angle:-.54,pm:true,mist:79,glow:97,ev:7,fog:.043,clouds:57},
 dusk:{name:'Dusk',angle:-6.7,pm:true,mist:50,glow:114,ev:10,fog:.075,clouds:45}
}
export function presetTime(id,date){
 const {angle,pm}=skies[id]
 let minute=720
 for(let pass=0;pass<3;pass++){
  const {noon,dec}=solar(date,minute)
  const phi=lat*rad
  const cosH=(sin(angle*rad)-sin(phi)*sin(dec))/(cos(phi)*cos(dec))
  minute=noon+(pm?1:-1)*4/rad*acos(Math.min(1,Math.max(-1,cosH)))
 }
 return Math.round(minute)
}
export function solarSettings(settings){
 const {altitude,azimuth,bearing}=solar(settings.date,settings.minute)
 const night=1-step(-7,2,altitude)
 const strength=step(-.45,4,altitude)*(1-.85*settings.fog)*(1-step(46,100,settings.clouds))*(1-(settings.rain||0))
 return Object.assign(settings,{altitude,azimuth,bearing,night,strength})
}
