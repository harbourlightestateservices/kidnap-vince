import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { action, dist } from '../shared/sim'
import * as T from 'three'
import { IncidentView } from '../src/incident'
import { visibility, visibilityMax } from '../shared/loadout'
import { landmarks, doorway } from '../shared/hiding'
import { names } from '../shared/data'

function setup() {
  const g = new Game(28)
  names.slice(0, 3).forEach((name) => g.join(name, name))
  g.now = 1000
  g.open()
  const t = g.street!,
    w = t.w
  g.s.sus = 32
  Object.assign(w.van, { x: 22, z: -34, speed: 8, yaw: Math.PI / 2 })
  t.syncSeats()
  function send(i: number, use: string, hold = false) {
    t.control(g.s.players[i], {
      type: 'control',
      value: {
        yaw: w.people[i].yaw,
        pitch: 0,
        seq: t.pads[i].seq + 1,
        go: 0,
        steer: 0,
        use,
        hold,
      },
    })
  }
  function advance(ms: number) {
    while (ms > 0) {
      const step = Math.min(ms, 40)
      g.now += step
      t.tick(step / 1000)
      ms -= step
    }
  }
  const roll = () => t.roll(w.van, { go: 1, steer: 0, pitch: 0, yaw: 0, seq: 1 }, 0.06)
  function hit(kind: 'car' | 'person') {
    if (kind === 'car') w.traffic = [{ id: 2, x: 27.08, z: -34, dir: -1, yaw: -Math.PI / 2, speed: 5 }]
    else w.crossings = [{ id: 1, style: 0, x: 25.12, z: -34, yaw: Math.PI }]
    roll()
  }
  function join(i: number) {
    expect(action(w, i, g.s)?.id).toBe('exit')
    send(i, 'exit')
    expect(w.people[i].seat).toBe(-1)
  }
  function engage(i: number, use: string) {
    const q = w.incident!
    Object.assign(w.people[i], { x: q.x, z: q.z + 0.9 })
    expect(action(w, i, g.s)?.id).toBe(use)
    send(i, use)
  }
  function solve(i: number) {
    for (let j = 0; j < 2; j++) {
      const r = w.people[i].ring!
      advance(r.center - t.now)
      send(i, 'ring:' + r.id + ':' + r.turn)
      advance(40)
    }
  }
  return { g, t, w, send, advance, hit, join, engage, roll, solve }
}

it('penalizes a real impact with scenery once and preserves the existing rebound', () => {
  const { w, g, roll } = setup()
  Object.assign(w.van, { x: -6.87, z: -1.8, yaw: 0 })
  roll()
  expect(w.van.speed).toBeLessThan(0)
  expect(g.s.sus).toBeGreaterThan(32)
  const sus = g.s.sus
  roll()
  expect(g.s.sus).toBe(sus)
  expect(w.incident).toBeUndefined()
})

it('uses reachable road walkers and calls SWAT immediately at the ten-second start deadline', () => {
  const { w, t, advance, send, roll } = setup()
  advance(40)
  const q = w.crossings!.find((a) => a.x > 10 && a.x < 76)!
  Object.assign(w.van, { x: q.x - 3.2, z: q.z, yaw: Math.PI / 2, speed: 9 })
  roll()
  expect(w.incident?.phase).toBe('revive')
  send(0, 'revive')
  expect(w.incident?.lead).toBe(-1)
  expect(w.van.speed).toBe(0)
  advance(9999)
  expect(w.raid).toBeUndefined()
  advance(1)
  expect(w.raid?.started).toBe(t.now)
  expect(w.raid?.pursuit?.kind).toBe('road')
})

