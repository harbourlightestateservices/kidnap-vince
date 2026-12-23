import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { names, active } from '../shared/data'
import { type Input } from '../shared/sim'
import { bedroomTarget } from '../shared/bedrooms'
import { play } from './route'

// Repeat the final leg of shared-night without a half-hour drive. Hold each
// sample for both network hops. Inputs stop only on a real capture or tuck.
function finalLeg(seed: number, lag: number, stagger = false) {
  const g = new Game(seed)
  g.s.night = 11
  for (const key of names) {
    g.join(key, key)
    g.input(key, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  const { s } = g,
    t = g.street!,
    w = t.w
  g.now = 1500
  s.paintWon = true // Post-match home inputs and latency.
  s.sus = 63
  w.stop = w.trip = 9
  delete w.hunt
  w.city!.done = [0, 12, 10, 2, 4, 11, 8, 15, 6, 13, 14]
  w.city!.pin = 9
  t.enterVenue()
  const flight: { ms: number; i: number; at: number; pad: Input }[] = []
  const misses = names.map(() => 0),
    tags = names.map(() => ''),
    rooms = w.bedrooms!
  let seq = 0
  for (let ms = 0; ms <= 110000 && w.step === 'house' && s.players.some(active); ms += 25) {
    if (ms % 75 === 0) {
      seq++
      for (const [i, p] of s.players.entries()) {
        if (!active(p)) continue
        const wait = stagger ? [22, 44, 85, 106, 55, 129][i] : lag
        const at = g.now + wait
        const pad = play(s, i, seq, at)
        if (!pad.use && (seq * 11 + i) % 67 === 0) continue
        flight.push({
          ms: ms + wait * 2 + Math.round(12 * Math.sin((i + 1) * 0.05 * seq) + 13 * Math.cos(seq * 0.081)),
          i,
          at,
          pad,
        })
      }
    }
    for (let k = 0; k < flight.length;) {
      const send = flight[k]
      if (send.ms > ms) {
        k++
        continue
      }
      g.input(names[send.i], { type: 'control', epoch: s.epoch, at: send.at, value: send.pad })
      flight.splice(k, 1)
    }
    g.advance(g.now + 25)
    rooms.forEach((r, i) => {
      if (r.warning !== tags[i] && /Too loud|thumped|rattled/.test(r.warning)) misses[i]++
      tags[i] = r.warning
    })
  }
  return s.players.flatMap((p, i) => {
    if (p.passed) return []
    const r = rooms[i],
      pos = w.people[i],
      dest = bedroomTarget(w, i)
    return [
      {
        i,
        misses: misses[i],
        noise: +p.noise.toFixed(1),
        task: r.tasks[r.done]?.kind || 'bed',
        caught: p.caught,
        last: p.last,
        distance: +Math.hypot(pos.x - dest.x, pos.z - dest.z).toFixed(2),
      },
    ]
  })
}
it.each([0, 55, 106, 129])(
  'lets a precise player finish with %i ms each way and dropped movement samples',
  (lag) => {
    expect(finalLeg(217, lag)).toEqual([])
  },
  25000,
)
it('keeps the mixed-latency route playable at all six front doors', () => {
  expect(finalLeg(46, 0, true)).toEqual([])
}, 25000)
