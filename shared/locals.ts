import { regular, sceneFor, storyCode, walkPaces as dailyPaces } from './stories.ts'
import { place, places, shops } from './city.ts'
import type { World } from './sim.ts'
import type { Crossing } from './incident.ts'
import { intox } from './buzz.ts'
import { visibility } from './loadout.ts'
import type { RoomState } from './data.ts'
import { acts, artist, metLocal } from './streetActs.ts'
import { shelter } from './weather.ts'
export const locals = [
  {
    style: 6,
    name: 'Aunt June',
    role: 'Neighbourhood watch',
    risk: 0.57,
    low: 9,
    extra: 14,
    line: 'I know your mother, you know.',
  },
  {
    style: 0,
    name: 'Ronnie',
    role: 'Night-shift chef',
    risk: 0.18,
    low: 5,
    extra: 13,
    line: 'Fries are hot. Don’t tell the gulls.',
  },
  {
    style: 3,
    name: 'Priya',
    role: 'Wedding planner',
    risk: 0.41,
    low: 14,
    extra: 16,
    line: 'I have four weddings and one groom missing!',
  },
  {
    style: 2,
    name: 'Skip',
    role: 'Deckhand',
    risk: 0.23,
    low: 6,
    extra: 14,
    line: 'Catch anything bigger than a boot?',
  },
  {
    style: 4,
    name: 'Max',
    role: 'Card collector',
    risk: 0.35,
    low: 12,
    extra: 20,
    line: 'Got any first editions in that bag?',
  },
  {
    style: 1,
    name: 'Dee',
    role: 'Tourist',
    risk: 0.14,
    low: 7,
    extra: 10,
    line: 'Do all the streets here go uphill?',
  },
  {
    style: 5,
    name: 'Gus',
    role: 'Off-duty usher',
    risk: 0.48,
    low: 16,
    extra: 13,
    line: 'Did I see you at the rehearsal?',
  },
  {
    style: 7,
    name: 'Kit',
    role: 'Street magician',
    risk: 0.49,
    low: 11,
    extra: 19,
    line: 'Pick a card. Any card. Hands off the wallet.',
  },
  ...acts,
] as const

export const profession = (w: World, id: number) =>
  artist(id)?.id ?? regular(w,id)
export const citizen = (w: World, a: Pick<Crossing, 'id'>) => locals[profession(w, a.id)]
// Keep the same faces and habits after leaving a block and coming back.
export const walkPaces = [...dailyPaces, ...acts.map(() => 1)]
export const onEdge = [
  'That is the third siren in ten minutes. What did you do?',
  'Kitchen’s open. Keep your heads down.',
  'Please tell me you took out wedding insurance.',
  'Lots of blue lights out in the harbour.',
  'You’re about to be on a wanted poster. Sign my copy?',
  'Those helicopters aren’t part of the tour, are they?',
  'I know a back exit. Straighten that collar first.',
  'Need help disappearing? That’s my specialty.',
]
export const unsteady = [
  'You are in no fit state to be anyone’s alibi.',
  'Sit down. The fries are holding still. You’re not.',
  'Congratulations, you’re leaning harder than the cake.',
  'Sea legs? We’re still on dry land.',
  'I can assure you there is only one of me.',
  'I thought the pier was moving too.',
  'I’ve seen steadier walks down the aisle.',
  'I count five fingers. How many have you got?',
]
export const repeat = [
  'You behave yourself tonight.',
  'The gulls got the last fries.',
  'Somebody just moved the reception again.',
  'See you at the end of the wharf.',
  'Already traded with your crew.',
  'I got the picture. Thanks again.',
  'I’m off the clock now.',
  'A magician never repeats a trick.',
]

