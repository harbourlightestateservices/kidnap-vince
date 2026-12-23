import type { World } from './sim.ts'

// Each regular has three possible versions of the same predicament.
// The short scene code is enough to preserve the conversation in a save.
export const stories = [
  {
    title: 'The neighbourhood watch',
    shop: 2,
    icon: '◉',
    hook: 'I filmed the proposal. From my doorbell. Through the hedge.',
    ask: 'Tell the camera shop which clip to save before the hard drive loops.',
    question: 'Which clip goes in the wedding video?',
    clues: [
      'The one with the runaway sprinkler.',
      'The one where Vince drops the ring.',
      'The one with the kissing raccoons.',
    ],
    choices: ['The sprinkler', 'The ring drop', 'The raccoons'],
    thanks: 'I edited myself out. Mostly. You’re good people.',
    miss: 'They played the wrong clip at the shower. I owe a raccoon an apology.',
    shift: ['Watching the front steps', 'Checking the streetlights', 'Waiting for the last bus'],
  },
  {
    title: 'Midnight special',
    shop: 5,
    icon: '✦',
    hook: 'The bride wants my famous midnight fries. First I’ve heard of them.',
    ask: 'Get the grocery to hold the secret topping for me.',
    question: 'What goes on Ronnie’s fries?',
    clues: [
      'We’re going heavy on the dill.',
      'The groom asked for maple syrup.',
      'There’s only one answer. Cheese curds.',
    ],
    choices: ['Dill', 'Maple syrup', 'Cheese curds'],
    thanks: 'You saved my kitchen. A gull left a five-star review.',
    miss: 'Somebody ordered a whole wedding’s worth of the wrong topping.',
    shift: ['Prepping for dinner', 'On a kitchen break', 'Counting the tips'],
  },
  {
    title: 'The emergency bouquet',
    shop: 3,
    icon: '✿',
    hook: 'The flower girl traded the bouquet for a frog. She got a good deal.',
    ask: 'Order the right replacement before anyone notices.',
    question: 'Which flowers match the photo?',
    clues: [
      'The flowers looked like tiny suns.',
      'They were red, romantic and very prickly.',
      'They smelled like lavender because they were lavender.',
    ],
    choices: ['Sunflowers', 'Roses', 'Lavender'],
    thanks: 'The flowers arrived. The frog is an honorary bridesmaid.',
    miss: 'Wrong flowers. We’re working them into the centrepieces.',
    shift: ['Checking table numbers', 'Fixing the seating plan', 'Hunting for a taxi'],
  },
  {
    title: 'Christening the dinghy',
    shop: 1,
    icon: '≋',
    hook: 'I’m naming my boat after the happy couple. Both names won’t fit.',
    ask: 'Pick up the right bottle for the toast. Nobody’s breaking it on a rubber boat.',
    question: 'What did Skip put aside?',
    clues: [
      'Something with a cork that flies.',
      'Apple, no booze. I’m the skipper.',
      'Ginger. It helps with the waves.',
    ],
    choices: ['Sparkling wine', 'Apple juice', 'Ginger ale'],
    thanks: 'The launch went perfectly. We even remembered the plug.',
    miss: 'That wasn’t my order. We toasted with tap water.',
    shift: ['Checking the tide', 'Back from the marina', 'Heading off watch'],
  },
  {
    title: 'A mint condition wedding',
    shop: 4,
    icon: '♦',
    hook: 'I made trading cards of the wedding party. Brody thinks he’s a rare foil.',
    ask: 'The chocolatier is hiding the chase card in one box. Tell them which one.',
    question: 'Which box gets the foil card?',
    clues: [
      'The box with the gold seal.',
      'Pick the one tied with a blue bow.',
      'The one shaped like a heart.',
    ],
    choices: ['Gold seal', 'Blue bow', 'Heart box'],
    thanks: 'The card was a hit. Brody has already tried to buy it back.',
    miss: 'The wrong box went to the grandparents. They’re taking bids.',
    shift: ['Sorting doubles', 'Trading cards', 'Packing the collection'],
  },
  {
    title: 'Lost in translation',
    shop: 2,
    icon: '✧',
    hook: 'I got invited to a wedding because I asked a stranger for directions.',
    ask: 'Help me print the right photo as a gift.',
    question: 'Which photo did Dee want framed?',
    clues: [
      'They were on the ferry leaving the harbour.',
      'He was down on one knee under the clock.',
      'They were laughing in a yellow cab.',
    ],
    choices: ['The ferry', 'The clock tower', 'The taxi'],
    thanks: 'They loved the picture. I’m invited to Christmas now.',
    miss: 'Wrong photo. I gave them a nice frame.',
    shift: ['Looking for the harbour', 'Chasing the sunset', 'Finding the hotel'],
  },
  {
    title: 'The best man’s feet',
    shop: 0,
    icon: '✚',
    hook: 'I walked the aisle forty times today and nobody even married me.',
    ask: 'Ask the pharmacist for my emergency kit.',
    question: 'What is Gus short of?',
    clues: [
      'Something for the blister on my heel.',
      'I lost my voice shouting “other left.”',
      'Anything that keeps the DJ out of my ears.',
    ],
    choices: ['Plasters', 'Throat sweets', 'Earplugs'],
    thanks: 'I can do another three weddings now. Maybe two.',
    miss: 'That wasn’t it. I’m requesting a seated position.',
    shift: ['Rehearsing his cue', 'Off duty', 'Waiting for the band to leave'],
  },
  {
    title: 'The disappearing dessert',
    shop: 4,
    icon: '♣',
    hook: 'I made the dessert table disappear. The second half is proving difficult.',
    ask: 'Tell the chocolate shop the password so they’ll release the backup cake.',
    question: 'What’s the password?',
    clues: [
      'It rhymes with habit. Long ears.',
      'It flies out of a sleeve at weddings.',
      'It’s what the rabbit comes out of.',
    ],
    choices: ['Rabbit', 'Dove', 'Top hat'],
    thanks: 'The cake is back. I’ll reveal how in my paid workshop.',
    miss: 'I’m locked out of the cake cupboard. Again.',
    shift: ['Practising sleight of hand', 'Looking for an audience', 'Counting the doves'],
  },
] as const
export const chapter = (w: World) =>
  Math.min(2, Math.floor((3 * (w.city?.done.length ?? 0)) / (w.city?.target || 6)))
