import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { expect, vi } from 'vitest'
import { Actor } from '../src/actors'

export async function actorFor(name: string) {
  const gl = await new GLTFLoader().parseAsync(
    Uint8Array.from(readFileSync('public/cast/' + name + '.glb')).buffer,
    '',
  )
  const request = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValueOnce(gl)
  const actor = new Actor(new T.Scene(), name)
  try {
    await actor.load()
  } finally {
    request.mockRestore()
  }
  expect(actor.missing).toBe(false)
  return actor
}

export function skinned(actor: Actor) {
  const result: T.SkinnedMesh[] = []
  actor.model.traverse((o) => {
    if (o instanceof T.SkinnedMesh) result.push(o)
  })
  return result
}
