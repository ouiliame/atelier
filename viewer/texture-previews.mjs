// Batch the image work in one Node process so the scene builder can remain
// synchronous. Read slices from the GLB instead of sending megabytes on stdin.
import { readFileSync } from 'node:fs'
import sharp from 'sharp'

const [, , file, ranges] = process.argv
const glb = readFileSync(file)
const previews = {}
for (const [id, offset, size] of JSON.parse(ranges)) {
  const thumbnail = await sharp(glb.subarray(offset, offset + size))
    .resize(384, 384, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 86 }).toBuffer()
  previews[id] = thumbnail.toString('base64')
}
process.stdout.write(JSON.stringify(previews))
