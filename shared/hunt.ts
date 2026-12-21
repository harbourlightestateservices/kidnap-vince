import { roadZ } from './road.ts'
import type { Body, Point } from './sim.ts'
export type Hunt = {
  parked: boolean[]
  pulling: number[]
  from: Body[]
  bays: Body[]
  arrival: number
  rendezvous: Point
}
export type Speech = { id: number; name: string; line: string; until: number; alert?: boolean }
export function huntAim(v: Point): Point {
  if (v.x > 11) {
    const x = Math.max(6, v.x - 10)
    return { x, z: roadZ(x) - 1.4 }
  }
  if (v.z < -33 && v.x > 5) return { x: -0.5, z: -32 }
  if (v.z < -27) return { x: -2, z: -24 }
  return { x: 0, z: -14 }
}
export function pickupZone(v: Point) {
  return v.x >= -6.8 && v.x <= 3.6 && v.z > -21
}
