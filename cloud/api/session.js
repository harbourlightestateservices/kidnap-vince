import { Sandbox } from '@vercel/sandbox'
import { readFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'

// A cohort accepts new games for ten minutes. An invitation still finds
// older rooms until the last match ends or its sandbox reaches its limit.
const port = 4385
const windowMs = 10 * 60_000
// Reserve only the original window up front. Each active crew can
// earn another half hour as the end approaches, up to four hours.
const lifetime = 45 * 60_000
const maximum = 4 * 60 * 60_000
const renewAt = 12 * 60_000
const prefix = 'vince-' + (process.env.VERCEL_ENV === 'production' ? 'live' : 'preview') + '-'
const sites = [
  ...new Set(
    [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL]
      .filter(Boolean)
      .map((host) => 'https://' + host),
  ),
]
const url = (box) => box.domain(port)
function roomInfo(box, renewal = 'auto') {
  const end = box.expiresAt?.getTime() ?? box.createdAt.getTime() + lifetime
  return {
    endpoint: url(box),
    remainingMs: Math.max(0, end - Date.now()),
    renewal: end >= box.createdAt.getTime() + maximum - 1000 ? 'final' : renewal,
  }
}
const read = async (base, path, timeout = 3000, headers) => {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(timeout),
    headers,
    cache: 'no-store',
  })
  if (!response.ok) throw Error('Room service returned ' + response.status)
  return response.json()
}
async function start(box) {
  try {
    await box.writeFiles([{ path: 'rooms.cjs', content: await readFile('server/rooms.cjs') }])
    await box.runCommand({
      cmd: 'node',
      args: ['rooms.cjs'],
      detached: true,
      env: {
        PORT: String(port),
        GAME_SITES: sites.join(','),
        GAME_ONLINE: '1',
      },
    })
  } catch (error) {
    await box.stop().catch(() => {})
    throw error
  }
}
async function openServer() {
  // New deployments start new rooms on their own server build. Existing
  // invitations can still find their original server through lookup().
  const build = (process.env.VERCEL_DEPLOYMENT_ID || 'current').slice(-10).toLowerCase()
  const name = prefix + build + '-' + Math.floor(Date.now() / windowMs)
  let box
  try {
    box = await Sandbox.getOrCreate({
      name,
      persistent: false,
      image: 'vercel/sandbox/node:24',
      ports: [port],
      networkPolicy: 'deny-all',
      resources: { vcpus: 1 },
      timeout: lifetime,
      onCreate: start,
    })
  } catch (error) {
    // Two players can create the first room of a time window together.
    if (error?.response?.status !== 409 && error?.status !== 409) throw error
    box = await Sandbox.get({ name })
  }
  const endpoint = url(box)
  for (let i = 0; i < 20; i++) {
    const health = await read(endpoint, '/health', 1500).catch(() => null)
    if (health?.game === 'stag-day' && health.online) return roomInfo(box)
    await sleep(300)
  }
  throw Error('Room service failed to start')
}
async function running() {
  // The service only supports namePrefix with alphabetical ordering. Walk
  // newest-first instead, stopping as soon as even an extended game has expired.
  const active = []
  const cutoff = Date.now() - maximum - 60_000
  let cursor
  do {
    const { sandboxes, pagination } = await Sandbox.list({
      sortBy: 'createdAt', sortOrder: 'desc', limit: 50, cursor,
    })
    for (const s of sandboxes) {
      if (s.createdAt <= cutoff) return active
      if (s.status === 'running' && s.name.startsWith(prefix)) active.push(s)
    }
    if (!sandboxes.length || cursor === pagination?.next) break
    cursor = pagination?.next
  } while (cursor)
  return active
}
async function matchRoom(box, code, lease) {
  const info = roomInfo(box)
  const ask = lease && info.renewal !== 'final' && info.remainingMs > 0 && info.remainingMs <= renewAt
  const result = await read(info.endpoint, '/api/has-room/' + code, 3500,
    ask ? { 'x-crew-lease': lease } : undefined)
  if (!result.exists) return null
  if (!ask || !result.renew || !box.expiresAt) return info
  // The room server grants only one request per cohort each minute,
  // even when all clients cross the threshold at the same time.
  const extra = box.createdAt.getTime() + maximum - box.expiresAt.getTime()
  if (extra < 1000) return roomInfo(box, 'final')
  try {
    await box.extendTimeout(Math.min(extra, 30 * 60_000), { signal: AbortSignal.timeout(8000) })
    return roomInfo(box)
  } catch {
    // The provider may be temporarily unreachable or have a lower plan
    // limit. Preserve the usable connection and the original deadline.
    return roomInfo(box, 'retry')
  }
}
// Warm functions remember only a routing hint. Re-check the running list
// and ask that server every time. Never cache a pass, user or room response.
const routes = new Map()
function remember(code, name) {
  if (routes.size >= 512) routes.delete(routes.keys().next().value)
  routes.set(code, name)
}
async function lookup(code, lease) {
  const boxes = await running()
  const preferred = code ? boxes.findIndex(b => b.name === routes.get(code)) : -1
  if (preferred >= 0) boxes.unshift(...boxes.splice(preferred, 1))
  const total = boxes.length
  let failed = 0, batchSize = preferred >= 0 ? 1 : 6
  const rows = []
  // Check an invited room's previous server alone. For a new code or an
  // expired hint, bound fan-out and stop as soon as the room is found.
  while (boxes.length) {
    const batch = boxes.splice(0, batchSize)
    batchSize = 6
    const results = await Promise.allSettled(batch.map(async ({ name }) => {
      const box = await Sandbox.get({ name })
      if (code) return matchRoom(box, code, lease)
      return read(url(box), '/api/lobbies')
    }))
    for (const [i, result] of results.entries()) {
      if (result.status === 'rejected') {
        failed++
        continue
      }
      if (code && result.value) {
        remember(code, batch[i].name)
        return result.value
      }
      if (!code) for (const row of result.value) {
        remember(row.code, batch[i].name)
        rows.push(row)
      }
    }
  }
  if (code) {
    if (failed) throw Error('Could not check all rooms')
    routes.delete(code)
    return null
  }
  if (failed && failed === total) throw Error('Room service unreachable')
  return rows.sort((a, b) => b.open - a.open)
}
let directory
function publicGames() {
  // Only concurrent refreshes share the work. A lock or departure must
  // disappear on the next refresh, including on a warm function instance.
  directory ??= lookup('').finally(() => { directory = undefined })
  return directory
}
export default async function session(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method === 'GET') return res.status(200).json(await publicGames())
    if (req.method !== 'POST') return res.status(405).end()
    if (!sites.includes(req.headers.origin)) return res.status(403).end()
    const code = new URL(req.url, 'https://game.local').searchParams.get('code') || ''
    if (code && !/^[A-Z0-9]{6}$/.test(code)) return res.status(400).end()
    const lease = req.headers['x-crew-lease']
    if (lease !== undefined && (!code || typeof lease !== 'string' || !/^[\da-f]{48}$/.test(lease)))
      return res.status(400).end()
    const info = code ? await lookup(code, lease) : await openServer()
    if (!info) return res.status(404).json({ error: 'Room not found' })
    return res.status(200).json(info)
  } catch (error) {
    console.error('Room service:', error.name, String(error.message).slice(0, 280))
    return res.status(503).json({ error: 'Room service unavailable. Please try again.' })
  }
}
