import { atPlaza } from './plaza'
import { it, expect } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { action, dist, toward } from '../shared/sim'
import type { Witness } from '../shared/sidewalk'
function run(seed = 8) {
  const g = new Game(seed)
  for (const n of names) {
    g.join(n, n)
    g.input(n, { type: 'ready' })
  }
  g.input('Brandon', { type: 'option', value: 'quick' })
  g.input('Brandon', { type: 'start' })
  atPlaza(g.street!)
  const w = g.s.world!,
    p = w.people[0]
  let seq = 0
  const tick = (ms: number) => {
    for (let j = 0; j < ms; j += 40) g.advance(g.now + 40)
  }
  const send = (use: string) =>
    g.input('Brandon', {
      type: 'control',
      epoch: g.s.epoch,
      value: { go: 0, steer: 0, seq: ++seq, yaw: p.yaw, pitch: p.pitch, use },
    })
  const face = (q: Witness) => {
    Object.assign(p, { x: q.x, z: q.z - 1.2, pitch: -0.14 })
    p.yaw = toward(p, q)
  }
  tick(80)
  return { g, w, p, send, tick, face }
}
it('shares repeatable but varied civilian populations with sparse personal calls', () => {
  const sizes = new Set()
  for (let i = 1; i <= 10; i++) {
    const a = run(i),
      b = run(i)
    expect(a.w.watch?.crowd).toBeDefined()
    expect(a.w.watch?.crowd).toEqual(b.w.watch?.crowd)
    sizes.add(a.w.watch!.crowd.length)
    a.tick(6500)
    const active = a.w.watch!.crowd.filter((p) => p.call)
    expect(active.length).toBeLessThan(a.w.watch!.crowd.length)
    expect(JSON.stringify(a.w.watch)).not.toMatch(/reporting|intent|isReport/)
  }
  expect(sizes.size).toBeGreaterThan(1)
})
it('denies a distant knock, drops a personal phone once, then nearby witnesses report', () => {
  const { g, w, p, tick, send, face } = run()
  tick(4700)
  const q = w.watch!.crowd.find((q) => q.call)!
  expect(q).toBeTruthy()
  const id = 'phone' + q.id
  p.x = -8
  p.z = 21
  send(id)
  expect(q.dropped).toBe(0)
  face(q)
  expect(action(w, 0, g.s)?.id).toBe(id)
  const near = w.watch!.crowd.filter((b) => b !== q && dist(q, b) < 16)
  expect(near.length).toBeGreaterThan(0)
  send(id)
  const after = g.s.sus
  expect(q.dropped).toBeGreaterThan(0)
  expect(q.call).toBe(0)
  send(id)
  expect(g.s.sus).toBe(after)
  tick(900)
  expect(near.every((q) => q.call)).toBe(true)
  tick(8000)
  expect(w.step).toBe('squad')
  expect(g.s.sus).toBeGreaterThan(after)
})
it('a genuine report can be stopped and ordinary calls finish without dispatch', () => {
  const { g, w, tick, send, face } = run()
  tick(14500)
  expect(w.watch!.dispatch).toBe(false)
  const q = w.watch!.crowd[0]
  g.street!.witnesses.tip(q, w.people[0])
  tick(700)
  face(q)
  send('phone' + q.id)
  expect(q.dropped).toBeGreaterThan(0)
  tick(8400)
  expect(w.step).toBe('meet')
  expect(w.watch!.dispatch).toBe(false)
})
it('camera oversight depends on the lens and a detected incident can summon a response', () => {
  const { g, w, tick } = run()
  const watch = w.watch!,
    sys = g.street!.witnesses
  sys.observe({ x: 90, z: 91 }, true)
  expect(watch.flash).toBe(0)
  sys.observe(
    { x: watch.lens.x + Math.sin(watch.lens.yaw) * 4, z: watch.lens.z + Math.cos(watch.lens.yaw) * 4 },
    true,
  )
  expect(watch.flash).toBeGreaterThan(g.now)
  tick(5000)
  expect(w.step).toBe('squad')
  const phase = w.since
  tick(1000)
  expect(w.since).toBe(phase)
  for (const p of w.people) p.hiddenUntil = g.now + 25000
  tick(22000)
  expect(w.step).toBe('meet')
})
