import { PerspectiveCamera, Vector3 } from 'three'
import { hideCamera } from '../src/hideScene'
import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { atPlaza } from './plaza'
import { action, dist, stopX, toward } from '../shared/sim'
import { hideFrame, landmarks, type Spot } from '../shared/hiding'
import { insideCover } from '../shared/raid'

function search(kind: Spot['kind'] = 'Closet') {
  const g = new Game(64)
  g.join('a', 'A')
  g.join('b', 'B')
  g.setup()
  g.open()
  const t = g.street!,
    w = t.w,
    p = w.people[0]
  atPlaza(t)
  t.party.end(true)
  const venue = kind === 'Closet'
  if (venue) {
    w.trip = w.stop = 1
    t.step('activity', 50000)
    Object.assign(w.van, { x: stopX(1) - 2, z: -31.4, yaw: Math.PI / 2 })
  }
  const spot = landmarks().find((q) => q.kind === kind && (!venue || q.x === stopX(1) - 8))!
  const start = venue ? { x: spot.x + 1.4, z: spot.z } : { x: spot.x, z: spot.z - 1.34 }
  w.people.forEach((q, i) => Object.assign(q, start, { hiddenUntil: i ? 999999 : 0 }))
  const advance = (ms: number) => {
    for (let j = 0; j < ms; j += 40) g.advance(g.now + Math.min(40, ms - j))
  }
  g.advance(100)
  t.raid.begin()
  const r = w.raid!
  advance(400)
  let seq = 0
  function act(use = 'shelter', id = 0, go = 0) {
    g.input(id ? 'b' : 'a', {
      type: 'control',
      epoch: g.s.epoch,
      value: { seq: ++seq, yaw: toward(p, spot), pitch: 0, go, steer: 0, use },
    })
  }
  function patrol() {
    advance(r.searchAt - g.now + 100)
    Object.assign(r.officers[0], { x: spot.x + 5, z: spot.z, yaw: -Math.PI / 2, deployed: true })
  }
  return { g, t, w, p, r, spot, act, advance, patrol }
}
it.each(['Closet', 'Dumpster', 'Recycling bin'] as const)(
  'climbs into a %s, locks motion, then exits safely',
  (kind) => {
    const { w, p, r, spot, act, advance, g } = search(kind)
    expect(action(w, 0, g.s)?.id).toBe('shelter')
    act()
    advance(2400)
    expect(insideCover(w, p)).toBe(true)
    expect(r.hiding?.[0]?.spot.kind).toBe(kind)
    expect(dist(p, spot)).toBeLessThan(0.7)
    const pos = { x: p.x, z: p.z }
    act('jump', 0, 1)
    advance(300)
    expect(dist(p, pos)).toBe(0)
    expect(action(w, 0, g.s)?.label).toMatch(/Exit/)
    act()
    advance(2100)
    expect(r.hiding?.[0]).toBeUndefined()
    expect(insideCover(w, p)).toBe(false)
    expect(p.stance).toBeUndefined()
    expect(p.yaw).toBeCloseTo(toward(spot, p))
    expect(action(w, 0, g.s)?.label).toMatch(/Hide in/)
  },
)
it('reserves a closet for one occupant, shields a quiet player and restores the interrupted game', () => {
  const { w, p, r, act, advance, patrol } = search()
  act()
  act('shelter', 1)
  expect(r.hiding?.[0]?.spot.kind).toBe('Closet')
  expect(r.hiding?.[1]?.spot.kind).not.toBe('Closet')
  patrol()
  advance(4800)
  expect(r.hidden[0]).toBe(true)
  expect(r.exposure[0]).toBe(0)
  expect(r.hiding?.[0]?.officer).toBeUndefined()
  advance(11500)
  expect(w.raid).toBeUndefined()
  expect(w.step).toBe('activity')
  expect(insideCover(w, p)).toBe(false)
})
it.each(['quiet', 'text'] as const)(
  'sends a real officer to open the closet on a phone signal from %s',
  (state) => {
    const { g, p, r, act, advance, patrol, spot, w } = search()
    act()
    patrol()
    Object.assign(p.phone!, { state, due: g.now + 40 })
    advance(80)
    const hide = r.hiding?.[0]
    expect(hide?.officer).toBeDefined()
    expect(hide?.opened).toBeUndefined()
    expect(r.exposure[0]).toBe(0)
    act(state === 'quiet' ? 'text0' : 'answer')
    expect(p.phone?.state).toBe(state === 'quiet' ? 'quiet' : 'talking')
    for (let i = 0; i < 110 && !hide?.opened; i++) advance(40)
    expect(hide?.opened).toBeGreaterThan(0)
    expect(dist(spot, r.officers[hide!.officer!])).toBeLessThan(2.2)
    expect(r.exposure[0]).toBe(0)
    advance(1100)
    expect(r.exposure[0]).toBeGreaterThan(0)
    advance(1200)
    expect(r.hiding?.[0]).toBeUndefined()
    expect(insideCover(w, p)).toBe(false)
    expect(g.s.players[0].caught).toBeFalsy()
    expect(p.yaw).toBeCloseTo(toward(spot, p))
    expect(action(w, 0, g.s)).toBeUndefined()
    act()
    expect(r.hiding?.[0]).toBeUndefined()
  },
)
it('sends a witness to check the door if a player climbs in within view', () => {
  const { r, act, advance, patrol } = search()
  patrol()
  act()
  advance(200)
  expect(r.hiding?.[0]?.officer).toBeDefined()
  expect(r.hiding?.[0]?.opened).toBeUndefined()
  advance(2600)
  expect(r.hiding?.[0]?.opened).toBeDefined()
})
it('lets a player slip out before a patrol reaches the door', () => {
  const { g, p, r, act, advance, patrol, w } = search()
  act()
  patrol()
  Object.assign(p.phone!, { state: 'quiet', due: g.now + 40 })
  advance(80)
  expect(r.hiding?.[0]?.officer).toBeDefined()
  act()
  advance(1800)
  expect(r.hiding?.[0]).toBeUndefined()
  expect(insideCover(w, p)).toBe(false)
})
it('keeps bushes as outside cover and releases the hiding view when moving away', () => {
  const { p, w, r, act, advance } = search('Bush')
  act()
  advance(450)
  expect(r.hiding?.[0]?.spot.kind).toBe('Bush')
  expect(insideCover(w, p)).toBe(false)
  expect(p.stance).toBe('crouch')
  act('', 0, -1)
  advance(200)
  expect(r.hiding?.[0]).toBeUndefined()
})

