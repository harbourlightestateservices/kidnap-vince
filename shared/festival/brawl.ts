import type { Competition, Match } from './index.ts'
import { crewRoles } from '../crew-roles.ts'
import { arena, spouts, type Arena, type Harbour } from './brawl-docks.ts'
export { arena, type Arena, type Deck } from './brawl-docks.ts'

// World coordinates are in dock units, positive y up. All times use the
// festival clock, so a raid freezes attacks, hazards and recovery windows.
export const buoy = 6
const duration = 67500
export const springRest = 4150
export const counterWindow = 930
export const linkWindow = 1030
const finale = 2100
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const approach = (v: number, to: number, amount: number) => v + clamp(to - v, -amount, amount)
const dir = (x: number, fallback = 1) => Math.sign(x) || fallback

export type Move = 'idle' | 'jab' | 'upper' | 'smash' | 'dive' | 'dash'
type Command = 'jab' | 'smash' | 'dash' | 'jump'
export const moves = {
  jab: { tell: 58, active: 112, recover: 319, damage: 9, reach: 87 },
  upper: { tell: 43, active: 132, recover: 366, damage: 12, reach: 71 },
  smash: { tell: 246, active: 141, recover: 775, damage: 20, reach: 116 },
  dive: { tell: 100, active: 310, recover: 650, damage: 20, reach: 90 },
  dash: { tell: 0, active: 205, recover: 265, damage: 0, reach: 0 },
}

export interface Fighter {
  x: number
  y: number
  vx: number
  vy: number
  face: number
  deck: number
  air: boolean
  airDash: boolean
  move: Move
  start: number
  dashAt: number
  inv: number
  stun: number
  jumpAt: number
  landAt: number
  hitAt: number
  healAt: number
  /** A ring and a strike can arrive together, even in one simulation step. */
  impact?: number
  healed?: number
  /** Positive windows are in match time. No wall clock elapses during a raid. */
  counterUntil?: number
  counterAt?: number
  comboAt?: number
  spikeAt?: number
  openUntil?: number
  vaultAt?: number
  damage: number
  dealt: number
  last: number
  kos: number
  /** 0 = still fighting, -1 = not in this event, positive = KO time. */
  out: number
}
interface Driver {
  steer: number
  drop: boolean
  next: number
  grace: number
  ignore: number
  hitMask: number
  counter?: boolean
  buffered?: Command
  expires: number
}
export interface BrawlState {
  layout?: Harbour
  fighters: Fighter[]
  /** The first to fall is last in the standings. */
  order: number[]
  winner: number
  endAt: number
  ringAt: number
  ringDeck: number
  jetX: number
  jetAt: number
  springs: [number, number]
  /** Simulation only. No input buffers or AI plans are broadcast. */
  stage?: { drivers: Driver[]; seed: number; jetMask: number }
}

// A spent jumper must be close enough to grab the edge and be falling.
// Keep the trigger identical for the button, keyboard, AI and simulation.
export function canVault(p: Fighter, t: number, half = arena(t).decks[0].half) {
  const gap = Math.abs(p.x) - half
  return (
    p.deck < 0 &&
    !p.air &&
    !p.out &&
    (p.vaultAt ?? -Infinity) <= p.landAt &&
    p.move === 'idle' &&
    t >= p.stun &&
    p.vy < 0 &&
    gap > -7 &&
    gap < 44 &&
    p.y >= -49 &&
    p.y <= 20
  )
}

export function canFinish(p: Fighter, attacker: number, t: number) {
  return !p.out && p.last === attacker && t < (p.openUntil ?? -Infinity)
}

export function rising(p: Fighter, t: number) {
  return p.deck < 0 && p.vy > 80 && p.jumpAt >= 0 && t - p.jumpAt < 267 && t >= p.stun
}

export function pickup(d: BrawlState, t: number) {
  if (t < d.ringAt || t > d.ringAt + 9000) return
  const deck = arena(t, d.layout).decks.find((p) => p.id === d.ringDeck)
  if (!deck) return
  return { x: deck.x, y: deck.y + 42 + Math.sin(t / 265) * 6 }
}

