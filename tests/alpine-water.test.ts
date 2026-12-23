import { describe, expect, it, vi } from 'vitest'
import * as T from 'three'
import { practice } from '../shared/festival/index'
import { names } from '../shared/data'
import { actorFor } from './cast-fixture'
import alpine, { cue, duration } from '../shared/festival/alpine'
import { jumpLength } from '../shared/festival/freestyle'
import { bend, marker, runAt, surface } from '../shared/festival/alpine-course'
import { Course } from '../src/festival/alpine-course'
import { Landscape } from '../src/festival/alpine-land'
import { Athlete, Equipment, type MountainFrame } from '../src/festival/alpine-rider'
import { layout } from '../src/festival/alpine-hud'
import { AlpineScene } from '../src/festival/alpine-scene'
import { ModelKit } from '../src/festival/kit'
import { hitch } from '../src/festival/wakeboat'

function ride(stop: 53 | 54, frame = 40) {
  const r = runAt(stop)
  const m = practice(stop, duration, 31)
  for (const a of m.people) {
    a.active = a.i === 0
    a.bot = false
  }
  const a = m.people[0]
  const d = alpine.init(m),
    p = d.crew[0]!
  const index = marker(r, d.seed, 0).x < 0 ? 0 : 1
  const gate = marker(r, d.seed, index)
  m.elapsed = 6000
  Object.assign(p, { s: gate.s - 1.25 * r.pace, x: gate.x, next: index, speed: r.pace })
  const press = (cmd: string) => alpine.act(d, m, 0, 'water:' + cmd)
  const step = (time: number) => {
    while (time > 0) {
      const dt = Math.min(time, frame)
      m.elapsed += dt
      alpine.tick(d, m, dt / 1000)
      time -= dt
    }
  }
  const release = () => {
    for (let i = 0; i < 300 && cue(r, d.seed, p, m.elapsed) > 0; i++) step(10)
    press('up')
  }
  return { a, d, p, m, r, gate, press, step, release }
}