it('lets a passenger start just before the deadline and halves Sus and only their own visibility', () => {
  const { w, g, advance, hit, join, engage, solve } = setup()
  hit('person')
  join(1)
  advance(9950)
  const before = visibility(g.s, 1),
    other = visibility(g.s, 0)
  engage(1, 'revive')
  solve(1)
  expect(w.raid).toBeUndefined()
  // The rescue halves the live total, including the seconds spent on CPR.
  expect(g.s.sus).toBe((32 + Math.floor((g.now - 1000) / 3000)) / 2)
  expect(visibility(g.s, 1)).toBe(before / 2)
  expect(visibility(g.s, 0)).toBe(other)
  advance(2000)
  expect(w.incident).toBeUndefined()
  expect(w.people[1].seat).toBe(1)
})

function missed() {
  const test = setup(),
    { w, advance, hit, join, engage } = test
  hit('person')
  join(0)
  advance(650)
  engage(0, 'revive')
  for (let j = 0; j < 300 && w.incident?.phase === 'revive'; j++) advance(40)
  expect(w.incident?.phase).toBe('body')
  return test
}

it('raises Sus on a failed rescue, maximizes visibility while carrying, and accepts any dumpster', () => {
  const { w, g, advance, send, engage } = missed()
  expect(g.s.sus).toBeGreaterThan(32)
  advance(350)
  engage(0, 'carry')
  expect(w.people.every((_, i) => visibility(g.s, i) === visibilityMax)).toBe(true)
  send(0, 'dispose')
  expect(w.incident?.carrying).toBe(true)
  const bins = landmarks().filter((c) => c.kind === 'Dumpster' && dist(c, w.people[0]) < 100)
  for (const bin of bins) {
    Object.assign(w.people[0], doorway(bin))
    expect(action(w, 0, g.s)?.id).toBe('dispose')
  }
  expect(bins.length).toBeGreaterThan(1)
  advance(400)
  send(0, 'dispose')
  advance(1800)
  expect(w.incident).toBeUndefined()
  expect(visibility(g.s, 0)).toBeLessThan(visibilityMax)
  expect(w.raid).toBeUndefined()
})

it('dispatches SWAT when another walker spots an unattended body', () => {
  const { w, t, advance } = missed()
  const q = w.incident!
  Object.assign(w.watch!.crowd[0], { x: q.x, z: q.z + 1, yaw: 0, dropped: t.now })
  advance(40)
  expect(w.raid?.started).toBe(t.now)
  expect(w.incident).toBeUndefined()
  expect(w.people[0].seat).toBe(0)
})

it('starts the five-second call clock when the driver gets out, then dispatches without a cooldown', () => {
  const { w, t, advance, hit } = setup()
  hit('car')
  const q = w.incident!
  expect(q.phase).toBe('wrestle')
  expect(q.ready).toBeGreaterThan(t.now)
  advance(q.ready - t.now + 4999)
  expect(w.raid).toBeUndefined()
  advance(1)
  expect(w.raid?.started).toBe(t.now)
})

it('keeps one wrestling lead, counts only nearby held assists and plays the phone shot on success', () => {
  const { w, advance, hit, join, engage, send, solve } = setup()
  hit('car')
  join(0)
  join(1)
  join(2)
  advance(1300)
  engage(1, 'wrestle')
  send(0, 'wrestle')
  for (const i of [0, 2]) {
    Object.assign(w.people[i], { x: w.incident!.x - 0.7, z: w.incident!.z })
    send(i, 'assist', true)
  }
  advance(40)
  expect(w.incident?.lead).toBe(1)
  expect(w.incident?.helpers).toHaveLength(2)
  expect(w.people.filter((p) => p.ring)).toHaveLength(1)
  send(0, '', false)
  advance(40)
  expect(w.incident?.helpers).toEqual([2])
  advance(450)
  expect(w.incident?.helpers).toHaveLength(0)
  solve(1)
  expect(w.incident?.phase).toBe('snap')
  advance(3400)
  expect(w.raid).toBeUndefined()
  expect(w.incident).toBeUndefined()
  expect(w.people.slice(0, 3).map((p) => p.seat)).toEqual([0, 1, 2])
})

