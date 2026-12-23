import * as T from 'three'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { station } from '../shared/festival/workout'
import { boxing, bench } from '../src/festival/workout-weights'
import { rowing, wallBalls } from '../src/festival/workout-cardio'
import type { Body, GymFrame } from '../src/festival/workout-scene'

beforeEach(() => {
  const paint = new Proxy({}, { get: (object, key) => Reflect.get(object, key) ?? (() => {}) })
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => paint }) })
})
afterEach(() => vi.unstubAllGlobals())

function loft() {
  const scene = new T.Scene()
  const body: Body = {
    scene,
    cam: new T.PerspectiveCamera(),
    skin: 0xbf7843,
    shirt: 0xff2200,
    pants: 0x112233,
    shoes: 0xaaaaaa,
  }
  const frame = { w: 390, h: 796, event: { data: { seed: 14, set: 0 } } } as GymFrame
  return { scene, body, frame }
}

it('swings the foam pad into view on a duck and clears the eyes below it', () => {
  const { scene, body, frame } = loft()
  const bag = boxing(body)
  const s = station('box', 3, 0, 0)
  if (s.type !== 'box') throw Error()
  Object.assign(s, { step: 2, move: 'D', ok: true, at: 1000, ready: 1175 })
  bag.draw(frame, s, 1480)
  scene.updateMatrixWorld(true)
  const foam = scene.getObjectByName('slip arm')!
  expect(foam).toBeDefined()
  expect(foam.visible).toBe(true)
  const end = new T.Box3().setFromObject(foam)
  expect(end.max.z).toBeLessThan(body.cam.position.z - 0.15)
  expect(end.max.z).toBeGreaterThan(body.cam.position.z - 0.45)
  Object.assign(s, { step: 0, move: 'S', at: 1480, ready: 1778 })
  bag.draw(frame, s, 1610)
  expect(body.cam.position.y).toBeLessThan(end.min.y)
  frame.reduced = true
  bag.draw(frame, s, 1620)
  expect(foam.visible).toBe(false)
})

it('keeps the loaded bar level at the rack and returns a slipped bar from the tilted side', () => {
  const { scene, body, frame } = loft()
  const draw = bench(body)
  const s = station('bench', 3, 0, 0)
  if (s.type !== 'bench') throw Error()
  Object.assign(s, { slip: true, endHeight: 0.77, endLean: -1.01, at: 1150 })
  draw(frame, s, 1150)
  const bar = scene.getObjectByName('barbell')!
  expect(bar).toBeDefined()
  expect(bar.rotation.z).toBeLessThan(-0.28)
  const height = bar.position.y
  draw(frame, s, 1770)
  expect(bar.position.y).toBeLessThan(height)
  expect(bar.rotation.z).toBeCloseTo(0)
})

it('accelerates the flywheel under load and keeps the next drive still in reduced motion', () => {
  const { scene, body, frame } = loft()
  const draw = rowing(body)
  const s = station('row', 3, 0, 0)
  if (s.type !== 'row') throw Error()
  s.held = 120
  for (let t = 120; t <= 540; t += 40) draw(frame, s, t)
  const wheel = scene.getObjectByName('flywheel')!
  expect(wheel).toBeDefined()
  const angle = wheel.rotation.x
  expect(Math.abs(angle)).toBeGreaterThan(0.2)
  frame.reduced = true
  draw(frame, s, 600)
  expect(wheel.rotation.x).toBe(angle)
})

it('tracks an aimed throw with both hands before release', () => {
  const { scene, body, frame } = loft()
  const draw = wallBalls(body)
  const s = station('wall', 3, 0, 0)
  if (s.type !== 'wall') throw Error()
  draw(frame, s, 500, { x: -840, y: 200 })
  const ball = scene.getObjectByName('medicine ball')!
  expect(ball).toBeDefined()
  for (const hand of ['left catch', 'right catch']) {
    const palm = scene.getObjectByName(hand)!
    expect(palm.position.distanceTo(ball.position)).toBeLessThan(0.001)
  }
  expect(ball.position.x).toBeLessThan(-0.09)
  const start = ball.position.clone()
  Object.assign(s, { at: 500, x: -840, y: 200, throws: 1, last: -1 })
  draw(frame, s, 500)
  expect(start.distanceTo(ball.position)).toBeLessThan(0.001)
  draw(frame, s, 600)
  expect(ball.position.z).toBeLessThan(start.z - 0.23)
})