function initial(m: Match): BrawlState {
  const order = m.people.flatMap((p) => (p.active ? [p.i] : []))
  const solo = order.length === 1
  if (solo) order.push(buoy)
  for (let j = order.length - 1; j > 0; j--) {
    const other = Math.floor(m.random() * (j + 1))
    ;[order[other], order[j]] = [order[j], order[other]]
  }
  const fighters = Array.from({ length: solo ? 7 : 6 }, (_, i): Fighter => {
    const k = order.indexOf(i)
    const x =
      k < 0
        ? 0
        : order.length === 2
          ? k
            ? 151
            : -151
          : Math.round((k - (order.length - 1) / 2) * Math.min(176, 488 / (order.length - 1)))
    return {
      x,
      y: 0,
      vx: 0,
      vy: 0,
      face: dir(-x),
      deck: 0,
      air: true,
      airDash: true,
      move: 'idle',
      start: -1000,
      dashAt: 0,
      inv: 0,
      stun: 0,
      jumpAt: -2000,
      landAt: -2000,
      hitAt: -5000,
      healAt: -5000,
      damage: 0,
      dealt: 0,
      last: -1,
      kos: 0,
      out: k < 0 ? -1 : 0,
    }
  })
  return {
    layout: Math.floor(m.random() * 3) as Harbour,
    fighters,
    order: [],
    winner: -1,
    endAt: 0,
    ringAt: 10400,
    ringDeck: 1 + Math.floor(m.random() * 3),
    springs: [0, 0],
    jetAt: 8500,
    jetX: Math.round(m.random() * 4 - 2) * 112,
    stage: {
      drivers: fighters.map(() => ({
        steer: 0,
        drop: false,
        next: 300 + m.random() * 450,
        grace: 0,
        ignore: 0,
        hitMask: 0,
        expires: 0,
      })),
      seed: order[0] ?? 0,
      jetMask: 0,
    },
  }
}

function nearest(d: BrawlState, i: number) {
  const p = d.fighters[i]
  let best = Infinity,
    index = -1
  d.fighters.forEach((q, j) => {
    if (i === j || q.out) return
    const distance = Math.abs(q.x - p.x) + 1.1 * Math.abs(q.y - p.y)
    if (distance < best) {
      best = distance
      index = j
    }
  })
  return index
}

function execute(d: BrawlState, i: number, command: Command, t: number) {
  const p = d.fighters[i],
    driver = d.stage!.drivers[i]
  if (p.out || t < p.stun || p.move !== 'idle') return false
  const steer = driver.steer
  if (command === 'jump') {
    const second = p.deck < 0 && t > driver.grace
    if (second && !p.air) {
      if (!canVault(p, t) || steer * Math.sign(p.x) > -0.27) return false
      p.vaultAt = p.jumpAt = Math.round(t)
      p.face = dir(-p.x)
      p.vx = p.face * 250
      p.vy = 434
      return true
    }
    if (second) p.air = false
    p.deck = -1
    p.vy = second ? 563 : 628
    p.jumpAt = t
    driver.grace = -1
    if (Math.abs(steer) > 0.18) {
      p.face = Math.sign(steer)
      p.vx = lerp(p.vx, p.face * 214, 0.47)
    }
    return true
  }

  const rival = d.fighters[nearest(d, i)]
  if (Math.abs(steer) > 0.14) p.face = Math.sign(steer)
  else if (command !== 'dash' && rival && Math.abs(rival.x - p.x) < 155) p.face = dir(rival.x - p.x, p.face)

  if (command === 'dash') {
    if (t < p.dashAt || (p.deck < 0 && !p.airDash)) return false
    if (p.deck < 0) {
      p.airDash = false
      p.vy = Math.max(342, p.vy)
    }
    p.dashAt = t + 1150
    p.inv = t + 191
    p.vx = p.face * 527
    p.move = 'dash'
  } else if (command === 'smash' && p.deck < 0 && driver.drop) {
    p.move = 'dive'
    p.vy = 98
    p.vx *= 0.42
  } else if (command === 'jab' && rising(p, t)) {
    p.move = 'upper'
  } else {
    p.move = command
    if (command === 'smash' && p.deck >= 0) p.vx *= 0.21
  }
  driver.counter = command !== 'dash' && t < (p.counterUntil ?? -Infinity)
  p.counterUntil = undefined
  p.start = t
  driver.hitMask = 0
  return true
}

