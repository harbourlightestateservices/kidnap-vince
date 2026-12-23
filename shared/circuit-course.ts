import { boostPads, type World } from './sim.ts'

export type Strip = { t: number; r: number; gold?: boolean }
export type Bank = {
  t: number
  half: number
  depth: number
  side: 1 | -1 // +1 extends the inner rail, -1 extends the outer rail
}
export type Course = { name: string; banks: Bank[]; strips: Strip[] }

// The same grid, buildings, timing beams and bend radii on every visit.
// All temporary rails are on straights. A clean middle line always exists.
export const courses: Course[] = [
  {
    name: 'Dockside',
    banks: [
      { t: 73, half: 6.9, depth: 2.42, side: 1 },
      { t: 87, half: 6.9, depth: 2.42, side: -1 },
    ],
    strips: [
      { t: 10, r: 11.8 },
      { t: 41, r: 9.6 },
      { t: 73, r: 12.6 },
      { t: 87, r: 9.55, gold: true },
      { t: 119, r: 10.4 },
    ],
  },
  {
    name: 'Twin Piers',
    banks: [
      { t: 41.8, half: 6.2, depth: 2.35, side: 1 },
      { t: 119.3, half: 6.2, depth: 2.35, side: -1 },
    ],
    strips: [
      { t: 10, r: 10.6 },
      { t: 41.8, r: 12.55 },
      { t: 79, r: 9.6 },
      { t: 79, r: 13.4, gold: true },
      { t: 119.3, r: 9.2 },
    ],
  },
  {
    name: 'Breakwater',
    banks: [
      { t: 41.8, half: 6.2, depth: 2.22, side: -1 },
      { t: 80, half: 11.5, depth: 2.95, side: 1 },
    ],
    strips: [
      { t: 10, r: 12.5 },
      { t: 10, r: 8.6, gold: true },
      { t: 41.8, r: 10.1 },
      { t: 80, r: 12.85 },
      { t: 119, r: 11.3 },
    ],
  },
]
const original: Course = { name: 'Harbour Circuit', banks: [], strips: boostPads }
export const courseAt = (w: Pick<World, 'course'>) => courses[w.course ?? -1] ?? original
export const halfStrip = (pad: Strip) => (pad.gold ? 0.76 : 1.38)

export function bankDepth(bank: Bank, t: number) {
  const progress = (t - bank.t) / bank.half
  return Math.abs(progress) >= 1 ? 0 : bank.depth * (1 + Math.cos(Math.PI * progress)) * 0.5
}

// Bounds include a kart's shoulder clearance. The slope is measured along
// the direction of travel so a glancing impact pushes sideways and back.
const open = { low: 6.95, high: 15.05, slope: 0 }
export function raceWidth(course: Course, t: number) {
  for (const bank of course.banks) {
    const depth = bankDepth(bank, t)
    if (!depth) continue
    const k = Math.PI / bank.half
    const slope = -0.5 * bank.depth * k * Math.sin((t - bank.t) * k)
    return {
      low: bank.side > 0 ? open.low + depth : open.low,
      high: bank.side < 0 ? open.high - depth : open.high,
      slope,
    }
  }
  return open
}
