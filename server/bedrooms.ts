import {sleeperLabel} from '../shared/phone.ts'
import type { Outing } from './outing.ts'
import { active } from '../shared/data.ts'
import { visibility } from '../shared/loadout.ts'
import { clamp, dist, toward, type Input } from '../shared/sim.ts'
import {
  bedroomAction,
  bedroomTarget,
  chores,
  crib,
  isQuiet,
  onHazard,
  type Bedroom,
  type Chore,
  type Hazard,
} from '../shared/bedrooms.ts'

// Deal different combinations without replacement. Each gets a timing, hold and release task.
export function openBedrooms(o: Outing) {
  const { game, w, x } = o
  const cards = game.shuffle([0, 1, 2, 3, 4, 5, 6, 7])
  const themes = game.shuffle([0, 1, 2, 3, 4, 5])
  w.bedrooms = w.people.map((p, i) => {
    p.inside = false
    const card = cards[i],
      theme = themes[i],
      side = theme % 2 ? 1 : -1
    const choices: Chore[] = [
      card & 1 ? 'alarm' : 'mobile',
      card & 2 ? 'bear' : 'lamp',
      card & 4 ? 'music' : 'radio',
    ]
    const lanes = game.shuffle([-1.4 * side, 0, 1.94 * side])
    const tasks = game.shuffle(choices).map((kind, j) => ({
      kind,
      x: x + lanes[j] + game.random() * 0.4 - 0.2,
      z: -20.15 + 3.01 * j + game.random() * 0.32,
      mark: 0.39 + game.random() * 0.33,
    }))
    // Flank each approach with noisy toys and loose planks. Leave a walkable
    // route through every layout, including between the last item and bed.
    const hazards: Hazard[] = []
    const route = [{ x, z: -23.05 }, ...tasks, { x: x - side * 0.8, z: -11.4 }]
    for (let j = 1; j < route.length; j++) {
      const a = route[j - 1],
        b = route[j]
      const kinds = game.shuffle<Hazard['kind']>(['board', game.pick(2) ? 'train' : 'duck'])
      for (const d of [-1, 1]) {
        const h = {
          kind: kinds[d > 0 ? 1 : 0],
          x: (a.x + b.x) / 2 + d * (1.6 + game.random() * 0.94),
          z: (a.z + b.z) / 2 + game.random() * 0.36 - 0.18,
        }
        if (Math.abs(h.x - (x - side * 3)) > 1.3 || Math.abs(h.z + 14.49) > 1) hazards.push(h)
      }
    }
    return {
      side,
      theme,
      tasks,
      hazards,
      done: 0,
      wife: 0,
      baby: 0,
      charge: 0,
      contact: -1,
      warning: '',
      cooldown: 0,
    }
  })
}

function disturb(o: Outing, i: number, wife: number, baby: number) {
  const r = o.w.bedrooms![i],
    me = o.s.players[i],
    p = o.w.people[i]
  const factor = 1 + 0.085 * visibility(o.s, i)
  r.wife = clamp(r.wife + wife * (wife > 0 ? factor : 1), 0, 100)
  r.baby = clamp(r.baby + baby * (baby > 0 ? factor : 1), 0, 100)
  me.noise = Math.max(r.wife, r.baby)
  me.stirred = me.noise >= 74
  if (me.noise < 100) return false
  const who = r.wife >= 100 ? sleeperLabel(i) : 'Baby'
  p.speed = 0
  o.lose(i, 'Bedroom')
  me.last = who + ' woke up'
  o.street.say(me.id + ' • ' + me.last + ' • SWAT')
  return true
}

function resolve(o: Outing, i: number, r: Bedroom, success: boolean) {
  r.charge = 0
  r.cooldown = success ? 0.35 : 0.85
  r.warning = success ? 'Done' : 'Too loud!'
  if (success) r.done++
  else disturb(o, i, 24, 28)
}

export function useBedroom(o: Outing, i: number, id: string) {
  const r = o.w.bedrooms?.[i],
    me = o.s.players[i]
  if (!r || !active(me) || o.now >= o.w.limit || bedroomAction(o.w, i)?.id !== id) return
  if (id === 'sleep') {
    me.passed = true
    o.w.people[i].tag = 'MISSION PASSED'
    o.street.say(me.id + ' • MISSION PASSED')
  } else if (chores[r.tasks[r.done].kind].mode === 'tap') resolve(o, i, r, isQuiet(r))
}