function request(d: BrawlState, i: number, command: Command, t: number) {
  const p = d.fighters[i],
    driver = d.stage!.drivers[i]
  if (execute(d, i, command, t)) {
    driver.buffered = undefined
    return
  }
  // Keep a short early press across a landing, hit-stun or the end of a move.
  const freeAt = Math.max(p.stun, p.move === 'idle' ? 0 : p.start + moves[p.move].recover)
  if (freeAt - t > 135 || (driver.buffered && driver.expires > t)) return
  driver.buffered = command
  driver.expires = t + 135
}

function think(d: BrawlState, m: Match, i: number, t: number, scene: Arena) {
  const p = d.fighters[i],
    cpu = d.stage!.drivers[i]
  if (t < cpu.next) return
  const skill = m.difficulty
  const caution = crewRoles[i]?.caution ?? 1
  const speed = skill === 0 ? 1 : skill === 1 ? 0.77 : 0.58
  cpu.next = t + speed * (130 + 170 * m.random())
  const rival = d.fighters[nearest(d, i)]
  if (!rival) return
  const floor = scene.decks[0].half
  const dx = rival.x - p.x,
    dy = rival.y - p.y
  const adx = Math.abs(dx)
  const ring = p.damage >= 52 - 13 * caution ? pickup(d, t) : undefined
  const chase = ring && Math.abs(p.x - ring.x) < 290 && m.random() < 0.48 + 0.19 * skill
  const target = chase ? ring! : rival
  const deltaX = target.x - p.x,
    deltaY = target.y - p.y
  const danger = d.jetAt - t < 900 && d.jetAt + 330 > t &&
    spouts(d).find((v) => Math.abs(v.x - p.x) < v.half + 14 && p.y < v.top + 6)
  const adrift = Math.abs(p.x) > floor - 8 && p.deck < 0
  const inside = dir(-p.x)
  cpu.drop = p.deck > 0 && deltaY < -55 && Math.abs(deltaX) < 158
  cpu.steer = Math.abs(deltaX) < 45 ? 0 : dir(deltaX)
  if (adrift || p.y < -8) {
    cpu.drop = false
    cpu.steer = inside
    cpu.next = t + 80
    if (skill > 0 && canVault(p, t, floor)) execute(d, i, 'jump', t)
    else if (p.y < 33 && p.vy < 0 && p.air) execute(d, i, 'jump', t)
    else if (p.y < 36 && p.vy < 55 && p.airDash) execute(d, i, 'dash', t)
    return
  }
  if (Math.abs(p.x) > floor - 32 && cpu.steer !== inside && p.deck === 0) cpu.steer = inside
  // Approach at GO. Leave time to spot your marker before bots swing,
  // including when all six seats start only one oar's length apart.
  if (t < 1250) {
    if (adx < 76) cpu.steer = 0
    return
  }
  if (danger && m.random() < 0.41 + skill * 0.27) {
    cpu.steer = Math.abs(p.x) > floor - 116 ? inside : dir(p.x - danger.x)
    if (d.jetAt - t < 450) execute(d, i, danger.top < 100 ? 'jump' : 'dash', t)
    return
  }
  if (
    adx < 120 &&
    Math.abs(dy) < 88 &&
    rival.move === 'smash' &&
    t - rival.start < 239 &&
    m.random() < 0.06 + skill * 0.13 * caution
  ) {
    cpu.steer = dir(dx)
    if (Math.abs(p.x) > floor - 112) cpu.steer = inside
    execute(d, i, 'dash', t)
    return
  }
  if (t < (p.counterUntil ?? 0) && adx < 84 && Math.abs(dy) < 52) {
    cpu.steer = dir(dx)
    execute(d, i, 'jab', t)
    return
  }
  // Jump into an opponent on a higher plank. A close launcher can
  // also set up an air smash, at the cost of giving up the ground.
  const launch = dy > 56 && dy < 152 || (p.deck >= 0 && Math.abs(dy) < 16 && rival.damage < 46)
  if (
    !chase && launch && adx < 66 && !canFinish(rival, i, t) && Math.abs(p.x) < floor - 95 &&
    m.random() < (dy > 56 ? 0.53 : 0.17) + skill * 0.09 - 0.06 * caution
  ) {
    cpu.steer = dir(dx)
    if (execute(d, i, 'jump', t)) {
      execute(d, i, 'jab', t)
      cpu.next = t + moves.upper.recover + 40 * speed
      return
    }
  }
  if (deltaY > 78 && Math.abs(deltaX) < 186 && p.vy < 165) {
    execute(d, i, 'jump', t)
    return
  }
  if (adx < 105 && Math.abs(dy) < 62 && m.random() < 0.56 + 0.17 * skill) {
    cpu.steer = dir(dx)
    const finish =
      rival.damage > 55 || Math.abs(rival.x) > floor - 100 || (skill > 0 && canFinish(rival, i, t))
    execute(d, i, m.random() < (finish ? 0.6 : 0.24) + 0.055 * skill || adx > 79 ? 'smash' : 'jab', t)
    cpu.next += 90 * speed
  } else if (dy < -40 && p.deck < 0 && adx < 77 && m.random() < 0.5) {
    cpu.drop = true
    execute(d, i, 'smash', t)
  } else if (adx > 210 && Math.abs(p.x) < floor - 128 && m.random() < 0.09 + 0.055 * skill)
    execute(d, i, 'dash', t)
  else if (p.deck === 0 && adx > 99 && m.random() < 0.075) execute(d, i, 'jump', t)
}

