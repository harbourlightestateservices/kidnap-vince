import { describe, it, expect } from 'vitest'
import * as T from 'three'
import { ballRadius, courses, height, type GolfBall, type Point } from '../shared/festival/golf.ts'
import { golfCamera, PuttingEyes, rollOut, signed } from '../src/festival/golf-stance.ts'
import createGolf, { pinLabel } from '../src/festival/golf'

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
  it.each([
    [568, 272, 222, 112, 228, 91],
    [390, 796, 103, 424, 104, 398],
    [1360, 762, 530, 319, 510, 295],
    [320, 520, -200, 290, 52, 218],
  ])('keeps the cup distance and tap target off the golfer at %i × %i', (w, h, x, y, hx, hy) => {
    const p = pinLabel(w, h, x, y, [hx, hy])
    expect(p.x - p.width / 2).toBeGreaterThan(0)
    expect(p.x + p.width / 2).toBeLessThan(w)
    expect(p.y).toBeGreaterThan(20)
    expect(p.y).toBeLessThan(h * 0.59)
    const clearance = Math.hypot(
      Math.max(0, Math.abs(p.x - hx) - p.width / 2),
      Math.max(0, Math.abs(p.y - hy) - 12),
    )
    expect(clearance).toBeGreaterThan(Math.min(35, h * 0.04))
    expect(p.left).toBe(x < 0)
  })
  it.each([-3.19, 3.19])('shows the strike off centre even when the player switches hands at %i', (x) => {
    const eyes = new PuttingEyes(courses[0])
    const o = stance(lie(x, 3))
    for (const spin of [-1, 1, 0] as const) {
      eyes.place({ ...o, spin })
      const grip = eyes.pivot.getWorldPosition(new T.Vector3())
      expect(grip.x - x).toBeCloseTo(-0.085 * spin, 5)
      expect(eyes.origin.x).toBe(x)
      expect(eyes.shadow.position.x).toBeCloseTo(grip.x, 5)
    }
  })

  it('toggles sidespin, cancels a stored drag under an overlay and keeps the neutral shot intact', () => {
    const commands: string[] = []
    const game = createGolf()
    const b = lie(0, 1.13)
    const f = {
      s: {},
      me: 0,
      time: 500,
      event: { data: { hole: 0, start: 0, next: 0, balls: [b] } },
      send: (command: string) => commands.push(command),
      sound: () => {},
    } as unknown as Parameters<typeof game.draw>[0]
    Object.assign(game, { aimReady: true, gesture: { id: 2, kind: 'pull', active: true } })
    f.interrupted = true
    game.cancelInputs?.(f)
    expect((game as { gesture?: unknown }).gesture).toBeUndefined()
    game.key!(f, 'Space', true)
    expect(commands).toHaveLength(0)
    f.interrupted = false
    for (const code of ['KeyZ', 'KeyX', 'KeyX']) {
      game.key!(f, code, true)
      game.key!(f, code, false)
      game.key!(f, 'Space', true)
      game.key!(f, 'Space', false)
      f.time += 500
    }
    expect(commands).toEqual(['putt 0 0 0 400 -1', 'putt 0 0 0 400 1', 'putt 0 0 0 400'])
    game.dispose?.()
  })

  it.each(sizes)('uses the expanded course map as a real aiming surface at %i by %i', async (w, h) => {
    const { golfLayout, golfMap } = await import('../src/festival/golf')
    const b = lie(-0.55, 1.13)
    const commands: string[] = []
    const game = createGolf()
    const f = {
      s: {},
      me: 0,
      time: 500,
      w,
      h,
      touch: true,
      event: { data: { hole: 0, start: 0, next: 0, balls: [b] } },
      send: (command: string) => commands.push(command),
      sound: () => {},
    } as unknown as Parameters<typeof game.draw>[0]
    const layout = golfLayout(f)
    expect(layout.spin.w).toBeGreaterThanOrEqual(88)
    expect(layout.spin.h).toBeGreaterThanOrEqual(44)
    const chart = golfMap(layout, true, courses[0])
    const target = [2.1, 7.2] as const
    const [x, y] = chart.point(...target)
    Object.assign(game, {
      aimReady: true,
      map: true,
      scene: { eyes: { club: { scale: { x: 1 } } }, c: courses[0], dispose() {} },
    })
    const tap = (x: number, y: number) => {
      game.pointer!(f, { type: 'down', id: 1, x, y })
      game.pointer!(f, { type: 'up', id: 1, x, y })
    }
    tap(x, y)
    tap(layout.spin.x + 10, layout.spin.y + 21)
    tap(layout.fire.x + 10, layout.fire.y + 15)
    expect(commands).toEqual([
      'putt 0 0 ' + Math.round(1e4 * Math.atan2(target[0] - b.x, target[1] - b.y)) + ' 400 -1',
    ])
    game.dispose?.()
  })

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
