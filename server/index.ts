import { RoomTime } from './roomTime.ts'
import { checkpointRejected, roomExit } from '../shared/connection.ts'
import { betweenEvents, openCrew } from '../shared/lateJoin.ts'
import { HostRecovery, SceneDelivery } from './continuity.ts'
import {metadata,prepareResume} from './bookmark.ts'
import {unseal,seal} from './privateSave.ts'
import {hasRound,publicRoom} from '../shared/visits.ts'
import { place,places } from '../shared/city.ts'
import { stateFor } from './festival/index.ts'
import { destination, stops } from '../shared/sim.ts'
import { createServer as createHTTP } from 'node:http'
import { Server, ServerError, Room, type Client } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import express from 'express'
import { randomBytes, randomInt } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { readFileSync } from 'node:fs'
import { Game } from './game.ts'
import { cfg } from '../shared/data.ts'
const dev = process.argv.includes('--dev'),
  testing = process.env.GAME_TEST === '1',
  online = process.env.GAME_ONLINE === '1' && !testing && !dev
// Hosted rooms accept only the game deployment's browser origins.
const sites = (process.env.GAME_SITES || '').split(',').filter(Boolean)
const hosted = online && sites.length > 0
function publicUrl() {
  if (hosted) return sites[0]
  if (!online) return ''
  try {
    const url = readFileSync('.tmp/online/url.txt', 'utf8').trim()
    return /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(url) ? url : ''
  } catch {
    return ''
  }
}
const port = Number(process.env.PORT || 4384),
  host = hosted ? '0.0.0.0' : testing || online ? '127.0.0.1' : process.env.HOST || '0.0.0.0'
const speed = testing ? Math.min(12, Number(process.env.GAME_SPEED) || 5) : 1
const rooms = new Map<string, Crew>(),
  alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const code = () => Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
const local =
  process.env.LAN_IP ||
  Object.entries(networkInterfaces())
    .sort(
      ([a], [b]) =>
        Number(/vethernet|virtual|loopback|vpn|bridge/i.test(a)) -
        Number(/vethernet|virtual|loopback|vpn|bridge/i.test(b)),
    )
    .flatMap(([, v]) => v || [])
    .find((p) => p?.family === 'IPv4' && !p.internal && !p.address.startsWith('169.254.'))?.address