export const regular = (w: World, id: number) => Math.abs(id * 31 + (w.voiceSeed ?? 0)) % stories.length
export const storyCode = (w: World, id: number) =>
  regular(w, id) * 3 + (Math.abs(Math.imul(id + 17, 1103515245) ^ Math.imul(w.voiceSeed ?? 0, 668265263)) % 3)
export const sceneAnswer = (code: number) => code % 3
export const sceneFor = (code: number) => stories[Math.floor(code / 3)]
export type Routine = 'walk' | 'check' | 'look' | 'photo' | 'wave' | 'cheer' | 'phone' | 'flinch'
const poses: readonly (readonly Routine[])[] = [
  ['look', 'phone', 'check'],
  ['check', 'phone', 'cheer'],
  ['phone', 'check', 'wave'],
  ['look', 'wave', 'phone'],
  ['check', 'cheer', 'look'],
  ['photo', 'photo', 'check'],
  ['check', 'wave', 'phone'],
  ['wave', 'cheer', 'check'],
]
export const walkPaces = [0.83, 1.19, 1.55, 1.28, 1.15, 0.97, 1.49, 1.39]
// The endpoints are fixed per street. Pauses in the schedule are part of
// the clock, so walking off camera and returning never resets a character.
export function routine(w: World, id: number, now: number) {
  const n = regular(w, id),
    pace = walkPaces[n]
  const run = 11 / pace + 0.55,
    stop = 2 + (Math.abs(id) % 5) * 0.86,
    half = run + stop
  const seconds = now / 1000 + Math.abs(id) * 4.3
  // Use the same rounded lap for direction and elapsed time. At an exact
  // turn, floating-point remainder can still be on the previous lap.
  const lap = Math.floor(seconds / half)
  const forward = lap % 2 === 0
  const t = Math.max(0, seconds - lap * half),
    a = Math.min(run, t)
  const metres =
    a < 0.55 ? (pace * a * a) / 1.1 : a > run - 0.55 ? 11 - (pace * (run - a) ** 2) / 1.1 : pace * (a - 0.275)
  const offset = (forward ? 1 : -1) * (metres - 5.5)
  const action: Routine = t < run ? 'walk' : poses[n][chapter(w)]
  return { offset, action, forward }
}
