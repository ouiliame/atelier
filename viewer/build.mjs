import {licenses} from './licenses.mjs'
import { build } from 'esbuild'
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { resolve, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const dir = resolve(process.argv[2] || resolve(here,'../Atelier'))
const read = p => readFileSync(resolve(here,p),'utf8')
const data = p => readFileSync(resolve(here,p),'base64')
const safe = s => s.replace(/<\/script/gi, '<\\/script')
const app = (await build({absWorkingDir:here,entryPoints:['viewer.js'],bundle:true,write:false,minify:true,legalComments:'inline',target:'es2020'})).outputFiles[0].text
const presets=JSON.parse(read(resolve(dir,'Views.json')))
const priority=['Dining','Studio','Tea','Kitchen','Sofa','Commons','Salon','West','Workshop','Events']
const findView=k=>presets.find(v=>v.file.endsWith('/'+k+'.jpg'))
const order=priority.map(findView).filter(Boolean)
const stills=[...order,...presets.filter(v=>!order.includes(v))]
for(const k of ['Dining','Tea','Studio','Kitchen']){
 const v=findView(k)
 if(!v)continue
 const file=v.file.replace('.jpg','-dusk.jpg')
 if(existsSync(resolve(dir,file)))stills.push({...v,file,name:v.name+' · Dusk',dusk:true})
}
const views = stills.map(({name,pos,target,lens,file,dusk})=>{
  const path=file&&resolve(dir,file)
  const mime = path && ({'.jpg':'jpeg','.jpeg':'jpeg','.png':'png','.webp':'webp'})[extname(path).toLowerCase()]
  const src=path&&mime&&existsSync(path)?'data:image/'+mime+';base64,'+data(path):null
  if (!src) console.warn('No preview for',name)
  return {name,pos,target,lens,src,dusk,id:file.split('/').at(-1).split('.')[0].split('-')[0]}
})
if (!views.length) throw new Error('No camera views available')
const font='node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2'
const mono='node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2'
const style=read('style.css').replace('__RED__',data('redaction.woff2')).replace('__ATELIER__',data('atelier.svg')).replace('__FONT__',data(font)).replace('__MONO__',data(mono))
const poster=resolve(here,'practice.jpg')
const src=read('index.html').replace('__POSTER__',()=>existsSync(poster)?'data:image/jpeg;base64,'+data(poster):'').replace('__CSS__',()=>style)

 .replace('__CODE__',()=>safe(app)).replace('__LICENSES__',()=>safe(licenses))
 .replace('__VIEWS__',()=>safe(JSON.stringify(views)))
const out=resolve(dir,'Explore.html')
writeFileSync(out,src.replace('__MODEL__',()=>data(resolve(dir,'Atelier.glb'))))
console.log(out,'·',views.length,'views ·',(statSync(out).size/1048576).toFixed(1),'MiB')
