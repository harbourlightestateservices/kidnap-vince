export const names = ['Brandon', 'Dominic', 'Brody', 'Cameron', 'Grant', 'Vince']
export const colors = ['#65c9b8', '#87b4ff', '#ff806b', '#c69af4', '#ffb565', '#ffda56']
export const marks = ['⚓', '★', '♠', '◆', '▲', '♛']
export const rides = [
  'Cargo van',
  'Pickup',
  'Mopeds',
  'Sedan',
  'City bus',
  'Stretch limo',
  'Golf cart',
  'Tandem bikes',
  'Pedal pub',
  'Ice-cream truck',
]
export const rideTasks = [
  'Balance the gifts',
  'Catch the bouncing cooler',
  'Mirror the turn signals',
  'Pass the road-trip playlist',
  'Signal the next stop',
  'Keep the cups steady',
  'Catch the loose golf balls',
  'Pedal together',
  'Clink cups together',
  'Play the ice-cream jingle',
]
export const costumes = [
  'Hawaiian shirts',
  'Tuxes',
  'Bathrobes',
  'Tracksuits',
  'Hockey outfits',
  'Referees',
  'Bananas',
  'Mascots',
  'Sunglasses & beachwear',
  'Winter suits',
]
export const costumeIcons = ['🌺', '🤵', '🛁', '🏃', '🏒', '🏁', '🍌', '🐻', '🕶️', '🧣']
const gags = [
  ['Banana', '🍌', 'The banana takes a bow.'],
  ['Rubber chicken', '🐔', 'SQUEAK! A gull answers.'],
  ['Sunglasses', '🕶️', 'Somebody dimmed the harbour.'],
  ['Inflatable flamingo', '🦩', 'The flamingo requests a plus-one.'],
  ['Confetti popper', '🎉', 'A tiny blizzard of receipts.'],
  ['Party horn', '📯', 'HONK! The ferry honks back.'],
  ['Kazoo', '🎶', 'A one-note wedding march.'],
  ['Bubble wand', '🫧', 'Vince gets a bubble halo.'],
  ['Disco ball', '🪩', 'The pier becomes a dance floor.'],
  ['Karaoke mic', '🎤', 'An encore nobody asked for.'],
  ['Pool noodle', '〰️', 'One very wobbly salute.'],
  ['Foam finger', '☝️', 'It points at the wrong groom.'],
  ['Cardboard trophy', '🏆', 'First place in enthusiasm!'],
  ['Whoopee cushion', '💨', 'The bench denies everything.'],
  ['Squeaky duck', '🦆', 'A duck joins the harmony.'],
  ['Megaphone', '📣', 'Tiny voice. Giant echo.'],
  ['Binoculars', '🔭', 'The groom appears twice.'],
  ['Light-up goggles', '🥽', 'Broad daylight. Neon eyebrows.'],
  ['Gift bag', '🛍️', 'A whole lot of tissue paper.'],
  ['Gift bow', '🎀', 'The van is now a gift.'],
  ['Fake moustache', '🥸', 'Six suspicious upper lips.'],
  ['Selfie stick', '🤳', 'The lighthouse photobombs.'],
  ['Party banner', '🎊', 'One letter upside down.'],
  ['Wind-up toy', '🤖', 'Click, click, tiny backflip.'],
  ['Beach ball', '🏐', 'A perfect bounce off a cap.'],
  ['Pizza box', '🍕', 'A slice goes airborne.'],
  ['Inflatable guitar', '🎸', 'An extremely quiet solo.'],
  ['Vince cutout', '🧍', 'Vince meets his understudy.'],
  ['Smoke grenade', '☁️', 'Smoke screen deployed.'],
  ['Spare Hawaiian shirt', '👕', 'Somehow still the wrong size.'],
  ['Beer', '🍺', '−4 group Sus • slower buildup • two waters to clear.'],
  ['Mushroom', '🍄', 'Take three for a Hero Trip and reset Group Sus.'],
  ['Cold water', '💧', 'Clear Brain Freeze • two per beer, six per mushroom.'],
  ['Mint gum', '🌿', 'Fresh breath • blend in.'],
  ['Energy bar', '🍫', 'Pocket fuel • extra pace.'],
  ['Sober pill', '💊', 'Instantly clears beer and mushrooms.'],
]
export const props = gags.map((a) => a[0]),
  propIcons = gags.map((a) => a[1]),
  propGags = gags.map((a) => a[2])
export const scenes = [
  'Harbour boardwalk',
  'Downtown corner',
  'Park gazebo',
  'Campground picnic',
  'Outdoor rink plaza',
]
export const seasons = ['Summer', 'Fall', 'Winter', 'Spring']
export const powers = ['Water', 'Hand warmers', 'Rotisserie chicken']
export const powerText = ['Clear Brain Freeze', 'Slow SWAT detection', 'Escape one SWAT capture']
export const treats = ['Blueberry swirl', 'Orange soda', 'Toutons']
export const snackText = [
  'Brain Freeze changes your next rhythm',
  'A fizzy cheer adds 2 Sus',
  'A crumb avalanche adds 1 Sus',
]
export const events = ['Axe throwing', 'Laser tag', 'Fishing', 'Go-karts', 'Mechanical bull',
 'Poker tournament','Pottery class','Arcade brawl','Mini Golf Quest','Skydiving','Bumper karts']
