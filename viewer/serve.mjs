import { context } from 'esbuild'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const servedir = fileURLToPath(new URL('../dist/', import.meta.url))
if (!existsSync(servedir + 'index.html')) throw Error('Run npm run build --prefix viewer first.')
const server = await context({})
const { port } = await server.serve({ host: '127.0.0.1', port: Number(process.env.PORT || 4140), servedir })
console.log('Tour       http://127.0.0.1:' + port + '/')
console.log('Library    http://127.0.0.1:' + port + '/example/')
