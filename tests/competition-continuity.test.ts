import { describe, expect, it } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { originalControls } from './original-controls'
import type { Input } from '../shared/sim'

// Two independent clients in one authoritative room. Stage the entrance,
// then drive through the same input and reconnect paths used by a real room.
function room(stop: number) {
  const g = new Game(632)
  for (const id of names.slice(0, 2)) {
    g.join(id, id)
    g.input(id, { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'quick' })
  g.input(names[0], { type: 'start' })
  const t = g.street!,
    w = t.w,
    s = g.s
  g.now = 1200
  s.sus = 0
  delete w.hunt
  delete w.chase
  w.stop = w.trip = stop
  w.join = true
  for (const p of w.people) p.seat = -1
  if (!stop) {
    t.step('race', 145000)
    w.trackStart = g.now
    w.people.forEach((_, i) => t.mount(i, i))
  } else {
    t.outing.arrive()
    w.people.forEach((_, i) => t.outing.use(i, 'order'))
    t.outing.after()
  }
  const seq = [0, 0]
  const send = (who: number, u: Input) => g.input(names[who], { type: 'control', epoch: s.epoch, value: u })
  const tick = (ms = 50) => {
    for (let i = 0; i < 2; i++) {
      if (!s.players[i].online) continue
      const packet = originalControls(s, i, seq[i] + 1, g.now)
      if (packet) {
        seq[i]++
        send(i, packet)
      }
    }
    g.advance(g.now + ms)
  }
  const until = (test: () => boolean, maxMs: number) => {
    const end = g.now + maxMs
    while (g.now < end && !test()) tick()
    expect(test(), 'stop ' + stop + ' at ' + g.now + ' ms in ' + w.step).toBe(true)
  }
  const reconnect = () => {
    const before = structuredClone(w.people[0])
    expect(g.join(names[0], 'Returning player')).toBe(names[0])
    expect(w.people[0]).toEqual(before)
    expect(t.pads[0]).toMatchObject({ hold: false, steer: 0, go: 0 })
    seq[0] = 0
  }
  return { g, t, w, s, tick, until, send, reconnect, p: w.people[0], me: s.players[0] }
}

describe('Competition handovers', () => {
  it.each([0, 2, 4, 6, 8])(
    'rejoins during a raid at stop %i with the same active attempt and timer',
    (stop) => {
      const { g, t, w, until, reconnect, p, me, tick } = room(stop)
      until(
        () =>
          !stop
            ? p.gate >= 4
            : stop === 2
              ? !!p.beam
              : stop === 4
                ? p.tries === 1 && !p.work
                : stop === 6
                  ? p.work > 1.2
                  : !!p.saddle?.gripping,
        46000,
      )
      const attempt = () =>
        structuredClone({
          time: g.now - (stop ? w.goal : w.trackStart),
          remaining: w.limit - g.now,
          spent: p.firedAt === undefined ? undefined : g.now - p.firedAt,
          cooldown: p.until ? p.until - g.now : 0,
          extra: stop === 2 && p.extra ? p.extra - g.now : p.extra,
          x: p.x,
          z: p.z,
          yaw: p.yaw,
          pitch: p.pitch,
          speed: p.speed,
          gate: p.gate,
          work: p.work,
          energy: p.energy,
          tries: p.tries,
          progress: p.progress,
          circuit: p.circuit,
          throws: p.throws,
          beam: p.beam,
          line: p.line,
          saddle: p.saddle,
          score: me.score,
          secondary: me.secondary,
        })
      for (const person of w.people) person.hiddenUntil = g.now + 60000
      const before = attempt()
      const stage = w.step
      t.raid.begin()
      expect(w.raid?.interrupted).toBe(stage)
      g.drop(names[0])
      for (let n = 0; n < 5; n++) tick()
      reconnect()
      w.raid!.until = g.now + 200
      until(() => !w.raid, 34000)
      expect(w.step).toBe(stage)
      expect(attempt()).toEqual(before)
      expect(t.pads[0].hold).toBe(false)
      tick()
      expect(t.pads[0].seq).toBe(1)
    },
  )

  it.each([0, 2, 4, 6, 8])(
    'resumes stop %i after a stand-in without duplicating points or held inputs',
    (stop) => {
      const { g, t, w, s, until, send, reconnect, tick, p, me } = room(stop)
      const underway = () => {
        if (!stop) return (p.circuit?.sectors?.length ?? 0) > 0
        if (stop === 2) return me.score > 0
        if (stop === 4) return p.tries === 1 && !p.work
        if (stop === 6) return p.work > 1 && p.energy > 0.35
        return !!p.saddle?.gripping
      }
      until(underway, 46000)
      const prior = structuredClone(p)
      g.drop(names[0])
      const released = structuredClone(t.pads[0])
      send(0, { seq: 123456, steer: 1, go: 1, yaw: 0, pitch: 1, hold: true, use: 'throw' })
      expect(t.pads[0]).toEqual(released)
      for (let step = 0; step < 17; step++) tick()
      if (!stop) {
        expect(p.kart).toBe(prior.kart)
        expect(p.circuit!.sectors![0]).toBe(prior.circuit!.sectors![0])
        expect(p.gate).toBeGreaterThanOrEqual(prior.gate)
      } else if (stop === 2) expect(me.score).toBe(p.work)
      else if (stop === 4) {
        expect(p.throws).toEqual(prior.throws)
        expect(me.score).toBe(prior.throws![0].points)
      } else if (stop === 6) {
        expect(p.tries).toBe(prior.tries)
        expect(p.line).toBeDefined()
        expect(p.work).toBeGreaterThanOrEqual(prior.work)
      } else expect(p.progress).toBeGreaterThan(prior.progress)
      reconnect()
      tick()
      expect(t.pads[0].seq).toBe(1)
      until(() => w.step === 'places', 152000)
      expect(new Set(s.order)).toEqual(new Set(names))
      expect(s.order).toHaveLength(6)
      if (!stop) {
        expect(p.circuit?.sectors).toHaveLength(9)
        expect(p.circuit?.split.reduce((sum, n) => sum + n, 0)).toBe(p.finish)
      } else if (stop === 2) expect(me.score).toBe(p.work)
      else if (stop === 4) {
        expect(p.throws).toHaveLength(9)
        expect(me.score).toBe(p.throws!.reduce((sum, shot) => sum + shot.points, 0))
      } else if (stop === 6) {
        expect(me.secondary).toBeGreaterThan(0)
        expect(me.secondary).toBeLessThanOrEqual(p.tries)
      } else expect(me.score).toBe(Math.floor(p.progress * 10 + 1e-6))
    },
  )
})