describe('Breakwater', () => {
  it.each([
    [390, 796],
    [568, 272],
    [1152, 670],
  ])('keeps the surfer’s palms off both controls at %i by %i', (w, h) => {
    const { p, r } = ride(53)
    const kit = new ModelKit()
    const hands = new Equipment(kit, r, 0)
    const gl = {
      autoClear: true,
      clearDepth() {},
      render(scene: T.Scene, camera: T.Camera) {
        const { stick, action } = layout(frame)
        for (const [name, control] of [
          ['Left palm', stick],
          ['Right palm', action],
        ] as const) {
          const palm = scene.getObjectByName(name)!
          const q = palm.getWorldPosition(new T.Vector3()).project(camera)
          const d = Math.hypot(((q.x + 1) * w) / 2 - control.x, ((1 - q.y) * h) / 2 - control.y)
          expect(d, name).toBeGreaterThan(control.r + 9)
          expect(Math.abs(q.x)).toBeLessThan(0.89)
        }
      },
    }
    const frame = { gl, w, h, time: 5200, reduced: true } as unknown as MountainFrame
    hands.pose(frame, p, new T.PerspectiveCamera(), new T.Vector3())
    hands.draw(frame)
    kit.dispose()
  })

  it('folds the lip back under itself without sweeping through a clean gate', () => {
    const { r } = ride(53)
    const kit = new ModelKit(),
      scene = new T.Scene()
    kit.paint = () => kit.keep(new T.CanvasTexture())
    const coast = new Landscape(kit, scene, r, 41, true)
    const lip = scene.children.find((part) => {
      const material = (part as T.Mesh).material as T.ShaderMaterial
      return material?.defines?.BARREL === 1
    }) as T.Mesh
    try {
      let curl = 0,
        leading = -Infinity
      for (const t of [8, 20, 35, 47]) {
        coast.draw(new T.PerspectiveCamera(), t * r.pace, t)
        const pos = lip.geometry.getAttribute('position')
        const normals = lip.geometry.getAttribute('normal')
        for (let i = 0; i < pos.count; i++) {
          const s = -pos.getZ(i),
            x = pos.getX(i) - bend(r, s)
          const height = pos.getY(i) - surface(r, s, x, t)
          if (height < 0.24) continue
          if (normals.getY(i) < -0.23) curl++
          leading = Math.max(leading, x)
        }
      }
      expect(curl).toBeGreaterThan(60)
      expect(leading).toBeLessThan(-4.5)
      // The rider can move without dragging the sampling grid along the
      // wave. This matters on breaking sections shorter than a board.
      const pos = lip.geometry.getAttribute('position')
      const middle = Math.floor(pos.count / 2)
      const fixed = new T.Vector3().fromBufferAttribute(pos, middle)
      coast.draw(new T.PerspectiveCamera(), 47 * r.pace + 0.375, 47)
      let match = Infinity
      const v = new T.Vector3()
      for (let i = 0; i < pos.count; i++) {
        match = Math.min(match, v.fromBufferAttribute(pos, i).distanceTo(fixed))
      }
      expect(match).toBeLessThan(0.0001)
    } finally {
      kit.dispose()
    }
  })

  it('leaves the spray on the crest as a surfer or spectator crosses it', () => {
    const { d, m, p } = ride(53)
    const ahead = p.s + 1.5
    const decal = vi.spyOn(ModelKit.prototype, 'paint').mockImplementation(() => new T.CanvasTexture())
    const drops: number[][] = []
    const gl = {
      autoClear: true,
      clearDepth() {},
      render(scene: T.Scene, camera: T.Camera) {
        const spray = scene.children.find(
          (part) => part instanceof T.InstancedMesh && part.geometry.type === 'IcosahedronGeometry',
        ) as T.InstancedMesh
        if (!spray) return
        const points: number[] = []
        const transform = new T.Matrix4()
        const drop = new T.Vector3()
        for (let i = 0; i < spray.count; i++) {
          spray.getMatrixAt(i, transform)
          const s = -transform.elements[14]
          if (s > p.s) {
            drop.setFromMatrixPosition(transform)
            expect(transform.getMaxScaleOnAxis() / drop.distanceTo(camera.position)).toBeLessThan(0.012)
          }
          if (s > ahead && s < ahead + 17) points.push(s)
        }
        drops.push(points)
      },
    }
    const frame = {
      gl,
      w: 390,
      h: 796,
      low: true,
      event: { elapsed: m.elapsed, data: d },
      time: m.elapsed,
    } as unknown as MountainFrame
    const scene = new AlpineScene(frame, 0)
    try {
      scene.draw(frame, 0, false)
      p.s += 1.2
      scene.draw(frame, 0, false)
      expect(drops[0].length).toBeGreaterThan(5)
      expect(drops[0]).toEqual(drops[1])
      p.x = -4.35
      for (let i = 0; i < 16; i++) {
        p.s += 1
        frame.time += 103
        scene.draw(frame, 0, true)
      }
    } finally {
      scene.dispose()
      decal.mockRestore()
    }
  })

  it('moves the snap window as the same section of wave builds and breaks', () => {
    const { r, d, m, p } = ride(53)
    const leads = Array.from({ length: 16 }, (_, i) => cue(r, d.seed, p, m.elapsed + i * 650))
    expect(Math.max(...leads) - Math.min(...leads)).toBeGreaterThan(110)
  })

  it('lifts off the lip only with a charged drive and banks the aerial on touchdown', () => {
    const air = ride(53),
      turn = ride(53)
    air.a.pad.go = 1
    for (const run of [air, turn]) {
      run.press('down')
      run.release()
      run.step(690)
      expect(run.p.hits).toBe(1)
    }
    expect(air.p.y).toBeGreaterThan(0.4)
    expect(turn.p.y).toBe(0)
    const launch = air.p.points
    air.a.pad.go = 0
    air.step(1100)
    expect(air.p.y).toBe(0)
    expect(air.p.points).toBeGreaterThan(launch)
    expect(air.p.points).toBeGreaterThan(turn.p.points)
    expect(air.p.tricks).toBe(1)
  })

  it('a wipeout breaks a held turn and carries a released stick back off the rocks', () => {
    const { p, r, a, step, press } = ride(53)
    Object.assign(p, { x: r.edge - 0.05, vx: 6, chain: 3 })
    a.pad.steer = 1
    press('down')
    step(70)
    expect(p.chain).toBe(0)
    expect(p.press).toBeUndefined()
    expect(p.speed).toBeLessThan(r.pace * 0.72)
    const impact = p.hit
    press('up')
    a.pad.steer = 0
    step(880)
    expect(p.x).toBeLessThan(r.edge - 1.5)
    expect(p.hit).toBe(impact)
    expect(p.tricks).toBe(0)
  })
})

