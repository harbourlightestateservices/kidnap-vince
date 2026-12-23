import { Autosave, type Bookmark } from './bookmark.ts'
import type { Game } from './game.ts'
import type { RoomState } from '../shared/data.ts'
import { SceneWriter } from '../shared/scene-stream.ts'

/** Each new host should be able to resume even if the previous host left
 * during an event. Only the last safe street is kept. The original save
 * is independent of the running game and contains no seat tokens. */
export class HostRecovery {
  private saves = new Autosave()
  private safe?: Bookmark
  private owner = ''

  reset() {
    this.saves.reset()
    this.owner = ''
    this.safe = undefined
  }

  reconnected() {
    this.saves.reset()
    this.owner = ''
  }

  take(game: Game) {
    const { host, phase } = game.s
    if (!host || phase !== 'WORLD') return
    const fresh = this.saves.take(game)
    if (fresh) this.safe = fresh
    if (!this.safe || (!fresh && host === this.owner)) return
    this.owner = host
    if (this.safe.state.host === host) return this.safe
    return { ...this.safe, state: { ...this.safe.state, host } }
  }
}

/** One weak connection must not accumulate an entire car chase in front
 * of the latest frame. Each connection has its own projected state. Never
 * drop controls, private saves, room passes or other messages. */
export class SceneDelivery {
  private waiting = new Set<string>()
  // A socket can be writable even when a busy browser has not decoded
  // the previous snapshots. Keep a bounded number outstanding per player.
  // Legacy clients without receipts still use socket backpressure alone.
  private windows = new Map<string, { issued: number; received: number; last: number; writer?: SceneWriter }>()
  open(id: string, now = Date.now(), compact = false) {
    this.windows.set(id, { issued: 0, received: 0, last: now, writer: compact ? new SceneWriter() : undefined })
  }
  issue(id: string) {
    const stream = this.windows.get(id)
    return stream ? ++stream.issued : undefined
  }
  packet(id: string, me: string, state: RoomState) {
    const frame = this.issue(id)
    const writer = this.windows.get(id)?.writer
    return writer && frame ? writer.write(frame, me, state) : { frame, s: state }
  }
  received(id: string, receipt: unknown, now = Date.now()) {
    const stream = this.windows.get(id)
    const refresh = receipt && typeof receipt === 'object' && 'sync' in receipt && receipt.sync === true
    const frame = refresh && 'frame' in receipt ? receipt.frame : receipt
    if (
      stream &&
      typeof frame === 'number' &&
      Number.isSafeInteger(frame) &&
      frame > stream.received &&
      frame <= stream.issued
    ) {
      stream.received = frame
      stream.last = now
      if (refresh && stream.writer) {
        stream.writer.reset()
        this.waiting.add(id)
      }
      return true
    }
    return false
  }
  stalled(id: string, now: number) {
    const stream = this.windows.get(id)
    return !!stream && stream.issued - stream.received >= 3 && now - stream.last >= 20_000
  }
  send(id: string, changed: boolean, pending = 0) {
    if (!changed && !this.waiting.has(id)) return false
    const stream = this.windows.get(id)
    if (pending > 64 * 1024 || (stream && stream.issued - stream.received >= 3)) {
      this.waiting.add(id)
      return false
    }
    this.waiting.delete(id)
    return true
  }
  left(id: string) {
    this.windows.delete(id)
    this.waiting.delete(id)
  }
}
