// Produce a static web release from the same assets as the offline edition.
// Only derived runtime files go to the host, never the input media or master.
import {readFileSync,writeFileSync,mkdirSync,statSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {packScene} from './pack-scene.mjs'
import {gunzipSync} from 'node:zlib'
import sharp from 'sharp'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const here=dirname(fileURLToPath(import.meta.url))
const out=resolve(here,'../dist')
const source=resolve(here,'../Atelier')
const read=path=>readFileSync(resolve(here,path),'utf8')
const dist=file=>resolve(out,file)
const put=(file,data)=>writeFileSync(dist(file),data)
for(const f of ['views','thumbs','model'])mkdirSync(dist(f),{recursive:true})
// Keep immutable room segments paired with their own byte counts when
// the host or an existing tab still caches the previous deployment.
const versioned=file=>file+'?v='+createHash('sha256').update(readFileSync(dist(file))).digest('hex').slice(0,12)
const offline=read(resolve(source,'Explore.html'))
function element(id){
 const start=offline.indexOf('<script id="'+id+'"')
 assert(start!==-1)
 return offline.slice(offline.indexOf('>',start)+1,offline.indexOf('</script>',start))
}
const fullViews=JSON.parse(element('views'))
const views=fullViews.map(({src,...v})=>{
 const filename=v.id+(v.dusk?'-dusk':'')+'.webp'
 return {...v,src:'views/'+filename,thumb:'thumbs/'+filename}
})
assert.equal(new Set(views.map(v=>v.src)).size,views.length)
for(const v of views) {
 const image=sharp(resolve(source,'Previews',v.src.split('/')[1].replace('.webp','.jpg')))
 await image.clone().webp({quality:89}).toFile(dist(v.src))
 await image.resize(304,190).webp({quality:84}).toFile(dist(v.thumb))
}
await sharp(resolve(here,'practice.jpg')).webp({quality:88}).toFile(dist('practice.webp'))
put('CREDITS.md',read('../Atelier/Credits.md').replaceAll('../viewer/Redaction-LICENSE.txt','Redaction-LICENSE.txt'))
put('Redaction-LICENSE.txt',read('Redaction-LICENSE.txt'))
mkdirSync(dist('LICENSES'),{recursive:true})
for(const file of ['LICENSE.md','LICENSES/MIT.txt','LICENSES/CC-BY-4.0.txt'])put(file,read('../'+file).replaceAll('](Atelier/Credits.md)','](CREDITS.md)'))
put('LICENSES/Three.txt',read('node_modules/three/LICENSE'))
put('.nojekyll','')
const model=resolve(source,'Atelier.glb')
let code=read('viewer.js')
function replace(a,b){
 assert(code.includes(a),a)
 code=code.replace(a,()=>b)
}
code=code.slice(0,code.indexOf('function unpack('))+read('web-loader.js')+'\n'+code.slice(code.indexOf('async function init()'))
replace('async function init(){','async function init(){\n const payload=loadRoom()')
replace('lighting=daylight({scene,renderer,coarse})','const {asset}=await payload\n lighting=daylight({scene,renderer,coarse})')
replace('lastFrame=full','lastFrame=full\n refineRoom()')
replace("parseAsync(unpack(),'')","parseAsync(asset,'')")
replace('img.src=view.src',"img.decoding='async';img.fetchPriority='low';img.src=view.thumb||view.src")
replace("if(stills.length)select(current,'gallery')","if(stills.length){select(current,'gallery');preview.src=practice.src}")
replace('preview.src=view.src', "if(!pending||!autoOpen)preview.src=view.src")
replace("if(automatic&&autoOpen&&stills.length)select(current,'gallery')","if(automatic&&autoOpen&&stills.length){autoOpen=false;select(current,'gallery')}")
replace("notice(renderer?'The model could not load. Open Atelier.glb in a 3D viewer.':'3D needs WebGL 2. The gallery and PNG export still work.',6500)", "notice('Could not open the model. Try Virtual tour again or browse the gallery.',5500)")
replace("$('gallery').onclick=()=>{","$('gallery').onclick=()=>{\n if(pending)notice('')")
replace("if(automatic&&practice.src){", "if(automatic&&practice.src){")
// Decode and round-trip check the exact format the hosted viewer consumes.
const {field,bounds}=await import('./field.js')
const raw=gunzipSync(Buffer.from(field,'base64'))
assert.equal(raw.length,bounds.reduce((n,b)=>n*b,8))
const {size,pages,irradiance,textures}=packScene(model,raw,put)
const {default:faces}=await import('./heads-data.js')
faces.maps=faces.maps.map((url,i)=>{
 const path='model/tone-'+i+'.jpg'
 put(path,Buffer.from(url.split(',')[1],'base64'))
 return versioned(path)
})
const assets={name:'studio-maps',setup(api){
 api.onLoad({filter:/\/field\.js$/},()=>({contents:'export const bounds='+JSON.stringify(bounds)+';export let field;export function setIrradiance(data){field=data}'}))
 api.onLoad({filter:/\/heads-data\.js$/},()=>({contents:'export default '+JSON.stringify(faces)}))
}}
const result=await build({absWorkingDir:here,plugins:[assets],stdin:{contents:code,resolveDir:here,sourcefile:'viewer.js'},bundle:true,write:false,minify:true,legalComments:'inline',target:'es2020',define:{LIGHT_FILE:JSON.stringify(irradiance),ROOM_FILES:JSON.stringify(pages),SURFACE_FILES:JSON.stringify(textures),ROOM_SIZE:String(size)}})
put('viewer.js',result.outputFiles[0].contents)
const css=offline.match(/<style>([\s\S]+?)<\/style>/)[1]
const html=read('index.html')
 .replace('<title>The Virtual Tour · The Atelier</title>',`<title>The Virtual Tour · The Atelier</title>
<meta name="description" content="Explore the seventh floor of The Atelier in San Francisco, from a morning at the worktables to the opening night performance.">
<meta name="theme-color" content="#240a12">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="preload" href="practice.webp" as="image" fetchpriority="high">
<script defer src="${versioned('viewer.js')}"></script>
${[irradiance,...pages].map(v=>'<link rel="preload" href="'+v.path+'" as="fetch" crossorigin="anonymous">').join('\n')}`)
 .replace('<img id="preview"', '<img id="preview" src="practice.webp" fetchpriority="high"')
 .replace('__CSS__',()=>css)
 .replace('__POSTER__','practice.webp')
 .replace('__VIEWS__',()=>JSON.stringify(views.map(v=>({...v,src:versioned(v.src),thumb:versioned(v.thumb)}))))
 .replace('__LICENSES__',()=>element('library-licenses'))
 .replace(/<script id="asset"[\s\S]*?<\/body>/,'</body>')
assert(!html.includes('__MODEL__'))
put('index.html',html)
put('icon.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 54 54"><rect width="54" height="54" rx="11" fill="#240a12"/><path transform="translate(6 12) scale(.88)" d="M2 30V9a6 6 0 0 1 12 0v21M18 30V9a6 6 0 0 1 12 0v21M34 30V9a6 6 0 0 1 12 0v21M2 14h12m4 0h12m4 0h12" stroke="#ebc58e" fill="none" stroke-width="2.5"/></svg>')
for(const v of views)for(const file of [v.thumb,v.src])assert(statSync(dist(file)).size>0)
console.log('Verified',pages.length,'geometry pages,',views.length,'gallery images and',textures.length,'full-resolution surface downloads.')
