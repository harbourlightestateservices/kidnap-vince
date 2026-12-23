import { RoadTalk } from './road-talk.ts'
import { pickupSites } from '../shared/hunt.ts'
import { boarder } from '../shared/sim.ts'
import { capacity } from '../shared/fleet.ts'
import { names } from '../shared/data.ts'
import type { Street } from './street.ts'

export class Banter {
  constructor(private t: Street) {}
  private drive = new RoadTalk()
  private seen = new Set<string>()
  private check?: { at: number; k: number }
  private line(key: string, name: string, line: string, alert = false) {
    const { w, now } = this.t
    if (this.seen.has(key) || (!alert && w.voice && w.voice.until > now)) return
    this.seen.add(key)
    w.voice = { name, line, id: now, until: now + 3000, alert }
  }
  tick() {
    const { w, now, s } = this.t
    if (w.voice && w.voice.until <= now) delete w.voice
    this.drive.tick(this.t)
    if (w.step === 'squad') {
      delete w.voice
      this.check = undefined
      return
    }
    if (w.step === 'hunt') {
      const fleet = w.fleet!
      if (this.check) {
        const { at, k } = this.check
        if (now < at) return
        this.check = undefined
        if (fleet[k].speed * 3.6 > 30.1) {
          this.t.game.log('Crossing guard filed a report', 3)
          this.line('report', 'Crossing guard', 'I got the plate! +3 group Sus', true)
        } else this.line('safe', 'Crossing guard', 'Thanks for slowing down.', true)
        return
      }
      if (!this.seen.has('speed')) {
        const k = fleet.findIndex(
          (v, j) =>
            v.x > 48 &&
            v.x < 72 &&
            v.speed * 3.6 > 30.1 &&
            s.players[boarder(w, j * capacity[s.ride])]?.online,
        )
        if (k >= 0) {
          const driver = names[boarder(w, k * capacity[s.ride])]
          this.line('speed', 'Crossing guard', driver + ', under 30 km/h in 3 seconds!', true)
          this.check = { at: now + 3000, k }
          return
        }
      }
      if (w.van.x < 29 && w.van.z < -25) this.line('turn', 'Local', 'Take the left at the lights!')
      else if (w.van.x > 80 && now - w.since > 2800)
        this.line('lead', pickupSites[s.scene].neighbour, pickupSites[s.scene].line)
    }
    if (w.step === 'road' || w.step === 'hunt') {
      if (w.fleet!.some((v) => v.bumpAt !== undefined && now - v.bumpAt < 850))
        this.line('dent' + w.trip, 'Pedestrian', 'Hey! Watch the paint!')
      if (w.disco) this.line('horn' + w.disco, 'Neighbour', 'Keep it down! People live here.')
    }
    if (w.chase) {
      if (w.chase.holder >= 0) this.line('grab', 'Shopkeeper', 'Hey! What’s going on over there?')
      else if (w.people[5].escapes) this.line('away', 'Shopkeeper', 'He got away! That guy’s quick.')
      else this.line('plaza', 'Shopkeeper', 'Vince! Behind you!')
    }
    if (w.step === 'grid' && !w.trackStart)
      this.line('grid', 'Marshal', 'Pick a kart. Three laps, no shortcuts!')
    if (w.step === 'activity' && w.people.some((p) => p.inside)) {
      const guides = [
        ['Cashier', 'Get your orders in!'],
        ['Referee', 'Aim at the other players. One point per hit.'],
        ['Cashier', 'Watch the timer on your order!'],
        ['Coach', 'Line it up before you throw.'],
        ['Cashier', 'Who’s next in line?'],
        ['Skipper', 'All aboard! Watch for a bite.'],
        ['Cashier', 'Last orders!'],
        ['Announcer', 'Lean against the buck!'],
      ]
      const guide = guides[w.stop - 1]
      if (guide) this.line('in' + w.stop, guide[0], guide[1])
    }
  }
}
