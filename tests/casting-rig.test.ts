import { expect, it } from 'vitest'
import { Group, Line, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3, type Object3D } from 'three'
import { pierRound } from './pier-fixture'
import { CharterShow, makeRod } from '../src/venueEffects'
import { castFrame, castPoint } from '../src/activityMotion'
import { bluefin, castPlan } from '../shared/charter'

function kit() {
  const camera = new PerspectiveCamera(71, 0.46, 0.025, 600)
  const scene = new Scene()
  const show = new CharterShow(scene)
  scene.add(camera)
  const hand = new Group()
  camera.add(hand)
  const rod = makeRod(hand, new MeshStandardMaterial())
  const { p, g, run, input, w } = pierRound(6)
  run(23050)
  const draw = (reduced = false) => show.update(p, p, g.now, camera, hand, rod, reduced, w)
  return { hand, rod, show, draw, p, g, run, input, camera, w }
}

it('batches the fixed rod sections, moving shoal, float and splash for phones', () => {
  const { hand, show, draw, input, run } = kit()
  const draws = (root: Object3D) => {
    let calls = 0
    root.traverseVisible(o => { if (o instanceof Mesh || o instanceof Line) calls++ })
    return calls
  }
  input({ steer: 1 })
  draw()
  expect(draws(hand.children[0])).toBeLessThanOrEqual(4)
  expect(draws(show.root)).toBeLessThanOrEqual(14)
  input({ use: 'cast' })
  run(1230)
  draw()
  expect(draws(show.root)).toBeLessThanOrEqual(6)
  show.dispose()
})

it('puts a heavy jig at the end of its wind-corrected preview arc', () => {
  const { show, draw, p, g, input } = kit()
  input({ steer: 1, pitch: 0.17 })
  draw()
  const marker = show.root.getObjectByName('Cast target')!
  expect(marker.visible).toBe(true)
  const aim = marker.position.clone()
  input({ use: 'cast' })
  const splash = castPoint(p, new Vector3(), castFrame(p, g.now + 1180))
  expect(aim.x).toBeCloseTo(splash.x, 4)
  expect(aim.z).toBeCloseTo(splash.z, 4)
  draw()
  expect(marker.visible).toBe(false)
  show.dispose()
})

it('traces a preview that agrees with the lure throughout the free part of its flight', () => {
  const { show, draw, p, g, input } = kit()
  input({ steer: -1, pitch: 0.245, yaw: 2.927 })
  draw()
  const arc = show.root.getObjectByName('Cast path') as Line
  expect(arc?.visible).toBe(true)
  const path = arc.geometry.getAttribute('position')
  input({ use: 'cast' })
  for (let i = 4; i <= 10; i++) {
    const point = castPoint(p, new Vector3(), castFrame(p, g.now + 390 + 78 * i))
    expect(path.getX(i)).toBeCloseTo(point.x, 3)
    expect(path.getY(i)).toBeCloseTo(point.y, 3)
    expect(path.getZ(i)).toBeCloseTo(point.z, 3)
  }
  show.dispose()
})

it('keeps the left hand around the spinning handle through the whole reel', () => {
  const { show, draw, p, g, rod, input, run } = kit()
  input({ use: 'cast' })
  run(p.until - g.now)
  const start = p.work
  for (let step = 0; p.work && step < 200; step++) {
    draw()
    const centre = rod.left.palm.getWorldPosition(new Vector3())
    const knob = rod.crank.localToWorld(new Vector3(-0.031, 0.062, 0.046))
    expect(centre.distanceTo(knob)).toBeLessThan(0.065)
    run(100, () => ({ hold: p.energy < 0.54 }))
    if (p.work) expect(p.work).toBeGreaterThanOrEqual(start)
  }
  expect(p.tag).toContain('Landed')
  show.dispose()
})

it('shows the tuna rolling at the surface before the dive submerges the float', () => {
  const { show, draw, p, w, g, input, run } = kit()
  const now = (g.now - w.goal) / 1000
  const mark = bluefin(w, now)
  const aim = { yaw: mark.yaw, pitch: (mark.range - 11) / 14 }
  aim.yaw -= castPlan(w, now, aim, 'Jig').drift
  input({ ...aim, steer: 1 })
  input({ ...aim, use: 'cast' })
  expect(p.line?.fish).toBe('Bluefin')
  run(1200)
  expect(draw()).toBe('splash')
  expect(draw()).toBeFalsy()
  run(p.until - g.now)
  run(1460, () => ({ hold: p.energy < 0.54 }))
  expect(draw()).toBe('fish-run')
  const fish = show.root.getObjectByName('Hooked fish')!
  expect(fish?.visible).toBe(true)
  expect(fish.position.y).toBeGreaterThan(0.17)
  expect(draw(true)).toBeFalsy()
  expect(fish.visible).toBe(true)
  run(840, () => ({ hold: p.energy < 0.36 }))
  draw()
  expect(fish.visible).toBe(false)
  expect(castFrame(p, g.now).height).toBeLessThan(0)
  show.dispose()
})

it('lifts the hooked fish over the rail into a net above a small phone’s controls', () => {
  const { show, draw, p, g, rod, input, run, camera } = kit()
  input({ use: 'cast' })
  run(p.until - g.now)
  let high = 0
  for (let step = 0; p.work && step < 200; step++) {
    high = Math.max(high, castFrame(p, g.now).height)
    run(50, () => ({ hold: p.energy < 0.56 }))
  }
  expect(p.tag).toContain('Landed')
  expect(high).toBeGreaterThan(1.26)
  run(350)
  draw()
  const basket = show.root.getObjectByName('Landing net')!
  expect(basket.visible).toBe(true)
  const net = basket.getWorldPosition(new Vector3()).project(camera)
  expect(net.y).toBeGreaterThan(-0.08)
  expect(net.y).toBeLessThan(0.46)
  expect(Math.abs(net.x)).toBeLessThan(0.22)
  expect(rod.left.palm.getWorldPosition(new Vector3()).x).toBeLessThan(0)
  run(1400)
  draw()
  expect(basket.visible).toBe(false)
  show.dispose()
})
