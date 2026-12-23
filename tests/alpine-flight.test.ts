import { it, expect } from 'vitest'
import * as T from 'three'
import { names } from '../shared/data'
import { practice } from '../shared/festival/index'
import alpine, { duration } from '../shared/festival/alpine'
import { runAt } from '../shared/festival/alpine-course'
import { Athlete } from '../src/festival/alpine-rider'
import { ModelKit } from '../src/festival/kit'
import { actorFor } from './cast-fixture'

const position = (o: T.Object3D) => o.getWorldPosition(new T.Vector3())

it.each([58, 59])('connects the loaded risers and brake lines to the pilot in %i', async (id) => {
  const kit = new ModelKit(),
    r = runAt(id)
  const actor = await actorFor(names[0])
  const model = new Athlete(kit, new T.Scene(), r, { actors: [actor], low: false }, 0, true)
  const p = alpine.init(practice(id, duration)).crew[0]!
  for (const [s, vx] of [
    [r.length - r.pace, r.steer * 0.68],
    [r.length, 0],
  ]) {
    Object.assign(p, { s, vx, next: r.count, speed: r.pace, flare: 59000 })
    model.draw(p, 60_000, false, true, false)
    for (const side of ['L', 'R']) {
      const brake = model.root.getObjectByName('brake' + side)
      const harness = model.root.getObjectByName('riser' + side)
      expect(brake?.visible).toBe(true)
      expect(harness?.visible).toBe(true)
      const contact = (line: T.Object3D) => line.localToWorld(new T.Vector3(0, 0.5, 0))
      const hip = position(model.root.getObjectByName('pelvis')!)
      const hand = position(model.root.getObjectByName('hand' + side)!)
      expect(contact(brake!).distanceTo(hand)).toBeLessThan(0.12)
      expect(contact(harness!).distanceTo(hip)).toBeLessThan(0.175)
    }
  }
  model.dispose()
  kit.dispose()
})

it.each(names)('brings %s out of the harness to stand on the beach after a bullseye', async (name) => {
  const kit = new ModelKit()
  const actor = await actorFor(name)
  const heel = position(actor.j.footL).y
  for (const id of [58, 59]) {
    const r = runAt(id)
    const m = practice(id, duration)
    for (const a of m.people) {
      a.active = a.i === 0
      a.bot = false
    }
    const d = alpine.init(m)
    const p = d.crew[0]!
    const model = new Athlete(kit, new T.Scene(), r, { actors: [actor], low: false }, 0, true)
    Object.assign(p, { s: r.length - r.pace * 0.5, next: r.count, hits: 10, speed: r.pace })
    m.elapsed = 60_000
    alpine.act(d, m, 0, 'move')
    for (let j = 0; j < 32; j++) {
      m.elapsed += 40
      alpine.tick(d, m, 0.04)
      model.draw(p, m.elapsed, false, true, false)
    }
    expect(p.style).toBe('Bullseye')
    const pelvis = position(model.root.getObjectByName('pelvis')!)
    for (const leg of ['L', 'R']) {
      const ankle = model.root.getObjectByName('foot' + leg)!
      const sole = ankle.localToWorld(new T.Vector3(0, -heel, 0.06))
      expect(sole.y, id + ' sole').toBeCloseTo(0.2012, 1)
      expect(pelvis.y - sole.y, id + ' legs').toBeGreaterThan(0.72)
    }
    model.dispose()
  }
  kit.dispose()
})
