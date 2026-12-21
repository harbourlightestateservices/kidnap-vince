import { inArc, ringInput, type Challenge, type Ring } from '../shared/struggle.ts'
import { clamp } from '../shared/sim.ts'
import { intox } from '../shared/buzz.ts'
import type { Street } from './street.ts'

// Only the server advances turns. Late, repeated and reordered presses
// cannot be applied to a different sweep, even after reconnecting.
export class Rings {
  private serial = 0
  private outcomes = new Map<number, { kind: Challenge; ok: boolean }>()
  private seed = 1
  constructor(private t: Street) {}
  private random() {
    // Independent skill-check draws keep room layouts and rewards
    // reproducible when one player needs a different number of sweeps.
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  start(i: number, kind: Challenge, difficulty: number) {
    this.cancel(i)
    if (!this.serial) this.seed = this.t.game.seed
    const r: Ring = {
      id: ++this.serial,
      kind,
      turn: 0,
      hits: 0,
      misses: 0,
      need: kind === 'swat' ? 3 : 2,
      start: 0,
      center: 0,
      half: 0,
      period: 0,
      angle: 0,
      helpers: 0,
      difficulty: Math.max(0, difficulty),
    }
    this.t.w.people[i].ring = r
    this.sweep(i, r)
  }
  private sweep(i: number, r: Ring) {
    const t = this.t
    r.start = t.now
    r.period = 1960 - 300 * Math.min(1, r.difficulty) - 180 * intox(t.w.people[i])
    r.center = t.now + (r.turn === 0 ? 1020 : 730) + Math.floor(this.random() * 320)
    r.angle = 40 + Math.floor(this.random() * 280)
    this.assist(i, r.helpers)
  }
  assist(i: number, helpers: number) {
    const p = this.t.w.people[i],
      r = p.ring
    if (!r) return
    r.helpers = clamp(helpers, 0, 5)
    const extra = r.kind === 'vince' ? r.helpers * 0.15 : r.kind === 'wrestle' ? -r.helpers * 0.07 : 0
    r.half = Math.max(
      68,
      Math.round(
        252 * Math.exp(-1.16 * Math.max(0, r.difficulty + extra + 0.065 * r.hits) - 0.55 * intox(p)),
      ),
    )
  }
  tap(i: number, use: string, at?: number) {
    const r = this.t.w.people[i].ring,
      now = this.t.now
    if (!r || use !== ringInput(r) || now < r.start + 145) return
    const press = Number.isFinite(at) ? clamp(at!, now - 185, now + 25) : now
    this.resolve(i, r, inArc(r, press))
  }
  private resolve(i: number, r: Ring, ok: boolean) {
    if (ok) r.hits++
    else r.misses++
    r.last = ok ? 'hit' : 'miss'
    if (r.hits >= r.need || r.misses >= 2) {
      delete this.t.w.people[i].ring
      this.outcomes.set(i, { kind: r.kind, ok })
      return
    }
    r.turn++
    this.sweep(i, r)
  }
  tick() {
    for (const [i, p] of this.t.w.people.entries()) {
      const r = p.ring
      if (!r) continue
      if (!this.t.s.players[i].online && !this.t.s.players[i].nick && this.t.now >= r.center) {
        const chance = clamp(0.105 + this.t.s.skill * 0.145 + r.half * 0.0011, 0.16, 0.91)
        this.resolve(i, r, this.random() < chance)
      } else if (this.t.now > r.center + r.half + 190) this.resolve(i, r, false)
    }
  }
  result(i: number, kind?: Challenge) {
    const result = this.outcomes.get(i)
    if (!result || (kind && result.kind !== kind)) return
    const ok = result.ok
    this.outcomes.delete(i)
    return ok
  }
  cancel(i: number) {
    delete this.t.w.people[i].ring
    this.outcomes.delete(i)
  }
}
