import type { Driver, World } from './sim.ts'

export type BlasterMode = 'rapid' | 'focus'
export type Blaster = { mode: BlasterMode; end: number; onPad: boolean }
export const blasterStations = [
  { x: -8, z: -9.5, mode: 'rapid' },
  { x: 8, z: -3.5, mode: 'rapid' },
  { x: 8, z: -9.5, mode: 'focus' },
  { x: -8, z: -3.5, mode: 'focus' },
] as const
export const padRadius = 1.08
export const gearDuration = 9000
export const shieldDuration = 1400

// Keep the marked SWAT bunkers in place. These supplemental partitions
// are in rotationally symmetric pairs and leave the outside aisles clear.
export const floors = [
  { name: 'Tide Pools', walls: [[-3.5, -8.8], [3.5, -8.8], [-3.5, -4.2], [3.5, -4.2]] },
  { name: 'The Rift', walls: [[-8, -12.8], [8, -12.8], [-8, -0.2], [8, -0.2]] },
  { name: 'Flare', walls: [[-7.5, -6.5], [7.5, -6.5], [-2.6, -14.1], [2.6, 1.1]] },
]

export function beamMode(w: Pick<World, 'goal'>, p: Pick<Driver, 'blaster'>, now: number) {
  return p.blaster && p.blaster.end > now - w.goal ? p.blaster.mode : undefined
}

export const covers = [
  [-10, -16],
  [10, -16],
  [-5, -12],
  [5, -12],
  [-12, -6.5],
  [12, -6.5],
  [0, -6.5],
  [-5, -1],
  [5, -1],
  [-10, 3],
  [10, 3],
]
const layouts = floors.map((floor) => [...covers, ...floor.walls])
export const floorWalls = (plan?: number) => layouts[plan ?? -1] ?? covers
