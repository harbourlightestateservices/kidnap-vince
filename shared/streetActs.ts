import type { World } from './sim.ts'
import type { City } from './city.ts'

// Each performer works one of two corners per night. Anchor all the player-facing
// clues (directions, visible performers and street props) to the same location.
export const acts = [
  {
    id: 8,
    name: 'Nell',
    style: 6,
    role: 'Former radio host',
    line: 'I’m sleeping rough till payday. I still do the forecast. Yesterday my only listener was a parking meter.',
    story: 'Help Nell read the forecast',
    detail: 'Finish three weather reports. Her old listeners will cover for you.',
    risk: 0.62,
    low: 1,
    extra: 2,
    venues: [
      [50, 573, -397.27],
      [38, 441, -140.73],
    ],
    tip: 'Lend $4 for dinner',
    thanks: 'Hot soup tonight! Chance of a second bowl, 90%.',
    icon: '☀',
    win: 'You’re on the air! Even the meter’s applauding.',
    lost: 'A bit of dead air there. Try another station.',
  },
  {
    id: 9,
    name: 'Jules',
    style: 0,
    role: 'One-man wedding band',
    line: 'I played a divorce party in June. Same couple has booked me for next Saturday.',
    story: 'Join the street band',
    detail: 'Listen to the riff. Play it back to split the tips.',
    risk: 0.27,
    low: 8,
    extra: 11,
    venues: [
      [20, 768, -275.27],
      [12, 177, -157.27],
    ],
    tip: 'Drop $4 in the case',
    thanks: 'That buys me a whole new G string. Guitar. Obviously.',
    icon: '♫',
    win: 'We’ve got a gig! Is anybody here ordained?',
    lost: 'That was jazz, apparently.',
  },
  {
    id: 10,
    name: 'Lou',
    style: 7,
    role: 'Mime on a lunch break',
    line: 'I’m stuck in an invisible bakery. If you get me out, you can have my invisible car.',
    story: 'Play mirror mime',
    detail: 'Mirror the moves. Swap left and right, keep up and down.',
    risk: 0.39,
    low: 7,
    extra: 8,
    venues: [
      [21, 1177, -157.27],
      [62, 1307, -397.27],
    ],
    tip: 'Tip Lou $4',
    thanks: '… !',
    icon: '↔',
    win: 'You found the door! It was a pull.',
    lost: 'You just walked into my window.',
  },
  {
    id: 11,
    name: 'Mo',
    style: 5,
    role: 'Retired crossing guard',
    line: 'This is Biscuit. He trained as a police dog. They caught him taking bribes in the form of cheese.',
    story: 'Train Biscuit',
    detail: 'Biscuit only takes polite requests. Get four commands right.',
    risk: 0.44,
    low: 8,
    extra: 12,
    venues: [
      [51, 959, -397.27],
      [11, 569, -157.27],
    ],
    tip: 'Buy treats for $4',
    thanks: 'He’s wagging both ends now!',
    icon: '♥',
    win: 'He’d like you to be his best man.',
    lost: 'He’s taken early retirement. Again.',
  },
  {
    id: 12,
    name: 'Duncan',
    style: 2,
    role: 'Dockside storyteller',
    line: 'Got change for a bed at the hostel? I used to captain a ferry. My last passenger was a goat with a season ticket.',
    story: 'Solve the captain’s riddles',
    detail: 'Three riddles from the harbour. Open to anyone, even with empty pockets.',
    risk: 0.48,
    low: 1,
    extra: 2,
    venues: [
      [16, 211, -275.27],
      [68, 717, -519.27],
    ],
    tip: 'Put $4 toward a bed',
    thanks: 'Thanks, skipper. Top bunk, far from the goat.',
    icon: '⚓',
    win: 'You pass. Just don’t lend that goat your car.',
    lost: 'The goat got two out of three.',
  },
] as const

export const localId = 7100
export const artist = (id: number): (typeof acts)[number] | undefined => acts[id - localId]
export function streetCorner(w: Pick<World, 'voiceSeed'>, index: number) {
  const [venue, x, z] = acts[index].venues[((w.voiceSeed ?? 0) >>> index) & 1]
  return { id: localId + index, venue, x, z }
}
// Use the venue as the road destination, then lead the player the last few
// metres to the person. A solo trip never becomes a vote for that venue.
export function streetTarget(w: World, i: number) {
  const c = w.city, k = c?.streetPins?.[i]
  if (!c || k === undefined || !acts[k]) return
  const corner = streetCorner(w, k)
  if (c.personalPins?.[i] === corner.venue) return { ...corner, who: acts[k] }
}
const keywords = ['radio weather sleeping rough', 'musician guitar music', 'mime', 'dog biscuit', 'hostel ferry captain']
const index = acts.map((a, k) =>
  [a.name, a.role, a.story, keywords[k], 'people locals buskers street acts'].join(' ').toLowerCase())
