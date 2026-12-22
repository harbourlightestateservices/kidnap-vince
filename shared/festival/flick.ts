// Samples are in pad radii with positive Y towards the tail. Classify
// the shape of the stroke, independent of screen size and event frequency.
export const gestures = [
  'pop',
  'kick',
  'heel',
  'shove',
  'front',
  'varial',
  'hard',
  'tre',
  'laser',
  'double',
  'doubleHeel',
] as const
export type Stroke = (typeof gestures)[number]
export interface Flick {
  x: number
  y: number
  tail: -1 | 0 | 1
  scoop: number
  deep: number
  turns: number
}
export const makeFlick = (): Flick => ({ x: 0, y: 0, tail: 0, scoop: 0, deep: 0, turns: 0 })
export function moveFlick(a: Flick, x: number, y: number) {
  const len = Math.max(1, Math.hypot(x, y))
  x /= len
  y /= len
  if (!a.tail && Math.abs(y) > 0.39 && Math.abs(y) > Math.abs(x) * 1.81) a.tail = y > 0 ? 1 : -1
  if (a.tail && a.tail * y > a.deep) a.deep = y * a.tail
  if (a.deep > 0.49 && Math.abs(x) > 0.54 && a.tail * y > -0.22 && !a.scoop) a.scoop = x > 0 ? 1 : -1
  if (a.scoop && x * a.scoop < -0.44 && a.tail * y >= -0.26) a.turns = 1
  a.x = x
  a.y = y
}
export function readFlick(a: Flick): Stroke {
  const { x, scoop, turns } = a
  const y = a.y * (a.tail || 1)
  if (scoop && y < -0.33) {
    if (turns || x * scoop < -0.36) return scoop < 0 ? 'tre' : 'laser'
    return scoop < 0 ? 'varial' : 'hard'
  }
  if (y < -0.29 && Math.abs(x) > 0.29) return x < 0 ? 'kick' : 'heel'
  if (Math.abs(x) > 0.42 || scoop) return (scoop || x) < 0 ? 'shove' : 'front'
  return 'pop'
}
export const flickKeys: Readonly<Record<string, Stroke>> = {
  KeyJ: 'kick',
  KeyK: 'heel',
  KeyL: 'shove',
  KeyU: 'varial',
  KeyY: 'hard',
  KeyO: 'front',
  KeyT: 'tre',
  KeyG: 'laser',
}
export const moves: Record<Stroke, { name: string; spin: number; roll: number; ms: number; points: number }> =
  {
    pop: { name: 'Ollie', spin: 0, roll: 0, ms: 260, points: 55 },
    kick: { name: 'Kickflip', spin: 0, roll: -1, ms: 428, points: 125 },
    heel: { name: 'Heelflip', spin: 0, roll: 1, ms: 438, points: 130 },
    shove: { name: 'Pop shuvit', spin: -1, roll: 0, ms: 362, points: 105 },
    front: { name: 'Front shuvit', spin: 1, roll: 0, ms: 396, points: 110 },
    varial: { name: 'Varial flip', spin: -1, roll: -1, ms: 576, points: 180 },
    hard: { name: 'Hardflip', spin: 1, roll: -1, ms: 608, points: 195 },
    tre: { name: 'Tre flip', spin: -2, roll: -1, ms: 662, points: 235 },
    laser: { name: 'Laser flip', spin: 2, roll: 1, ms: 691, points: 255 },
    double: { name: 'Double kickflip', spin: 0, roll: -2, ms: 788, points: 285 },
    doubleHeel: { name: 'Double heelflip', spin: 0, roll: 2, ms: 824, points: 305 },
  }
export function moveName(key: Stroke, nose: boolean) {
  return nose ? (key === 'pop' ? 'Nollie' : 'Nollie ' + moves[key].name.toLowerCase()) : moves[key].name
}
