import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto'
import { gzipSync, gunzipSync } from 'node:zlib'
import { readable, type Bookmark } from './bookmark.ts'

// All cohorts running the same release verify each other's rest points.
// The key is compiled into the private room process only. Development
// rest points last for the lifetime of that server.
const key = process.env.KVS_REST_KEY || randomBytes(32).toString('base64url')
const mac = (body: Buffer) => createHmac('sha256', key).update('kvs-night/1').update(body).digest()
export function seal(b: Bookmark) {
  const data = gzipSync(JSON.stringify(b))
  return Buffer.concat([mac(data), data]).toString('base64url')
}
export function unseal(text: unknown): Bookmark | undefined {
  if (typeof text !== 'string' || text.length < 60 || text.length > 48000 || !/^[a-zA-Z0-9_-]+$/.test(text))
    return
  try {
    const bytes = Buffer.from(text, 'base64url')
    const data = bytes.subarray(32)
    if (!timingSafeEqual(bytes.subarray(0, 32), mac(data))) return
    const saved = JSON.parse(gunzipSync(data, { maxOutputLength: 384 * 1024 }).toString('utf8'))
    if (readable(saved)) return saved
  } catch {
    return
  }
}