function move(p: Fighter, c: Driver, t: number, dt: number, before: Arena, scene: Arena, bonus: number) {
  const standing = scene.decks.find((k) => k.id === p.deck)
  if (standing) {
    const prev = before.decks.find((k) => k.id === p.deck)
    p.x += standing.x - (prev?.x ?? standing.x)
    p.y = standing.y
    if (c.drop && p.deck > 0 && t >= p.stun && p.move === 'idle') {
      c.ignore = t + 175
      p.deck = -1
      p.vy = -210
      c.grace = -1
    }
  } else if (p.deck >= 0) {
    p.deck = -1
    c.grace = t + 110
  }
  const age = t - p.start
  if (p.move !== 'idle' && age >= moves[p.move].recover) p.move = 'idle'
  const dodging = p.move === 'dash' && age < moves.dash.active
  const diving = p.move === 'dive' && age >= moves.dive.tell && p.deck < 0
  if (t < p.stun) {
    p.vx *= Math.exp(-dt * 0.88)
    p.vx += c.steer * dt * 184
  } else if (dodging) {
    p.vx = p.face * 523
  } else if (diving) {
    p.vy = -745
    p.vx = approach(p.vx, c.steer * 114, dt * 700)
  } else {
    const air = p.deck < 0
    const speed = (air ? 245 : 270) * bonus
    // Plant a foot after a close dodge. Actively reversing direction stops
    // the slide in time for a jab. Holding forward still carries momentum.
    const pivot = !air && p.move === 'dash' && p.counterUntil && c.steer * p.vx < 0
    const acceleration = pivot ? 8100 : air ? 915 : 1700
    const mobile = p.move === 'idle' || p.move === 'dash'
    const rushing = p.move === 'smash' && age > 196 && age < 330
    const light = p.move === 'jab' || p.move === 'upper'
    const target = rushing ? p.face * 217 : c.steer * speed * (mobile ? 1 : light ? 0.68 : 0.27)
    p.vx = approach(p.vx, target, acceleration * dt)
    if (Math.abs(c.steer) > 0.13 && mobile) p.face = Math.sign(c.steer)
  }
  const prevY = p.y
  p.x += p.vx * dt
  if (p.deck >= 0 && standing && Math.abs(p.x - standing.x) > standing.half + 6) {
    p.deck = -1
    c.grace = t + 99
  }
  if (p.deck < 0) {
    const gravity = c.drop && p.vy < 0 && t >= p.stun ? 2500 : 1510
    p.vy = Math.max(-820, p.vy - gravity * dt)
    p.y += p.vy * dt
    if (p.vy <= 0) {
      for (const k of scene.decks) {
        if ((k.id && c.ignore > t) || Math.abs(k.x - p.x) > k.half + 6 || p.y > k.y) continue
        const was = k.id ? before.decks.find((deck) => deck.id === k.id)?.y ?? k.y : 0
        if (prevY < was - 2) continue
        p.y = k.y
        p.vy = 0
        p.deck = k.id
        p.landAt = t
        p.air = p.airDash = true
        break
      }
    }
  }
}

