import * as T from 'three'
import { describe, it, expect } from 'vitest'
import { Game } from '../server/game'
import { practice } from '../shared/festival'
import dive from '../shared/festival/dive'
import {
  airRadius,
  clearance,
  deployment,
  leapBy,
  maxWaves,
  steerAt,
  tau,
  waveAt,
} from '../shared/festival/dive-course'
import {
  courseAngle,
  escapeRoute,
  flightPose,
  frameSize,
  pilotIndex,
  pitch,
  steerTo,
  type Flight,
} from '../src/festival/dive-flight'
import { FlightHands } from '../src/festival/dive-hands'
import { canopy, Obstacle } from '../src/festival/dive-hazards'
import { release } from '../src/festival/dive-art'
import { flightMix } from '../src/festival/dive-audio'

function flight() {
  const g = new Game(757)
  const s = g.s
  const d = dive.init(practice(14, dive.duration, 757))
  const f = { s, me: 2, reduced: false, time: 0, event: { data: d } } as Flight
  return { f, d }
}

describe('Cloud Nine first-person tracking', () => {
  it('eases the last metres under canopy and keeps touchdown stable when the winner flares', () => {
    const fold = (age: number, at?: number) => flightPose(20000 + age, 0, 20000, false, 1.4, at)
    expect(fold(3430, 3260).flare).toBeGreaterThan(fold(3430).flare)
    expect(fold(3700, 3260).landY).toBeGreaterThan(fold(3700).landY)
    for (const at of [2260, 3260, 3720]) {
      expect(fold(4410, at).landY).toBeCloseTo(1.61)
      expect(fold(4410, at).altitude).toBeCloseTo(0)
      expect(fold(4410, at).landZ).toBeCloseTo(fold(4410).landZ)
    }
  })

  it('releases touch and keyboard brakes across interruption without firing a roll', async () => {
    const { default: create } = await import('../src/festival/dive')
    const { brakeAt } = await import('../src/festival/dive-ui')
    const game = create()
    const { f, d } = flight()
    const commands: string[] = []
    let held = false
    Object.assign(f, {
      w: 390,
      h: 796,
      touch: true,
      time: 6000,
      send: (s: string) => commands.push(s),
      axis: (_x: number, _z: number, hold?: boolean) => (held = !!hold),
    })
    f.event.edges = []
    d.crew[f.me].jump = 30
    const brake = brakeAt(frameSize(f.w, f.h))
    game.pointer!(f, { type: 'down', id: 5, x: brake.x, y: brake.y })
    expect(held).toBe(true)
    f.interrupted = true
    game.cancelInputs?.(f)
    expect(held).toBe(false)
    game.key!(f, 'Space', true)
    expect(commands).toEqual([])
    f.interrupted = false
    game.key!(f, 'KeyE', true)
    expect(held).toBe(true)
    game.key!(f, 'KeyE', false)
    expect(held).toBe(false)
    d.winner = f.me
    d.won = f.time
    f.time += 3260
    game.key!(f, 'Space', true)
    expect(commands).toEqual(['flare'])
    game.dispose?.()
  })

  it('swaps propellers for rushing air, a canopy snap, then silence on touchdown', () => {
    const mix = (t: number, won = -1, roll = -10000) => flightMix(t, flightPose(t, 0, won, false, 1.4), roll)
    const cabin = mix(-315),
      free = mix(12000),
      rolling = mix(12000, -1, 11730)
    expect(cabin.engine).toBeGreaterThan(0)
    expect(free.engine).toBe(0)
    expect(free.wind).toBeGreaterThan(cabin.wind)
    expect(rolling.wind).toBeGreaterThan(free.wind)
    expect(rolling.cutoff).toBeGreaterThan(free.cutoff)
    expect(mix(12819, 12000).cutoff).toBeGreaterThan(free.cutoff)
    expect(mix(14600, 12000).wind).toBeLessThan(free.wind)
    expect(mix(16100, 12000).wind).toBe(0)
  })
  it.each([
    [1366, 720],
    [390, 796],
    [320, 480],
    [568, 272],
    [768, 960],
  ])('aims through the visor and inset radar at %i × %i', (w, h) => {
    const layout = frameSize(w, h)
    const pilot = new T.Vector2(2.82, -1.45)
    const camera = new T.PerspectiveCamera(87, w / h, 0.022, 475)
    for (const bank of [-0.34, 0, 0.3]) {
      camera.rotation.set(-pitch, 0, bank, 'YXZ')
      camera.updateMatrixWorld()
      for (const [x, z] of [
        [2.82, -1.45],
        [2, 0],
        [3.91, -2.126],
        [0, 0],
      ]) {
        const depth = 13.26
        const p = new T.Vector3(x - pilot.x, -depth, z - pilot.y)
          .applyAxisAngle(new T.Vector3(1, 0, 0), courseAngle)
          .project(camera)
        if (x === pilot.x && z === pilot.y) {
          expect(p.x).toBeCloseTo(0)
          expect(p.y).toBeCloseTo(0)
        }
        const tap = steerTo(
          camera,
          layout,
          pilot,
          depth,
          (1 + p.x) * w * 0.5,
          (1 - p.y) * h * 0.5,
          new T.Vector3(),
        )
        const radar = steerTo(
          camera,
          layout,
          pilot,
          depth,
          layout.cx + x * layout.px,
          layout.cy + z * layout.px,
          new T.Vector3(),
        )
        for (const point of [tap, radar]) {
          expect(point.x).toBeCloseTo(x)
          expect(point.z).toBeCloseTo(z)
        }
      }
    }
    expect(layout.buttonRadius * 2).toBeGreaterThanOrEqual(44)
    expect(layout.rollY + layout.buttonRadius).toBeLessThan(h)
    expect(layout.rollX + layout.buttonRadius).toBeLessThan(w)
    expect(layout.cx - layout.radar * 0.5).toBeGreaterThan(layout.bannerX + layout.bannerW * 0.5)
    expect(layout.cy + layout.radar * 0.5).toBeLessThan(layout.rollY - layout.buttonRadius)
  })

  it('follows the local diver through the open ramp and keeps the horizon in view', () => {
    for (const reduced of [false, true]) {
      const aboard = flightPose(0, -1, -1, reduced, 0.46)
      expect(aboard.cabinZ).toBeLessThan(0)
      expect(aboard.cabinY).toBeCloseTo(-1.611)
      for (const jump of [0, leapBy]) {
        const edge = flightPose(jump + 564, jump, -1, reduced, 0.46)
        expect(edge.cabinZ).toBeGreaterThan(2.3)
        const clear = flightPose(steerAt, jump, -1, reduced, 0.46)
        expect(clear.cabinZ).toBeGreaterThan(9)
        expect(clear.cabinY).toBeGreaterThan(2)
        expect(clear.look).toBeCloseTo(pitch)
        expect(clear.look).toBeLessThan((78 * Math.PI) / 360)
        expect(clear.fly).toBe(1)
      }
    }
  })

  it('inflates overhead, then descends onto the target before results', () => {
    const { f, d } = flight()
    const scene = new T.Scene()
    const hands = new FlightHands(scene, f, f.me)
    const camera = new T.PerspectiveCamera(84, 1.69, 0.022, 475)
    const wing = canopy(scene, 0x2bdca5)
    d.winner = f.me
    d.won = 31500
    const frame = (ms: number) => {
      f.time = d.won + ms
      const view = flightPose(f.time, 800, d.won, false, 1.69)
      camera.rotation.x = -view.look
      camera.updateMatrixWorld()
      hands.update(f, view, camera)
      wing.show(new T.Vector3(0, -0.341, -0.892), ms, false, hands.grips)
      expect(hands.grips[0].x).toBeLessThan(0)
      expect(hands.grips[1].x).toBeGreaterThan(0)
      scene.updateMatrixWorld(true)
      wing.root.traverse((o) => expect(o.matrixWorld.elements.every(Number.isFinite)).toBe(true))
      return view
    }
    const deployed = frame(1250)
    expect(deployed.look).toBeLessThan(-1)
    expect(deployed.open).toBe(1)
    const approaching = frame(3010)
    expect(approaching.landY).toBeGreaterThan(5)
    expect(approaching.look).toBeGreaterThan(0)
    const landed = frame(deployment - 85)
    expect(landed.altitude).toBe(0)
    expect(landed.landY).toBeCloseTo(1.61)
    expect(Math.abs(landed.landZ)).toBeLessThan(0.55)
    hands.dispose()
    release(wing.root)
    expect(scene.children.length).toBe(0)
  })

  it('uses live pilot eyes after a knockout, spectating or a raid change', () => {
    const { f, d } = flight()
    expect(pilotIndex(f, -1)).toBe(2)
    d.crew[2].out = 1
    expect(pilotIndex(f, 2)).toBe(0)
    f.me = -1
    expect(pilotIndex(f, 3)).toBe(3)
    d.crew[3].out = 2
    expect(pilotIndex(f, 3)).toBe(0)
    d.winner = 4
    expect(pilotIndex(f, 0)).toBe(4)
  })

  it('finds a reachable safe bearing from obstructed positions in all six obstacle families', () => {
    let tested = 0
    for (const seed of [8, 66, 790, 5281, 16793, 265111]) {
      for (let i = 0; i < maxWaves; i++) {
        const wave = waveAt(seed, i)
        for (let j = 0; j < 10; j++) {
          const r = j % 2 === 0 ? airRadius : 2.13
          const x = r * Math.cos((j * tau) / 10),
            z = r * Math.sin((j * tau) / 10)
          if (clearance(wave, x, z) > 0) continue
          tested++
          const to = escapeRoute(wave, x, z)
          expect(Math.hypot(to.x, to.z)).toBeLessThanOrEqual(airRadius)
          expect(clearance(wave, to.x, to.z)).toBeGreaterThan(0)
        }
      }
    }
    expect(tested).toBeGreaterThan(300)
  })

  it('crosses exactly on the server strike and removes each obstacle from the scene', () => {
    const scene = new T.Scene()
    for (const i of [0, 1, 2, 3, 4, 23]) {
      const wave = waveAt(0, i)
      const gate = new Obstacle(scene, wave)
      gate.move(wave.at - 660, false)
      expect(gate.root.position.y).toBeLessThan(0)
      gate.move(wave.at, true)
      expect(gate.root.position.y).toBeCloseTo(0)
      gate.move(wave.at + 121, false)
      expect(gate.root.position.y).toBeGreaterThan(0)
      gate.dispose()
      expect(scene.children.length).toBe(0)
    }
  })
})