export const rules: Record<string, string> = {
  'Axe throwing': 'Throw nine axes. Allow for drop and lead the moving target.',
  'Laser tag': 'Tag the other players. Keep your blaster cool and use cover.',
  Fishing: 'Choose a lure, cast into ripples and reel in bursts. Most weight wins.',
  'Go-karts': 'Wait for green. Race three laps through the gates and use the boost pads.',
  'Mechanical bull': 'Counter the tilt and match the arrows. Grip to steady yourself.',
  'Poker tournament':'Check, call, raise or fold. Finish with the biggest chip stack.',
  'Pottery class':'Spin, shape and decorate as many ridiculous pots as possible.',
  'Arcade brawl':'Fight on the floating docks. Knock everyone overboard to win.',
  'Mini Golf Quest':'Aim, set power and putt. Fewest strokes across nine holes wins.',
  Skydiving:'Dodge obstacles in freefall. Last one flying opens their chute.',
  'Bumper karts':'Hit a rival with your nose. Take three hits and you’re out.',
}
export const matchBeats = [3, 15, 16, 18, 14],
  finishLine = 18
export const wear = [
  'Blonde wig|head',
  'Flamingo floatie|waist',
  'Glasses|face',
  'Oversized cowboy hat|head',
  'Foam finger|hands',
  'Feather boa|neck',
  'Drinking straw|face',
  'Tiara|head',
  'Squeaky buckle|waist',
  'DEFINITELY NOT WITH THESE GUYS sash|back',
  'Plush lobster|back',
  'Glitter bow tie|neck',
  'Oversized earmuffs|head',
  'Toy medal|neck',
  'Light-up suspenders|back',
  'Snorkel mask|face',
  'Backpack ukulele|back',
  'Wristwatch|hands',
  'Inflatable inner tube|waist',
  'Flower lei|neck',
  'Feather cuffs|hands',
  'Squeaky slippers|feet',
  'Giant clip-on earrings|head',
  'Heart glasses|face',
  'Disco visor|head',
  'Ribbon sash|back',
  'Tiny top hat|head',
  'Polka-dot tie|neck',
  'Cape|back',
  'Swim goggles|face',
  'Mittens|hands',
  'Clip-on sideburns|face',
  'Party crown|head',
  'Pom-pom belt|waist',
  'Fake handlebar moustache|face',
  'Foam championship belt|waist',
  'Rubber duck shoulder clip|back',
  'Referee whistle|neck',
  'Bunny ears|head',
  'Oversized cardboard bow|hands',
].map((s, i) => {
  const [name, slot] = s.split('|')
  return {
    id: 'wear-' + i,
    name,
    slot,
    rating: [
      2, 3, 2, 3, 3, 2, 1, 1, 2, 3, 2, 1, 2, 1, 3, 3, 2, 1, 3, 2, 2, 2, 1, 2, 3, 1, 1, 2, 3, 1, 2, 2, 3, 1, 3,
      3, 1, 3, 2, 3,
    ][i],
  }
})
export const cfg = {
  vote: 60000,
  draft: 5000,
  susMax: 100,
  cap: 8,
  window: 525,
  minWindow: 350,
  recover: 680,
  latency: 180,
  lead: 1400,
  axeLead: 5730,
  between: 630,
  precision: 190,
  results: 4800,
  intro: 4500,
  reveal: 21500,
  caught: 2800,
  wedding: 8400,
  snack: 10500,
  grace: 500,
  cooldown: 30000,
  npc: [0.66, 0.82, 0.94],
  roomIdle: 15 * 60000,
}
export type Phase =
  | 'PAINTBALL'
  | 'WORLD'
  | 'LOBBY'
  | 'VOTE'
  | 'REVEAL'
  | 'INTRO'
  | 'EVENT'
  | 'RESULTS'
  | 'DRAFT'
  | 'TRAVEL'
  | 'SNACK'
  | 'ENCOUNTER'
  | 'CAUGHT'
  | 'HOME'
  | 'BEDROOM'
  | 'MORNING'
  | 'WEDDING'
  | 'RECAP'
  | 'BONUS'