// Fighters can jump or dodge through each other. Feet on a shared platform
// apply gentle pressure to avoid six bodies stacking in one spot.
function separate(a: Fighter, b: Fighter, dt: number) {
  if (a.deck < 0 || a.deck !== b.deck || a.move === 'dash' || b.move === 'dash') return
  const dx = b.x - a.x
  if (Math.abs(dx) >= 45) return
  const push = dir(dx) * Math.min(150 * dt, (45 - Math.abs(dx)) * 0.47)
  a.x -= push
  b.x += push
}

interface Blow {
  counter?: boolean
  combo?: boolean
  spike?: boolean
  from: number
  damage: number
  side: number
  kind: 'jet' | 'jab' | 'upper' | 'smash' | 'dive'
  bonus: number
}

function contacts(d: BrawlState, m: Match, t: number, scene: Arena) {
  const sim = d.stage!
  const impacts = new Map<number, Blow>()
  const hit = (i: number, b: Blow) => {
    const existing = impacts.get(i)
    if (!existing || existing.damage < b.damage) impacts.set(i, b)
  }
  const ring = pickup(d, t)
  const jets = d.jetAt <= t && d.jetAt + 425 > t ? spouts(d) : undefined
  let claimant = -1,
    dist = 49
  for (let i = 0; i < d.fighters.length; i++) {
    const p = d.fighters[i]
    if (p.out) continue
    if (ring && p.damage) {
      const distance = Math.hypot(ring.x - p.x, ring.y - p.y - 38)
      if (distance < dist) {
        claimant = i
        dist = distance
      }
    }
    const jet = jets?.find((v) => p.y < v.top && Math.abs(p.x - v.x) < v.half)
    if (jet && p.inv <= t && !(sim.jetMask & (1 << i))) {
      sim.jetMask |= 1 << i
      hit(i, { from: -1, damage: 17, side: dir(p.x - jet.x, dir(p.x)), kind: 'jet', bonus: 1 })
    }
    const kind = p.move
    if (kind === 'idle' || kind === 'dash') continue
    const move = moves[kind],
      age = t - p.start
    if (age < move.tell || age >= move.tell + move.active) continue
    const input = sim.drivers[i]
    const owner = m.people[i]
    const bonus = 1 + (owner?.edge ?? 0) * 0.042 - (owner?.impairment ?? 0) * 0.06
    for (let j = 0; j < d.fighters.length; j++) {
      const q = d.fighters[j]
      if (i === j || q.out || input.hitMask & (1 << j)) continue
      const dx = (q.x - p.x) * p.face,
        dy = q.y - p.y
      const connects =
        kind === 'dive'
          ? Math.abs(dx) < move.reach && dy < 24 && dy > -91
          : dx > -19 && dx < move.reach &&
            (kind === 'upper' ? dy > -43 && dy < 111 : Math.abs(dy) < (kind === 'jab' ? 57 : 71))
      if (!connects) continue
      if (t < q.inv) {
        // Only a real contact in the opening half of a dodge pays out.
        // Resolve that swing now so a long dive cannot hit after the dodge.
        if (q.move === 'dash' && t - q.start <= 96 && !m.people[j]?.locked) {
          input.hitMask |= 1 << j
          q.counterUntil ??= Math.round(t + counterWindow)
        }
        continue
      }
      input.hitMask |= 1 << j
      const combo = (kind === 'smash' || kind === 'dive') && canFinish(q, i, t)
      const counter = input.counter
      const boost = combo || counter
      hit(j, {
        from: i,
        counter,
        combo,
        spike: kind === 'dive' && p.deck < 0 && q.deck < 0 && dy < -19,
        damage: move.damage + (boost ? 5 : 0),
        side: kind === 'dive' ? dir(q.x - p.x, p.face) : p.face,
        kind,
        bonus: bonus * (boost ? 1.1 : 1),
      })
    }
  }
  if (claimant >= 0) {
    const p = d.fighters[claimant]
    p.healed = Math.min(p.damage, 28)
    p.damage -= p.healed
    p.healAt = t
    d.ringAt = t + 14700
    d.ringDeck = d.ringAt < 29500 ? 1 + Math.floor(m.random() * 3) : 0
  } else if (t > d.ringAt + 9000) {
    d.ringAt = t + 5700
    d.ringDeck = d.ringAt < 29500 ? 1 + Math.floor(m.random() * 3) : 0
  }
  // Apply all contacts together, after every active hitbox has been read.
  // Simultaneous jabs therefore trade rather than favouring the first seat.
  for (const [i, b] of impacts) {
    const p = d.fighters[i]
    p.impact = b.damage
    p.damage = Math.min(999, p.damage + b.damage)
    const amount = p.damage
    const scale = (1 + scene.tide * 0.6) * b.bonus * (0.79 + 0.21 * clamp(amount / 102))
    const jab = b.kind === 'jab',
      upper = b.kind === 'upper',
      dive = b.kind === 'dive',
      jet = b.kind === 'jet'
    const power = jet
      ? 140 + 2.2 * amount
      : jab
        ? 142 + 1.64 * amount
        : dive
          ? 198 + 2.42 * amount
          : 249 + 2.9 * amount
    p.vx = power * scale * b.side
    if (upper) p.vx = (114 + amount * 1.17) * scale * b.side
    if (b.spike) p.vx *= 0.63
    p.vy = jet
      ? 552 + 1.47 * amount
      : jab
        ? 147 + 0.84 * amount
        : dive
          ? 435 + 1.33 * amount
          : 288 + 1.74 * amount
    if (upper) p.vy = 606 + 1.61 * amount
    if (b.spike) p.vy = -424 - 1.79 * amount
    p.vy *= 1 + scene.tide * 0.18
    p.move = 'idle'
    p.stun = t + (jab ? 114 : jet ? 156 : 204) + Math.min(132, amount * 0.89)
    p.inv = p.stun + 224
    const attribution = b.from >= 0 ? b.from : t - p.hitAt < 3600 ? p.last : -1
    p.last = attribution
    p.hitAt = t
    p.openUntil = jab || upper ? Math.round(t + linkWindow) : undefined
    p.counterUntil = undefined
    p.deck = -1
    const c = sim.drivers[i]
    c.grace = -1
    c.buffered = undefined
    if (b.from >= 0) {
      const source = d.fighters[b.from]
      source.dealt += b.damage
      if (b.counter) source.counterAt = Math.round(t)
      if (b.combo) source.comboAt = Math.round(t)
      // A clean spike kicks the attacker back up. No rescue on a miss,
      // a grounded opponent or a simultaneous trade.
      if (b.spike && !impacts.has(b.from)) {
        source.spikeAt = Math.round(t)
        source.vy = 434
        source.move = 'idle'
      }
    }
  }
  if (t > d.jetAt + 600) {
    sim.jetMask = 0
    d.jetAt = t + lerp(7100, 2520, scene.tide) + m.random() * 1350
    const live = d.fighters.filter((q) => !q.out)
    const target = live[Math.floor(m.random() * live.length)]
    d.jetX = Math.round(clamp(target?.x ?? 0, -scene.decks[0].half + 30, scene.decks[0].half - 30))
  }
}

