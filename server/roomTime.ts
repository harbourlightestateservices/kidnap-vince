import { randomBytes } from 'node:crypto'
import type { RoomState } from '../shared/data.ts'

// A renewal pass is disposable. It cannot reclaim a seat, open a save or
// control a character. Only seated clients on this server receive one.
export class RoomTime {
  private passes = new Map<string, string>()
  private played = -Infinity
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
      { steer?: number; go?: number; use?: string; hold?: boolean; brake?: boolean } | undefined
    // Stationary clients also submit control samples every frame.
    if (
      m.type === 'control' &&
      !v?.use &&
      !v?.hold &&
      !v?.brake &&
      !(Math.abs(v?.go ?? 0) > 0.06 || Math.abs(v?.steer ?? 0) > 0.06)
    )
      return
    if (
      ['control', 'hit', 'claim', 'ready', 'start', 'standin', 'pick', 'vote', 'jailKnock'].includes(m.type)
    )
      this.played = now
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
