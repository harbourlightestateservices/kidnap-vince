import {place} from './city.ts'
import { stopX } from './road.ts'
// A caller's slot is local to its block, unlike a walker's city-wide ID.
const base = 8200
export const callerCode = (block: number, slot: number) => base + (block + 1) * 16 + slot
export const callerBlock = (code: number) => Math.floor((code - base) / 16) - 1
export const callerSlot = (code: number) => (code - base) % 16
// Waypoints stay on the two pavements even when calls pause a walk.
export type Witness = {
  x: number
  z: number
  yaw: number
  id: number
  style: number
  walk: number
  call: number
  until: number
  look: number
  dropped: number
  react: number
  by?: number
  reporting?: boolean
  pause?: number
}
export type Watch = {
  crowd: Witness[]
  block: number
  lens: { x: number; z: number; yaw: number }
  flash: number
  dispatch: boolean
  warning: string
  until: number
}
export function pedestrianPath(i: number, seconds: number, trip: number, opening = false, quay = -5) {
  const a = i % 2 === 0,
    length = opening ? (i===0 ? 12 : Math.min(23,48-Math.abs(quay)*2)) : 29
  const t = (seconds * (1.1 + 0.079 * (i % 4)) + i * 8.51 + length * 0.37) % (2 * length)
  const k = (t < length ? t : 2 * length - t) - length * 0.5
  if (opening)
    return { x: i===0 ? 5.48 : a ? 3.92 + 0.15 * (i % 3) : -9.04 - 0.25 * (i % 3), z: k + quay, yaw: t < length ? 0 : Math.PI }
  return {
    x: stopX(trip) + k,
    z: trip>=10?place(trip).road+(a?-1:1)*(7.34+.37*(i%3)):a ? -27.43 + 0.26 * (i % 3) : -40.72 - 0.41 * (i % 3),
    yaw: t < length ? Math.PI / 2 : -Math.PI / 2,
  }
}
