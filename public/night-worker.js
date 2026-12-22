// An explicit opt-in download stores one complete solo game. Do not
// cache online responses, lobby lookups, API calls or invitation codes.
const store = 'kvs-solo-v1'
const game = '/solo-offline.html'
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('message', (event) => {
  if (event.data !== 'keep-solo') return
  event.waitUntil(
    (async () => {
      try {
        const response = await fetch(game, { cache: 'no-store', credentials: 'omit' })
        if (!response.ok || !response.headers.get('Content-Type')?.includes('text/html'))
          throw Error('No download')
        const cache = await caches.open(store)
        await cache.put(game, response)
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
