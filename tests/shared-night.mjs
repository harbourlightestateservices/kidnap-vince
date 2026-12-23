// Real local WebSockets and traffic. Simulate different last-mile delays
// in each direction and drop a small fraction of disposable movement
// samples. Never give a pilot a private reference to server state.
import { writeFile, mkdir } from 'node:fs/promises'
import { Client } from '@colyseus/sdk'
import { ArenaPilot } from './night-paint.ts'
import { WalkBack } from '../shared/walkBack.ts'
import { cityControls, routeWatch } from './city-controls.ts'
import { names, active } from '../shared/data.ts'
import { rideOption, vehicleOf } from '../shared/fleet.ts'
import { pizzaRound, slicePrice } from '../shared/commerce.ts'
import { action } from '../shared/sim.ts'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
const base = new URL(process.env.BASE || 'http://127.0.0.1:4760').origin
const hosted = base === 'https://kidnap-vince.vercel.app'
assert(hosted || ['127.0.0.1', 'localhost'].includes(new URL(base).hostname))
let stream = '',
  expiry = 0,
  nextRenewal = 0
async function service(code = '', lease = '') {
  if (!hosted) return base
  const response = await fetch(base + '/api/session' + (code ? '?code=' + code : ''), {
    method: 'POST',
    headers: { origin: base, ...(lease ? { 'x-crew-lease': lease } : {}) },
  })
  assert.equal(response.status, 200)
  const body = await response.json()
  assert(body.remainingMs > 0)
  if (stream) assert.equal(body.endpoint, stream)
  expiry = Date.now() + body.remainingMs
  return (stream = body.endpoint)
}
const length = Number(process.env.NIGHT || 11)
const route = (process.env.ITINERARY||'0,12,10,2,4,11,8,15,6,13,14').split(',').map(Number).slice(0,length)
assert.equal(new Set(route).size,length)
const rendered = process.env.VIEW_SEATS?.split(',').map(Number) ?? []
const views = rendered.length && !hosted ? await (await import('./night-views.mjs')).launchViews(base,rendered,route) : undefined
const players = [],
  lags = [22, 44, 85, 106, 55, 129]
const start = Date.now()
let roomCode
async function until(test, ms = 25000) {
  const then = Date.now()
  while (!test()) {
    if (Date.now() - then > ms) throw Error(String(test))
    await delay(50)
  }
}
const snapshot = { count: 0, bookmarks: 0, missed: 0, raids: 0, stalls: 0, resets: 0 }
let lastSave
async function connect(i) {
  const api = new Client(await service(roomCode))
  const options = { nick: 'Crew ' + i, receipts: 1 }
  const r = roomCode
    ? await api.joinById(roomCode, options)
    : await api.create('crew', { ...options, seed: 217, listed: false })
  roomCode = r.roomId
  r.reconnection.enabled = false
  const a = {
    walk: new WalkBack(),
    paint: new ArenaPilot(217+i*17),
    r,
    i,
    s: null,
    seq: 0,
    key: null,
    now: 0,
    lastPacket: 0,
    arrivals: 0,
    frames: 0,
    maxGap: 0,
    send(type, value) {
      const body = { type, value, at: a.now + lags[i], epoch: a.s.epoch }
      const ms = lags[i] + Math.round(12 * Math.sin((i + 1) * 0.05 * a.seq))
      setTimeout(() => {
        if (r.connection.isOpen) r.send('act', body)
      }, ms)
    },
  }
  players.push(a)
  r.onMessage('welcome', (m) => {
    a.key = m.token
    a.lease = m.lease
  })
  r.onMessage('roomPass', (m) => {
    a.lease = m
  })
  r.onMessage('checkpoint', (m) => {
    lastSave = m
    snapshot.bookmarks++
  })
  r.onMessage('state', (m) => {
    const at = Date.now()
    if (a.lastPacket) a.maxGap = Math.max(a.maxGap, at - a.lastPacket)
    a.lastPacket = at
    snapshot.count++
    setTimeout(
      () => {
        if (m.frame)
          setTimeout(() => {
            if (r.connection.isOpen) r.send('seen', m.frame)
          }, lags[i])
        if (m.now < a.now) return
        a.s = m.s
        a.now = m.now
        a.frames++
        a.me = m.me
      },
      lags[i] + Math.round(13 * Math.cos(a.frames * 0.081)),
    )
  })
  await until(() => a.key && a.s)
  assert.equal(a.me, names[i])
}
const inspect = (w, s) =>
  w.people.map((p, i) => [
    i,
    p.seat,
    Math.round(p.x),
    Math.round(p.z),
    action(w, i, s)?.id,
    s.players[i].caught,
  ])
let last = '',
  changed = 0,
  lastBeat = 0
