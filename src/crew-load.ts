import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import { restoreCastFile } from '../shared/cast-packing.mjs'
import { asset, portable } from './assets'

// Keep the first portrait early and bound the number of simultaneous decodes.
// One heavy model cannot admit an unlimited queue into a low-memory WebView.
export async function crewLoads<T>(
  seats: T[],
  limit: number,
  load: (seat: T) => Promise<void>,
  present: (seat: T) => Promise<void>,
) {
  const count = Math.max(1, Math.min(seats.length,limit))
  const work = seats.slice(0, count).map(load)
  for (let i = 0; i < seats.length; i++) {
    const slot = i % count
    await work[slot]
    if (i + count < seats.length) work[slot] = load(seats[i+count])
    await present(seats[i])
  }
}

// Reset the timeout whenever data arrives. A slow mobile link can still finish.
async function transfer(src: string) {
  const request = new AbortController()
  let id = 0
  function heartbeat() {
    clearTimeout(id)
    id = window.setTimeout(() => request.abort(), 14_000)
  }
  try {
    heartbeat()
    const response = await fetch(asset(src), { signal: request.signal })
    if (!response.ok) throw Error('Crew model unavailable')
    const compressed=src.endsWith('.crew')
    const inflate=(bytes:ArrayBuffer)=>Uint8Array.from(gunzipSync(new Uint8Array(bytes))).buffer
    if (!response.body || typeof TransformStream!=='function' || typeof response.body.pipeThrough!=='function') {
      const bytes=await response.arrayBuffer()
      return compressed?inflate(bytes):bytes
    }
    const stream = response.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, controller) {
        heartbeat()
        controller.enqueue(chunk)
      },
    }))
    if (compressed && typeof DecompressionStream === 'function') {
      let decoder
      try { decoder=new DecompressionStream('gzip') } catch {}
      if(decoder)return await new Response(stream.pipeThrough(decoder)).arrayBuffer()
    }
    const bytes = await new Response(stream).arrayBuffer()
    return compressed?inflate(bytes):bytes
  } finally {
    clearTimeout(id)
  }
}
export async function loadCrewModel(loader: GLTFLoader, name: string) {
  const root = '/cast/' + name
  if (typeof window === 'undefined') return loader.loadAsync(root + '.glb')
  try {
    const bytes = await transfer(root + '.crew')
    const model = restoreCastFile(new Uint8Array(bytes))
    return await loader.parseAsync(model.buffer,'')
  } catch (error) {
    if (portable) throw error
    // Also covers a stale cache, an interrupted download or an older static host.
    return await loader.parseAsync(await transfer(root + '.glb'), '')
  }
}
