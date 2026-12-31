import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { zstdDecompressSync } from 'node:zlib'

const root = fileURLToPath(new URL('../Atelier/', import.meta.url))
const read = name => readFileSync(resolve(root, name))
function glb(file) {
  const bytes = read(file)
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF', file)
  assert.equal(bytes.readUInt32LE(8), bytes.length, file)
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
  assert.equal(doc.asset.version, '2.0')
  assert.match(doc.asset.copyright, /CC BY 4\.0/, file)
  assert.ok(doc.buffers.every(buffer => !buffer.uri), file)
  assert.ok((doc.images || []).every(image => image.bufferView != null), file)
  return doc
}
const catalog = JSON.parse(read('Catalog.json'))
const list = Object.entries(catalog)
for (const [id, item] of list) {
  const doc = glb(item.file)
  assert.ok(existsSync(resolve(root, 'Thumbnails', id + '.jpg')), id)
  const min = Array(3).fill(Infinity), max = Array(3).fill(-Infinity)
  let triangles = 0
  for (const mesh of doc.meshes) for (const p of mesh.primitives) {
    const pos = doc.accessors[p.attributes.POSITION]
    triangles += doc.accessors[p.indices].count / 3
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], pos.min[axis])
      max[axis] = Math.max(max[axis], pos.max[axis])
    }
  }
  assert.equal(triangles, item.triangles, id)
  assert.ok(Math.abs(min[1]) < .0001, id + ' should rest on the ground')
  assert.ok(item.dimensions_xyz_m.every((value, i) => Math.abs(max[i] - min[i] - value) < .0001), id)
}
assert.ok(glb('Atelier.glb').scenes[0].nodes.length >= 15)
assert.ok(glb('Sword-Practice.glb').animations.length)
glb('Vegan-Snacks.glb')
const actors = readdirSync(resolve(root, 'Residents')).filter(f => f.endsWith('.glb'))
for (const file of actors) {
  const doc = glb('Residents/' + file)
  assert.equal(doc.skins[0].joints.length, 59)
  assert.ok(doc.animations[0].channels.length)
}
const master = zstdDecompressSync(read('Atelier.blend'))
assert.equal(master.subarray(0, 7).toString(), 'BLENDER')
for (const path of ['/Users/', '/home/', '/var/folders/']) {
  assert.ok(!master.includes(path), 'Run src/prepare.py on a copy of the Blender master first.')
  for (const name of readdirSync(resolve(root, 'Previews')).filter(f => f.endsWith('.jpg'))) {
    assert.ok(!read('Previews/' + name).includes(path), 'Remove local render metadata from ' + name)
  }
}
console.log('Verified', list.length, 'standalone modules,', actors.length, 'animated residents, the room, practice, snacks and asset metadata.')
