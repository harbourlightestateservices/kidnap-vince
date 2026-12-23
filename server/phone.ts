import {allowance,giftPrice,trustNeeded} from '../shared/commerce.ts'
import {credit} from './rewards.ts'
import { giftAction } from '../shared/gifts.ts'
import { connect, speak, delay, tickConversation, visit } from './conversation.ts'
import type { Street } from './street.ts'
import { impaired, phoneTaps } from '../shared/buzz.ts'
import { active, names } from '../shared/data.ts'
import {
  phonePaused,
  replyEffect,
  checkInBonus,
  wifeOf,
  inboxOwners,
  ringMs,
  replyMs,
  warningMs,
  questions,
  type Phone,
} from '../shared/phone.ts'
import { dist } from '../shared/sim.ts'

import {quietTime} from '../shared/rules.ts'

function fresh(t: Street, i: number, round = 0, bonus = 0): Phone {
  const cycle = quietTime(68000 + ((i * 13 + round * 7) % 27) * 1000, t.s.rules) + 1000 * bonus
  return { state: 'quiet', cycle, due: t.now + cycle, message: (i + round) % questions.length }
}
function ping(t: Street, i: number, phone: Phone | undefined, duration: number) {
  const p = t.w.people[i]
  if (phone) phone.sound = t.now
  else p.inboxAt = t.now
  if(t.s.players[i].silent)return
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
  if (taps >= phoneTaps(p,now)) {
    delete b.phone
    return true
  }
  b.phone = { act, taps, at: now }
  t.party.feed(i, 'Fumbled · tap again ×' + (phoneTaps(p,now) - taps))
  return false
}

export function reply(t: Street, i: number, act: string, at?: number) {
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
  const p = t.w.people[i],
    c = p.phone
  if (!c || impaired(p, t.now) || phonePaused(t.w)) return
  if (act.startsWith('say:')) return speak(t, i, c, act, at)
  if (act === 'give' || act.startsWith('buy:')) {
    if (t.now < p.stamp || giftAction(t.w, i, t.now)?.id !== act) return
    if (act === 'give') {
      c.state = 'thanks'
      c.due = t.now + 3400
      c.sound = t.now
      c.received = p.gift
      delete p.gift
      t.party.feed(i, wifeOf(i) + ' loved the gift!')
    } else {
      const gift=act==='buy:flowers'?'flowers':'chocolate',price=giftPrice[gift],a=t.s.players[i]
      if((a.cash??0)<price)return t.party.feed(i,'Need $'+price+' · Search or try a side job')
      credit(a,-price)
      p.gift=gift
      t.party.feed(i,'−$'+price+' · '+p.gift+' ready')
    }
    return
  }
  if (!['call', 'text', 'quiet'].includes(c.state) || t.now >= c.due) return
  const money=act==='funds'
  if(money){
    if(!t.w.city||c.state!=='quiet'||(p.trust??0)<trustNeeded||(p.loans??0)>=2||t.now<(p.moneyAt??0))return
    act='callback'
  }
  const answering = act === 'answer'
  if (answering !== (c.state === 'call') || (!answering && act !== 'callback' && !/^text[012]$/.test(act)))
    return
  if (c.last !== undefined && t.now - c.last < 10000) return
  const call = answering || act === 'callback'
  if (!call && !ready(t, i, act)) return
  if (p.buzz) delete p.buzz.phone
  if (p.noisyUntil === p.phoneNoise) p.noisyUntil = 0
  p.phoneNoise = 0
  if (call) {
    if(money)c.asking=true
    return connect(t, i, c)
  }
  const index = Number(act.at(-1))
  const {trust,seconds} = replyEffect(index,c,p.trust)
  if (t.w.city) p.trust = (p.trust ?? 0) + trust
  p.phone = { ...fresh(t, i, c.message + 1, seconds), last: t.now, reply: index }
  t.party.feed(i, 'Sent' + (t.w.city && trust ? ' · +' + trust + ' trust' : '') +
    ' · next text in ' + Math.ceil(p.phone.cycle / 1000) + 's')
}
const previous = new WeakMap<Street, number>()
export function checkPhones(t: Street, dt: number) {
  const { w, s, now } = t
  const gap = Math.max(0, now - (previous.get(t) ?? now) - dt * 1000)
  previous.set(t, now)
  const relay = inboxOwners.some((j) => active(s.players[j]) && s.players[j].online)
  for (const [i, p] of w.people.entries()) {
    const a = s.players[i]
    if (!wifeOf(i)) continue
    if (!active(a)) {
      // A jail rescue can bring this character back. Don't age a captive's call.
      if (p.phone) delay(p.phone, gap + dt * 1000)
      continue
    }
    if (gap > 0 && p.phone) delay(p.phone, gap)
    // Give both inboxes messages to relay even in a solo game. Bots return calls on their own.
    const bot = relay && !a.online && !a.nick
    const paused = (!a.online && !bot) || phonePaused(w)
    if (paused) {
      if (p.phone) delay(p.phone, dt * 1000)
      continue
    }
    const c = (p.phone ??= fresh(t, i))
    if (['talking', 'seeking', 'visit', 'thanks', 'home'].includes(c.state)) {
      tickConversation(t, i, c, dt, () => {
        if(c.state === 'talking') t.game.creditMoment(i, 'call')
        if(w.city){
          if(c.asking&&c.state==='talking'){
            p.trust=Math.max(0,(p.trust??0)-trustNeeded)
            p.loans=(p.loans??0)+1
            p.moneyAt=now+150000
            credit(a,allowance)
            t.party.feed(i,wifeOf(i)+' sent $'+allowance)
          }else p.trust=Math.min(5,(p.trust??0)+(c.state==='thanks'?1:2))
        }
        const bonus = c.state === 'talking' && !c.asking ? checkInBonus : 0
        p.phone = { ...fresh(t, i, c.message + 1, bonus), last: now, reply: 3 }
        if (bonus) t.party.feed(i,wifeOf(i)+' reassured · +'+bonus+'s until next text')
      })
      continue
    }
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
      visit(t, i, c)
    }
  }
}
