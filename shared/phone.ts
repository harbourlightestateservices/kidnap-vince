import { names } from './data.ts'
const partners: Record<string, string> = {
  Dominic: 'Karinna',
  Brandon: 'Alee',
  Vince: 'Sarah',
  Brody: 'Emma',
}
export const wifeOf = (i: number) => partners[names[i]]
export const inboxOwners = ['Cameron', 'Grant'].map((name) => names.indexOf(name))
export const sleeperLabel = (i: number) => wifeOf(i) || 'Sleeper'
export const ringMs = 3000
export const replyMs = 60000
export const warningMs = 15000
import type { World } from './sim.ts'
export type Phone = {
  state: 'quiet' | 'text' | 'call' | 'reported'
  due: number
  cycle: number
  message: number
  last?: number
  reply?: number
  sound?: number
  recipient?: number
  alerted?: number
  forwarded?: number
}
export const questions = [
  'Where are you?',
  'How’s the night going?',
  'Everything okay?',
  'What are you up to?',
  'Still with the guys?',
]
export const replies = (w: World) => [
  'All good, I’m with the guys.',
  w.raid?.pursuit?.kind === 'sea'
    ? 'On the water, I’ll call later.'
    : w.raid
      ? 'A little busy. I’m safe!'
      : w.step === 'road' || w.step === 'hunt'
        ? 'On the road with the crew.'
        : w.step === 'meet'
          ? 'We’re meeting up now.'
          : w.stop === 6
            ? 'We’re at the marina.'
            : 'We’re at ' + w.sign + '.',
  'I’m safe. I’ll check in again soon ❤️',
]
export function concern(p: Phone, now: number) {
  if (p.state === 'reported') return 100
  if (p.state === 'call') return Math.min(99, 75 + 25 * (1 - (p.due - now) / ringMs))
  if (p.state === 'text') return Math.min(75, 25 + 50 * (1 - (p.due - now) / replyMs))
  return Math.max(0, Math.min(25, 25 * (1 - (p.due - now) / p.cycle)))
}

export const reportAt = (c: Phone) => c.due + (c.state === 'text' ? ringMs : 0)
export function messages(w: World, recipient: number) {
  return w.people
    .flatMap((p, i) => {
      const c = p.phone
      if (
        !c ||
        c.recipient !== recipient ||
        c.alerted === undefined ||
        p.arrestedAt !== undefined ||
        !['text', 'call'].includes(c.state)
      )
        return []
      return [{ i, phone: c, deadline: reportAt(c) }]
    })
    .sort((a, b) => a.deadline - b.deadline)
}