export interface Player {
  pose?: number
  patch?: string
  cash?: number
  savings?: number
  bag?: number[]
  silent?:boolean
  slippers?:boolean
  safetyPass?: boolean
  lastPay?: number
  style?: string
  kitUsed?: boolean
  outfitUsed?: boolean
  concealment?: number
  id: string
  nick: string
  online: boolean
  away?: boolean
  ready: boolean
  sentHome?: boolean
  caught: string
  passed: boolean
  gear: number[]
  score: number
  total: number
  secondary: number
  strikes: number
  out: boolean
  power: number
  used: boolean
  status: string
  last: string
  hits: number
  history: number[]
  turn: number
  noise: number
  hook: boolean
  lane: number
  finish: number
  tagged: number
  stirred: boolean
  panel: number
}
export type Cue = {
  id: number
  key: number
  at: number
  span: number
  label: string
  choices: string[]
  number: number
  count: number
  extra: number
}
export type GameInput = { type: string; epoch?: number; id?: number; at?: number; value?: any }
export type RoomState = {
  cheer?: import('./gallery.ts').Cheer
  runId?: string
  tallies?: import('./journal.ts').Scorebook
  rules?: import('./rules.ts').HouseRules
  night?: 3 | 6 | 11
  paintSize?: number
  paint?: import('./paint.ts').Match
  paintWon?: boolean
  paintResult?: {score:number[],won:boolean,best:number,outs:number}
  kit?: number
  reveal?: { round: number; picks: Record<string, number>; winner: number; until: number }
  draftPicks?: Record<string, number>
  draftTimeouts?: string[]
  world?: import('./sim.ts').World
  lesson?:{page:number;instance:number}
  practicing?: boolean
  resume?:{events:number;total:number;time:number;character:string;locked?:boolean[]}
  solo: boolean
  listed: boolean
  roomLocked?: boolean
  phase: Phase
  epoch: number
  start: number
  end: number
  host: string
  players: Player[]
  quick: boolean
  full: boolean
  skill: number
  sus: number
  logs: string[]
  ride: number
  outfit: number
  props: number[]
  scene: number
  season: number
  setup: boolean
  pool: number[]
  round: number
  locked: string[]
  event: number
  order: string[]
  hand: number[]
  turn: string
  cue: Cue | null
  gag: string[]
  snack: number
  group: boolean
  awards: string[]
  skip: string[]
  fast: string[]
  fastMode: boolean
  call: string
  interrupts: number
  lastPhase: string
  pick: number
  bonus: string
  roll: number
  first: string
  votesDone: boolean
}
export const eventName = (s: RoomState) => (s.full ? events[s.event] : 'Mechanical bull')
export const rounds = (s: RoomState) => s.night ?? (s.full ? 5 : 1)
export const standout = (gear: number[]) =>
  Math.min(
    cfg.cap,
    gear.reduce((x, i) => x + wear[i].rating, 0),
  )
export const active = (p: Player) => !p.caught && !p.passed
export const timeWindow = (s: RoomState, p: Player) =>
  Math.max(
    cfg.minWindow,
    (s.cue?.span || cfg.window) - (s.phase === 'ENCOUNTER' ? standout(p.gear) * 13 : 0),
  ) + (p.last === 'Warmed up' ? 300 : 0)
export const hostOptions = ['Easy', 'Normal', 'Hard']
export const fullAvailable = true
function entries(
  items: string[],
  kind: string,
  phase: string,
  labels: string[],
  feedback: string[],
  weight: (i: number) => number = () => 0,
) {
  return items.map((name, i) => ({
    id: kind + '-' + i,
    name,
    asset: 'procedural/' + kind + '/' + i,
    phase,
    description: labels[i] || name,
    feedback: feedback[i] || name,
    modifier: weight(i),
    incompatible: [] as string[],
  }))
}
export const catalog = {
  ride: entries(rides, 'ride', 'TRAVEL', rideTasks, rideTasks),
  costume: entries(costumes, 'costume', 'REVEAL', costumes, costumeIcons),
  prop: entries(props, 'prop', 'REVEAL', props, propGags, (i) =>
    [1, 5, 9, 13, 15, 17, 25].includes(i) ? 2 : 0,
  ),
  wear: entries(
    wear.map((w) => w.name),
    'wear',
    'DRAFT',
    wear.map((w) => w.slot),
    wear.map((w) => 'Standout +' + w.rating),
    (i) => wear[i].rating,
  ),
}
export const padIcons = ['🌊', '🐟', '☁️']
export const targetOf = (s: RoomState, p: Player, c: Cue) => {
  const a = s.players.filter(active)
  return a[(a.indexOf(p) + 1 + (c.extra % Math.max(1, a.length - 1))) % a.length]?.id || ''
}

export const centre = (s: RoomState, p?: Player) =>
  (s.cue?.at ?? 0) +
  (p?.status && (s.phase === 'TRAVEL' || s.phase === 'HOME') ? ((s.cue?.number ?? 0) % 2 ? 245 : -176) : 0)

export function morningSubject(s: RoomState, me: string) {
  return (s.players.find((p) => p.passed && p.id === me) || s.players.find((p) => p.passed))?.id
}
export function beatHint(s: RoomState, p: Player | undefined, delta: number) {
  const span = p ? timeWindow(s, p) : (s.cue?.span ?? 0)
  return delta > span ? (delta / 1000).toFixed(1) + 's' : delta < -span ? '…' : 'NOW'
}