let lastExtension = -Infinity
function fits(message: unknown, limit: number) {
  try {
    return JSON.stringify(message).length <= limit
  } catch {
    return false
  }
}
class Crew extends Room {
  autoDispose = false
  // One spare socket lets a replacement tab join before the old one closes.
  // Game.canEnter limits ordinary admission to six players and ten viewers.
  maxClients = 17
  game!: Game
  saves = new HostRecovery()
  delivery = new SceneDelivery()
  activity = new RoomTime()
  scenario = 0
  socket = new Map<string, Client>()
  keys = new Map<string, string>()
  buckets = new Map<string, { from: number; act: number; ping: number; signal: number }>()
  last = Math.round(performance.now())
  inactive = Date.now()
  checked = 0
  previous = ''
  sentAt = 0
  private sender(c: Client, kind: 'act' | 'ping' | 'signal', max: number) {
    const key = this.keys.get(c.sessionId)
    if (!key || this.socket.get(key) !== c) return
    const now = Date.now()
    let bucket = this.buckets.get(c.sessionId)
    if (!bucket || now - bucket.from >= 1000) {
      bucket = { from: now, act: 0, ping: 0, signal: 0 }
      this.buckets.set(c.sessionId, bucket)
    }
    if (++bucket[kind] <= max) return key
  }
  private retire(key: string, reason: number) {
    const client = this.socket.get(key)
    if (!client) return
    this.socket.delete(key)
    this.activity.leave(client.sessionId)
    client.leave(reason)
  }
  private paused() {
    const s = this.game.s
    return s.phase !== 'LOBBY' && s.phase !== 'RECAP' && !s.players.some(p => p.online)
  }
  onCreate(o: any) {
    if(JSON.stringify({...o,resume:undefined}).length>4096)throw new Error('Too much room data')
    const restore=o?.resume===undefined?undefined:unseal(o.resume)
    if (o?.resume !== undefined && !restore)
      throw new ServerError(checkpointRejected, 'Invalid or incompatible checkpoint.')
    let k = code()
    while (rooms.has(k)) k = code()
    this.roomId = k
    rooms.set(k, this)
    this.setPrivate(true)
    this.game = new Game((testing || dev) && Number.isInteger(o?.seed) ? o.seed : randomInt(2147483646))
    this.game.s.night = 6
    this.game.s.solo = o?.solo === true
    this.game.s.listed = !this.game.s.solo && o?.listed === true
    if(restore)prepareResume(this.game,restore)
    if (!restore && dev && Number.isInteger(o?.scenario) && o.scenario >= 1 && (o.scenario<=11 || (o.scenario>=100&&o.scenario<100+places.length) || (o.scenario>=200&&o.scenario<200+places.length)))
      this.scenario = o.scenario
    this.onMessage('seen', (c, frame) => {
      if (!this.delivery.received(c.sessionId, frame)) return
      const g = this.game, key = this.keys.get(c.sessionId)
      if (!key || this.socket.get(key) !== c || !g.street || g.s.phase !== 'WORLD') return
      const p = g.seat(key)
      if (p) g.street.rings.received(g.s.players.indexOf(p))
    })
    this.onMessage('ping', (c, m) => {
      if (Number.isFinite(m) && this.sender(c, 'ping', 5)) c.send('pong', { echo: m, now: this.game.now })
    })
    this.onMessage('signal', (c, m) => {
      const key = this.sender(c, 'signal', 48)
      const g = this.game
      if (!key || g.s.solo || g.s.listed || typeof m?.to !== 'string' ||
          !m.data || typeof m.data !== 'object' || !fits(m.data, 12 * 1024)) return
      const source = g.seat(key)
      if (!source?.online || source.id === m.to) return
      for (const [peer, id] of g.tokens) if (id === m.to) {
        if (g.seat(peer)?.online) this.socket.get(peer)?.send('signal', { from: source.id, data: m.data })
        return
      }
    })
    this.onMessage('act', (c, m: any) => {
      const key = this.sender(c, 'act', 40)
      if (!key || !m || typeof m.type !== 'string' || !fits(m, 600)) return
      const t = Date.now()
      if (m.type === 'exit') {
        this.game.forget(key)
        this.retire(key, 4000)
        return
      }
      const lobby = this.game.s.phase === 'LOBBY'
      const seated = !!this.game.seat(key)
      // If the timer callback is queued behind socket I/O, advance first.
      // A tap should be judged against the same sweep it was made on.
      const use = m.type === 'control' && m.value?.use
      if (typeof use === 'string' && (use.startsWith('ring:') || use.startsWith('say:'))) {
        const now = Math.round(performance.now())
        if (now - this.last >= 40) this.advanceTo(now)
      }
      const result = this.game.input(key, m)
      if (result?.removed) this.retire(result.removed, roomExit.removed)
      if (this.game.seat(key)?.online) {
        if (this.activity.note(m, t)) {
          this.inactive = t
          this.activity.touch(this.game, key, t)
        }
        if (!seated && hosted) c.send('roomPass', this.activity.join(c.sessionId))
      }
      if (dev && lobby && this.game.s.phase !== 'LOBBY' && this.scenario) {
        const g = this.game,
          s = g.s,
          k = this.scenario
        s.full = true
        g.setup()
        s.props = [1, 3, 7]
        s.ride = 0
        if(k>=100){
          g.open()
          const t=g.street!,w=t.w,id=k%100,q=place(id)
          delete w.hunt
          w.chase=undefined
          w.join=true
          w.city!.pin=id
          if(id<22){w.trip=w.stop=id;w.sign=q.name}
          if(id===9)w.city!.done=[0,2,4,6,8,10]
          Object.assign(w.van,{x:q.x-(k>=200?15:2),z:q.road+2.48,yaw:Math.PI/2,speed:0})
          w.checkpoint={...w.van}
          w.people.forEach((p,i)=>Object.assign(p,{seat:i,stamp:0,yaw:0,pitch:-.1}))
          if(id===46){s.players[5].caught='Raid';w.people[5].seat=-1}
          t.convoy.start()
          t.step('road')
          t.syncSeats()
          s.sus=0
          if(k<200&&publicRoom(q)){
            const members=s.players.flatMap((a,i)=>a.online?[i]:[])
            for(const i of members){
              if(q.kind==='shop'){
                t.leave(i)
                Object.assign(w.people[i],{x:q.x,z:q.z-Math.sign(q.z-q.road)*2,seat:-1,stamp:0})
              }
              t.side.open(i)
              const v=w.city!.guests?.[i]
              if(!v||!hasRound(q))continue
              if(id===49)v.x=-4
              v.menu=id===49?'shelf':'counter'
            }
            const host=members[0]
            if(host!==undefined&&hasRound(q)){
              t.side.control(host,'visit:invite')
              const id=w.city!.guests?.[host]?.session
              for(const i of members.slice(1))t.side.control(i,'visit:join:'+id)
              t.side.control(host,'visit:start')
            }
          }else if(k<200)t.enterVenue(w.people[0])
        }else if (k < 9) {
          g.open()
          const sim = g.street!,
            w = sim.w
          if (k === 1) return
          delete w.hunt
          w.chase = undefined
          w.stop = w.trip = [0, 0, 4, 2, 6, 0, 8, 1, 9][k]
          w.sign = stops[w.stop]
          w.round = Math.max(0, w.stop / 2 - 1)
          Object.assign(w.van, destination(w), { yaw: Math.PI / 2 })
          w.people.forEach((p, i) => {
            p.seat = i
            p.yaw = 0
            p.pitch = -0.13
          })
          w.join = true
          sim.syncSeats()
          s.sus = k === 7 ? 100 : 0
          sim.park()
          if (k === 7) sim.startSquad()
        } else {
          s.players.forEach((p, i) => (p.gear = [i, 6 + i, 12 + i, 18 + i, 24 + i]))
          s.event = 4
          s.players.forEach((p) => {
            if (k === 10 || (k === 11 && p.id === 'Vince')) p.caught = 'Bedroom'
            else p.passed = true
          })
          g.morning()
        }
      }
    })
    this.setSimulationInterval(() => this.tick(), testing ? 15 : 40)
  }
  onAuth(_c: Client, o: any) {
    return this.game.canEnter(o?.token)
  }
  onJoin(c: Client, o: any) {
    let key =
      typeof o?.token === 'string' && this.game.tokens.has(o.token)
        ? o.token
        : randomBytes(24).toString('hex')
    const old = this.socket.get(key)
    this.socket.set(key, c)
    this.keys.set(c.sessionId, key)
    if (old) {
      this.activity.leave(old.sessionId)
      old.leave(roomExit.moved)
    }
    const nick = String(o?.nick || 'Guest')
      .replace(/[^\p{L}\p{N} ._'-]/gu, '')
      .trim()
      .slice(0, 18)
    this.game.join(key, nick)
    if(this.game.s.host===this.game.seat(key)?.id)this.saves.reconnected()
    if (this.game.seat(key)) {
      this.inactive = Date.now()
      this.activity.touch(this.game, key, this.inactive)
    }
    c.send('welcome', {
      token: key,
      lease: hosted && this.game.seat(key) ? this.activity.join(c.sessionId) : undefined,
      code: this.roomId,
      publicUrl: publicUrl(),
      lan: hosted || testing || host === '127.0.0.1' ? '' : local,
      port,
    })
    if (o?.receipts === 1) this.delivery.open(c.sessionId, Date.now(), o.compact === 1)
    this.sendState(c, key)
    this.previous = ''
  }
  sendState(c: Client, key: string) {
    const me = this.game.seat(key)?.id || ''
    const view = stateFor(this.game.s, me, this.game.street)
    c.send('state', {
      ...this.delivery.packet(c.sessionId, me, view),
      me,
      now: this.game.now,
      speed: this.paused() ? 0 : this.game.s.fastMode ? 8 * speed : speed,
    })
  }
  onLeave(c: Client) {
    const k = this.keys.get(c.sessionId)
    if (!k) return
    this.keys.delete(c.sessionId)
    this.buckets.delete(c.sessionId)
    this.delivery.left(c.sessionId)
    this.activity.leave(c.sessionId)
    if (this.socket.get(k) === c) {
      this.socket.delete(k)
      if (this.game.seat(k)) this.inactive = Date.now()
      this.game.drop(k)
    }
  }
  onDispose() {
    rooms.delete(this.roomId)
  }
  private advanceTo(now: number) {
    const g = this.game
    const elapsed = Math.max(0, now - this.last)
    this.last = now
    // Pause the night while the last phone is switching networks.
    if (this.paused()) return
    const target = g.now + elapsed * speed * (g.s.fastMode ? 8 : 1)
    if (elapsed >= 120 && g.s.phase === 'WORLD') g.street?.rings.beforeFrame(target)
    while (target > g.now) g.advance(Math.min(target, g.now + 80))
  }
  tick() {
    const t = Date.now(),
      g = this.game
    if (t - this.inactive > cfg.roomIdle) {
      this.disconnect(roomExit.closed)
      return
    }
    if (t - this.checked >= 1000) {
      this.checked = t
      for (const [key, client] of this.socket) {
        if (!this.delivery.stalled(client.sessionId, t)) continue
        // A suspended tab can keep responding to WebSocket keepalives.
        // Release held controls and allow it to return on its original seat.
        g.drop(key)
        this.retire(key, 4010)
      }
      for (const key of this.activity.sweep(g, t)) this.retire(key, roomExit.inactive)
    }
    this.advanceTo(Math.round(performance.now()))
    if (!this.socket.size) return
    if(g.s.phase==='LOBBY')this.saves.reset()
    if(g.s.phase==='WORLD'&&g.s.host&&g.s.night){
      const b=this.saves.take(g)
      if(b)for(const [k,c] of this.socket)if(g.seat(k)?.id===g.s.host)
        c.send('checkpoint',{...metadata(b),data:seal(b)})
    }
    // During play the clock, movement and transient effects change each
    // tick. Avoid also serializing the entire unfiltered world to compare it.
    const moving = (g.s.phase === 'WORLD'||g.s.phase==='PAINTBALL') && !this.paused()
    const current = moving ? '' : JSON.stringify(g.s)
    const changed = moving || current !== this.previous || t - this.sentAt > (testing ? 60 : 700)
    if (changed) {
      this.previous = current
      this.sentAt = t
    }
    for (const [k, c] of this.socket) {
      const channel = c.ref as { bufferedAmount?: number }
      if (this.delivery.send(c.sessionId, changed, channel.bufferedAmount)) this.sendState(c, k)
    }
  }
}
const limits = new Map<string, { t: number; n: number }>()
const http = createHTTP()
const gs = new Server({
  greet: false,
  transport: new WebSocketTransport({
    server: http,
    maxPayload: 16384,
    perMessageDeflate: online ? { threshold: 1024, zlibDeflateOptions: { level: 3 } } : false,
    pingInterval: 5000,
    pingMaxRetries: 4,
  }),
  express: async (app) => {
    app.disable('x-powered-by')

    app.get('/health', (_, res) => res.json({ ok: true, game: 'stag-day', version: 3, online }))
    if (hosted)
      app.get('/api/has-room/:code', (req, res) => {
        const room = rooms.get(req.params.code)
        const pass = req.headers['x-crew-lease']
        const now = Date.now()
        const renew = !!room && typeof pass === 'string' && now - lastExtension > 60_000 &&
          room.activity.active(pass,room.game.s,now)
        if (renew) lastExtension = now
        res.set('Cache-Control', 'no-store').json({ exists: !!room, renew })
      })
    // Keep automatic matchmaking off. Only explicitly listed games can be discovered.
    app.get('/api/lobbies', (_, res) => {
      const rows = []
      for (const [code, room] of rooms) {
        const s = room.game.s
        if (!s.listed || s.solo || !room.game.canEnter()) continue
        const leader = s.players.find((p) => p.id === s.host && p.online)
        if (!leader) continue
        const playing = s.phase !== 'LOBBY'
        rows.push({
          code,
          host: leader.nick,
          online: s.players.filter((p) => p.online).length,
          open: playing ? (betweenEvents(s) ? openCrew(s).length : 0) : s.players.filter((p) => !p.nick).length,
          playing,
        })
      }
      res.set('Cache-Control', 'no-store').json(rows.sort((a, b) => b.open - a.open))
    })
    if (dev) {
      // Match the static host. Vite otherwise serves the game shell on a shared album URL.
      app.get('/screenshots', (_, res) => res.sendFile('screenshots/index.html', { root: 'public' }))
      const { createServer } = await import('vite')
      const vite = await createServer({
        server: {
          middlewareMode: true,
          hmr: false,
          ws: false,
          watch: { ignored: ['**/.tmp/**', '**/private/**', '**/dist/**'] },
          fs: {
            deny: [
              '.env',
              '.env.*',
              '**/.git/**',
              '**/private/**',
              '**/server/rooms.cjs',
              '**/.tmp/**',
              '**/*.blend',
              '**/*.heic',
              '**/*.jpg',
            ],
          },
        },
      })
      app.use((req, res, next) =>
        req.url.startsWith('/matchmake') ? next() : vite.middlewares(req, res, next),
      )
    } else if (!hosted)
      app.use(express.static(online ? 'dist/online' : 'dist/current', { maxAge: 0, dotfiles: 'deny' }))
  },
})
gs.define('crew', Crew)
async function start() {
  await gs.listen(port, host)
  // Matchmaking is dispatched before Express in this transport. Guard that same HTTP boundary.
  const handlers = http.listeners('request')
  for (const handler of handlers) http.removeListener('request', handler)
  http.on('request', (req, res) => {
    if (online) {
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('X-Frame-Options', 'DENY')
      res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    }
    if (req.url?.startsWith('/matchmake/')) {
      const now = Date.now(),
        ip =
          (hosted &&
            String(req.headers['x-forwarded-for'] || '')
              .split(',')[0]
              .trim()) ||
          (online &&
            req.socket.remoteAddress === '127.0.0.1' &&
            String(req.headers['cf-connecting-ip'] || '')) ||
          req.socket.remoteAddress ||
          '?'
      const reject = (n: number) => {
        res.writeHead(n)
        res.end()
      }
      if (
        req.headers.origin &&
        (hosted
          ? !sites.includes(req.headers.origin)
          : !URL.canParse(req.headers.origin) || new URL(req.headers.origin).host !== req.headers.host)
      )
        return reject(403)
      // Only a new crew can carry a signed checkpoint. Keep normal
      // joins, including reconnects, at the original small limit.
      const requestLimit=req.url.split('?')[0]==='/matchmake/create/crew'?52*1024:4096
      if (Number(req.headers['content-length']) > requestLimit || req.headers['transfer-encoding']) return reject(413)
      let l = limits.get(ip)
      if (!l || now - l.t > 60000) {
        l = { n: 0, t: now }
        limits.set(ip, l)
      }
      for (const [key, v] of limits) if (now - v.t > 60000) limits.delete(key)
      if (++l.n > 100) return reject(429)
      if (online && rooms.size >= 48 && /^\/matchmake\/(create|joinOrCreate)\//.test(req.url))
        return reject(503)
    }
    for (const h of handlers) h.call(http, req, res)
  })
  console.log(
    'Kidnap Vince Simulator • http://localhost:' + port,
    testing ? 'test only' : host === '127.0.0.1' ? 'local only' : 'LAN http://' + local + ':' + port,
  )
}
start().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
