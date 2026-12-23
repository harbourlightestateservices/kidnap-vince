import { paintBot } from '../server/paint-bots.ts'
import { names } from '../shared/data.ts'
import type { Game } from '../server/game.ts'
import type { Match, Runner } from '../shared/paint.ts'

// A test player observes the same snapshot and sends the same commands as a human.
export class ArenaPilot {
  private self?: Runner
  private last = 0
  constructor(private seed: number) {}
  input(m: Match, seat: number, now: number) {
    const i = m.players.findIndex((p) => p.seat === seat),
      p = m.players[i]
    if (!p?.hp || now < m.go) {
      this.self = undefined
      return
    }
    const self = (this.self = this.self ? Object.assign(this.self, p) : { ...p })
    const players = m.players.slice()
    players[i] = self
    const dt = Math.min(0.25, Math.max((now - this.last) / 1000, 0.01))
    this.last = now
    return paintBot(
      { ...m, players },
      i,
      now,
      dt,
      2,
      () => (this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    )
  }
}
export function nightSquad(g: Game, n: number) {
  const team = Array.from({ length: n }, (_, i) => new ArenaPilot(104 + i * 17))
  return () => {
    const s = g.s
    if (s.phase !== 'PAINTBALL' || !s.paint || s.paint.finish) return
    for (let i = 0; i < n; i++) {
      const value = team[i].input(s.paint, i, g.now)
      if (value) g.input(names[i], { type: 'paint', value, epoch: s.epoch })
    }
  }
}
