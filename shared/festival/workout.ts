import type { Competition, Entrant, Match } from './index.ts'
import { clamp, sample } from './sports-rules.ts'
import {
  activeTime,
  bell,
  choiceTime,
  detail,
  exerciseAt,
  flight,
  fullDrive,
  impact,
  plans,
  press,
  readyAt,
  row,
  score,
  sets,
  setTime,
  station,
  strike,
  target,
  toss,
  wallHeight,
  wallWidth,
  type Station,
  type Workout,
} from './workout-rules.ts'
export * from './workout-rules.ts'

const mask = (m: Match) => m.people.reduce((bits, a) => (a.active ? bits | (1 << a.i) : bits), 0)
const aid = (a: Entrant) => a.edge - a.impairment * 0.8

// Practice rivals use the same cooldown, gravity, release and contact tests
// as humans. Their timing errors never affect another player's sequence.
function practiceMove(d: Workout, a: Entrant, s: Station, t: number, dt: number, difficulty: number) {
  const { seed, set } = d,
    p = d.players[a.i]
  const skill = clamp(0.5 * difficulty + 0.12 * aid(a))
  const luck = (n: number, j = 0) => sample(seed, n, 82 + a.i * 4 + j)
  switch (s.type) {
    case 'box': {
      const n = s.count * 10 + s.step + p.misses
      if (t > s.ready + 560 - skill * 410 + 152 * luck(n)) {
        const move = s.cue[s.step]
        strike(p, s, seed, set, t, luck(n, 1) < 0.28 * (1 - skill) ? (move === 'D' ? 'A' : 'D') : move)
      }
      break
    }
    case 'bench': {
      const delay = 653 - skill * 361
      if (s.push && t % delay > dt * 1000) return s.push
      const push = s.lean > 0 ? -1 : 1
      return luck(Math.floor(t / delay), 3) < (1 - skill) * 0.24 ? -push : push
    }
    case 'row': {
      const error = (luck(s.strokes, 1) - 0.5) * (875 - skill * 733)
      if (s.held < 0 && t > readyAt(s) + 680 - skill * 575) row(p, s, seed, set, t, 'pull')
      if (s.held >= 0 && t - s.held >= s.target + error) row(p, s, seed, set, t, 'release')
      break
    }
    case 'wall': {
      if (t < readyAt(s) + 770 - skill * 612) break
      const q = target(seed, set, t + flight)
      const error = (j: number) => (luck(s.throws, j) - 0.5) * (969 - skill * 737)
      toss(
        s,
        t,
        Math.round(clamp(q.x + error(1), -wallWidth, wallWidth)),
        Math.round(clamp(q.y + error(2), -wallHeight, wallHeight)),
      )
    }
  }
  return 0
}

const workout: Competition<Workout> = {
  duration: choiceTime + sets * setTime,
  init(m) {
    return {
      seed: Math.floor(m.random() * 0x1000000),
      mask: mask(m),
      set: -1,
      start: -1,
      players: m.people.map((a) => ({
        points: [0, 0, 0, 0],
        form: [0, 0, 0, 0],
        locked: a.locked,
        total: 0,
        extra: 0,
        misses: 0,
      })),
    }
  },
  act(d, m, i, cmd) {
    const a = m.people[i]
    if (!a?.active || a.bot || a.locked || m.elapsed < 0 || m.elapsed >= m.duration || cmd.length > 24) return
    if (d.set < 0) {
      const plan = plans.find((k) => cmd === 'pick:' + k)
      if (plan) d.players[i].plan = plan
      return
    }
    const t = Math.round(m.elapsed) - bell(d)
    const p = d.players[i],
      s = p.station
    if (!s || t < 0 || t >= activeTime || !cmd.startsWith(s.type + ':' + d.set + ':')) return
    const move = cmd.slice(s.type.length + 3)
    if (s.type === 'box') strike(p, s, d.seed, d.set, t, move)
    if (s.type === 'row') row(p, s, d.seed, d.set, t, move)
    if (s.type === 'wall') {
      const aim = /^(-?\d{1,4}):(-?\d{1,3})$/.exec(move)
      if (aim) toss(s, t, Number(aim[1]), Number(aim[2]))
    }
  },
  tick(d, m, dt) {
    if (m.elapsed < 0 || dt <= 0) return
    const now = Math.round(m.elapsed)
    d.mask = mask(m)
    const active = m.people.filter((a) => a.active)
    for (const a of active) d.players[a.i].locked = a.locked
    if (d.start < 0) {
      if (now < choiceTime && active.some((a) => !d.players[a.i].plan && !a.bot)) return
      d.start = Math.min(now, choiceTime)
    }
    const set = Math.floor((now - d.start) / setTime)
    if (set >= sets) return true
    if (set !== d.set) {
      d.set = set
      for (const a of active) {
        const p = d.players[a.i]
        p.plan ??= 'all'
        p.station = station(exerciseAt(p.plan, set), d.seed, set, aid(a))
      }
    }
    const t = now - bell(d)
    if (t < 0) return
    for (const a of active) {
      const p = d.players[a.i],
        s = p.station
      if (!s) continue
      if (s.type === 'wall') impact(p, s, d.seed, set, t)
      if (s.type === 'row' && (a.locked || t >= activeTime)) s.held = -1
      if (a.locked || t >= activeTime) continue
      const steer = a.bot ? practiceMove(d, a, s, t, dt, m.difficulty) : a.pad.steer
      if (s.type === 'bench') press(p, s, set, t, Math.min(dt, t / 1000), steer, aid(a))
      if (s.type === 'row' && s.held >= 0 && t - s.held >= fullDrive) row(p, s, d.seed, set, t, 'release')
    }
    return m.elapsed >= m.duration
  },
  rank(d, m) {
    const entries = m.people.filter((a) => a.active)
    // Extra throws and extra lockouts take different amounts of time.
    // Only use work beyond 25 when everyone played the same four sets.
    const same = entries.every((a) => d.players[a.i].plan === d.players[entries[0].i].plan)
    return entries
      .map(({ i }) => {
        const p = d.players[i],
          total = score(p)
        return { i, score: total, perfect: total >= 90, detail: detail(p) }
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          d.players[a.i].misses - d.players[b.i].misses ||
          (same && d.players[b.i].extra - d.players[a.i].extra) ||
          sample(d.seed, a.i, 161) - sample(d.seed, b.i, 161),
      )
  },
}
export default workout
