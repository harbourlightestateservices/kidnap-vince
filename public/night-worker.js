// An explicit opt-in download stores one complete solo game. Do not
// cache online responses, lobby lookups, API calls or invitation codes.
const store = 'kvs-solo-v1'
const game = '/solo-offline.html'
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('message', (event) => {
  if (event.data !== 'keep-solo' || !event.ports[0]) return
  event.waitUntil(
    (async () => {
      try {
        const options = { cache: 'no-store', credentials: 'omit' }
        const metadata = await fetch('/solo-version.json', options)
        if (!metadata.ok) throw Error('Version unavailable')
        const { bytes, sha256 } = await metadata.json()
        if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > 64 * 1024 * 1024 ||
          typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) throw Error('Invalid version')
        const response = await fetch(game, options)
        if (response.status !== 200 || response.redirected || !response.headers.get('Content-Type')?.includes('text/html'))
          throw Error('No download')
        const track = event.ports[1]
        let received = 0, sent = -1
        const body = track && response.body && typeof TransformStream==='function'
          ? new Response(response.body.pipeThrough(new TransformStream({
            transform(data, controller) {
              received += data.byteLength
              const percent = Math.floor(received * 100 / bytes)
              if(percent!==sent){
                sent = percent
                track.postMessage({loaded:received,total:bytes})
              }
              controller.enqueue(data)
            }
          }))) : response
        const doc = await body.arrayBuffer()
        track?.postMessage({verifying:true})
        if (doc.byteLength !== bytes) throw Error('Incomplete copy')
        const digest = await self.crypto.subtle.digest('SHA-256', doc)
        const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('')
        if (actual !== sha256) throw Error('Revision changed')
        // A single atomic replacement keeps the old copy on network,
        // storage or version errors. Do not carry over Content-Encoding.
        const cache = await caches.open(store)
        await cache.put(game, new Response(doc, { headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'X-Solo-Revision': sha256,
          'X-Content-Type-Options':'nosniff',
          'Referrer-Policy':'no-referrer',
        }}))
        event.ports[0].postMessage(true)
      } catch {
        event.ports[0].postMessage(false)
      }
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const req = event.request,
    url = new URL(req.url)
  if (
    req.method !== 'GET' ||
    req.mode !== 'navigate' ||
    url.origin !== self.location.origin ||
    !['/', '/index.html', game].includes(url.pathname)
  )
    return
  event.respondWith(
    (async () => {
      try {
        const response = await fetch(req)
        if (response.ok || response.status < 500) return response
      } catch {}
      const cache = await caches.open(store)
      const response = await cache.match(game)
      return (
        response ||
        new Response('Go online to download Kidnap Vince for offline play.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain' },
        })
      )
    })(),
  )
})
