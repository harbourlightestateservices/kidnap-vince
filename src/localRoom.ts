import { practiceComplete, startActivity } from './quick-activity'
import { Practice, finishPage } from './practice'
import type { GameInput } from '../shared/data'
import { Game } from '../server/game'
import { Autosave, metadata, prepareResume, readable, type Bookmark } from '../server/bookmark'
import { stateFor } from '../server/festival'

type Options = {
  readingGuide?: () => boolean
  nick: string
  seed?: number
  restore?: Bookmark
  lesson?: boolean
}
type Listener = (m: any) => void

/** Same authoritative simulation, without a socket or room deadline.
 * Only the local player sees private cards. Snapshot copying also keeps
 * client interpolation from accidentally changing the simulation. */
export class LocalRoom {
  readonly roomId = 'LOCAL-' + Date.now().toString(36)
  readonly reconnection = { enabled: false }
  game: Game
  tutorial?: Practice
  training?: number
  quickActivity(id: number) {
    if (this.closed || this.tutorial || !startActivity(this.game, id)) return false
    this.training = id
    this.last = performance.now()
    this.dirty = true
    return true
  }
  private handlers = new Map<string, Listener>()
  private last = performance.now()
  private timer = 0
  private saves = new Autosave()
  private paused = false
  private suspended = false
  setScreenReady(ready: boolean) {
    if (this.suspended === !ready) return
    this.suspended = !ready
    this.last = performance.now()
    this.dirty = true
    if (!ready) this.save(true)
  }
  private dirty = true
  private closed = false
  readonly local = true

  private studying = false
  private readonly readingGuide?: () => boolean
  constructor(o: Options) {
    this.readingGuide = o.readingGuide
    if (o.lesson) {
      this.tutorial = new Practice()
      this.game = this.tutorial.game
    } else {
      const g = (this.game = new Game(o.seed ?? Math.floor(Math.random() * 2147483646)))
      g.s.night = 6
      g.s.solo = true
      if (o.restore && (!readable(o.restore) || !prepareResume(g, o.restore))) throw Error('Unreadable save')
      g.join('local', o.nick || 'Guest')
    }
    this.timer = window.setInterval(this.tick, 40)
    document.addEventListener('visibilitychange', this.visibility)
  }
  onMessage(name: string, handler: Listener) {
    this.handlers.set(name, handler)
  }
  onLeave(_fn: (n: number) => void) {}
  private visibility = () => {
    this.last = performance.now()
    if (document.hidden) this.save(true)
  }
  setPaused(value: boolean) {
    this.paused = value
    this.last = performance.now()
    this.dirty = true
    if (value) this.save(true)
  }
  private save(force = false) {
    if (this.tutorial || this.training !== undefined) return
    if (force) this.saves.reset()
    const b = this.saves.take(this.game)
    if (b) this.handlers.get('checkpoint')?.({ ...metadata(b), data: b })
  }
  private tick = () => {
    const g = this.game,
      ts = performance.now()
    // Do not advance the phone or wake meter while the tab is suspended.
    // Guide state is distinct from Settings. Opening or closing either one
    // must never spend real time or accidentally unpause the other.
    const studying = this.training !== undefined && !!this.readingGuide?.()
    if (studying !== this.studying) this.dirty = true
    this.studying = studying
    const waiting = studying || this.suspended || document.hidden
    const step = this.paused || waiting ? 0 : Math.min(180, ts - this.last)
    this.last = ts
    if (!step && !this.dirty) return
    if (!this.dirty && g.s.phase === 'LOBBY') return
    this.dirty = false
    const i = g.s.players.findIndex((p) => p.online)
    const complete = this.training !== undefined && practiceComplete(g.s, this.training, i)
    const speed =
      complete || this.paused || waiting || this.tutorial?.page === finishPage ? 0 : g.s.fastMode ? 8 : 1
    const target = g.now + step * speed
    while (g.now < target) g.advance(Math.min(target, g.now + 40))
    if (this.training !== undefined && practiceComplete(g.s, this.training, i)) this.paused = true
    if (this.tutorial && !this.paused) {
      this.tutorial.update(step / 1000)
      if (this.game !== this.tutorial.game) {
        this.game = this.tutorial.game
        this.dirty = true
        return
      }
    }
    const me = g.seat('local')?.id ?? ''
    this.handlers.get('state')?.({
      s: structuredClone(stateFor(g.s, me, g.street)),
      now: g.now,
      me,
      speed: this.paused ? 0 : speed,
    })
    this.save()
  }
  send(type: string, msg: any) {
    if (this.closed) return
    if (type === 'ping') {
      this.handlers.get('pong')?.({ echo: msg })
      return
    }
    if (type === 'lesson' && this.tutorial && Number.isInteger(msg)) {
      this.tutorial.go(msg)
      this.game = this.tutorial.game
      this.dirty = true
      return
    }
    if (type !== 'act' || this.paused || (this.suspended && this.game.s.phase !== 'LOBBY') || !msg || msg.type === 'exit') return
    this.game.input('local', msg as GameInput, 0)
    this.dirty = true
  }
  leave() {
    if (this.closed) return
    this.save(true)
    this.closed = true
    window.clearInterval(this.timer)
    document.removeEventListener('visibilitychange', this.visibility)
    this.handlers.clear()
  }
}