function priority(d: BrawlState, a: number, b: number) {
  const x = d.fighters[a],
    y = d.fighters[b]
  const seed = d.stage?.seed ?? 0
  return (
    y.kos - x.kos ||
    y.dealt - x.dealt ||
    x.damage - y.damage ||
    Math.abs(x.x) - Math.abs(y.x) ||
    ((a - seed + 7) % 7) - ((b - seed + 7) % 7)
  )
}

function resolve(d: BrawlState, m: Match, t: number, scene: Arena) {
  const danger = (p: Fighter) => Math.max(Math.abs(p.x) - scene.edge, scene.water - p.y, p.y - scene.sky)
  const alive = d.fighters.flatMap((p, i) => (!p.out ? [i] : []))
  if (!alive.length) {
    d.endAt = t
    return
  }
  // For a photo finish use boundary penetration, then combat, position and
  // the seeded opening draw. Never eliminate the final survivor.
  const deadline = m.duration - t <= finale
  alive.sort(
    (a, b) => Math.max(0, danger(d.fighters[a])) - Math.max(0, danger(d.fighters[b])) || priority(d, a, b),
  )
  for (let k = alive.length - 1; k > 0; k--) {
    const i = alive[k],
      p = d.fighters[i]
    if (danger(p) < 0 && !deadline) break
    p.out = Math.max(1, t)
    if (danger(p) >= 0 && p.last >= 0 && t - p.hitAt < 4400) d.fighters[p.last].kos++
    d.order.push(i)
  }
  if (d.fighters.filter((p) => !p.out).length === 1) {
    const winner = alive[0],
      p = d.fighters[winner]
    d.winner = winner
    d.endAt = t + finale
    if (danger(p) >= 0) {
      p.x = 0
      p.y = 0
      p.deck = 0
    }
    p.move = 'idle'
    p.stun = p.inv = 0
    p.vx = p.vy = 0
  }
}

