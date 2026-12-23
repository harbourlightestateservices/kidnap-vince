import { dropOff, tickHouse } from './homes.ts'
import {
  doorTask,
  homes,
  frontZ,
  archZ,
  doorZ,
  nearPet,
  pets,
  petPause,
  onRug,
  walkHome,
} from '../shared/homes.ts'
import { intox } from '../shared/buzz.ts'
import { sleeperLabel } from '../shared/phone.ts'
import type { Outing } from './outing.ts'
import { active } from '../shared/data.ts'
import { visibility } from '../shared/loadout.ts'
import { clamp, dist, toward, type Input } from '../shared/sim.ts'
import {
  bedroomAction,
  bedroomGoal,
  bedroomTarget,
  chores,
  crib,
  isQuiet,
  quietZone,
  onHazard,
  type Bedroom,
  type Chore,
  type Hazard,
} from '../shared/bedrooms.ts'

// Deal different combinations without replacement. Each gets a timing, hold and release task.
export function openBedrooms(o: Outing) {
  const { game, w, x } = o
  if (w.city) {
    const deal = game.shuffle(Array.from({ length: 32 }, (_, k) => k))
    w.bedrooms = w.people.map((_, i) => dropOff(o, i, deal[i]))
    return
  }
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
  const factor = (1 + 0.085 * visibility(o.s, i)) * (me.slippers ? 0.77 : 1)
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
  const kind = r.tasks[r.done].kind
  if (!success) {
    if (r.home)
      r.warning = doorTask(r.done) ? 'Latch rattled!' : kind === 'shoes' ? 'Heel thumped!' : 'Too loud!'
    disturb(o, i, 24, 28)
    return
  }
  if (r.home) {
    if (kind === 'shoes' && !r.home.steps) {
      r.home.steps = 1
      r.tasks[r.done].mark = r.tasks[r.done].mark > 0.5 ? 0.31 : 0.69
      r.warning = 'One more shoe'
      return
    }
    if (doorTask(r.done)) {
      r.warning = 'Door open'
      r.cooldown = 0.52
    } else if (r.done === 1) r.warning = kind === 'shoes' ? 'Shoes off' : 'Keys down'
    else r.warning = 'All quiet'
  }
  r.done++
}

function passed(o: Outing, i: number) {
  const me = o.s.players[i]
  me.passed = true
  o.w.people[i].tag = 'MISSION PASSED'
  o.street.say(me.id + ' • MISSION PASSED')
}

// Accept the green frame the player acted on, within the same 185 ms
// allowance used by struggle inputs. No early presses, extra time to walk,
// or unbounded backdating. Solo and unstamped inputs keep the exact window.
function linedUp(o: Outing, i: number, r: Bedroom, release: boolean) {
  if (isQuiet(r)) return true
  const delay = o.street.pads[i]?.homeDelay
  if (!delay || !r.home) return false
  const mark = r.tasks[r.done].mark
  if (release) return r.charge > mark && Math.abs(r.charge - delay * 0.00051 - mark) <= quietZone(r)
  const then = Math.max(0, o.now - o.w.since - delay)
  return Math.abs(tapPosition(then, mark, true) - mark) <= quietZone(r)
}
const tapPosition = (age: number, mark: number, home: boolean) =>
  0.5 - 0.5 * Math.cos(age * (home ? 0.00168 : 0.00235) + mark * 5)

export function useBedroom(o: Outing, i: number, id: string) {
  const r = o.w.bedrooms?.[i],
    me = o.s.players[i]
  if (!r || !active(me) || o.now >= o.w.limit || bedroomAction(o.w, i)?.id !== id) return
  if (id === 'sleep') {
    if (!r.home || o.w.limit - o.now < 2100) return passed(o, i)
    r.home.tuck = 0.001
    o.w.people[i].speed = 0
  } else if (chores[r.tasks[r.done].kind].mode === 'tap') resolve(o, i, r, linedUp(o, i, r, false))
}

