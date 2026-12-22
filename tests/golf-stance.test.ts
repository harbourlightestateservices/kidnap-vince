import { describe, it, expect } from 'vitest'
import * as T from 'three'
import { ballRadius, courses, height, type GolfBall, type Point } from '../shared/festival/golf.ts'
import { golfCamera, PuttingEyes, rollOut, signed } from '../src/festival/golf-stance.ts'

const sizes = [
  [1360, 772, 695],
  [390, 796, 734],
  [844, 342, 288],
  [320, 520, 458],
  [568, 272, 218],
] as const
const lie = (x: number, y: number): GolfBall => ({
  x,
  y,
  vx: 0,
  vy: 0,
  at: 0,
  ready: 0,
  shots: 0,
  card: [],
  ms: 0,
})
function stance(b: GolfBall, angle = 0) {
  return {
    w: 1360,
    h: 772,
    deck: 695,
    seat: 0,
    angle,
    ball: b,
    done: false,
    time: 1000,
    reduced: false,
    dt: 0.05,
    power: 0.4,
    attempted: -1000,
    target: [b.x, b.y] as Point,
  }
}

describe('Golf third-person view', () => {
  it('does not mistake a negative countdown timestamp for a swing', () => {
    const eyes = new PuttingEyes(courses[0])
    const o = stance(lie(0.13, 1.15))
    eyes.place({ ...o, time: -3200 })
    const address = eyes.pivot.rotation.x
    eyes.place({ ...o, time: -957 })
    expect(eyes.pivot.rotation.x).toBe(address)
  })
  it('addresses all six tee slots on every hole, above the putting controls', () => {
    for (const c of courses)
      for (const [w, h, deck] of sizes) {
        const eyes = new PuttingEyes(c)
        for (let seat = 0; seat < 6; seat++) {
          const shift = (seat - 2.5) * 0.535
          const b = lie(c.tee + shift, 1.13 + 0.034 * shift * shift)
          const a = Math.atan2(c.cup[0] - b.x, c.cup[1] - b.y)
          const o = { ...stance(b, a), w, h, deck, seat }
          eyes.place(o)
          const [x, y] = eyes.project(b.x, b.y, ballRadius + 0.015)
          const pin = eyes.project(...c.cup)
          expect(eyes.camera.position.y - height(c, b.y)).toBeCloseTo(golfCamera(w, h).eyeHeight, 5)
          expect(x / w).toBeCloseTo(0.5, 5)
          expect(y).toBeGreaterThan(h * 0.54)
          expect(y + eyes.radius(b.x, b.y)).toBeLessThan(deck)
          expect(pin[0] / w).toBeCloseTo(0.5, 5)
          expect(pin[1]).toBeGreaterThan(0)
          expect(pin[1]).toBeLessThan(y)
          expect(eyes.club.visible).toBe(true)
        }
      }
  })
  it('converts a tap on a slope back to the intended bearing, including reverse lies', () => {
    for (const c of courses)
      for (const angle of [0, Math.PI, 0.113, -0.52, 2.7]) {
        const eyes = new PuttingEyes(c)
        const b = lie(c.tee, angle > 1.5 ? 14 : 3)
        eyes.place(stance(b, angle))
        for (const da of [-0.17, 0, 0.093]) {
          const a = angle + da
          const target = eyes.project(b.x + 3.3 * Math.sin(a), b.y + 3.3 * Math.cos(a))
          expect(signed(eyes.bearing(...target) - a)).toBeCloseTo(0, 3)
        }
        expect(Number.isFinite(eyes.bearing(8, 5))).toBe(true)
      }
  })
  it('uses the last known lie for the backswing when the network strips from', () => {
    const b = lie(1, 1.13),
      eyes = new PuttingEyes(courses[0])
    eyes.place(stance(b))
    const origin = eyes.camera.position.clone()
    Object.assign(b, { y: 1.63, shots: 1, at: 1000, vy: 10 })
    expect(b.from).toBeUndefined()
    expect(eyes.visualBall(0, b, 43, 0)).toEqual([1, 1.13])
    expect(eyes.visualBall(1, b, 43, 0)).toEqual([1, 1.63])
    expect(eyes.visualBall(0, b, 530, 0.01)[1]).toBeCloseTo(1.73)
    expect(rollOut(86)).toBeCloseTo(0)
    expect(rollOut(516)).toBeCloseTo(1)
    eyes.place({ ...stance(b), attempted: 1000, time: 1043 })
    expect(eyes.pivot.rotation.x).toBeLessThan(0)
    eyes.place({ ...stance(b), attempted: 1000, time: 1260 })
    expect(eyes.pivot.rotation.x).toBeGreaterThan(0)
    expect(eyes.camera.position.equals(origin)).toBe(true)
    b.hit = 'rail'
    expect(eyes.visualBall(0, b, 52, 0)).toEqual([1, 1.63])
  })
  it('pans the follow camera from the same spot until the ball comes to rest', () => {
    const c = courses[8],
      eyes = new PuttingEyes(c)
    const b = lie(-1.2, 1.13)
    eyes.place(stance(b))
    const anchor = eyes.camera.position.clone()
    Object.assign(b, { vx: 6, vy: 8, at: 1000, shots: 1 })
    for (let j = 1; j <= 28; j++) {
      b.x += 0.152
      b.y += 0.49
      eyes.place({ ...stance(b), attempted: 1000, time: 1000 + j * 50 })
      expect(eyes.camera.position.distanceTo(anchor)).toBeLessThan(1e-8)
    }
    expect(eyes.yaw).toBeGreaterThan(0.19)
    expect(eyes.club.visible).toBe(true)
    expect(eyes.camera.fov).toBeLessThan(56)
    b.vx = b.vy = 0
    eyes.place({ ...stance(b), time: 2600, reduced: true })
    expect(eyes.camera.position.y).toBeCloseTo(height(c, b.y) + golfCamera(1360, 772).eyeHeight)
    expect(eyes.camera.position.distanceTo(anchor)).toBeGreaterThan(11)
    expect(eyes.club.visible).toBe(true)
    expect(eyes.camera.fov).toBe(56)
    expect(eyes.camera.getWorldDirection(new T.Vector3()).y).toBeGreaterThan(-0.72)
  })
  it('stays finite through a bank behind the eye, a splash and a sunk putt', () => {
    const c = courses[4],
      eyes = new PuttingEyes(c)
    const b = lie(c.tee, 6)
    eyes.place(stance(b))
    const camera = eyes.camera.position.clone()
    b.vy = -9
    b.shots = 1
    b.at = 1000
    for (let i = 0; i < 16; i++) {
      b.y -= 0.411
      eyes.place({ ...stance(b), time: 1020 + i * 50 })
      expect(eyes.camera.projectionMatrix.elements.every(Number.isFinite)).toBe(true)
      expect(eyes.camera.position.equals(camera)).toBe(true)
      expect(eyes.camera.rotation.x).toBeGreaterThan(-Math.PI / 3)
    }
    Object.assign(b, { y: 6, vy: 0, hit: 'splash' })
    eyes.place({ ...stance(b), time: 1920 })
    expect(eyes.yaw).toBe(0)
    Object.assign(b, { x: c.cup[0], y: c.cup[1], hit: 'cup' })
    eyes.place({ ...stance(b), time: 2480, done: true })
    expect(eyes.club.visible).toBe(false)
    expect(eyes.camera.position.equals(camera)).toBe(true)
  })
})
