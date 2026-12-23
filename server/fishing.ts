import { bluefin, castPlan, fishRun, landingMs, lineLength, lures, school, type FishingLine, type Tackle } from '../shared/charter.ts'
import { species, voyage } from '../shared/activities.ts'
import { intox } from '../shared/buzz.ts'
import { angle, clamp, type Driver, type Input } from '../shared/sim.ts'
import type { Street } from './street.ts'

// A tap on the touch rail can start and finish within one server tick.
// Sample it on input. Tracking the latch while reeling prevents a held
// rod correction from selecting the next lure on landing.
export function selectLure(p: Driver, steer: number, now: number) {
  const gear: Tackle = (p.tackle ??= { lure: 'Bait' })
  const step = Math.abs(steer) > 0.46 ? Math.sign(steer) : 0
  if (step && step !== gear.step && !p.work && now >= p.until) {
    gear.lure = lures[(lures.indexOf(gear.lure) + lures.length + step) % lures.length]
  }
  if (step || Math.abs(steer) < 0.22) gear.step = step
}

export function castLine(t: Street, i: number) {
  const { now, w, s, game } = t
  const p = w.people[i]
  if (-Math.cos(p.yaw) < 0.52) {
    p.tag = 'Face open water'
    return
  }
  const lure = p.tackle?.lure ?? 'Bait'
  const cast = castPlan(w, (now - w.goal) / 1000, p, lure)
  p.tries++
  p.work = 1
  p.firedAt = now
  p.line = { school: cast.school, fish: cast.fish, drift: cast.drift, rod: 0 }
  const wait = 1900 + game.pick(2200)
  const delay = cast.school ? Math.max(1340, wait - 910) : wait + (lure === 'Jig' ? 520 : 0)
  p.until = now + delay + (s.players[i].status === 'Brain Freeze' ? 1400 : 0)
  p.angle = cast.yaw
  p.extra = cast.range
  p.progress = cast.fish === 'Bluefin' ? 15 + game.pick(8)
    : cast.fish === 'Salmon' ? 6 + game.pick(4)
    : (p.extra < 7 ? 2 : p.extra < 12 ? 4 : 7) + game.pick(3)
  p.energy = 0.14
  p.tag = 'Watch the float'
}

function rivalCast(t: Street, i: number, lineMs: number) {
  const { w, s, now } = t
  const seconds = (now - w.goal) / 1000
  const p = w.people[i], skill = s.skill
  const shoal = school(seconds, w)
  const choice = (i * 3 + p.tries + skill) % 5
  const pitch = [
    [-0.42, -0.31, -0.19, -0.32, 0.12],
    [-0.36, -0.22, -0.01, 0.12, 0.2],
    [-0.18, 0.18, 0.25, 0.08, 0.27],
  ][skill][choice]
  // Experienced anglers notice the ripples and weigh a quick bite against
  // the larger fish offshore. Everyone casts and reels under the same rules.
  const deep = skill === 2 && choice % 2 === 0 && lineMs > 13800
  const hunt = skill > 0 && (choice < 1 + skill || lineMs < 8100)
  const mark = deep ? bluefin(w, seconds) : shoal
  const gear: Tackle = (p.tackle ??= { lure: 'Bait' })
  gear.lure = deep ? 'Jig' : hunt && lineMs > 6600 ? 'Spinner' : 'Bait'
  p.pitch = hunt || deep ? (mark.range - 11) / 14 : pitch
  const drift = castPlan(w, seconds, p, gear.lure).drift
  p.yaw = hunt || deep
    ? mark.yaw + (0.16 - skill * 0.06) * Math.sin(i + seconds) - drift * skill * 0.5
    : Math.PI - (i - 2.5) * 0.055
}

export function fish(t: Street, i: number, dt: number, bot: boolean, input: Input, boosted: boolean) {
  const { w, now } = t
  const p = w.people[i]
  const boat = voyage(w, now)
  p.z = boat.z
  p.carry = boat.casting || (boat.fishing && p.work) ? 6 : -1
  if (!boat.fishing) {
    p.work = p.energy = 0
    p.line = undefined
    p.tag = ''
    return
  }
  if (bot && !p.work && boat.casting && now > p.until + 740 - 215 * t.s.skill) {
    rivalCast(t, i, boat.lineMs)
    castLine(t, i)
  }
  if (!p.work) return
  if (now > p.until) fightFish(t, i, dt, bot, input, boosted)
  else if (p.line) p.line.armed = bot || !input.hold
}

function fightFish(t: Street, i: number, dt: number, bot: boolean, input: Input, boosted: boolean) {
  const { w, s, now } = t,
    p = w.people[i],
    me = s.players[i]
  const seconds = (now - w.goal) / 1000,
    skill = s.skill
  const line: FishingLine = (p.line ??= { school: false, rod: 0 })
  const fish = fishRun(p, now)
  const reaction = 815 - 264 * skill + 173 * Math.sin(i + p.tries)
  const awake = now - p.until > reaction
  const target = bot ? (awake ? angle(fish.yaw - p.yaw) * skill * 0.46 : 0) : input.steer * 0.19
  line.rod += (target - line.rod) * (1 - Math.exp(-dt * (bot ? 3 + skill * 1.5 : 9)))
  const reel = bot
    ? awake && p.energy < (fish.running ? 0.34 : 0.53 + Math.sin(seconds * 2 + i) * (0.405 - 0.091 * skill))
    : !!input.hold
  const surge = (fish.surge * 2 - 1) * (0.145 + p.extra * 0.006)
  const strain = (0.39 + p.extra * 0.022 + surge) * (1 + 0.64 * intox(p)) * (1.11 - 0.26 * fish.alignment)
  const pull = strain * (boosted ? 0.75 : 1) + (fish.running ? 0.85 : 0)
  p.energy = clamp(p.energy + dt * (reel ? pull : fish.running ? -0.28 : -0.64), 0, 1)
  if (reel) {
    if (line.strike === undefined) {
      line.strike = !!line.armed && now - p.until < 660
      if (line.strike) p.work += 0.23
    }
    const clean = p.energy >= 0.3 && p.energy <= 0.78
    p.work += dt * (clean ? 0.91 + 0.26 * fish.alignment : 0.55)
  } else if (fish.running) {
    // Let the drag slip on a dive. Following the fish saves line.
    p.work = Math.max(1, p.work - dt * (0.38 - 0.23 * fish.alignment))
  }
  const kind = line.fish ?? species(p.extra)
  if (p.tag === 'Watch the float') p.tag = 'Bite • ' + kind
  if (p.energy >= 1 || (!reel && now > p.until + 1900 && p.energy === 0)) {
    p.tag = p.energy >= 1 ? 'Snapped · release sooner' : 'Slack line · reel sooner'
    p.until = now + 410
  } else if (p.work >= 1 + lineLength(p)) {
    me.score += p.progress
    me.secondary++
    const gear: Tackle = (p.tackle ??= { lure: 'Bait' })
    gear.best = Math.max(gear.best ?? 0, p.progress)
    gear.last = kind
    p.tag = 'Landed ' + kind + ' • +' + p.progress + ' kg'
    p.until = now + landingMs
  } else return
  p.work = p.energy = 0
  p.line = undefined
}
