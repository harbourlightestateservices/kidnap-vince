import { place, shops, venueDistance } from './city.ts'
import type { Offer } from './commerce.ts'

// A kiosk may offer a second, optional order on the way. The original
// clue and destination stay intact, including on a split-crew handoff.
export const weddingExtras = [
  {
    title: 'Emergency dance kit', shop: 0,
    ask: 'Uncle Stu promised a backflip. He got as far as taking his shoes off. Bring something for blisters.',
    right: 'Heel plasters', wrong: 'A second opinion',
    thanks: 'Stu has downgraded to a respectful shuffle.',
  },
  {
    title: 'The sober toast', shop: 1,
    ask: 'The best man is also the designated driver. He wants bubbles, zero alcohol and a cork that goes pop.',
    right: 'Sparkling apple juice', wrong: 'A double espresso',
    thanks: 'The cork just took out a chandelier.',
  },
  {
    title: 'A very long speech', shop: 2,
    ask: 'Dad is on page 19 of his toast. The microphone batteries are dying. We’d like to keep it that way.',
    right: 'A silent cue card', wrong: 'Brand-new batteries',
    thanks: 'Page 20 just says “applause”.',
  },
  {
    title: 'Catch of the day', shop: 3,
    ask: 'The bride catches for a softball team. She’s throwing the bouquet underarm. Please get something soft.',
    right: 'Silk daisies', wrong: 'A potted cactus',
    thanks: 'Her nan caught it barehanded.',
  },
  {
    title: 'Best gull on duty', shop: 4,
    ask: 'A gull flew off with the cake topper. Can you make us an edible couple that won’t fly away?',
    right: 'Two chocolate grooms', wrong: 'A pair of live doves',
    thanks: 'They look perfect. One is missing a shoe.',
  },
  {
    title: 'Rice, rice, baby', shop: 5,
    ask: 'We need a confetti substitute. The pelicans misunderstood the assignment last time. Nothing fishy.',
    right: 'Dried flower petals', wrong: 'Smoked herring flakes',
    thanks: 'The pelicans have filed a complaint.',
  },
] as const

export type Request = { kind: number; stop: number; destination: number; filled?: boolean }
export function requestFor(offer: Offer, avoid?: number): Request {
  const kind = (offer.kind + offer.code) % weddingExtras.length
  const options = shops.filter((id, n) => id !== offer.to && n % 6 === weddingExtras[kind].shop)
  const trip = (id: number) => venueDistance(place(offer.from), place(id), avoid) + venueDistance(place(id), place(offer.to), avoid)
  const stop = options.sort((a, b) => trip(a) - trip(b))[0]
  return { kind, stop, destination: offer.to }
}
export const choiceFor = (code: number, r: Request) => (Math.floor(code / 3) + r.kind) % 2
export const pendingExtra = (j: { request?: Request }) => j.request && j.request.filled === undefined ? j.request : undefined