// Keep one bounded memory per character, even on a different block.
// Suspicion persists until an apology or the full sum is returned.
export type Memory = { last: 'dance' | 'help' | 'caught' | 'lift' | 'amends' | 'support' | 'performed' | 'missed'; owed?: number }
export function memory(w: World, i: number, id: number) {
  return w.city?.memories?.[i]?.[profession(w, id)]
}
export const wary = (m?: Memory) => m?.last === 'caught' || m?.last === 'lift'
const missing = [
  'I checked the doorbell footage. You and I need a little chat.',
  'I turned my back to salt the fries. My tip jar walked out.',
  'I’ve put you on a separate table. Right beside security.',
  'I’ve tied my wallet to a buoy this time.',
  'My wallet has a mint condition picture of you on it. A warning.',
  'You’re in the background of the last photo of my wallet.',
  'Lovely to see you. Both hands where I can see them, please.',
  'The disappearing wallet is MY trick. We should talk royalties.',
]
const encore = [
  'I sent your dance to your mother. She sent back a thumbs-up.',
  'You started a dance craze. My cooks are doing it with hot pans.',
  'I pencilled you in for the first dance. Vince is taking it well.',
  'We tried your move on the ferry. Three passengers got seasick.',
  'That dance is going on your rookie card.',
  'I tried your move on the tour bus. We missed our stop.',
  'They’re asking if you can do that shuffle down the aisle.',
  'I know how you did it. False knees, right?',
]
const stormTalk = [
  [
    'Lost my husband in this fog. He keeps texting to ask where the car is.',
    'The foghorn’s been going all morning. Thought it was my oven timer.',
    'If the groom gets lost in this fog, I’ve got a spare.',
    'Can’t see the end of the pier. I’m taking everybody’s word for it.',
  ],
  [
    'You see a pink hat heading inland, tell it to come home.',
    'There goes the specials board. Fish and chips in three more districts.',
    'The seating chart just took flight. Sit anywhere.',
    'Wind’s picking up. A little more and I’ll be home by lunch.',
  ],
  [
    'I left a casserole on the step. It’s a skating rink now.',
    'Hot soup’s going half price. Bring your own mittens.',
    'A winter wedding, she said. Just a dusting, she said.',
    'My beard’s frozen to my scarf. I’ll nod if I know you.',
  ],
  [
    'Get in under here. I told your mother I’d keep you dry.',
    'It’s raining sideways. I’ve moved the soup indoors.',
    'The bride wants rain for good luck. We’re very lucky.',
    'Rain on the water still counts. We’re soaked both ways.',
  ],
]
const afterShopping = [
  'I asked for something for my nerves. They gave me a receipt for the wedding.',
  'Non-alcoholic bubbles. I’ve got to drive my dad home after his speech.',
  'I only went in for tape. Now I’m in charge of the sound system.',
  'One dozen roses. Thirteen if you count the one in my hair.',
  'Emergency chocolate. This is my third emergency today.',
  'They put the wedding cake on a points card. Nine more and we get a free one.',
]
const afterFavour = [
  'If anyone asks, we were playing bingo. You won a ham.',
  'How was the pizza? My last customer ate the little plastic table.',
  'I saw your flowers in the wedding photos. Better dressed than the groom.',
  'Hear that on the radio? Someone’s just reported a missing accordion. Again.',
  'You didn’t get the rare one, did you? I forgot to take that out.',
  'Your photo’s on the hotel wall. I told them you were famous back home.',
  'I’ve straightened forty collars tonight. Yours was the only one with a price tag.',
  'Good to see you. If you find a coin in your shoe, that one’s mine.',
]
export function conversation(s: RoomState, i: number, a: Crossing) {
  const w = s.world!,
    n = profession(w, a.id)
  const past = memory(w, i, a.id)
  const guest = artist(a.id)
  if (guest) {
    if (past?.last === 'support') return [
      'That soup you bought me was brilliant. The meter wants the recipe.',
      'I bought the string. Still working on the chord.',
      '… ! … !!',
      'Biscuit remembers you. He’s checked both your pockets for cheese.',
      'Got the top bunk. That goat snores like a foghorn.',
    ][n - 8]
    if (past?.last === 'performed') return [
      'Our ratings doubled! Two parking meters and a taxi.',
      'We’ve been booked for a golden anniversary. Next Tuesday. Bring spoons.',
      'You found the invisible door. Someone’s changed the lock.',
      'Biscuit taught three other dogs to shake. It’s a union now.',
      'The goat demands a rematch. He’s brought a calculator.',
    ][n - 8]
    if (past?.last === 'missed') return guest.lost
  }
  if (wary(past)) return missing[n]
  if (past?.last === 'amends') return 'We’re square. I’ll keep that bit out of the wedding speech.'
  if (past?.last === 'dance') return encore[n]
  const connection=w.city?.contacts?.[i]?.[n]
  if(connection){
    const story=sceneFor(n*3)
    if (story) return connection===1 ? story.thanks : story.miss
  }
  if (past?.last === 'help') return afterFavour[n]
  if (w.city && metLocal(w.city, i, a.id)) return repeat[n] ?? 'Thanks for stopping by. Enjoy the night!'
  if (guest) return guest.line
  if (intox(w.people[i]) >= 0.55) return unsteady[n]
  if (s.sus >= 62 || visibility(s, i) >= 8) return onEdge[n]
  if (a.order !== undefined && a.bag) return afterShopping[shops.indexOf(a.order) % 6] ?? locals[n].line
  const time = w.city?.clock
  if (time && shelter(time, a.id) && n < 4) return stormTalk[time.season][n]
  return locals[n].line
}

