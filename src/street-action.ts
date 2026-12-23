import { MathUtils } from 'three'
import { phonePaused } from '../shared/phone'
import type { Driver, World } from '../shared/sim'

const { smoothstep } = MathUtils
export const envelope = (ms: number, begin: number, hold: number, release: number, finish: number) =>
  smoothstep(ms, begin, hold) * (1 - smoothstep(ms, release, finish))

export function onCall(w: World, p: Driver) {
  const c = p.phone
  return c?.state === 'talking' && !c.paused && !c.talk?.paused && !p.ring && !phonePaused(w)
}

// The body, the camera hands and the prop all sample the same room clock.
// Never restart a one-shot on receipt of a duplicate snapshot.
type Gesture = NonNullable<Driver['gesture']>['kind']
const durationMs: Record<Gesture, number> = {
  Dumpster: 1230, Closet: 1230, pick: 815, deflect: 645,
  board: 640, exit: 640, door: 720, slide: 720,
  radio: 720, knock: 720, switch: 720, key: 720, unlock: 720,
}
type Action = Gesture | 'none' | 'punch' | 'stumble' | 'swim' | 'vault' | 'drink' | 'eat' | 'use'

export class StreetAction {
  kind: Action = 'none'
  age = 0
  weight = 0
  stroke = 0
  item = -1
  sample(w: World, i: number, now: number, reduced: boolean) {
    this.kind = 'none'
    this.age = this.weight = this.stroke = 0
    this.item = -1
    const p = w.people[i]
    if (p.kart >= 0 || p.inside || (p.arrestedAt !== undefined && !w.jail) || w.incident || p.ring) return
    if (w.step === 'meet' && w.chase && w.chase.holder >= 0 && (i === 5 || i === w.chase.holder)) return
    if (p.swimming && p.seat < 0) {
      this.kind = 'swim'
      this.weight = 1
      this.stroke = smoothstep(p.speed, 0.06, 1.63)
      this.age = reduced ? 0.67 : now * 0.0064 + 1.381 * i
      return
    }
    const vault = now - (p.vaultAt ?? -1000)
    if (p.seat < 0 && vault >= 0 && vault < 620) {
      this.kind = 'vault'
      this.age = vault
      this.weight = reduced ? 0.81 : envelope(vault, 0, 145, 410, 620)
      this.stroke = reduced ? 0.55 : smoothstep(vault, 111, 496)
      return
    }
    if (onCall(w, p)) return
    const stagger = now + 480 - (p.stumble ?? -1000)
    if (stagger >= 0 && stagger < 660 && p.seat < 0 && !p.stance) {
      this.kind = 'stumble'
      this.age = stagger
      this.weight = reduced ? 0 : envelope(stagger, 0, 135, 195, 530)
      this.stroke = reduced ? 0 : envelope(stagger, 155, 365, 425, 660)
      return
    }
    const punch = now - (p.punchAt ?? -1000)
    if (punch >= 0 && punch < 500 && p.seat < 0 && p.stance !== 'prone') {
      this.kind = 'punch'
      this.age = punch
      this.weight = reduced ? 0.75 : envelope(punch, 0, 107, 258, 500)
      this.stroke = reduced ? 0.55 : envelope(punch, 75, 167, 211, 394)
      return
    }
    const fx = w.effects
    let g = p.gesture
    // A prompt can be used immediately after a search. Retire the older
    // gesture even if the item finishes before the original search would.
    if (g && fx && now - g.at < durationMs[g.kind]) {
      for (let n = fx.length - 1; n >= 0; n--) {
        if (fx[n].owner === i && fx[n].start > g.at && fx[n].start <= now) {
          g = undefined
          break
        }
      }
    }
    if (g && now >= g.at && (g.kind === 'board') === (p.seat >= 0)) {
      const t = now - g.at
      const climbing = g.kind === 'board' || g.kind === 'exit'
      const search = g.kind === 'Dumpster' || g.kind === 'Closet'
      const duration = durationMs[g.kind]
      if (t < duration && (!reduced || !climbing)) {
        this.age = t
        this.kind = g.kind
        this.weight = reduced ? 0.76 : envelope(t, 0, search ? 315 : 179, duration * 0.64, duration)
        if (g.kind === 'deflect') this.stroke = reduced ? 0.58 : smoothstep(t, 113, 388)
        else this.stroke = reduced ? 0 : Math.sin(t * (search ? 0.015 : 0.011)) * this.weight
        return
      }
    }
    if (!fx || p.stance === 'prone' || w.jail) return
    for (let n = fx.length - 1; n >= 0; n--) {
      const e = fx[n], t = now - e.start
      if (e.owner !== i || t < 0 || t >= 1010 || now >= e.end) continue
      this.item = e.id
      this.age = t
      this.kind = e.id === 30 || e.id === 32 ? 'drink' : e.id === 0 || e.id >= 31 ? 'eat' : 'use'
      this.weight = reduced ? 0.4 : envelope(t, 0, 376, 660, 1010)
      this.stroke = reduced ? 0 : envelope(t, 234, 538, 638, 855)
      return
    }
  }
}
