import { randomBytes } from 'node:crypto'
import type { RoomState } from '../shared/data.ts'
import { betweenEvents } from '../shared/lateJoin.ts'
import type { Game } from './game.ts'

// A renewal pass is disposable. It cannot reclaim a seat, open a save or
// control a character. Only seated clients on this server receive one.
export class RoomTime {
  private passes = new Map<string, string>()
  private played = -Infinity
  private lastInput = new Map<string, number>()

  touch(g: Game, key: string, now: number) {
    const player = g.seat(key)
    if (!player?.online || !g.s.listed) return
    this.lastInput.set(key, now)
    delete player.away
  }

  // Wall time tracks an open but idle tab. An offline reservation counts
  // only time the game actually ran, so a group outage costs no seats.
  sweep(g: Game, now: number) {
    const { s } = g
    const released: string[] = []
    if (!s.listed || s.solo) return released
    for (const key of this.lastInput.keys())
      if (!g.seat(key)?.online) this.lastInput.delete(key)
    const idle: string[] = []
    const street = betweenEvents(s)
    for (const key of g.tokens.keys()) {
      const player = g.seat(key)!
      if (!player.online) continue
      if (!this.lastInput.has(key)) this.touch(g, key, now)
      const elapsed = now - this.lastInput.get(key)!
      if (elapsed >= 90_000) player.away = true
      if (elapsed >= 180_000 && (s.phase === 'LOBBY' || (street && !player.caught))) idle.push(key)
    }
    const next = s.players.find(p => p.online && !p.away)
    if (!next) return released
    if (s.players.find(p => p.id === s.host)?.away) s.host = next.id
    for (const key of idle) {
      g.forget(key)
      this.lastInput.delete(key)
      released.push(key)
    }
    if (street) for (const [key, at] of g.disconnected)
      if (g.now - at >= 180_000) g.forget(key)
    return released
  }

  join(id: string) {
    const pass = randomBytes(24).toString('hex')
    this.passes.set(id, pass)
    return pass
  }
  leave(id: string) {
    this.passes.delete(id)
  }
  note(m: { type: string; value?: unknown }, now: number) {
    const v = m.value as
      { fire?:boolean; right?:number; steer?: number; go?: number; use?: string; hold?: boolean; brake?: boolean } | undefined
    // Stationary clients also submit control samples every frame.
    const acted = m.type==='paint' || m.type === 'control'
      ? v?.fire===true||!!v?.right||(typeof v?.use === 'string' && !!v.use) || v?.hold === true || v?.brake === true ||
        (typeof v?.go === 'number' && Math.abs(v.go) > 0.06) ||
        (typeof v?.steer === 'number' && Math.abs(v.steer) > 0.06)
      : ['hit', 'claim', 'ready', 'start', 'cheer', 'standin', 'draft', 'vote', 'jailKnock', 'setup',
         'style', 'option', 'skip', 'fast', 'rematch', 'lock', 'remove', 'handoff'].includes(m.type)
    if (acted) this.played = now
    return acted
  }
  active(pass: string, s: RoomState, now: number) {
    return (
      !s.solo &&
      s.phase !== 'RECAP' &&
      s.phase !== 'LOBBY' &&
      s.players.some((p) => p.online) &&
      now - this.played < 5 * 60_000 &&
      [...this.passes.values()].includes(pass)
    )
  }
}
