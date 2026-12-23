import { createRequire } from 'node:module'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'

// Exercise the HTTP handler itself. Only the metered VM boundary and the
// room's network connection are local substitutes.
const minute = 60_000,
  site = 'https://game.example'
const boxes = []
let lobbiesRead = 0, invitationsChecked = 0
// There may be a second installation in cloud/ for standalone builds.
const sdk = createRequire(new URL('../cloud/api/session.js', import.meta.url))
  .resolve('@vercel/sandbox')
  .replace(/\.cjs$/, '.js')
  .replaceAll('\\', '/')
vi.doMock(sdk, () => ({
  Sandbox: {
    list: async ({ limit, namePrefix, sortBy, cursor }) => {
      // Enforce the same page limit as the hosted discovery service.
      if (limit > 50) throw Error('Invalid request: limit should be <= 50')
      if (namePrefix && sortBy !== 'name') throw Error('Invalid request: sort by name for prefix')
      const offset = Number(cursor || 0)
      return {
        pagination: { next: offset + limit < boxes.length ? String(offset + limit) : null },
        sandboxes: boxes.slice(offset, offset + limit).map((b) => ({ name: b.name, status: 'running', createdAt: b.createdAt.getTime() })),
      }
    },
    get: async ({ name }) => boxes.find((b) => b.name === name),
  },
}))
let handle
function machine(age, left, match = true) {
  const box = {
    name: 'vince-live-build-' + boxes.length,
    createdAt: new Date(Date.now() - age * minute),
    expiresAt: new Date(Date.now() + left * minute),
    domain() {
      return 'https://' + this.name + '.example'
    },
    async extendTimeout(ms) {
      this.expiresAt = new Date(this.expiresAt.getTime() + ms)
    },
    match,
  }
  boxes.push(box)
  return box
}
beforeEach(async () => {
  lobbiesRead = invitationsChecked = 0
  vi.useFakeTimers()
  vi.stubEnv('VERCEL_ENV', 'production')
  vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'game.example')
  vi.stubGlobal('fetch', async (url, options) => {
    const b = boxes.find((b) => url.startsWith(b.domain() + '/'))
    if (b && url.endsWith('/api/lobbies')) {
      lobbiesRead++
      return Response.json(b.listed ? [{ code: 'ABC123', open: 3 }] : [])
    }
    if (!b || !url.endsWith('/api/has-room/ABC123')) throw new Error('Unreachable')
    invitationsChecked++
    const offered = new Headers(options.headers).get('x-crew-lease')
    return Response.json({ exists: b.match, renew: b.match && offered === 'a'.repeat(48) })
  })
  handle = (await import('../cloud/api/session.js')).default
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  boxes.length = 0
})
async function visit(pass = '', origin = site) {
  const output = {
    setHeader() {},
    status(s) {
      this.code = s
      return this
    },
    json(message) {
      this.body = message
    },
    end() {},
  }
  await handle(
    {
      method: 'POST',
      url: '/api/session?code=ABC123',
      headers: { origin, ...(pass ? { 'x-crew-lease': pass } : {}) },
    },
    output,
  )
  return output
}
it('keeps a long match discoverable for a guest who reconnects after an hour', async () => {
  const box = machine(76, 29)
  const result = await visit()
  expect(result.code).toBe(200)
  expect(result.body).toMatchObject({ endpoint: box.domain(), remainingMs: 29 * minute })
})
it('finds a live invitation past a whole page of unrelated servers', async () => {
  for (let n = 0; n < 51; n++) machine(n, 30, false).name = 'vince-preview-' + n
  const box = machine(85, 16)
  expect((await visit()).body.endpoint).toBe(box.domain())
})
it('only extends the matching active server, then leaves time alone for repeated requests', async () => {
  const idle = machine(35, 10, false),
    active = machine(35, 10)
  expect((await visit('a'.repeat(48))).body.remainingMs).toBe(40 * minute)
  expect((await visit('a'.repeat(48))).body.remainingMs).toBe(40 * minute)
  expect(active.expiresAt.getTime()).toBe(Date.now() + 40 * minute)
  expect(idle.expiresAt.getTime()).toBe(Date.now() + 10 * minute)
})
it('an observer, idle browser or unrelated site cannot keep a room alive', async () => {
  const box = machine(35, 10)
  expect((await visit('a'.repeat(48), 'https://elsewhere.example')).code).toBe(403)
  for (const pass of ['', 'b'.repeat(48)]) expect((await visit(pass)).body.remainingMs).toBe(10 * minute)
  expect(box.expiresAt.getTime()).toBe(Date.now() + 10 * minute)
})
it('does not cut a session short when the provider declines more time', async () => {
  const box = machine(35, 10)
  box.extendTimeout = async () => {
    throw Error('Provider limit')
  }
  expect((await visit('a'.repeat(48))).body).toMatchObject({ remainingMs: 10 * minute, renewal: 'retry' })
})
it('caps extensions at four hours per group of servers even on a longer plan', async () => {
  const box = machine(214, 11)
  const result = await visit('a'.repeat(48))
  expect(result.body).toMatchObject({ remainingMs: 26 * minute, renewal: 'final' })
  expect(box.expiresAt.getTime() - box.createdAt.getTime()).toBe(240 * minute)
})

it('shares concurrent public directory reads, but never keeps stale listings after a lock', async () => {
  const box = machine(8, 37)
  box.listed = true
  async function directory() {
    const result = {
      setHeader() {},
      status(code) { this.code = code; return this },
      json(data) { this.body = data },
    }
    await handle({ method: 'GET' }, result)
    return result.body
  }
  const rows = await Promise.all(Array.from({ length: 10 }, directory))
  expect(rows.every(r => r.length === 1 && r[0].code === 'ABC123')).toBe(true)
  expect(lobbiesRead).toBe(1)
  box.listed = false
  expect(await directory()).toEqual([])
})

it('stops searching other deployments when it finds an invitation and checks the last match first on renewal', async () => {
  for (let i = 0; i < 4; i++) machine(i + 1, 30, false)
  const active = machine(8, 35)
  for (let i = 0; i < 15; i++) machine(i + 10, 30, false)
  expect((await visit()).body.endpoint).toBe(active.domain())
  expect(invitationsChecked).toBeLessThan(boxes.length)
  invitationsChecked = 0
  expect((await visit('a'.repeat(48))).body.endpoint).toBe(active.domain())
  expect(invitationsChecked).toBe(1)
  // A warm handler's hint is never proof of membership or a live room.
  active.match = false
  boxes[12].match = true
  expect((await visit()).body.endpoint).toBe(boxes[12].domain())
})
