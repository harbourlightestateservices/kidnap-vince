import { regular, sceneFor, storyCode, walkPaces as dailyPaces } from './stories.ts'
import { place, places, shops } from './city.ts'
import type { World } from './sim.ts'
import type { Crossing } from './incident.ts'
import { intox } from './buzz.ts'
import { visibility } from './loadout.ts'
import type { RoomState } from './data.ts'
import { acts, artist, metLocal } from './streetActs.ts'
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
export function conversation(s: RoomState, i: number, a: Crossing) {
  const w = s.world!,
    n = profession(w, a.id)
  const connection=w.city?.contacts?.[i]?.[n]
  if(connection){
    const story=sceneFor(n*3)
    if (story) return connection===1 ? story.thanks : story.miss
  }
  if (w.city && metLocal(w.city, i, a.id)) return repeat[n] ?? 'Thanks for stopping by. Enjoy the night!'
  const guest = artist(a.id)
  if (guest) return guest.line
  if (intox(w.people[i]) >= 0.55) return unsteady[n]
  if (s.sus >= 62 || visibility(s, i) >= 8) return onEdge[n]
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
  if ((me.cash ?? 0) < price) why = 'Need $' + price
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