function simulate(d: BrawlState, m: Match, t: number, dt: number) {
  const before = arena(t - dt * 1000, d.layout),
    scene = arena(t, d.layout),
    drivers = d.stage!.drivers
  for (let i = 0; i < d.fighters.length; i++) {
    const p = d.fighters[i],
      a = m.people[i],
      c = drivers[i]
    if (p.out) continue
    if (t >= (p.openUntil ?? Infinity)) p.openUntil = undefined
    if (t >= (p.counterUntil ?? Infinity)) p.counterUntil = undefined
    if (a?.locked) {
      c.next = 0
      if (p.move === 'dash') p.inv = 0
      p.move = 'idle'
      p.counterUntil = undefined
      c.counter = false
      c.steer = 0
      c.drop = false
      c.buffered = undefined
    } else if (a?.bot || i === buoy) {
      c.buffered = undefined
      think(d, m, i, t, scene)
    } else {
      c.next = 0
      c.steer = clamp(a.pad.steer || 0, -1, 1)
      c.drop = a.pad.go < -0.6
      if (a.pad.hold && p.move === 'idle' && !c.buffered) execute(d, i, 'jab', t)
    }
    if (c.buffered && (c.expires < t || execute(d, i, c.buffered, t))) c.buffered = undefined
    const prevY = p.y
    move(p, c, t, dt, before, scene, 1 + (a?.edge ?? 0) * 0.06 - (a?.impairment ?? 0) * 0.16)
    if (p.deck < 0 && p.vy < 0)
      for (let j = 0; j < scene.fenders.length; j++) {
        const spring = scene.fenders[j]
        if (t < d.springs[j] || prevY < spring.y || p.y > spring.y || Math.abs(p.x - spring.x) > spring.half)
          continue
        // The fender sinks after one bounce and needs to resurface before
        // anyone else can use it. It never catches somebody already submerged.
        d.springs[j] = Math.round(t + springRest)
        p.y = spring.y
        p.vx = -dir(spring.x) * 441
        p.vy = 613
        p.stun = 0
        p.inv = t + 160
        p.move = 'idle'
        p.air = p.airDash = true
        p.jumpAt = t
      }
  }
  for (let i = 0; i < d.fighters.length; i++) {
    const p = d.fighters[i]
    if (p.out) continue
    for (let j = i + 1; j < d.fighters.length; j++) {
      const q = d.fighters[j]
      if (!q.out) separate(p, q, dt)
    }
  }
  contacts(d, m, t, scene)
  resolve(d, m, t, scene)
}