it('opens the doors before the player steps through and closes them again after exiting', () => {
  const { act, r, g, advance } = search()
  act()
  const h = r.hiding![0]
  expect(hideFrame(h, g.now).open).toBe(0)
  advance(960)
  expect(hideFrame(h, g.now).open).toBe(1)
  advance(1000)
  expect(hideFrame(h, g.now).open).toBe(0)
  expect(hideFrame(h, g.now).depth).toBe(1)
  act()
  advance(600)
  expect(hideFrame(h, g.now).open).toBe(1)
  advance(600)
  expect(hideFrame(h, g.now).open).toBeLessThan(0.1)
  expect(hideFrame(h, g.now).depth).toBe(0)
})

it.each(['Closet', 'Recycling bin', 'Dumpster'] as const)(
  'keeps the %s in frame by default and refocuses on the search after a swipe',
  (kind) => {
    const { act, w, r, p, spot } = search(kind)
    act()
    const h = r.hiding![0]
    for (const aspect of [390 / 844, 1360 / 820]) {
      const cam = new PerspectiveCamera(61, aspect, 0.05, 200)
      const project = (ms: number, yaw: number) => {
        hideCamera(cam, w, h, p, h.start + ms, yaw, -0.14, false)
        cam.updateMatrixWorld()
        const center = new Vector3(spot.x, 1, spot.z).project(cam)
        return Math.max(Math.abs(center.x), Math.abs(center.y), center.z > 1 ? 2 : 0)
      }
      h.opened = undefined
      for (const ms of [0, 900, 1600, 2100, 2800]) expect(project(ms, h.yaw)).toBeLessThan(0.78)
      expect(project(3000, h.yaw + Math.PI / 2)).toBeGreaterThan(1)
      h.opened = h.start + 3100
      expect(project(3900, h.yaw + Math.PI / 2)).toBeLessThan(0.78)
    }
  },
)
