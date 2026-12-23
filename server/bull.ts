import { fallLimit, remountMs, type Saddle } from '../shared/activities.ts'
import { program, rodeo } from '../shared/rodeo.ts'
import { intox } from '../shared/buzz.ts'
import { clamp, type Input } from '../shared/sim.ts'
import type { Street } from './street.ts'

export function rideBull(street: Street, i: number, dt: number, bot: boolean, input: Input) {
  const { w, now, s } = street
  const p = w.people[i],
    me = s.players[i],
    seconds = (now - w.goal) / 1000
  const seat: Saddle = (p.saddle ??= { since: 0, longest: 0, gripping: false, locked: false, side: 1 })
  if (p.finish) {
    if (now < p.until) return
    p.finish = 0
    p.extra = 1
    p.tag = 'Back on!'
    seat.since = seconds
    seat.locked = false
  }
  const { force, shift, buck } = rodeo(w, seconds, seat.since)
  const skill = s.skill
  // Commit each rival to its read of the saddle until the next reaction.
  // The controls for both players and rivals move the same rider mass.
  if (bot && now >= p.until) {
    // Experts use the same short preview as the gold marker and react
    // before the weight has fully settled. A tired rider responds later.
    const expert = skill === 2
    const ahead = expert ? 0.68 * force + 0.32 * rodeo(w, seconds + 0.21, seat.since).force : force
    // One rider anticipates, another waits for the platform to settle. Keep
    // that tendency through remounts and replays, and rotate it per program.
    const rhythm = ((i + 2 * program(w)) % 6 - 2.5) * 0.4
    const error = Math.sin(seconds * (1.27 + rhythm * 0.14) + i) * (0.58 - skill * 0.093)
    seat.intent = clamp(-ahead * (expert ? 0.72 : 0.81) - p.energy * (expert ? 1.72 : 1.41) + error, -1, 1)
    // A long unbroken run tires the rider's arms. A remount gives them
    // a breather while the motor keeps accelerating for the entire ring.
    const armFatigue = clamp((seconds - seat.since - 6) * 7, 0, 140)
    const fatigue = (expert ? 4.1 : 6.1) * seconds + armFatigue
    p.until = now + 595 - 119 * skill + fatigue + 82 * rhythm + 136 * Math.sin(i * 3.51 + seconds * 0.84)
  }
  const side = bot ? (seat.intent ?? 0) : input.steer
  const read = buck && seconds > buck.due - 0.32 - skill * 0.21 &&
    Math.sin(i * 4.38 + buck.id * 3.7) < -0.57 + 0.72 * skill
  const forward = bot ? (read ? buck.lean : 0) : input.go
  p.work += (side - p.work) * (1 - Math.exp(-dt * 16))
  const posture = seat.posture ?? 0
  seat.posture = posture + (forward - posture) * (1 - Math.exp(-dt * 9))
  const support = seat.posture * shift
  const hold = bot
    ? Math.abs(p.energy) > 0.69 && Math.sin(seconds * 0.8 + i) > 0.73 - 0.077 * skill
    : !!input.hold
  seat.gripping = hold && !seat.locked && p.extra > 0
  const gripRate = seat.gripping ? -0.42 * (1 - 0.26 * support) : hold ? 0 : 0.15 * (1 + 0.35 * support)
  p.extra = clamp(p.extra + dt * gripRate, 0, 1)
  if (p.extra <= 0) seat.locked = true
  else if (p.extra >= 0.25) seat.locked = false
  seat.recovering = (seat.locked && !hold) || undefined
  // Judge only once at the bell. A clean counterweight freezes neither the
  // clock nor the rider. Riding one-handed earns some grip back, while a
  // two-handed save is safer when already near the edge of the mat.
  if (buck && seconds >= buck.due && seat.beat !== buck.id) {
    seat.beat = buck.id
    seat.caught = seat.posture * buck.lean > 0.52 && Math.abs(p.energy) < 0.58
    if (seat.caught) {
      seat.chain = (seat.chain ?? 0) + 1
      seat.clean = (seat.clean ?? 0) + 1
      if (!hold && !seat.locked) p.extra = Math.min(1, p.extra + 0.11 + 0.03 * Math.min(3, seat.chain))
      p.tag = 'Clean buck ×' + seat.chain
    } else {
      seat.chain = 0
      me.secondary -= seat.gripping ? 0.08 : 0.22
      p.tag = seat.gripping ? 'Grip save' : buck.lean > 0 ? 'Missed forward' : 'Missed back'
    }
  }
  const caught = buck && seat.beat === buck.id && seat.caught
  const grip = seat.gripping ? 0.35 : (p.boostUntil || 0) > now ? 0.8 : 1
  p.angle = force * grip * (caught ? 0.55 : 1) * (1 - 0.22 * support) * (1 + 0.38 * intox(p))
  p.energy += dt * (p.angle + p.work * 1.88 + p.energy * (seat.gripping ? -1.65 : 0.16 - 0.28 * support))
  // The scoreboard stays in tenths of a second. Balance settles equal times.
  p.progress += dt
  me.score = Math.floor(p.progress * 10 + 1e-6)
  me.secondary -= dt * (Math.abs(p.energy) + 0.11 * (Math.abs(shift) - support))
  seat.longest = Math.max(seat.longest, seconds - seat.since)
  seat.centred = Math.abs(p.energy) <= 0.18 ? (seat.centred ?? 0) + dt : 0
  if (Math.abs(p.energy) > fallLimit) {
    seat.side = p.energy > 0 ? -1 : 1
    seat.gripping = false
    seat.posture = seat.intent = seat.centred = seat.chain = 0
    seat.caught = false
    p.finish = 1
    p.tries++
    p.until = now + remountMs
    p.tag = 'Off the bull!'
    p.energy = p.angle = p.work = 0
  }
}
