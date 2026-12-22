import { cfg, wear } from './data.ts'

// History stays on the player for the morning recap. Only the most recent
// prize for a body slot is worn. The same rule drives art and exposure.
export function equipped(gear: readonly number[]) {
  const slots = new Map<string, number>()
  for (const id of gear) slots.set(wear[id].slot, id)
  return [...slots.values()]
}
export function replaces(gear: readonly number[], id: number) {
  for (let j = gear.length - 1; j >= 0; j--) if (wear[gear[j]].slot === wear[id].slot) return gear[j]
  return
}
export function outfitNoise(gear: readonly number[]) {
  let sum = 0,
    loudest = 0
  for (const id of equipped(gear)) {
    const r = wear[id].rating
    sum += r
    loudest = Math.max(loudest, r)
  }
  // Count the loudest item in full. Smaller details are less conspicuous
  // together. A quiet replacement can bring late-night visibility down.
  return Math.min(cfg.cap, (sum + loudest) / 2)
}
export function prizeTip(id: number) {
  return [0, 1, 3, 6][wear[id].rating]
}
