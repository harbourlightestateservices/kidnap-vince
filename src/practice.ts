import { Game } from '../server/game'
import { place, isEvent } from '../shared/city'
import { marketZ } from '../shared/blocks'
import { landmarks } from '../shared/hiding'
import { toward } from '../shared/sim'
import { enterMs } from '../shared/hiding'

export const finishPage = 11
// Standalone mini-scenes use real controls and server rules. No lesson
// state or rewards leave this sandbox, including when the page is closed.
export class Practice {
  page = 0
  instance = 0
  game!: Game
  focus = 11
  private hold = 0
  constructor() {
    this.go(0)
  }
  go(page: number) {
    this.page = Math.max(0, Math.min(finishPage, page))
    this.hold = 0
    const clock = this.game?.now ?? 1000
    const g = (this.game = new Game(44581)),
      s = g.s
    g.now = clock
    g.join('local', 'Practice')
    s.night = 3
    s.solo = true
    s.skill = 0
    s.ride = 0
    s.outfit = 0
    s.kit = 1
    g.setup({ scene: 0, season: 0, pool: [0, 1] })
    s.epoch = ++this.instance * 20
    s.lesson = { page: this.page, instance: this.instance }
    g.open()
    s.sus = 14
    const t = g.street!,
      w = t.w,
      c = w.city!,
      p = w.people[0],
      v = w.van
    const q = place(this.focus)
    w.limit = s.end = clock + 3600000
    w.until = 0
    if (page <= 1) {
      Object.assign(v, page === 1 ? w.hunt!.bays[0] : { x: 34, z: -35.4, yaw: -Math.PI / 2, speed: 0 })
      w.hunt!.parked[0] = page === 1
      w.starts = [{ ...v }]
      t.syncSeats()
      return
    }
    delete w.hunt
    w.join = true
    w.people.forEach((a, i) =>
      Object.assign(a, { seat: i, yaw: 0, pitch: -0.105, stamp: 0, inside: false, held: -1 }),
    )
    if (page === 2) {
      Object.assign(v, { x: -1.8, z: 1, yaw: 0, speed: 0 })
      for (const a of w.people) {
        a.seat = -1
        if (a !== p) a.stumble = clock + 3600000
      }
      t.step('meet', 3600000)
      t.party.begin()
      Object.assign(p, { x: 4.42, z: -2.04, yaw: 0, pitch: -0.08 })
      return
    }
    w.trip = w.stop = page === 4 ? this.focus : 11
    w.sign = place(w.trip).name
    c.pin = page === 5 ? 22 : w.trip
    const target = page === 4 ? q : place(c.pin)
    Object.assign(v, { x: target.x - 5, z: target.road + 2.48, yaw: Math.PI / 2, speed: 0 })
    if (page === 3 || page > 5) v.x = 248
    if (page === 3 || page > 5) v.z = marketZ + 2.48
    w.checkpoint = { ...v }
    t.convoy.start()
    t.step('road')
    t.syncSeats()
    if (page === 6) {
      s.players[0].bag = [32]
      p.buzz = { units: 2, spores: 0 }
    }
    if (page === 7) p.phone = { state: 'text', message: 0, cycle: 88000, due: clock + 60000 }
    if (page === 8 || page === 9) {
      const spot = landmarks().find(
        (a) => a.x > 265 && a.kind === 'Dumpster' && Math.abs(a.z - marketZ) < 10,
      )!
      Object.assign(v, { x: spot.x - 19, z: marketZ + 2.48 })
      for (const [i, a] of w.people.entries()) {
        a.seat = -1
        delete a.lastSeat
        a.x = spot.x - 9 - i * 2.7
        a.z = marketZ + 8
        a.yaw = Math.PI * 0.5
        a.pitch = -0.08
      }
      const d = Math.sign(marketZ - spot.z)
      Object.assign(p, { x: spot.x, z: spot.z + 1.64 * d, pitch: -0.25 })
      p.yaw = toward(p, spot)
      if (page === 9) {
        w.parkedFleet = [true]
        t.startSquad()
      }
    }
    if (page === 10) this.ring()
  }
  private ring() {
    const t = this.game.street!
    t.rings.start(0, 'swat', 0.01)
    const r = t.w.people[0].ring!
    r.need = 1
    r.half = 334
  }
  update(dt: number) {
    const g = this.game,
      t = g.street!,
      w = t.w,
      s = g.s,
      p = w.people[0],
      page = this.page
    if (page === finishPage) return
    if (w.incident || (w.raid && page !== 9) || s.phase !== 'WORLD' || s.players[0].caught) {
      this.go(page)
      return
    }
    // Extend practice clocks. The live game uses real deadlines.
    s.sus = Math.min(32, s.sus)
    if (p.phone && page !== 7 && p.phone.state === 'quiet') p.phone.due = g.now + 100000
    if (page === 7 && p.phone && p.phone.state === 'text') p.phone.due = g.now + 60000
    if (page === 0 && w.hunt?.parked[0]) return this.go(1)
    if (page === 1 && p.seat < 0) return this.go(2)
    if (page === 2) {
      if (!w.chase) return this.go(2)
      // Stop a new player at arm's length, even if they keep moving forward.
      if (Math.abs(p.x - 4.42) < 1.1 && p.z < -3.92) p.z = -3.92
      w.chase.deadline = g.now + 64000
      w.chase.lastTry = g.now
      w.chase.start = g.now
      if (w.chase.holder === 0) {
        this.hold += dt
        if (this.hold > 0.65) return this.go(3)
      } else this.hold = 0
    }
    if (page === 3) {
      const vote = w.city!.votes[0]
      if (isEvent(vote)) {
        this.focus = vote
        return this.go(4)
      }
      if (vote !== undefined) {
        delete w.city!.votes[0]
        t.say('Pick any gold event on the Events tab')
      }
    }
    if (page === 4 && w.step !== 'road') return this.go(5)
    if (page === 5 && s.players[0].cash! < 45) return this.go(6)
    if (page === 6 && s.players[0].bag?.length === 0) return this.go(7)
    if (page === 7 && p.phone?.reply !== undefined) return this.go(8)
    if (page === 8 && Object.keys(w.searches ?? {}).length > 0) return this.go(9)
    if (page === 9) {
      const h = w.raid?.hiding?.[0]
      if (h?.inside && !h.exit && g.now - h.start > enterMs + 1450) return this.go(10)
      if (!w.raid || p.ring || w.zone === 3) return this.go(9)
    }
    if (page === 10) {
      const hit = t.rings.result(0, 'swat')
      if (hit) return this.go(finishPage)
      if (hit === false) this.ring()
    }
  }
}
