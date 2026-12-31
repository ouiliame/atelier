import { readFileSync } from 'node:fs'
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
export const licenses = ['three/LICENSE','@fontsource-variable/manrope/LICENSE','@fontsource/ibm-plex-mono/LICENSE','esbuild/LICENSE.md']
  .map(p=> p+'\n'+read('node_modules/'+p)).concat(read('Redaction-LICENSE.txt'),read('../LICENSE.md'),read('../LICENSES/MIT.txt')).join('\n\n')
