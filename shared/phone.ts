import type { Ring } from './struggle.ts'
import type { Line } from './dialogue.ts'
import { names } from './data.ts'
const partners: Record<string, string> = {
  Dominic: 'Karinna',
  Brandon: 'Alee',
  Vince: 'Sarah',
  Brody: 'Emma',
}
export const wifeOf = (i: number) => partners[names[i]]
export function partnerLook(i: number) {
  const name = wifeOf(i)
  return {
    glasses: name === 'Alee',
    wavy: name === 'Emma',
    skin: name === 'Karinna' ? 0xbb7952 : name === 'Alee' ? 0xffc59f : 0xefb28b,
    hair: name === 'Alee' ? 0x9a3823 : name === 'Sarah' ? 0xedbd62 : name ? 0x17151d : 0x473332,
  }
}
export const inboxOwners = ['Cameron', 'Grant'].map((name) => names.indexOf(name))
export const sleeperLabel = (i: number) => wifeOf(i) || 'Sleeper'
export const ringMs = 3000
export const replyMs = 60000
export const warningMs = 15000
import type { World } from './sim.ts'
export function phonePaused(w: World) {
  return !!w.jail || ['places', 'prizes', 'morning', 'house'].includes(w.step) || w.zone === 3
}
export type Phone = {
  asking?:boolean
  state: 'quiet' | 'text' | 'call' | 'talking' | 'seeking' | 'visit' | 'thanks' | 'home'
  talk?: {
    id: number
    hits: number
    misses: number
    need: number
    whisper: boolean
    line: Line
    at: number
    speaker: 'wife' | 'crew'
    ring?: Ring
    paused?: boolean
  }
  paused?: boolean
  arrived?: boolean
  approach?: number
  received?: import('./gifts.ts').Gift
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
// Location buys space. A promise builds trust, but she'll expect an earlier update.
export function replyEffect(index:number, phone:Phone, trust=0) {
  const early = phone.state === 'quiet'
  const reward = index === 1 ? 1 : Number(early) + (index === 2 ? 2 : 1)
  const repeated = phone.reply === index
  return {
    trust: Math.max(0, Math.min(5 - trust, reward - Number(repeated))),
    seconds: index === 1 ? 15 : index === 2 ? -12 : 0,
    repeated,
  }
}
export const checkInBonus = 20

export function concern(p: Phone, now: number) {
  if (p.state === 'seeking' || p.state === 'visit' || p.state === 'home') return 100
  if (p.state === 'thanks') return 0
  if (p.talk)
    return p.talk.line === 'relieved' ? 0 : Math.min(100, (p.talk.whisper ? 45 : 22) + p.talk.misses * 45)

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
