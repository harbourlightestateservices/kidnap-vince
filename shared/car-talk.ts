import type { World } from './sim.ts'

// The order is stable. The city's memory stores one bit per conversation.
export const drives = [
  {
    id: 'limo',
    a: 1,
    x: 'Did anyone actually book the limo?',
    b: 4,
    y: 'I did. For next Saturday.',
    delay: 2680,
  },
  {
    id: 'toast',
    a: 0,
    x: 'Can I still give a toast?',
    b: 5,
    y: 'We talked about this. No slides.',
    delay: 2120,
  },
  {
    id: 'karts',
    a: 2,
    x: 'I’m keeping the helmet.',
    b: 1,
    y: 'You’re wearing it in the photos.',
    delay: 2120,
  },
  { id: 'axes', a: 0, x: 'That last one was a trick shot.', b: 2, y: 'You missed the wall.', delay: 2210 },
  {
    id: 'fish',
    a: 2,
    x: 'Who put a fish in my jacket?',
    b: 0,
    y: 'Keep him. He’s your plus one.',
    delay: 2750,
  },
  { id: 'bull', a: 4, x: 'How’s the hip, cowboy?', b: 5, y: 'Ask me when I can stand up.', delay: 2380 },
  { id: 'brawl', a: 4, x: 'One more round?', b: 1, y: 'The machine owes me a quarter.', delay: 2120 },
  {
    id: 'putt',
    a: 1,
    x: 'You know we’re counting every stroke?',
    b: 5,
    y: 'I know. I ran out of pencil.',
    delay: 2510,
  },
  {
    id: 'dive',
    a: 5,
    x: 'I think I lost a shoe up there.',
    b: 2,
    y: 'It’s on the roof of the diner.',
    delay: 2080,
  },
  { id: 'ding', a: 2, x: 'Hear that rattle?', b: 1, y: 'Please tell me those are your keys.', delay: 2120 },
  { id: 'rings', a: 1, x: 'Who’s got the rings?', b: 0, y: 'I thought you said wings.', delay: 2070 },
  { id: 'escape', a: 5, x: 'Everybody still breathing?', b: 4, y: 'Ask me again in a minute.', delay: 2120 },
] as const
export type RideChat = (typeof drives)[number]

const after: Partial<Record<number, RideChat['id']>> = {
  0: 'karts',
  4: 'axes',
  6: 'fish',
  8: 'bull',
  12: 'brawl',
  13: 'putt',
  14: 'dive',
}
export const chatBit = (q: RideChat) => 1 << drives.indexOf(q)

// Predict the next pair while boarding. The server still checks the actual
// occupants, calls and interruptions at the moment a line is spoken.
export function pendingChat(w: World, escaped = false): RideChat | undefined {
  const c = w.city
  if (!c || w.step !== 'road') return
  const completed = c.done.length
  let topic: RideChat['id'] | undefined
  if (escaped) topic = 'escape'
  else if (completed >= c.target) topic = 'rings'
  else if (completed) topic = after[c.done[completed - 1]]
  else topic = (w.voiceSeed ?? w.pattern) % 2 ? 'toast' : 'limo'
  return drives.find((q) => q.id === topic && !((c.roadTalk ?? 0) & chatBit(q)))
}
