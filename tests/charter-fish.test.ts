import { Box3, Group, Mesh, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { CatchModel } from '../src/charter-fish'

it('gives each species its own silhouette and articulated caudal fin within two draws', () => {
  const fish = new CatchModel(new Group())
  const sizes = new Set<number>()
  for (const name of ['Bluefin', 'Salmon', 'Mackerel', 'Cod', 'Halibut', 'Bluefin'] as const) {
    fish.show(name)
    const bounds = new Box3()
    let count = 0
    fish.root.traverseVisible(part => {
      if (!(part instanceof Mesh)) return
      count++
      expect(part.geometry.attributes.position.count).toBeLessThan(3000)
      bounds.expandByObject(part)
    })
    expect(count).toBe(2)
    const size = bounds.getSize(new Vector3())
    expect(size.x).toBeGreaterThan(size.y)
    expect(size.y).toBeGreaterThan(size.z)
    sizes.add(Math.round(size.y * 1000))
  }
  expect(sizes.size).toBe(5)
  const tail = fish.tail
  const before = new Box3().setFromObject(tail)
  tail.rotation.y = 0.59
  const after = new Box3().setFromObject(tail)
  expect(after.max.z).toBeGreaterThan(before.max.z + 0.021)
  fish.dispose()
})
