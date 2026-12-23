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
  private deliveries = new WeakMap<Ring, { turn: number; from: number; until: number }>()
  private frameTarget = 0

  // One brief connection stall can cover the entire target. A replay
  // changes the turn id, never awards points and cannot hold up play forever.
  private receipts = new Set<number>()
  private observed = new WeakMap<Ring, number>()
  private retries = new WeakMap<Ring, number>()
  received(i: number) {
    this.receipts.add(i)
    const r = this.t.w.people[i]?.ring
    if (r && inArc(r, this.t.now)) this.observed.set(r, r.turn)
  }

  /** Before replaying a delayed server tick, keep the affected sweep
   * open for packets already in the socket queue. The target arc and
   * original press time still decide the hit. Nothing is sent to clients. */
  beforeFrame(target: number) {
    const now = this.t.now
    if (target - now < 120) return
    this.frameTarget = target
    for (const [i, p] of this.t.w.people.entries()) {
      if (!this.t.s.players[i].online) continue
      const ring = p.ring ?? p.phone?.talk?.ring
      if (!ring || target < ring.center - ring.half) continue
      const old = this.pending(ring)
      if (!old && now > ring.center + ring.half + 190) continue
      this.deliveries.set(ring, {
        turn: ring.turn,
        from: old?.from ?? now - 185,
        until: Math.min(target + 225, ring.center + 3600),
      })
    }
  }
  get visibleAt() {
    return Math.max(this.t.now, this.frameTarget)
  }
  pending(r: Ring) {
    const span = this.deliveries.get(r)
    return span?.turn === r.turn && this.t.now <= span.until ? span : undefined
  }
  hit(r: Ring, at?: number) {
    const now = this.t.now
    if (!Number.isFinite(at)) return inArc(r, now)
    const stalled = this.pending(r)
    if (stalled && at! < now - 185)
      return at! >= stalled.from && inArc(r, at!)
    return inArc(r, clamp(at!, now - 185, now + 25))
  }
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
    r.start = this.visibleAt
    r.period = 1960 - 300 * Math.min(1, r.difficulty) - 180 * intox(t.w.people[i])
    r.center = r.start + (r.turn === 0 ? 1020 : 730) + Math.floor(this.random() * 320)
    r.angle = 40 + Math.floor(this.random() * 280)
    this.assist(i, r.helpers)
  }
  assist(i: number, helpers: number) {
    const p = this.t.w.people[i],
      r = p.ring
    if (!r) return
    r.helpers = clamp(helpers, 0, 5)
    const supported = r.kind === 'swat' && r.helpers > 0
    const extra =
      r.kind === 'vince' ? r.helpers * 0.15 : r.kind === 'wrestle' ? -r.helpers * 0.07 : supported ? -0.3 : 0
    // Distraction helps even at the timing floor after repeated arrests.
    r.half = Math.max(
      supported ? 90 : 68,
      Math.round(
        252 * Math.exp(-1.16 * Math.max(0, r.difficulty + extra + 0.065 * r.hits) - 0.55 * intox(p)),
      ),
    )
  }
  tap(i: number, use: string, at?: number) {
    const r = this.t.w.people[i].ring,
      now = this.t.now
    if (!r || use !== ringInput(r) || now < r.start + 145) return
    this.resolve(i, r, this.hit(r, at))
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
      } else if (this.t.now > r.center + r.half + 190 && !this.pending(r)) {
        const retries = this.retries.get(r) ?? 0
        if (
          this.t.s.players[i].online &&
          this.receipts.has(i) &&
          this.observed.get(r) !== r.turn &&
          retries < 2
        ) {
          this.retries.set(r, retries + 1)
          r.turn++
          r.last = 'retry'
          this.sweep(i, r)
        } else this.resolve(i, r, false)
      }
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
