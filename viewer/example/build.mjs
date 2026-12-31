import { build } from 'esbuild'
import { cpSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = fileURLToPath(new URL('.', import.meta.url))
const out = resolve(here, '../../dist/example')
mkdirSync(out, { recursive: true })
cpSync(resolve(here, 'index.html'), resolve(out, 'index.html'))
cpSync(resolve(here, '../redaction.woff2'), resolve(out, '../redaction.woff2'))
const catalog = JSON.parse(readFileSync(resolve(here,'../../Atelier/Catalog.json')))
for (const {file} of Object.values(catalog)) {
  cpSync(resolve(here, '../../Atelier', file), resolve(out, file))
}
await build({
  entryPoints: [resolve(here, 'main.js')],
  outfile: resolve(out, 'example.js'), format: 'esm', bundle: true, minify: true,
  legalComments: 'inline', target: 'es2022'
})
console.log('Built the model library with', Object.keys(catalog).length, 'GLBs.')
