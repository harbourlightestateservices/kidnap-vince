import { describe, it, expect } from 'vitest'
import { gunzipSync, gzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { prepareCastFile, restoreCastFile } from '../shared/cast-packing.mjs'
import { names } from '../shared/data'
import { crewLoads } from '../src/crew-load'

describe('crew boarding', () => {
  it.each(names)('restores every joint, colour and vertex of %s byte for byte', (name) => {
    const original = readFileSync('public/cast/' + name + '.glb')
    const compressed = gzipSync(prepareCastFile(original))
    expect(compressed.length).toBeLessThan(original.length * 0.49)
    const unpacked = restoreCastFile(new Uint8Array(gunzipSync(compressed)))
    expect(original.equals(unpacked)).toBe(true)
  })
  it('rejects a truncated file before handing it to the renderer', () => {
    expect(() => restoreCastFile(new Uint8Array(32))).toThrow()
    const encoded = prepareCastFile(readFileSync('public/cast/Brandon.glb'))
    expect(() => restoreCastFile(encoded.subarray(0,encoded.length-1))).toThrow()
  })
  it('bounds data in flight even when the first actor is slow and preserves seat order', async () => {
    const started: number[] = [], shown: number[] = []
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    const run = crewLoads([0,1,2,3,4], 2, async i => {
      started.push(i)
      if (i === 0) await gate
    }, async i => { shown.push(i) })
    await Promise.resolve()
    await Promise.resolve()
    expect(started).toEqual([0,1])
    expect(shown).toEqual([])
    release()
    await run
    expect(shown).toEqual([0,1,2,3,4])
    expect(started).toEqual(shown)
  })
})
