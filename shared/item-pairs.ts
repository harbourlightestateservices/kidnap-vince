import { props } from './data.ts'
export const pairWindow = 18000
export const pairs = [
  { kind: 'fresh', ids: [32, 33], benefit: 'Easier texts for 90s' },
  { kind: 'cover', ids: [28, 1, 13, 14, 23, 27], requires: 28, benefit: '10s cover within 6 m' },
  { kind: 'band', ids: [9, 26, 5, 6, 8, 15], benefit: 'Earn a $6 performance tip' },
  { kind: 'food', ids: [25, 0, 34], benefit: '12s speed within 7 m' },
  { kind: 'gift', ids: [18, 19, 21], benefit: 'Extra −4 Group Sus' },
  { kind: 'spot', ids: [11, 16, 17], requires: 16, benefit: 'Spot reports and patrol paths for 35s' },
] as const
export type Pair = (typeof pairs)[number]
const partnerSets = new Map<number, Map<number, Pair>>()
for (const pair of pairs)
  for (const id of pair.ids) {
    const options = partnerSets.get(id) ?? new Map<number, Pair>()
    for (const other of pair.ids) {
      if (id === other) continue
      if ('requires' in pair && id !== pair.requires && other !== pair.requires) continue
      options.set(other, pair)
    }
    partnerSets.set(id, options)
  }
export function combined(first: number, next: number) {
  return partnerSets.get(first)?.get(next)
}
export function pairsWith(id: number) {
  return partnerSets.has(id)
}
export function pairHint(items: number[], started?: number) {
  const inventory = [...new Set(items)]
  // Prefer a combination in hand, then one useful item to look for in town.
  for (const ready of [true, false])
    for (const id of started === undefined ? inventory : [started]) {
      const options = partnerSets.get(id)
      if (!options) continue
      const other = ready ? inventory.find((n) => options.has(n)) : options.keys().next().value
      if (other === undefined) continue
      const order =
        started === undefined
          ? props[id] + ' + ' + props[other] + ' in ' + pairWindow / 1000 + 's'
          : (ready ? 'Use ' : 'Find ') + props[other] + ' next'
      return { order, benefit: options.get(other)!.benefit, ready }
    }
}