export function sneak(o: Outing, i: number, dt: number, bot: boolean, u: Input) {
  const { w, street, s, x } = o,
    p = w.people[i],
    r = w.bedrooms?.[i]
  if (!r || o.now >= w.limit) return
  if (r.home?.tuck) {
    r.home.tuck = Math.min(1, r.home.tuck + dt / 1.85)
    if (r.home.tuck >= 1) passed(o, i)
    return
  }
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
  const home = r.home ? homes[i] : undefined
  if (r.home) {
    tickHouse(r, dt)
    r.home.impairment = intox(p)
  }
  if (bot) {
    p.yaw = toward(p, q)
    p.pitch = task ? -0.54 : -0.14
    const train = r.home && r.hazards[0]
    const crossing = train && Math.abs(p.z - train.z) < 1.01 && Math.abs(p.x - train.x) < 0.91
    const waiting = crossing || s.players[i].noise > (home ? 44 : 64) - 3 * s.skill || r.cooldown > 0
    const nearBed = !task && dist(q, bedroomGoal(w, i)) < 0.05
    if (dist(p, q) > (nearBed ? 1.7 : 0.38) && !waiting) {
      if (home && r.home) walkHome(p, home, r, 0.9 + 0.05 * s.skill, 0, true, dt)
      else street.walk(p, 0.36 + s.skill * 0.022, 0, dt)
    } else p.speed = 0
  } else if (home && r.home) {
    walkHome(p, home, r, u.go, u.steer + Math.abs(u.go) * (p.sway || 0), !!u.brake, dt)
  } else {
    // Normalize diagonal movement before reducing speed so a two-key tiptoe stays quiet.
    const scale = u.brake ? 0.33 / Math.max(1, Math.hypot(u.go, u.steer)) : 1
    street.walk(p, u.go * scale, u.steer * scale, dt)
  }
  const cot = crib(r, x)
  if (!home) p.z = Math.max(-23.1, p.z)
  if (!home && Math.abs(p.x - cot.x) < 1.11 && Math.abs(p.z - cot.z) < 0.8) {
    if (Math.abs(previous.x - cot.x) >= 1.11) p.x = previous.x
    else p.z = previous.z
  }
  p.speed = dt > 0 ? dist(previous, p) / dt : 0
  const moving = p.speed > 0.08
  const loud = (p.noisyUntil || 0) > o.now
  let footsteps = loud ? 49 : !moving ? 0 : p.speed <= 1.56 ? 4.4 * p.speed : p.speed <= 2.27 ? 16 : 39
  if (home) {
    if (p.z < home.z + frontZ) footsteps *= 0.14
    else if (onRug(p, home)) footsteps *= 0.26
    else if (r.done > 1 && r.tasks[1].kind === 'shoes') footsteps *= 0.76
  }
  const close = (d: number) => 1 + Math.max(0, 1 - d / 6)
  const wife = close(dist(p, { x: (home?.x ?? x) + r.side * 0.84, z: (home?.z ?? 0) - 8.87 }))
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
    r.warning = board
      ? 'Floor creaked!'
      : home && r.hazards[contact].kind === 'train'
        ? 'Train rattled!'
        : 'Toy squeaked!'
    // Even with high visibility, a soft footfall buys time to stop.
    const force = home && p.speed <= 1.56 ? 0.66 : 1
    if (disturb(o, i, force * (board ? 32 : 14), force * (board ? 14 : 34))) return
  }
  r.contact = contact
  // Sharp sounds get a reaction once, never a feedback loop. A quiet
  // welcome on the sofa banks time for the next noisy door.
  const pet = r.home?.pet
  if (home && pet && !pet.settled) {
    const near = nearPet(p, home)
    const heard = near && (loud || p.speed > 1.56 || (moving && contact >= 0))
    pet.ears = clamp(pet.ears + dt * (heard ? 1.8 : -0.85), 0, 1)
    pet.stay = near && !loud && !moving ? Math.min(petPause, pet.stay + dt) : 0
    if (!pet.called && pet.ears >= 1) {
      pet.called = true
      if (!r.warning) r.warning = pets[i].name + (pets[i].dog ? ' barked!' : ' meowed!')
      r.cooldown = Math.max(0.65, r.cooldown)
      if (disturb(o, i, pets[i].dog ? 21 : 12, pets[i].dog ? 14 : 22)) return
    }
    if (pet.stay >= petPause) {
      pet.settled = true
      pet.ears = 0
      disturb(o, i, -16, -16)
    }
  }
  // Once per night a sleeper hears the crossing. Freeze to settle them.
  // The same interruption timer keeps the bot, touch and desktop in sync.
  if (home && r.home && r.done === r.home.listenAt) {
    const gate = r.done === 2 ? archZ : doorZ
    const duration = r.home.hushTime ?? 1.35
    if (r.home.hush < 0 && p.z > home.z + gate + 0.36) r.home.hush = duration
    if (r.home.hush > 0) {
      // Allow enough time to see the warning and release the stick.
      r.home.movingFor = moving ? (r.home.movingFor ?? 0) + dt : 0
      if (r.home.movingFor > 0.32 && disturb(o, i, r.done === 2 ? dt * 18 : 0, r.done === 4 ? dt * 18 : 0))
        return
      r.home.hush = moving ? duration : Math.max(0, r.home.hush - dt)
      r.warning = r.home.hush > 0 ? 'Freeze!' : 'All clear'
      r.cooldown = Math.max(r.cooldown, r.home.hush > 0 ? 0.12 : 0.48)
    }
  }
  p.tag =
    r.warning || (s.players[i].stirred ? (r.wife > r.baby ? sleeperLabel(i) : 'Baby') + ' stirring' : '')
  if (mode === 'tap') r.charge = tapPosition(o.now - w.since, task.mark, !!home)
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
    resolve(o, i, r, mode === 'release' && linedUp(o, i, r, true))
  }
}
