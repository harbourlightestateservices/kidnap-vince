import * as T from 'three'
import { ball, box, ring, group, batch } from './art'

export function brassKey(parent: T.Object3D) {
  const key = group(parent)
  key.name = 'Cell key'
  ring(key, 0xf6b934, 0, 0, 0, 0.027, 0.006)
  box(key, 0xe4a32b, 0, 0, -0.072, 0.012, 0.013, 0.116)
  for (const z of [-0.089, -0.119]) box(key, 0xffce60, 0.01, 0, z, 0.024, 0.014, 0.014)
  batch(key)
  return key
}

export function bills(parent: T.Object3D) {
  const notes = group(parent)
  notes.name = 'Bills'
  for (let i = -1; i <= 1; i++) {
    const note = group(notes, 0, 0, i * 0.003)
    note.rotation.z = i * 0.33 + 0.26
    box(note, 0xb7e795, 0, 0.04, 0, 0.072, 0.144, 0.002)
    box(note, 0x28735d, 0, 0.04, 0.0011, 0.064, 0.136, 0.0005)
    box(note, 0x7fd198, 0, 0.04, 0.0015, 0.057, 0.129, 0.0003)
    if (i === 1) {
      ball(note, 0x23604b, 0, 0.049, 0.002, 0.021, 0.026, 0.001)
      ball(note, 0xffdd76, 0, 0.049, 0.003, 0.016, 0.019, 0.001)
      box(note, 0x23604b, 0, 0.049, 0.004, 0.007, 0.023, 0.001)
      for (const x of [-0.021, 0.021]) ball(note, 0x28614b, x, 0.093, 0.002, 0.005, 0.006, 0.001)
    }
  }
  batch(notes)
  return notes
}
