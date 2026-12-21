import { Sandbox } from '@vercel/sandbox'
import { readFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'

// A cohort accepts new games for ten minutes. An invitation still finds
// older rooms until the last match ends or its sandbox reaches its limit.
const port = 4385
const windowMs = 10 * 60_000
const lifetime = 45 * 60_000
const prefix = 'vince-' + (process.env.VERCEL_ENV === 'production' ? 'live' : 'preview') + '-'
const sites = [
  ...new Set(
    [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL]
      .filter(Boolean)
      .map((host) => 'https://' + host),
  ),
]
const url = (box) => box.domain(port)
function roomInfo(box) {
  const end = box.expiresAt?.getTime() ?? box.createdAt.getTime() + lifetime
  return { endpoint: url(box), remainingMs: Math.max(0, end - Date.now()) }
}
const read = async (base, path, timeout = 3000) => {
  const response = await fetch(base + path, {
    signal: AbortSignal.timeout(timeout),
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
  // The SDK lists stopped sandboxes too. Only query active room servers.
  const { sandboxes } = await Sandbox.list({ sortBy: 'createdAt', sortOrder: 'desc', limit: 30 })
  return sandboxes.filter(
    (s) => s.status === 'running' && s.name.startsWith(prefix) && Date.now() - s.createdAt < lifetime,
  )
}
async function lookup(code) {
  const boxes = await running()
  const results = await Promise.allSettled(
    boxes.map(async ({ name }) => {
      const box = await Sandbox.get({ name })
      const endpoint = url(box)
      if (code) return (await read(endpoint, '/api/has-room/' + code)).exists ? roomInfo(box) : null
      return read(endpoint, '/api/lobbies')
    }),
  )
  const ok = results.filter((r) => r.status === 'fulfilled').map((r) => r.value)
  if (boxes.length && !ok.length) throw Error('Room service unreachable')
  if (!code) return ok.flat().sort((a, b) => b.open - a.open)
  const match = ok.find(Boolean)
  if (!match && boxes.length !== ok.length) throw Error('Could not check all rooms')
  return match
}
export default async function session(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method === 'GET') return res.status(200).json(await lookup(''))
    if (req.method !== 'POST') return res.status(405).end()
    if (!sites.includes(req.headers.origin)) return res.status(403).end()
    const code = new URL(req.url, 'https://game.local').searchParams.get('code') || ''
    if (code && !/^[A-Z0-9]{6}$/.test(code)) return res.status(400).end()
    const info = code ? await lookup(code) : await openServer()
    if (!info) return res.status(404).json({ error: 'Room not found' })
    return res.status(200).json(info)
  } catch (error) {
    console.error('Room service:', error.name, String(error.message).slice(0, 280))
    return res.status(503).json({ error: 'Room service unavailable. Please try again.' })
  }
}
