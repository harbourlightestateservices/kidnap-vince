// All docks use the pausable match clock. The opening floor, bounce ropes
// and final island stay the same size across the three draws.
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const harbours = ['Quarterdeck', 'Twin Lifts', 'Breakwater'] as const
export type Harbour = 0 | 1 | 2
export interface Deck {
  x: number
  y: number
  half: number
  id: number
}
export function arena(t: number, layout: Harbour = 0) {
  const age = Math.max(0, t)
  const tide = clamp((age - 26200) / 35900)
  const retreat = clamp((age - 24300) / 14100)
  const decks: Deck[] = [{ x: 0, y: 0, half: lerp(357, 67, tide), id: 0 }]
  const lifts = layout === 1,
    breaker = layout === 2
  const height = lifts ? 116 + 45 * Math.sin(age / 1080) : breaker ? 88 : 110
  const reach = lifts ? 237 : breaker ? 206 + 67 * Math.sin(age / 1520) : 210 + 29 * Math.sin(age / 2360)
  const width = (lifts ? 82 : breaker ? 73 : 85) * (1 - retreat)
  if (width > 6) {
    for (const side of [-1, 1]) {
      decks.push({
        x: side * (reach + retreat * 211),
        y: height + (lifts ? 0 : side * Math.sin(age / 1160) * 8),
        half: width,
        id: side === -1 ? 1 : 2,
      })
    }
  }
  const bridge = (lifts ? 109 : breaker ? 68 : 84) * (1 - clamp((tide - 0.24) / 0.33))
  if (bridge > 6)
    decks.push({
      x: lifts ? 0 : Math.sin(age / 3450) * (breaker ? 62 : 44),
      y: (lifts ? 218 : breaker ? 184 : 201) + Math.sin(age / 1650) * 7,
      half: bridge,
      id: 3,
    })
  const fenders =
    tide < 0.39 ? [-1, 1].map((sign) => ({ x: sign * (405 - tide * 292), y: -65 + tide * 89, half: 47 })) : []
  return {
    layout,
    retreat,
    decks,
    fenders,
    tide,
    water: lerp(-135, -36, tide),
    edge: lerp(508, 227, tide),
    sky: lerp(526, 421, tide),
  }
}
export type Arena = ReturnType<typeof arena>

// Lock the footprint to the announced eruption, even while the deck is
// retreating. Never double the jet on a narrow dock. At high tide there
// is always a lane for a fighter to stand in outside the warning stripes.
export function spouts({ layout, jetAt, jetX }: { layout?: Harbour; jetAt: number; jetX: number }) {
  if (layout === 1 && jetAt < 37000 && jetX !== 0) {
    const x = Math.max(113, Math.min(Math.abs(jetX), 216))
    return [
      { x: -x, half: 45, top: 169 },
      { x, half: 45, top: 169 },
    ]
  }
  const low = layout === 2 && jetAt < 42000
  return [{ x: jetX, half: low ? 89 : jetAt < 54000 ? 62 : 36, top: low ? 86 : 154 }]
}