export function sneak(o: Outing, i: number, dt: number, bot: boolean, u: Input) {
  const { w, street, s, x } = o,
    p = w.people[i],
    r = w.bedrooms?.[i]
  if (!r || o.now >= w.limit) return
  if (p.seat >= 0 || p.z < -23.1) {
    if (bot) o.go(i, dt, { x, z: -22.5 })
    else if (p.seat < 0) street.walk(p, u.go, u.steer, dt)
    return
  }
  p.inside = true
  const task = r.tasks[r.done],
    q = bedroomTarget(w, i),
    mode = task && chores[task.kind].mode
  const previous = { x: p.x, z: p.z }
  if (bot) {
    p.yaw = toward(p, q)
    p.pitch = task ? -0.54 : -0.14
    const waiting = s.players[i].noise > 64 - 3 * s.skill || r.cooldown > 0
    if (dist(p, q) > (task ? 0.38 : 1.7) && !waiting) street.walk(p, 0.36 + s.skill * 0.022, 0, dt)
    else p.speed = 0
  } else {
    // Normalize diagonal movement before reducing speed so a two-key tiptoe stays quiet.
    const scale = u.brake ? 0.33 / Math.max(1, Math.hypot(u.go, u.steer)) : 1
    street.walk(p, u.go * scale, u.steer * scale, dt)
  }
  const cot = crib(r, x)
  p.z = Math.max(-23.1, p.z)
  if (Math.abs(p.x - cot.x) < 1.11 && Math.abs(p.z - cot.z) < 0.8) {
    if (Math.abs(previous.x - cot.x) >= 1.11) p.x = previous.x
    else p.z = previous.z
  }
  p.speed = dt > 0 ? dist(previous, p) / dt : 0
  const moving = p.speed > 0.08
  const loud = (p.noisyUntil || 0) > o.now
  const footsteps = loud ? 49 : !moving ? 0 : p.speed <= 1.56 ? 4.4 * p.speed : p.speed <= 2.27 ? 16 : 39
  const close = (d: number) => 1 + Math.max(0, 1 - d / 6)
  const wife = close(dist(p, { x: x + r.side * 0.84, z: -8.87 }))
  const baby = close(dist(p, cot))
  if (
    disturb(o, i, dt * (footsteps ? footsteps * wife : -17), dt * (footsteps ? footsteps * baby * 0.9 : -20))
  )
    return
  r.cooldown = Math.max(0, r.cooldown - dt)
  if (!r.cooldown) r.warning = ''
  const contact = r.hazards.findIndex((h) => onHazard(p, h))
  if (moving && contact >= 0 && contact !== r.contact) {
    const board = r.hazards[contact].kind === 'board'
    r.cooldown = 0.72
    r.warning = board ? 'Floor creaked!' : 'Toy squeaked!'
    if (disturb(o, i, board ? 32 : 14, board ? 14 : 34)) return
  }
  r.contact = contact
  p.tag = r.warning || (s.players[i].stirred ? (r.wife > r.baby ? sleeperLabel(i) : 'Baby') + ' stirring' : '')
  if (mode === 'tap') r.charge = 0.5 - 0.5 * Math.cos((o.now - w.since) * 0.00235 + task.mark * 5)
  const act = bedroomAction(w, i)
  if (!act) {
    if (mode !== 'tap') r.charge = 0
    return
  }
  if (!task || mode === 'tap') {
    if (bot && (!task || isQuiet(r))) useBedroom(o, i, act.id)
    return
  }
  const hold = bot ? mode === 'hold' || r.charge < task.mark : u.hold
  if (hold) {
    r.heldEpoch = s.epoch
    r.charge = Math.min(1, r.charge + dt * (mode === 'hold' ? 0.75 : 0.51))
    if (r.charge >= 1) resolve(o, i, r, mode === 'hold')
  } else if (r.charge > 0 && r.heldEpoch === s.epoch) {
    // Entering a SWAT search clears held controls. Resume on the next press.
    resolve(o, i, r, mode === 'release' && isQuiet(r))
  }
}