export function matchesArtist(k: number, term: string) {
  const q = term.trim().toLowerCase()
  return q.length > 1 && !!index[k]?.includes(q)
}
export type StreetAct = {
  id: number
  pattern: number[]
  step: number
  misses: number
  start: number
  until: number
  repeat: number
  round: number
}
// Older saves record an entire visit in met without identifying a player.
// New nights share only the wallet attempt and a busker's first crew bonus.
export const metLocal = (c: City, i: number, id: number) =>
  !!c.localVisits?.[i]?.includes(id) || (!artist(id) && !!c.met?.includes(id))
export const triedPocket = (c: City, id: number) => !!c.spentPockets?.includes(id)
export const beat = 750
export const demoLength = (a: StreetAct) =>
  a.id === 7101 || a.id === 7102 ? beat * (a.pattern.length + 1) : 0
export const sample = (a: StreetAct, ms: number) => Math.floor((ms - a.start) / beat)
export const moveFor = (a: StreetAct, x: number) => (a.id === 7102 && x < 2 ? 1 - x : x)
export const answer = (a: StreetAct) => {
  const x = a.pattern[a.step]
  if (a.id === 7100 || a.id === 7104) return bankFor(a)[x][2]
  if (a.id === 7103) return x < 3 ? x : 3
  return moveFor(a, x)
}
export const mime = ['Left', 'Right', 'Up', 'Down']
export const strings = ['Low', 'Mid', 'High']
export const dog = ['Sit', 'Paw', 'Speak', 'Ignore']
const reports = [
  [
    'Gulls are flying backwards and the lighthouse just lost its hat. Expect…',
    ['Fog', 'High winds', 'A heat wave'],
    1,
  ],
  [
    'I can hear the foghorn, but I can’t see my microphone. We have…',
    ['Thick fog', 'Clear skies', 'Snow'],
    0,
  ],
  ['The mayor is skating to work and the fountain’s solid. Mind the…', ['Sunburn', 'Pollen', 'Ice'], 2],
  [
    'We could fry an egg on this park bench. Today’s warning is…',
    ['Flash flooding', 'Extreme heat', 'Frost'],
    1,
  ],
  [
    'A bolt split the weather vane. My hair is standing up. Take cover from…',
    ['Lightning', 'Sea mist', 'Drizzle'],
    0,
  ],
  [
    'The ducks have moved into the downstairs apartment. We’re seeing…',
    ['A cold front', 'A rainbow', 'Flooding'],
    2,
  ],
] as const
const riddles = [
  ['What has a deck, a bow and no arrows?', ['A ferry', 'A gull', 'A compass'], 0],
  [
    'I have one eye but can’t see. My winds can wreck a pier. What am I?',
    ['A buoy', 'A lighthouse', 'A hurricane'],
    2,
  ],
  ['I have a mouth but never speak. I run into the sea. What am I?', ['A shark', 'A river', 'An anchor'], 1],
  ['I’m full of holes and still hold water. What am I?', ['A sponge', 'A net', 'A colander'], 0],
  ['I show you the harbour but my water is dry. What am I?', ['An oar', 'A map', 'A bucket'], 1],
  [
    'You throw me out to stay put. You bring me aboard to go. What am I?',
    ['A knot', 'A lifejacket', 'An anchor'],
    2,
  ],
] as const
export const bankFor = (a: StreetAct) => (a.id === 7100 ? reports : riddles)
export function question(a: StreetAct) {
  if (a.id === 7100 || a.id === 7104) {
    const [text, choices] = bankFor(a)[a.pattern[a.step]]
    return { text, choices }
  }
  if (a.id === 7103) {
    const n = a.pattern[a.step]
    return {
      text: '“' + dog[n % 3] + (n < 3 ? ', please.”' : '!”') + '   ·   Only follow orders with “please”.',
      choices: dog,
    }
  }
  if (a.id === 7102) return { text: 'Swap left and right. Keep up and down the same.', choices: mime }
  return { text: 'Play the guitar notes back in order.', choices: strings }
}
export function newStreetAct(id: number, now: number, pick: (n: number) => number, hard: boolean): StreetAct {
  const memory = id === 7101 || id === 7102
  const count = memory ? 4 + Number(hard) : id === 7103 ? 4 : 3
  const pattern: number[] = []
  const available = [0, 1, 2, 3, 4, 5]
  for (let i = 0; i < count; i++) {
    if (!memory) pattern.push(available.splice(pick(available.length), 1)[0])
    else {
      const options = available.slice(0, id === 7101 ? 3 : 4).filter((x) => x !== pattern.at(-1))
      pattern.push(options[pick(options.length)])
    }
  }
  // At least one cheeky command and one polite command on every dog run.
  return {
    id,
    step: 0,
    misses: 0,
    start: now + 370,
    until: now + (hard ? 25000 : 32000),
    round: Math.floor(now),
    repeat: 0,
    pattern,
  }
}