try {
  for (let i = 0; i < 6; i++) {
    if(views && rendered.includes(i)) await views.enter(i,roomCode)
    else await connect(i)
  }
  const a = players[0]
  a.send('option', { night: length })
  a.send('option', 'quick')
  await until(() => players.every((a) => a.s.quick && a.s.night === length))
  await views?.ready()
  for (const c of players) c.send('ready')
  await until(() => a.s.players.every((p) => p.ready))
  a.send('start')
  await until(() => players.every((c) => c.s.phase === 'WORLD'))
  let raiding = false
  while (a.s.phase !== 'RECAP') {
    if (hosted && expiry - Date.now() < 660000 && Date.now() > nextRenewal) {
      await service(roomCode, a.lease)
      nextRenewal = Date.now() + 85000
      console.log('Hosted game session remaining', Math.floor((expiry - Date.now()) / 60000), 'minutes')
    }
    views?.check()
    const w = a.s.world
    const step = a.s.phase === 'WORLD' ? w.step : a.s.phase
    const key = [
      step,
      w?.stop,
      w?.city?.done?.length,
      w?.incident?.phase,
      w?.raid?.mode,
      w?.festival?.kind === 'golf' ? Math.floor(w.festival.elapsed / 20000) : '',
    ].join('/')
    if (!raiding && w?.raid) snapshot.raids++
    raiding = !!w?.raid
    if (key !== last || Date.now() - lastBeat > 30000) {
      if (last !== key) changed = a.now
      const elapsed = Math.round((Date.now() - start) / 1000)
      console.log(
        elapsed + 's',
        Math.round(a.now / 1000),
        key,
        a.s.players.filter(active).length,
        'active',
        w?.city?.done,
        'done',
        Math.round(process.memoryUsage().rss / 1048576),
        'MiB',
        snapshot.count,
        'frames',
        w?.van && [w.van.x, w.van.z].map(Math.round),
        a.s.sus,
        'sus',
      )
      if (step === 'return') console.log('Back to car', inspect(w, a.s))
      lastBeat = Date.now()
      last = key
    }
    for (const c of players) {
      const { s, i, now } = c
      assert(Date.now() - c.lastPacket < 12500, 'No snapshots for ' + c.me)
      if (s.phase==='PAINTBALL'&&s.paint&&!s.paint.finish) {
        const pad=c.paint.input(s.paint,s.players.findIndex(p=>p.id===c.me),now+lags[i])
        if(pad)c.send('paint',pad)
        continue
      }
      const scene = s.world
      if(s.phase==='WEDDING' && process.env.HOUSE_ONLY==='1' && !hosted && !c.posed) {
        c.send('photoPose', i%3)
        c.posed=true
      }
      if (s.phase === 'DRAFT' && s.turn === c.me && s.hand.length) c.send('draft', s.hand[0])
      if (!scene || s.phase !== 'WORLD' || !active(s.players[i])) continue
      const p = scene.people[i]
      assert(Number.isFinite(p.x + p.z + p.yaw + p.speed))
      let pad = cityControls({ s, now: now + lags[i] }, i, ++c.seq, route)
      const order = pizzaRound(s, i)
      if (
        order &&
        !order.bought &&
        s.sus >= 45 &&
        (s.players[i].cash ?? 0) >= slicePrice &&
        c.seq % 24 === i &&
        (!pad.use || pad.use === 'guide')
      )
        pad.use = order.id
      c.probe = routeWatch(scene, i, pad, now, c.probe)
      if (c.probe) {
        const car = vehicleOf(scene, p.seat)
        const distance = (q) => Math.hypot(q.x - car.x, q.z - car.z)
        if (now - c.probe.at > 11000 && !c.probe.report) {
          c.probe.report = true
          const pos = (q) => [q.x, q.z, q.yaw ?? 0, q.speed ?? 0].map((n) => +n.toFixed(2))
          const near = (items = []) => items.filter((q) => distance(q) < 12).map(pos)
          snapshot.stalls++
          console.log(
            'Checking progress',
            JSON.stringify({
              driver: i,
              ride: s.ride,
              seat: p.seat,
              car: pos(car),
              wheel: scene.wheel,
              hold: pad.hold,
              brake: pad.brake,
              phone: p.phone?.state,
              paused: p.phone?.paused,
              action: action(scene, i, s)?.id,
              pin: scene.city.pin,
              mine: scene.city.personalPins?.[i],
              takeover: scene.takeover,
              parked: scene.parkedFleet,
              traffic: near(scene.traffic),
              crossings: near(scene.crossings),
              crew: inspect(scene, s),
            }),
          )
        }
        if (now - c.probe.at > 24000 && process.env.RESET !== '0') {
          pad.use = 'reset'
          pad.hold = false
          snapshot.resets++
          console.log('Using Reset vehicle after 24s without progress')
          c.probe = null
        }
      }
      // At the first pickup each player takes their own closest free door.
      if (
        (scene.step === 'meet' || scene.step === 'return') &&
        !scene.chase &&
        !scene.raid &&
        !scene.incident &&
        p.seat < 0 &&
        !p.ring
      ) {
        const seat = rideOption(scene, i)
        if (seat) pad = { seq: c.seq, go: 0, steer: 0, yaw: p.yaw, pitch: 0, use: seat.id }
      }
      if (
        scene.step === 'return' &&
        !scene.raid &&
        !scene.incident &&
        p.kart < 0 &&
        p.seat < 0 &&
        !p.ring &&
        !p.phone?.talk &&
        !['text0', 'answer'].includes(pad.use)
      ) {
        if (!c.walk.running) c.walk.start(scene, i)
        const u = { seq: c.seq, go: 0, steer: 0, yaw: p.yaw, pitch: p.pitch }
        c.walk.drive(scene, i, u, now)
        if (c.walk.running) pad = u
      } else c.walk.cancel()
      // Vince intentionally misses the struggle to keep this a road test.
      if (i === 5 && scene.chase && p.ring) pad.use = ''
      if (!pad.use && (c.seq * 11 + i) % 67 === 0) snapshot.missed++
      else c.send('control', pad)
    }
    if (a.now - changed > (step==='PAINTBALL'?760000:220000) || Date.now() - start > 60 * 75 * 1000) throw Error('No progress at ' + key)
    await delay(75)
  }
  await views?.finish(a.s)
  const done = a.s.world?.city?.done
  console.log(
    'Recap',
    a.s.players.map((p) => p.history.length),
    done,
    JSON.stringify(snapshot),
    players.map((p) => p.maxGap),
  )
  const houseOnly = !hosted && process.env.HOUSE_ONLY === '1'
  if (houseOnly) {
    assert.equal(length, 11)
    assert.equal(a.s.players.length,6)
    assert(a.s.players.every(p=>!p.history.length),'House fixture must start after the competitions')
  } else assert(lastSave && (lastSave.events > 0 || done.length <= 1))
  if (process.env.CAPTURE_SAVE === '1' && typeof lastSave?.data === 'string') {
    await mkdir('.tmp/qa', { recursive: true })
    await writeFile(
      '.tmp/qa/' + (hosted ? 'production' : 'development') + '-resume.json',
      JSON.stringify(lastSave),
    )
    console.log('Retained the private test checkpoint', lastSave.events, lastSave.total)
  }
  if (!houseOnly && length > 3) assert(snapshot.raids > 0)
  if (process.env.STRICT_GPS === '1') assert.equal(snapshot.resets, 0)
  assert(snapshot.missed > 0)
  assert.deepEqual(done, route.slice(0, done.length))
  assert(done.length === length || a.s.players.every((p) => p.caught || p.passed), 'premature end')
  await until(() => players.every((p) => p.s.phase === 'RECAP'))
  for (const p of players) {
    assert.deepEqual(p.s.world.city.done, done)
    assert.deepEqual(p.s.paintResult, a.s.paintResult)
    if(houseOnly) assert.deepEqual(p.s.players.map(q=>q.pose),[0,1,2,0,1,2],'Photo choice lost on '+p.me)
    assert.deepEqual(
      p.s.players.map((q) => q.history),
      a.s.players.map((q) => q.history),
    )
    assert.deepEqual(
      p.s.players.map((q) => q.total),
      a.s.players.map((q) => q.total),
    )
  }
  console.log(
    'Six independent clients agreed on final standings, ' +
      done.length +
      ' of ' +
      length +
      ' events, ' +
      a.s.players.filter((p) => p.passed).length +
      ' made it home',
  )
  if (a.s.paintResult) console.log('Last Call',a.s.paintResult)
  console.log(
    'Wallet at recap',
    a.s.players.map((p) => p.cash),
  )
  const beds=a.s.world.bedrooms
  if(beds) console.log('Home progress',a.s.players.map((p,i)=>[p.id,p.passed?'Asleep':p.last,beds[i].done,beds[i].tasks[beds[i].done]?.kind,Math.round(p.noise),beds[i].warning]))
  if(houseOnly)assert(a.s.players.every(p=>p.passed),'A careful client did not reach bed')
  if (process.env.REQUIRE_HOME !== '0') {
    assert.deepEqual(done, route)
    if (a.s.paintResult?.won===false && process.env.REQUIRE_HOME!=='1') {
      const [crew,swat]=a.s.paintResult.score
      assert(swat>crew,'A paintball defeat must have a higher SWAT score')
      assert(a.s.players.some(p=>p.caught==='SWAT paintball'),'The match did not capture a survivor')
      assert(a.s.players.every(p=>p.caught&&!p.passed),'A player went home despite the paintball loss')
    } else {
      assert(a.s.players.some(p=>p.passed),'Nobody got home')
    }
  }
} catch (e) {
  const a = players[0]
  if (a?.s?.world) console.log(a.s.world?.message, inspect(a.s.world, a.s))
  throw e
} finally {
  await views?.close()
  await Promise.allSettled(players.map((p) => p.r.leave()))
}
