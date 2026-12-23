import type { RoomState } from './data.ts'

export type ScenePacket = {
  frame?: number
  s?: RoomState
  base?: number
  delta?: unknown[]
}

// The simulation mutates objects in place, and van also appears as fleet[0].
// A wire snapshot is a tree. Copy each occurrence independently, as MessagePack
// does, so changing an alias never hides a change at another path.
type Branch = Record<string, any>
function branch(value: unknown): value is Branch {
  return value !== null && typeof value === 'object'
}
function snapshot(value: any): any {
  if (!branch(value)) return value
  if (Array.isArray(value)) return value.map(snapshot)
  const copy: Branch = {}
  for (const key in value) copy[key] = snapshot(value[key])
  return copy
}

// An even-length list of key/value pairs edits a branch. [] removes a
// property. [array] replaces a list. [number] is a lossless increment:
// the same tiny pedestrian steps and countdowns recur across many frames
// and compress much better than absolute floating-point coordinates.
function changes(old: Branch, current: Branch) {
  const edits: unknown[] = []
  if (!Array.isArray(current)) {
    for (const key in old) if (!Object.hasOwn(current, key)) {
      edits.push(key, [])
      delete old[key]
    }
  }
  for (const key in current) {
    const before = old[key], after = current[key]
    if (Object.is(before, after) && (after !== undefined || Object.hasOwn(old, key))) continue
    if (typeof before === 'number' && typeof after === 'number' && !Number.isInteger(after)) {
      const step = after - before
      if (Object.is(before + step, after)) {
        edits.push(key, [step])
        old[key] = after
        continue
      }
    }
    const array = Array.isArray(after)
    if (branch(before) && branch(after) && Array.isArray(before) === array &&
        (!array || before.length === after.length)) {
      const update = changes(before, after)
      if (update.length) edits.push(key, update)
    } else {
      edits.push(key, array ? [after] : after)
      old[key] = snapshot(after)
    }
  }
  return edits
}

function apply(old: Branch, edits: unknown[]): Branch {
  const copy: Branch = Array.isArray(old) ? old.slice() : { ...old }
  for (let i = 0; i < edits.length; i += 2) {
    const key = edits[i], value = edits[i + 1]
    if (typeof key !== 'string' || key === '__proto__' || key === 'constructor' || key === 'prototype') continue
    if (!Array.isArray(value)) copy[key] = value
    else if (!value.length) delete copy[key]
    else if (value.length === 1)
      copy[key] = typeof value[0] === 'number' ? old[key] + value[0] : value[0]
    else copy[key] = apply(old[key], value)
  }
  return copy
}

// One encoder per connection, always *after* stateFor has removed hidden
// hands and private visits. Skipped simulation ticks never enter this chain.
export class SceneWriter {
  private saved?: RoomState
  private seat = ''
  private last = 0
  reset() {
    this.saved = undefined
  }
  write(frame: number, me: string, s: RoomState): ScenePacket {
    const base = this.last
    this.last = frame
    if (!this.saved || this.seat !== me || this.saved.epoch !== s.epoch ||
        this.saved.world?.step !== s.world?.step || frame % 100 === 0) {
      this.saved = snapshot(s)
      this.seat = me
      return { frame, s }
    }
    return { frame, base, delta: changes(this.saved, s) }
  }
}

export class SceneReader {
  private frame?: number
  private state?: RoomState
  read(message: ScenePacket): RoomState | undefined {
    if (message.s) this.state = message.s
    else if (this.state && message.delta && message.base === this.frame)
      this.state = apply(this.state, message.delta) as RoomState
    else return
    this.frame = message.frame
    return this.state
  }
}