const brawl: Competition<BrawlState> = {
  duration,
  init: initial,
  act(d, m, i, command) {
    const p = d.fighters[i],
      a = m.people[i]
    if (!d.stage || d.endAt || !p || p.out || !a?.active || a.bot || a.locked || m.elapsed < 0) return
    if (command !== 'jump' && command !== 'jab' && command !== 'smash' && command !== 'dash') return
    const c = d.stage.drivers[i]
    c.steer = clamp(a.pad.steer || 0, -1, 1)
    c.drop = a.pad.go < -0.6
    request(d, i, command, m.elapsed)
  },
  tick(d, m, dt) {
    if (!d.stage || !Number.isFinite(dt) || dt <= 0 || !Number.isFinite(m.elapsed) || m.elapsed < 0) return
    for (let i = 0; i < m.people.length; i++) {
      if (m.people[i].active || d.fighters[i].out < 0) continue
      d.fighters[i].out = -1
      d.order = d.order.filter((k) => k !== i)
      if (d.winner === i) {
        d.endAt = m.elapsed
        d.winner = -1
      }
    }
    if (d.endAt) return m.elapsed >= d.endAt || m.elapsed >= m.duration
    const substeps = Math.max(1, Math.ceil(dt * 60))
    for (let n = 1; n <= substeps && !d.endAt; n++) {
      simulate(d, m, m.elapsed - ((substeps - n) * dt * 1000) / substeps, dt / substeps)
    }
    return m.elapsed >= m.duration
  },
  rank(d, m) {
    const active = m.people.filter((a) => a.active).map((a) => a.i)
    const placement = active.sort((a, b) => {
      const x = d.order.indexOf(a),
        y = d.order.indexOf(b)
      if (x < 0 && y < 0) return priority(d, a, b)
      return x < 0 ? -1 : y < 0 ? 1 : y - x
    })
    return placement.map((i, k) => {
      const p = d.fighters[i],
        out = d.order.indexOf(i) + 1
      const phase = d.winner === i ? 'Last afloat' : out ? 'Out #' + out : 'Afloat'
      return { i, score: active.length - k, detail: p.kos + (p.kos === 1 ? ' KO · ' : ' KOs · ') + phase }
    })
  },
  view(d) {
    const { stage, ...view } = d
    // Keep the simulation at full precision. A tenth of a dock unit is well
    // under one screen pixel, including in the zoomed-in final duel.
    const round = (x: number) => Math.round(x * 10) / 10
    return {
      ...view,
      order: [...d.order],
      springs: [...d.springs],
      jetAt: Math.round(d.jetAt),
      ringAt: Math.round(d.ringAt),
      endAt: Math.round(d.endAt),
      fighters: d.fighters.map((p) => ({
        ...p,
        x: round(p.x),
        y: round(p.y),
        vx: round(p.vx),
        vy: round(p.vy),
        out: Math.round(p.out),
        hitAt: Math.round(p.hitAt),
        landAt: Math.round(p.landAt),
        jumpAt: Math.round(p.jumpAt),
        healAt: Math.round(p.healAt),
        stun: Math.round(p.stun),
        inv: Math.round(p.inv),
        start: Math.round(p.start),
        dashAt: Math.round(p.dashAt),
      })),
    }
  },
}
export default brawl