it('calls SWAT if the wrestler disconnects and restores seats for the takeover', () => {
  const { w, g, advance, hit, join, engage } = setup()
  hit('car')
  join(0)
  advance(1400)
  engage(0, 'wrestle')
  g.drop(names[0])
  advance(40)
  expect(w.raid?.pursuit?.kind).toBe('road')
  expect(w.people[0].ring).toBeUndefined()
  expect(w.people[0].seat).toBe(0)
})

it('animates the two phone halves apart, then throws both out of the hands', () => {
  const { w, t, advance, hit, join, engage, solve } = setup()
  hit('car')
  join(0)
  advance(1300)
  engage(0, 'wrestle')
  solve(0)
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(70, 0.48, 0.02, 100)
  const view = new IncidentView(scene, cam)
  const frame = (ms: number) => {
    view.update(w, 0, t.now + ms, false, [], [])
    return ['Left half', 'Right half'].map((name) =>
      cam.getObjectByName(name)!.getWorldPosition(new T.Vector3()),
    )
  }
  const [a, b] = frame(600),
    [c, d] = frame(1400),
    [e, f] = frame(2180)
  expect(c.distanceTo(d)).toBeGreaterThan(a.distanceTo(b) + 0.06)
  expect(e.distanceTo(c)).toBeGreaterThan(1)
  expect(f.distanceTo(d)).toBeGreaterThan(1)
})

it.each(['car', 'person'] as const)(
  'lets the driver walk straight to a %s from the assigned door',
  (kind) => {
    const { t, g, w, hit, join, advance } = setup()
    hit(kind)
    join(0)
    advance(900)
    const p = w.people[0],
      q = w.incident!
    for (let j = 0; j < 30 && !action(w, 0, g.s); j++) {
      t.control(g.s.players[0], {
        type: 'control',
        value: { go: 1, steer: 0, yaw: p.yaw, pitch: p.pitch, seq: 5 + j },
      })
      advance(40)
    }
    expect(action(w, 0, g.s)?.id).toBe(kind === 'car' ? 'wrestle' : 'revive')
    expect(dist(p, q)).toBeLessThan(2.2)
  },
)

it('prevents a discarded body from trapping a room forever when passersby are far away', () => {
  const { w, advance } = missed()
  advance(34000)
  expect(w.raid).toBeDefined()
  expect(w.incident).toBeUndefined()
})

it('halves the displayed visibility even when equipment and earlier escapes exceed the cap', () => {
  const { w, g, hit, join, engage, advance, solve } = setup()
  hit('person')
  join(1)
  advance(500)
  w.people[1].visibility = 22
  expect(visibility(g.s, 1)).toBe(visibilityMax)
  engage(1, 'revive')
  solve(1)
  expect(visibility(g.s, 1)).toBe(visibilityMax / 2)
})
it('a missed call keeps the CPR check live and defers shopping until the incident clears', () => {
  const { w, g, hit, join, engage, advance } = setup()
  hit('person')
  join(1)
  advance(500)
  engage(1, 'revive')
  expect(w.people[1].ring?.kind).toBe('revive')
  Object.assign(w.people[0].phone!, { state: 'call', due: g.now + 30 })
  advance(100)
  expect(w.incident).toBeDefined()
  expect(w.people[1].ring?.kind).toBe('revive')
  expect(w.people[1].seat).toBe(-1)
  expect(w.people[0].phone).toMatchObject({ state: 'seeking', paused: true })
  expect(w.raid).toBeUndefined()
  expect(g.s.interrupts).toBe(0)
})

it('cannot get stuck wrestling a driver again after their phone was broken', () => {
  const { w, t, advance, hit, join, engage, solve } = setup()
  hit('car')
  const car = w.traffic![0]
  join(0)
  advance(1100)
  engage(0, 'wrestle')
  solve(0)
  advance(4800)
  expect(w.incident).toBeUndefined()
  expect(t.incidents.contact(w.van, 0, car, false)).toBe(false)
  expect(t.incidents.contact(w.van, 0, { ...car, id: car.id + 2 }, false)).toBe(true)
})
