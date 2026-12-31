// node viewer/snack-export.mjs Atelier
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = resolve(process.argv[2] || '.', 'Vegan-Snacks.glb')
const bundle = await build({
  bundle: true, write: false, format: 'iife',
  stdin: {resolveDir: here, contents: `
    import { Scene, Box3 } from 'three'
    import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
    import { snackStand } from './snacks.js'

    window.exportStand = async () => {
      const scene = new Scene(), rack = snackStand()
      rack.name ||= 'Vegan snacks'
      rack.userData = {...rack.userData, units:'meters', up:'+Y', front:'+Z', anchor:'countertop'}
      scene.add(rack)
      const bytes = await new GLTFExporter().parseAsync(scene, {binary:true})
      // A loader round trip catches lost transforms and invalid texture encodes.
      const restored = (await new GLTFLoader().parseAsync(bytes, '')).scene
      const source = new Box3().setFromObject(scene, true)
      const check = new Box3().setFromObject(restored, true)
      if (check.isEmpty() || ![check.min.distanceTo(source.min),check.max.distanceTo(source.max)]
        .every(v => v < .0001)) throw Error('Invalid snack stand bounds after export')
      const reader = new FileReader()
      return new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(new Blob([bytes], {type:'model/gltf-binary'}))
      })
    }
  `}
})
const browser = await chromium.launch(process.env.CHROME ? {executablePath:process.env.CHROME} : {channel:'chrome'})
try {
  const page = await browser.newPage()
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const glb = Buffer.from(await page.evaluate(() => window.exportStand()), 'base64')
  const asset = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
  if (!asset.meshes?.length || !asset.images?.length || asset.images.some(i => i.bufferView == null)
    || asset.buffers.some(b => b.uri)) throw Error('Expected meshes and fully embedded textures')
  writeFileSync(out, glb)
  console.log(out, glb.length, 'bytes,', asset.meshes.length, 'meshes,', asset.images.length, 'images')
} finally {
  await browser.close()
}
