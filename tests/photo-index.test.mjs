import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
const root = 'public/screenshots/'
const groups = JSON.parse(readFileSync(root + 'album.json', 'utf8'))
const photos = groups.flatMap((g) => g.items)

function shape(name) {
  const bytes = readFileSync(root + 'frames/' + name + '.webp')
  if (bytes.toString('ascii', 8, 12) !== 'WEBP' || bytes.length !== bytes.readUInt32LE(4) + 8)
    throw Error('Damaged ' + name)
  const kind = bytes.toString('ascii', 12, 16)
  if (kind === 'VP8X') return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1]
  if (kind === 'VP8 ') return [bytes.readUInt16LE(26) & 16383, bytes.readUInt16LE(28) & 16383]
  if (kind === 'VP8L') {
    const d = bytes.readUInt32LE(21)
    return [(d & 16383) + 1, ((d >> 14) & 16383) + 1]
  }
  throw Error('Unknown file ' + name)
}

it('keeps existing screenshot links unique and the accessible count current', () => {
  const ids = photos.map(([id]) => id)
  expect(ids.length).toBeGreaterThanOrEqual(500)
  expect(new Set(ids).size).toBe(ids.length)
  expect(new Set(groups.map((g) => g.name)).size).toBe(groups.length)
  for (let i = 1; i <= 500; i++) expect(ids).toContain(String(i).padStart(3, '0'))
  const html = readFileSync(root + 'index.html', 'utf8')
  expect(html).toContain('id="total">' + photos.length + '<')
  expect(html).toContain('Explore ' + photos.length + ' screenshots')
})
it('publishes every screenshot with an intact preview and matching layout', () => {
  for (const [id, title, w, h] of photos) {
    expect(title).toBeTruthy()
    expect(shape(id), id + ' ' + title).toEqual([w, h])
    const [tw, th] = shape(id + 's')
    expect(Math.abs(th - (tw * h) / w), id + ' preview').toBeLessThanOrEqual(2.5)
  }
}, 30000)