const favours = [
  ['Ask for an alibi', 'June will vouch for a sober crew member. −5 Group Sus.', 0, '✓'],
  ['Grab a late slice', 'Pizza goes in your pack. Share with nearby friends.', 5, '✦'],
  ['Spare bouquet', 'A spare from the ceremony. Counts as flowers.', 12, '✿'],
  ['Borrow the radio', 'Reveal real emergency calls to the crew for 35s.', 0, '≋'],
  ['Grab a mystery pack', 'One random pocket item. Could be water or a rare find.', 6, '?'],
  ['Pose for a photo', 'Get paid $11. The photo adds 1 visibility.', 0, '◉'],
  ['Get a touch-up', 'Straighten your outfit. Lose 1 visibility.', 7, '★'],
  ['Find the coin', 'Pick a hand. Win $8 if the coin is there.', 3, '♦'],
] as const
export function localOffer(s: RoomState, i: number, target: Crossing) {
  const w = s.world!,
    p = w.people[i],
    me = s.players[i],
    id = profession(w, target.id)
  const guest = artist(target.id)
  if (guest) return { id, title: guest.story, detail: guest.detail, price: 0, icon: guest.icon, why: '' }
  const [title, detail, price, icon] = favours[id]
  let why = ''
  if (wary(memory(w, i, target.id))) why = 'Make amends'
  else if ((me.cash ?? 0) < price) why = 'Need $' + price
  else if (id === 0) why = intox(p) > 0 ? 'Sober up' : s.sus === 0 ? 'All clear' : ''
  else if (id === 1 || id === 4) why = (me.bag?.length ?? 0) >= 4 ? 'Bag full' : ''
  else if (id === 2) why = !p.phone ? 'No partner' : p.gift ? 'Gift packed' : ''
  else if (id === 6) why = !visibility(s, i) ? 'All clear' : p.buzz?.heroUntil ? 'Wait for trip' : ''
  return { id, title, detail, price, icon, why }
}

/** A street request has a real shop on the map. Choose the closest suitable
 * counter outside the immediate block. Keep the origin clear of job kiosks. */
export function storyFor(w:World,person:Crossing){
  if(!w.city||artist(person.id))return
  const code=storyCode(w,person.id), story=sceneFor(code)
  const distance=(id:number)=>Math.hypot(place(id).x-person.x,place(id).z-person.z)
  const destinations=shops.filter((_,i)=>i%6===story.shop)
  const order=(a:number,b:number)=>distance(a)-distance(b)
  const sorted=destinations.sort(order)
  const to=sorted.find(k=>distance(k)>72)??sorted[0]
  const origin=places.filter(q=>q.kind==='event'||q.kind==='break').map(q=>q.id).sort(order)[0]
  return {story,code,to,origin,offer:{from:origin,to,kind:6,code,source:person.id}}
}
