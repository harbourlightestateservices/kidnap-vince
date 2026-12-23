import { expect, it } from 'vitest'
import { Vector3, PerspectiveCamera } from 'three'
import { StreetPerson } from '../src/street-people'
import { DialogueCamera, speechLevel, expression } from '../src/dialogue'

it('frames a speaker after a slow first mobile frame without clipping their face behind a post', () => {
  const cam = new PerspectiveCamera(83, 390 / 844, 0.025, 170)
  const follow = new DialogueCamera()
  cam.position.set(0, 1.7, 0)
  cam.rotation.set(-0.04, 0.15, 0, 'YXZ')
  const person = { id: 1200, x: 2.3, z: -0.6, eye: 1.74, bottom: true, edge: 0.4,
    story: false, artist: false, openedMs: 560 }
  // World caps animation dt to protect physics even when a GPU upload or
  // app switch delayed the frame. The reply panel is already fully open.
  follow.follow(cam, person, 110, false)
  cam.updateMatrixWorld()
  const point = new Vector3(person.x, person.eye, person.z)
  const eyes = point.clone().project(cam)
  expect(eyes.x).toBeCloseTo(0, 2)
  expect((1 - eyes.y) / 2).toBeLessThan(person.edge - 0.08)
  expect(eyes.z).toBeGreaterThan(-1)
  expect(point.lerp(cam.position, 0.35).project(cam).z).toBeLessThan(-1)
})

it('links speech to the playing sample and leaves silences closed', () => {
  const s = new Float32Array(44100)
  for (let i = 0; i < 20000; i++) s[i] = 0.12 * Math.sin(i * 0.15)
  expect(speechLevel(s, 44100, 0.06)).toBeGreaterThan(0.5)
  expect(speechLevel(s, 44100, 0.9)).toBe(0)
  expect(speechLevel(s, 44100, 1.5)).toBe(0)
  expect(speechLevel(s, 44100, -0.5)).toBe(0)
})
it('unrelated pedestrians blink on different beats without frame dependence', () => {
  let both = 0,
    closed = 0
  for (let ms = 0; ms < 18000; ms += 10) {
    const a = expression(23, ms, 0),
      b = expression(262, ms, 0)
    if (a.blink > 0.5) closed++
    if (a.blink > 0.5 && b.blink > 0.5) both++
    expect(a.mouth).toBe(0)
  }
  expect(closed).toBeGreaterThan(12)
  expect(closed).toBeLessThan(96)
  expect(both).toBeLessThan(closed / 3)
})
it('closes talking geometry between pooled pedestrians and shares it across matching looks', () => {
  for (let i = 0; i < 8; i++) {
    const a = new StreetPerson('walker', i),
      b = new StreetPerson('walker', i)
    for (const p of [a, b]) p.express(32, 1340, 0.8)
    const mouth = a.head.getObjectByName('talking mouth') as import('three').Mesh
    expect(mouth.visible).toBe(true)
    expect(mouth.geometry).toBe((b.head.getObjectByName('talking mouth') as import('three').Mesh).geometry)
    a.pose(0, 1)
    expect(mouth.visible).toBe(false)
    expect(b.head.getObjectByName('talking mouth')?.visible).toBe(true)
  }
})
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [667, 375],
  [768, 1024],
  [1180, 675],
  [1920, 1080],
]) {
  it('keeps the speaker above or beside the reply panel at ' + width + '×' + height, () => {
    const c = new DialogueCamera(),
      cam = new PerspectiveCamera(80, width / height, 0.027, 170)
    cam.position.set(1.65, 1.63, 0)
    const portrait = height > width
    const framing = {
      id: 62,
      x: 1.97,
      z: -1.5,
      eye: 1.7,
      story: false,
      artist: false,
      edge: portrait ? 0.36 : 0.53,
      bottom: portrait,
    }
    const base = () => {
      cam.rotation.set(-0.18, 0.51, 0, 'YXZ')
      cam.fov = 80
      cam.updateProjectionMatrix()
    }
    const watch = (target: typeof framing | undefined, reduced = false) => {
      base()
      c.follow(cam, target, 20, reduced)
      cam.updateMatrixWorld()
    }
    const check = () => {
      const eyes = new Vector3(framing.x, framing.eye, framing.z).project(cam)
      const x = (1 + eyes.x) / 2,
        y = (1 - eyes.y) / 2
      expect(x).toBeCloseTo(portrait ? 0.5 : 0.265, 1)
      expect(y).toBeCloseTo(portrait ? 0.19 : 0.32, 1)
      for (const d of [-0.15, 0.18]) {
        const edge = new Vector3(framing.x, framing.eye + d, framing.z).project(cam)
        expect(edge.y).toBeLessThan(0.99)
        if (portrait) expect((1 - edge.y) * 0.5).toBeLessThan(0.36)
      }
    }
    for (let f = 0; f < 40; f++) watch(framing)
    check()
    // A post midway to their face must disappear in the close-up.
    const post = new Vector3(framing.x, framing.eye, framing.z).lerp(cam.position, 0.57)
    expect(post.project(cam).z).toBeLessThan(-1)
    expect(new Vector3(framing.x, framing.eye, framing.z).project(cam).z).toBeGreaterThan(-1)
    const wide = cam.fov
    framing.story = true
    for (let f = 0; f < 35; f++) watch(framing)
    expect(cam.fov).toBeLessThan(wide)
    check()
    watch(undefined)
    expect(cam.fov).toBeLessThan(79)
    for (let f = 0; f < 20; f++) watch(undefined)
    expect(cam.near).toBeCloseTo(0.027, 4)
    expect(cam.fov).toBeCloseTo(80, 3)
    watch(framing, true)
    check()
    watch(undefined, true)
    expect(cam.near).toBeCloseTo(0.027, 4)
    expect(cam.fov).toBe(80)
  })
}
