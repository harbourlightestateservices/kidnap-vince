import { names, type RoomState } from './data.ts'
import { recapPlaces } from './report.ts'

// These counts are owned by the character, just like a wallet or a prize.
// Record at the outcome once. Polling animation states would lose quick
// actions or double count a rescue after reconnecting.
export const moments = [
  'rescue',
  'revive',
  'breakout',
  'clean',
  'busted',
  'call',
  'delivery',
  'help',
  'hero',
  'blackout',
  'wrestle',
  'freed',
  'cheer',
] as const
export type Moment = (typeof moments)[number]
export type Scorebook = Partial<Record<Moment, number>>[]
export function readBook(raw?: Scorebook): Scorebook {
  return names.map((_, i) => {
    const row: Partial<Record<Moment, number>> = {}
    for (const k of moments) {
      const n = raw?.[i]?.[k]
      if (n && Number.isSafeInteger(n) && n > 0 && n <= 9999) row[k] = n
    }
    return row
  })
}
export function validRun(v?: string): v is string {
  return typeof v === 'string' && /^[a-z0-9-]{8,50}$/.test(v)
}
// Never consume a gameplay roll to identify a result. This random label
// is only a local duplicate guard, never a credential or join code.
export function newRun() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    'night-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36)
  )
}
export function lineFor(s: RoomState, i: number) {
  const c = s.world?.city,
    a = s.players[i]
  const results = c?.done.map((id) => recapPlaces(c, id).indexOf(names[i])) ?? []
  const records = Object.values(c?.scores ?? {})
    .map((x) => x[i])
    .filter(Boolean)
  const row = Object.fromEntries(moments.map((k) => [k, s.tallies?.[i]?.[k] ?? 0])) as Record<Moment, number>
  return {
    ...row,
    wins: results.filter((r) => r === 0).length,
    top3: results.filter((r) => r >= 0 && r <= 2).length,
    entered: results.filter((r) => r >= 0).length,
    gold: records.filter((r) => r.perfect).length,
    clears: records.filter((r) => r.awarded).length,
    pictures: Object.values(c?.album ?? {}).filter((id) => id === i).length,
    points: Math.max(0, a.total),
    cash: (a.cash ?? 0) + (a.savings ?? 0),
    home: a.passed ? 1 : 0,
    escapes: s.world?.people[i].escapes ?? 0,
  }
}
export type Line = ReturnType<typeof lineFor>
const categories: [keyof Line, string, string, string?][] = [
  ['rescue', 'Unlicensed locksmith', 'successful jailbreak', 'successful jailbreaks'],
  ['revive', 'Actually knows CPR', 'pedestrian revived', 'pedestrians revived'],
  ['breakout', 'Velcro handcuffs', 'SWAT escape', 'SWAT escapes'],
  ['call', 'Unusually convincing', 'successful call', 'successful calls'],
  ['clean', 'Rental deposit returned', 'clean 150 m stretch', 'clean 150 m stretches'],
  ['delivery', 'Side hustle', 'job completed', 'jobs completed'],
  ['gold', 'Overqualified', 'gold at an optional stop', 'golds at optional stops'],
  ['help', 'Local legend', 'neighbour helped', 'neighbours helped'],
  ['wrestle', 'Poor reception', 'phone snapped', 'phones snapped'],
  ['pictures', 'Wedding paparazzi', 'picture taken', 'pictures taken'],
  ['wins', 'Trophy hog', 'first place', 'first places'],
  ['hero', 'Seeing triple', 'Hero Trip', 'Hero Trips'],
  ['freed', 'Friends in high places', 'trip out of jail', 'trips out of jail'],
  ['blackout', 'Last thing I remember…', 'blackout', 'blackouts'],
  ['busted', 'Frequent flyer', 'bust', 'busts'],
  ['cheer', 'One-man fan club', 'cheer sent', 'cheers sent'],
  ['cash', 'Still has cab fare', 'dollar saved', 'dollars saved'],
]
export function honours(s: RoomState) {
  const rows = names.map((_, i) => lineFor(s, i))
  return categories.flatMap(([kind, title, one, many]) => {
    const n = Math.max(...rows.map((r) => r[kind]))
    if (!(n > 0)) return []
    const who = names.filter((_, i) => rows[i][kind] === n)
    if (who.length === names.length || (kind === 'cash' && n <= (s.rules?.wallet ?? 45))) return []
    return [
      {
        kind,
        who,
        title,
        n,
        detail: kind === 'cash' ? '$' + n + ' left' : n + ' ' + (n === 1 ? one : (many ?? one + 's')),
      },
    ]
  })
}
