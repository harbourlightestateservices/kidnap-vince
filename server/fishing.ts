import { fishRun, school } from '../shared/charter.ts'
import { reelLength, species } from '../shared/activities.ts'
import { intox } from '../shared/buzz.ts'
import { angle, clamp, type Driver, type Input } from '../shared/sim.ts'
import type { Street } from './street.ts'

export function rivalCast(p: Driver, i: number, skill: number, seconds: number) {
  const shoal = school(seconds)
  const choice = (i * 3 + p.tries + skill) % 5
  const pitch = [
    [-0.42, -0.31, -0.19, -0.32, 0.12],
    [-0.36, -0.22, -0.01, 0.12, 0.2],
    [-0.18, 0.18, 0.25, 0.08, 0.27],
  ][skill][choice]
  // Experienced anglers notice the ripples and weigh a quick bite against
  // the larger fish offshore. Everyone casts and reels under the same rules.
  const hunt = skill > 0 && choice < 1 + skill && shoal.range >= 7 + 2 * skill
  p.yaw = hunt ? shoal.yaw + (0.16 - skill * 0.06) * Math.sin(i + seconds) : Math.PI - (i - 2.5) * 0.055
  p.pitch = hunt ? (shoal.range - 11) / 14 : pitch
}

export function fightFish(t: Street, i: number, dt: number, bot: boolean, input: Input, boosted: boolean) {
  const { w, s, now } = t,
    p = w.people[i],
    me = s.players[i]
  const seconds = (now - w.goal) / 1000,
    skill = s.skill
  const line = (p.line ??= { school: false, rod: 0 })
  const fish = fishRun(p, now)
  const reaction = 815 - 264 * skill + 173 * Math.sin(i + p.tries)
  const awake = now - p.until > reaction
  const target = bot ? (awake ? angle(fish.yaw - p.yaw) * skill * 0.46 : 0) : input.steer * 0.19
  line.rod += (target - line.rod) * (1 - Math.exp(-dt * (bot ? 3 + skill * 1.5 : 9)))
  const reel = bot
    ? awake && p.energy < 0.53 + Math.sin(seconds * 2 + i) * (0.405 - 0.091 * skill)
    : !!input.hold
  const surge = (fish.surge * 2 - 1) * (0.145 + p.extra * 0.006)
  const strain = (0.39 + p.extra * 0.022 + surge) * (1 + 0.64 * intox(p)) * (1.11 - 0.26 * fish.alignment)
  p.energy = clamp(p.energy + dt * (reel ? strain * (boosted ? 0.75 : 1) : -0.64), 0, 1)
  if (reel) {
    const clean = p.energy >= 0.3 && p.energy <= 0.78
    p.work += dt * (clean ? 0.91 + 0.26 * fish.alignment : 0.55)
  }
  if (p.tag === 'Watch the float') p.tag = 'Bite • ' + species(p.extra)
  if (p.energy >= 1 || (!reel && now > p.until + 1900 && p.energy === 0)) {
    p.tag = p.energy >= 1 ? 'Snapped · release sooner' : 'Slack line · reel sooner'
    p.until = now + 410
  } else if (p.work >= 1 + reelLength(p.extra)) {
    me.score += p.progress
    me.secondary++
    p.tag = 'Landed ' + species(p.extra) + ' • +' + p.progress + ' kg'
    p.until = now + 820
  } else return
  p.work = p.energy = 0
  p.line = undefined
}
