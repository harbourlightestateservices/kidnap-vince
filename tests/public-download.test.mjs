import { it, expect } from 'vitest'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { compactCast } from '../tools/cast-packing.mjs'
import { restoreCastFile } from '../shared/cast-packing.mjs'

it('uses a portable gzip header so an unchanged download keeps its checksum across hosts', async () => {
  const bytes = await compactCast('Brandon')
  expect(bytes[9]).toBe(255)
  expect(readFileSync('public/cast/Brandon.glb').equals(restoreCastFile(gunzipSync(bytes)))).toBe(true)
})
