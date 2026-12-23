import { expect, it, vi } from 'vitest'
import * as T from 'three'
import { Block, Districts } from '../src/districts'
import { harbourStart } from '../src/frontages'
import { pennants } from '../src/ambience-surfaces'
import { roadZ } from '../shared/road'
import { rise, summitZ } from '../shared/blocks'
import { Game } from '../server/game'
import { places, shops } from '../shared/city'
import { atDoor } from '../shared/visits'

const essentials = shops.filter((id, index) => index % 6 < 2).map((id) => places[id])

it.each(essentials)('marks the real $name on $area and leaves its open doors clear on foot', (q) => {
  const game = new Game(42)
  game.join('host', 'Local')
  game.s.night = 6
  game.s.full = true
  game.setup()
  game.open()
  const w = game.s.world!
  const p = w.people[0]
  Object.assign(p, { x: q.x, z: q.z, seat: -1, inside: false })
  w.step = 'road'
  expect(atDoor(w, 0)?.id).toBe(q.id)
  let target: Block | undefined
  const signs = vi.spyOn(Block.prototype, 'sign').mockImplementation(function (
    this: Block,
    text: string,
    x: number,
  ) {
    if (text === q.name.toUpperCase() && x === q.x) target = this
    return new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial())
  })
  try {
    const town = new Districts(new T.Scene())
    town.update(w, p, true, 0)
    const front = signs.mock.calls.filter(([, x, , , width]) => Math.abs(x - q.x) < 2 && width < 6)
    expect(front.some(([text]) => text.includes('OPEN'))).toBe(true)
    const blade = signs.mock.calls.find(
      ([, x, , z, , , yaw]) => Math.abs(x - q.x) < 6.1 && Math.abs(z - q.z) < 2 && yaw === Math.PI / 2,
    )
    expect(blade?.[0]).toBe(q.mark === 'RX' ? 'RX' : 'LIQUOR')
    expect(target).toBeDefined()
    const block = target!.root
    block.updateMatrixWorld(true)
    const clear = (x: number) => {
      const ray = new T.Raycaster(new T.Vector3(q.x + x, 1.66, q.road), new T.Vector3(0, 0, 1), 0.01, 11.653)
      return ray.intersectObject(block, true).length === 0
    }
    for (const x of [-0.59, 0, 0.59]) expect(clear(x)).toBe(true)
    town.update(w, { x: q.x, z: q.road + 2.82 }, true, 500)
    expect(clear(0.5)).toBe(false)
    town.update(w, { x: q.x, z: q.road + 7.26 }, true, 620)
    expect(clear(0.5)).toBe(true)
    // A camera facing the street can leave the store culled. The same
    // upload range should never queue twice before the next render.
    for (let i = 0; i < 25; i++) town.update(w, { x: q.x, z: q.road + 2.81 + i * 0.131 }, true, 700 + i)
    const moving = block.children.find(
      (o) => o instanceof T.InstancedMesh && o.instanceMatrix.usage === T.DynamicDrawUsage,
    ) as T.InstancedMesh
    expect(moving.instanceMatrix.updateRanges.length).toBeLessThanOrEqual(4)
  } finally {
    signs.mockRestore()
  }
})

function labels() {
  return vi
    .spyOn(Block.prototype, 'sign')
    .mockImplementation(() => new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial()))
}

it('gives each local shop its own livery and reuses its two-sided blade sign', () => {
  const signs = labels()
  const game = new Game(21)
  game.join('host', 'Traveller')
  game.s.night = 6
  game.s.full = true
  game.setup()
  game.open()
  const paint = new Set<string>()
  try {
    for (const id of shops.slice(0, 6)) {
      const town = new Districts(new T.Scene())
      const q = places[id]
      signs.mockClear()
      town.update(game.s.world!, q, true, 0)
      const facade = signs.mock.calls.filter(([, x, , , w]) => Math.abs(x - q.x) < 6.1 && w < 13)
      const fascia = facade.find((call) => call[0] === q.name.toUpperCase())
      expect(fascia, q.name).toBeDefined()
      paint.add(fascia![7])
      expect(
        facade.filter((call) => call[0] === (q.mark === 'BE' ? 'LIQUOR' : q.mark)),
        q.name,
      ).toHaveLength(1)
    }
    expect(paint.size).toBe(6)
  } finally {
    signs.mockRestore()
  }
})

it('spans the cab view with bunting and keeps the whole race hall approach clear', () => {
  const signs = labels()
  const b = new Block(new T.Group())
  try {
    harbourStart(b)
    const cloth = b.parts[0].filter((p) => pennants.includes(p.tint))
    expect(cloth.length).toBeGreaterThan(12)
    const box = new T.Box3(new T.Vector3(-0.5, -0.5, -0.5), new T.Vector3(0.5, 0.5, 0.5))
    const span = cloth.map((p) => p.pose.elements[14] - roadZ(p.pose.elements[12]))
    expect(Math.min(...span)).toBeLessThan(-5.6)
    expect(Math.max(...span)).toBeGreaterThan(5.6)
    for (const { pose } of b.parts.flat()) {
      const { min, max } = box.clone().applyMatrix4(pose)
      if (max.x < 88 || min.x > 98 || max.z < roadZ(94) - 6.2 || min.z > roadZ(94) + 6.2) continue
      expect(min.y).toBeGreaterThan(5.1)
    }
    expect(signs.mock.calls.map((call) => call[0])).toContain('HARBOUR CIRCUIT')
    b.finish()
    expect(b.root.children).toHaveLength(4)
    expect(b.signs.length).toBeLessThan(4)
  } finally {
    b.release()
    signs.mockRestore()
  }
})

it('keeps the fish market recessed behind the quay and lights the lodge windows above the snow line', () => {
  const signs = labels()
  const game = new Game(13)
  game.join('host', 'Vince')
  game.s.night = 6
  game.s.full = true
  game.setup()
  game.open()
  const town = new Districts(new T.Scene())
  const w = game.s.world!
  try {
    town.update(w, { x: 113, z: -40.6 }, true, 0)
    const plaque = signs.mock.calls.find((call) => call[0] === 'SALTBOX FISH CO.')
    expect(plaque).toBeDefined()
    expect(plaque![1]).toBeLessThan(98)
    expect(plaque![3]).toBeLessThan(roadZ(plaque![1]) - 12)
    town.update(w, { x: 913, z: summitZ }, true, 0)
    let windows = 0
    const pose = new T.Matrix4(),
      color = new T.Color()
    town.root.traverseVisible((m) => {
      if (!(m instanceof T.InstancedMesh) || !m.instanceColor) return
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, pose)
        const [, y, z] = pose.elements.slice(12)
        if (Math.abs(Math.abs(z - summitZ) - 12.7) > 0.3 || Math.abs(y - rise(z) - 1.6) > 0.3) continue
        m.getColorAt(i, color)
        if (color.getHex() === 0xe2af71) windows++
      }
    })
    expect(windows).toBeGreaterThan(2)
  } finally {
    signs.mockRestore()
  }
})