describe('Towline', () => {
  it.each(names)('keeps %s holding the bar with both hands through a shifty', async (name) => {
    const actor = await actorFor(name)
    const kit = new ModelKit(),
      { p, r } = ride(54)
    const rider = new Athlete(kit, new T.Scene(), r, { actors: [actor], low: false }, 0, true)
    const bar = rider.root.getObjectByName('towBar')!
    try {
      for (const line of [-1, 1]) {
        Object.assign(p, {
          line,
          pop: 1,
          flow: 1,
          jump: 9200,
          move: 9610,
          y: 2.3,
          vx: 3.6 * line,
          style: 'Shifty',
        })
        for (const t of [9610, 9810, 9945, 10110, 10320]) {
          rider.draw(p, t, false, true, false)
          for (const [hand, x] of [
            ['L', -0.227],
            ['R', 0.227],
          ] as const) {
            const wrist = rider.root.getObjectByName('hand' + hand)!.getWorldPosition(new T.Vector3())
            expect(bar.worldToLocal(wrist).distanceTo(new T.Vector3(x, 0, 0))).toBeLessThan(0.125)
          }
        }
      }
    } finally {
      rider.dispose()
      kit.dispose()
    }
  })

  it('keeps the real board in view behind the tow handle after camera changes', () => {
    const { d, m } = ride(54)
    // Inspect the actual meshes submitted to WebGL. Node has no canvas to paint their decals.
    const decal = vi.spyOn(ModelKit.prototype, 'paint').mockImplementation(() => new T.CanvasTexture())
    let highest = -Infinity
    const gl = {
      autoClear: true,
      clearDepth() {},
      render(scene: T.Scene, camera: T.Camera) {
        const board = scene.getObjectByName('board')
        if (!board?.visible) return
        const mesh = board.children[0] as T.Mesh
        const pos = mesh.geometry.getAttribute('position')
        const v = new T.Vector3()
        for (let i = 0; i < pos.count; i += 6) {
          mesh.localToWorld(v.fromBufferAttribute(pos, i)).project(camera)
          if (Math.abs(v.x) < 0.94 && Math.abs(v.z) < 1) highest = Math.max(highest, v.y)
        }
      },
    }
    const frame = {
      gl,
      low: true,
      event: { elapsed: m.elapsed, data: d },
      time: m.elapsed,
    } as unknown as MountainFrame
    const scene = new AlpineScene(frame, 0)
    try {
      for (const [w, h] of [
        [1152, 670],
        [390, 796],
        [568, 272],
      ]) {
        Object.assign(frame, { w, h })
        for (const first of [false, true]) {
          highest = -Infinity
          scene.draw(frame, 0, first)
          expect(highest, w + ' px ' + (first ? 'first person' : 'chase')).toBeGreaterThan(-0.86)
        }
      }
    } finally {
      scene.dispose()
      decal.mockRestore()
    }
  })

  it.each([16, 40, 80])('keeps a grab at risk until the board touches water at %i ms', (frame) => {
    const clean = ride(54, frame),
      fall = ride(54, frame)
    for (const run of [clean, fall]) {
      run.press('down')
      run.step(1430)
      const rampCredit = run.p.points
      expect(rampCredit).toBeGreaterThan(0)
      run.release()
      expect(run.p.points).toBe(rampCredit)
      if (run === fall) run.a.pad.steer = 1
      run.step(jumpLength(run.r, run.p) - (run.m.elapsed - run.p.jump) + 60)
      if (run === fall) {
        expect(run.p.moment).toBe('bail')
        expect(run.p.points).toBe(rampCredit)
        expect(run.p.tricks).toBe(0)
        expect(run.p.chain).toBe(0)
      } else {
        expect(run.p.points).toBeGreaterThan(rampCredit + 24)
        expect(run.p.tricks).toBe(1)
        const banked = run.p.points
        run.step(400)
        expect(run.p.points).toBe(banked)
      }
    }
  })

  it('pops higher cutting out against a tight rope than coasting into the same ramp', () => {
    const carve = ride(54),
      coast = ride(54)
    for (const run of [carve, coast]) {
      run.press('down')
      run.step(940)
      const direction = Math.sign(run.gate.x)
      const hard = run === carve
      Object.assign(run.p, {
        x: run.gate.x - (hard ? 1.22 * direction : 0),
        s: run.gate.s - run.r.pace * 0.21,
        vx: hard ? direction * 5.2 : 0,
        speed: run.r.pace,
      })
      run.a.pad.steer = hard ? 0.78 * direction : 0
      run.step(245)
      run.a.pad.steer = 0
      run.step(520)
      expect(run.p.hits).toBe(1)
    }
    expect(carve.p.y).toBeGreaterThan(coast.p.y + 0.14)
  })

  it('lets the rider push forward at the apex for a shifty, with a tighter landing', () => {
    const grab = ride(54),
      shifty = ride(54)
    for (const run of [grab, shifty]) {
      run.press('down')
      run.step(1430)
      if (run === shifty) run.a.pad.go = 1
      run.release()
      run.a.pad.go = 0
      run.step(1180)
      expect(run.p.tricks).toBe(1)
    }
    expect(shifty.p.points).toBeGreaterThan(grab.p.points)
  })

  it('a blackout after a grab loses the trick even if control returns before landing', () => {
    const { p, a, press, release, step } = ride(54)
    press('down')
    step(1430)
    const rampCredit = p.points
    release()
    a.locked = true
    step(120)
    a.locked = false
    step(930)
    expect(p.points).toBe(rampCredit)
    expect(p.tricks).toBe(0)
    expect(p.chain).toBe(0)
  })

  it('keeps both binding pads above the crossing wake without levitating the board', () => {
    const { r, p } = ride(54)
    const kit = new ModelKit(),
      scene = new T.Scene()
    kit.paint = () => kit.keep(new T.CanvasTexture())
    const course = new Course(kit, scene, r, 21)
    const boat = scene.getObjectByName('Wake boat')!
    const rider = new Athlete(kit, scene, r, { actors: [], low: false }, 0, true)
    const board = rider.root.getObjectByName('board')!
    for (const x of [-4.4, -3.1, 2.82, 4.85, 0]) {
      const time = 56.91
      Object.assign(p, { s: 694.28, x, vx: x < 0 ? 7.8 : -7.8 })
      rider.draw(p, time * 1000, false, true, false)
      course.draw(p.s, time, rider.hand, x, p.y)
      const gaps = [-0.56, -0.293, 0, 0.293, 0.56].map((z) => {
        const v = board.localToWorld(new T.Vector3(0, 0.064 + 0.114 * (z / 0.796) ** 4, z))
        return v.y - surface(r, -v.z, v.x - bend(r, -v.z), time, v.z - boat.position.z)
      })
      expect(Math.min(...gaps)).toBeGreaterThan(-0.017)
      expect(Math.min(...gaps)).toBeLessThan(0.095)
    }
    rider.dispose()
    kit.dispose()
  })

  it('keeps the tow eye a rope length from the handle around a bend', () => {
    const r = runAt(54)
    const kit = new ModelKit(),
      scene = new T.Scene()
    // The only DOM dependency is painting the deck stripes.
    kit.paint = () => kit.keep(new T.CanvasTexture())
    const course = new Course(kit, scene, r, 21)
    const boat = scene.getObjectByName('Wake boat')!
    for (const s of [42, 167]) {
      const lengths = []
      for (const x of [-7.8, 0, 7.8]) {
        const handle = new T.Vector3(bend(r, s) + x, surface(r, s, x, 10) + 1.08, -s - 0.96)
        course.draw(s, 10, handle, x, 0)
        lengths.push(boat.localToWorld(new T.Vector3(...hitch)).distanceTo(handle))
      }
      expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThan(0.35)
    }
    kit.dispose()
  })
})
