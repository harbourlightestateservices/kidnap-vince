import type { Street } from './street.ts'
import { impaired, phoneTaps } from '../shared/buzz.ts'
import { active, names } from '../shared/data.ts'
import { wifeOf, inboxOwners, ringMs, replyMs, warningMs, questions, type Phone } from '../shared/phone.ts'
import { dist } from '../shared/sim.ts'

function fresh(t: Street, i: number, round = 0): Phone {
  const cycle = 68000 + ((i * 13 + round * 7) % 27) * 1000
  return { state: 'quiet', cycle, due: t.now + cycle, message: (i + round) % questions.length }
}
function ping(t: Street, i: number, phone: Phone | undefined, duration: number) {
  const p = t.w.people[i]
  if (phone) phone.sound = t.now
  else p.inboxAt = t.now
  p.phoneNoise = t.now + duration
  p.noisyUntil = Math.max(p.noisyUntil || 0, p.phoneNoise)
  const raid = t.w.raid
  if (raid && raid.spotted && raid.officers.some((o) => dist(o, p) < (duration > 2000 ? 18 : 11))) {
    raid.spotted[i] = t.now
    if (raid.escaped && !raid.pursuit) raid.escaped[i] = false
  }
}
// A fumble costs time on the original deadline. Changing answers resets progress.
function ready(t: Street, i: number, act: string) {
  const p = t.w.people[i],
    b = p.buzz,
    now = t.now
  if (!b) return true
  if (impaired(p, now)) return false
  const prev = b.phone
  if (prev && now - prev.at < 105) return false
  const taps = (prev?.act === act && now - prev.at < 3200 ? prev.taps : 0) + 1
  if (taps >= phoneTaps(p)) {
    delete b.phone
    return true
  }
  b.phone = { act, taps, at: now }
  t.party.feed(i, 'Fumbled · tap again ×' + (phoneTaps(p) - taps))
  return false
}

export function reply(t: Street, i: number, act: string) {
  if (!t.s.players[i].online || !active(t.s.players[i])) return
  if (inboxOwners.includes(i) && /^warn[0-5]$/.test(act)) {
    const j = Number(act.at(-1)),
      target = t.w.people[j].phone
    if (
      !target ||
      target.recipient !== i ||
      target.alerted === undefined ||
      target.forwarded !== undefined ||
      !active(t.s.players[j]) ||
      !['text', 'call'].includes(target.state)
    )
      return
    if (!ready(t, i, act)) return
    target.forwarded = t.now
    t.party.feed(i, 'Warned ' + names[j])
    t.party.feed(j, names[i] + ' · Call ' + wifeOf(j) + ' RIGHT NOW!')
    if (target.state === 'text') ping(t, j, target, 1100)
    return
  }
  const c = t.w.people[i].phone
  if (!c || c.state === 'reported' || t.now >= c.due) return
  const callback = act === 'callback' && c.state === 'text' && c.due - t.now <= warningMs
  const answering = act === 'answer'
  if (!callback && (answering !== (c.state === 'call') || (!answering && !/^text[012]$/.test(act)))) return
  if (c.last !== undefined && t.now - c.last < 10000) return
  if (!ready(t, i, act)) return
  const p = t.w.people[i]
  if (p.noisyUntil === p.phoneNoise) p.noisyUntil = 0
  p.phoneNoise = 0
  p.phone = {
    ...fresh(t, i, c.message + 1),
    last: t.now,
    reply: answering || callback ? 3 : Number(act.at(-1)),
  }
  t.party.feed(
    i,
    callback
      ? 'Called home · all clear'
      : answering
        ? 'Call answered · all clear'
        : 'Update sent · all clear',
  )
}
const previous = new WeakMap<Street, number>()
export function checkPhones(t: Street, dt: number) {
  const { w, s, now } = t
  const gap = Math.max(0, now - (previous.get(t) ?? now) - dt * 1000)
  previous.set(t, now)
  const relay = inboxOwners.some((j) => active(s.players[j]) && s.players[j].online)
  for (const [i, p] of w.people.entries()) {
    const a = s.players[i]
    if (!active(a) || !wifeOf(i)) continue
    if (gap > 0 && p.phone) p.phone.due += gap
    // Give both inboxes messages to relay even in a solo game. Bots return calls on their own.
    const bot = relay && !a.online && !a.nick
    const paused =
      (!a.online && !bot) || ['places', 'prizes', 'morning', 'house'].includes(w.step) || w.zone === 3
    if (paused) {
      if (p.phone) p.phone.due += dt * 1000
      continue
    }
    const c = (p.phone ??= fresh(t, i))
    if (c.state === 'text' && c.due - now <= warningMs && c.alerted === undefined) {
      c.alerted = now
      // Draw exactly once per warning. The choice survives reconnects and the call transition.
      c.recipient = inboxOwners[t.game.pick(2)]
      if (active(s.players[c.recipient])) ping(t, c.recipient, undefined, 1400)
    }
    if (
      c.recipient !== undefined &&
      c.alerted !== undefined &&
      now - c.alerted >= 2200 &&
      c.forwarded === undefined &&
      c.state === 'text' &&
      active(s.players[c.recipient]) &&
      !s.players[c.recipient].online &&
      !s.players[c.recipient].nick &&
      !bot
    ) {
      c.forwarded = now
      ping(t, i, c, 1100)
      t.party.feed(i, names[c.recipient] + ' · Call ' + wifeOf(i) + ' RIGHT NOW!')
    }
    if (
      bot &&
      ((c.forwarded !== undefined && now - c.forwarded >= 1100) ||
        (c.state === 'call' && now >= c.due - 1450))
    ) {
      p.phone = fresh(t, i, c.message + 1)
      if (p.noisyUntil === p.phoneNoise) p.noisyUntil = 0
      p.phoneNoise = 0
      if (c.forwarded !== undefined && c.recipient !== undefined)
        t.party.feed(c.recipient, names[i] + ' called home')
      continue
    }
    if (now < c.due) continue
    if (c.state === 'quiet') {
      c.state = 'text'
      c.due = now + replyMs
      ping(t, i, c, 1500)
    } else if (c.state === 'text') {
      c.state = 'call'
      c.due = now + ringMs
      ping(t, i, c, ringMs)
    } else if (c.state === 'call') {
      c.state = 'reported'
      c.due = now + 6500
      ping(t, i, c, 3800)
      t.game.log(names[i] + ' reported missing', 15)
      t.say(names[i] + ' reported missing · SWAT alerted')
      if (!w.raid) t.raid.begin()
      if (w.raid) w.raid.exposure[i] = Math.min(95, w.raid.exposure[i] + 24)
    } else p.phone = fresh(t, i, c.message + 1)
  }
}
