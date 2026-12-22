import { intox } from '../shared/buzz.ts'
import { answers, type Question, type Line } from '../shared/dialogue.ts'
import { clamp } from '../shared/sim.ts'
import { inArc, ringInput } from '../shared/struggle.ts'
import { type Phone, wifeOf } from '../shared/phone.ts'
import { canShop, searchMs, visitMs, approachMs } from '../shared/gifts.ts'
import { active, names } from '../shared/data.ts'
import { atWheel, vehicleOf, vehicleIndex } from '../shared/fleet.ts'
import type { Street } from './street.ts'

type Conversation = NonNullable<Phone['talk']>
function difficulty(t: Street, i: number) {
  const p = t.w.people[i]
  const whisper = !!t.w.raid && (!!t.w.raid.hiding?.[i] || !!p.stance || !!t.w.raid.escaped?.[i])
  const drunk = intox(p),
    trip = !!p.buzz?.spores
  return {
    whisper,
    level: drunk + (trip ? 0.31 : 0) + (whisper ? 0.41 : 0),
    need: 1 + Math.ceil(drunk * 3) + (trip ? 1 : 0) + (whisper ? 1 : 0),
  }
}
export function connect(t: Street, i: number, c: Phone) {
  c.state = 'talking'
  const { need, whisper } = difficulty(t, i)
  c.talk = {
    id: Math.floor(t.now),
    at: t.now,
    hits: 0,
    misses: 0,
    need,
    whisper,
    speaker: 'wife',
    line: 'okay',
  }
  ask(t, i, c)
}
function ask(t: Street, i: number, c: Phone) {
  const { now } = t,
    call = c.talk!,
    turn = call.hits + call.misses
  const { level, whisper, need } = difficulty(t, i)
  call.need = Math.max(call.need, need)
  call.whisper = whisper
  const open: Question[] = ['okay', 'friends', 'safe']
  const follow: Question[] = ['strange', 'ride', 'promise', 'safe', 'friends']
  const recovering = call.speaker === 'crew' && ['wrong', 'stumble', 'mumble'].includes(call.line)
  call.line = recovering
    ? whisper
      ? 'scared'
      : 'worried'
    : !turn
      ? whisper
        ? 'whisper'
        : open[c.message % open.length]
      : follow[(turn - 1) % follow.length]
  call.at = now
  call.speaker = 'wife'
  const period = 2350 - Math.round(355 * level)
  const center = now + Math.round(2460 - 250 * level) + ((call.id + turn * 77) % 173)
  const half = Math.max(105, Math.round(366 * Math.exp(-1.02 * level - 0.04 * turn)))
  call.ring = {
    kind: 'talk',
    id: call.id,
    turn,
    hits: call.hits,
    misses: call.misses,
    need: call.need,
    start: center - period * 0.44,
    center,
    half,
    period,
    angle: 55 + ((call.id + turn * 137) % 249),
    helpers: 0,
    difficulty: level,
  }
  c.due = center + half + 200
}
function respond(t: Street, i: number, c: Phone, ok: boolean) {
  const talk = c.talk!
  if (ok) talk.hits++
  else talk.misses++
  const fumbles: Line[] = ['stumble', 'wrong', 'mumble']
  talk.line = ok ? answers[talk.line as Question] : fumbles[(c.message + talk.misses - 1) % 3]
  talk.speaker = 'crew'
  talk.at = t.now
  delete talk.ring
  c.due = t.now + 2040
  // Speaking normally carries further. A whisper doesn't erase existing phone noise.
  const p = t.w.people[i]
  if (!talk.whisper) p.noisyUntil = Math.max(p.noisyUntil || 0, t.now + 1150)
}
export function speak(t: Street, i: number, c: Phone, use: string, at?: number) {
  const r = c.talk?.ring
  if (
    !r ||
    t.w.people[i].ring ||
    c.talk?.paused ||
    use !== ringInput(r) ||
    t.now < r.start + 80 ||
    t.now >= c.due
  )
    return
  const pressed = Number.isFinite(at) ? clamp(at!, t.now - 185, t.now + 25) : t.now
  respond(t, i, c, inArc(r, pressed))
}
export function delay(c: Phone, delta: number) {
  c.due += delta
  if (c.talk?.ring) {
    c.talk.ring.start += delta
    c.talk.ring.center += delta
  }
}
export function visit(t: Street, i: number, c: Phone) {
  delete c.talk
  delete c.asking
  t.w.people[i].trust=0
  c.state = 'seeking'
  c.due = t.now + searchMs
  c.sound = t.now
  c.paused = !canShop(t.w, i)
  t.party.feed(i, wifeOf(i) + ' is coming · get flowers or chocolate')
}
function leaveWithPartner(t: Street, i: number) {
  const { w, s } = t,
    p = w.people[i],
    a = s.players[i]
  const seat = p.seat
  if (atWheel(w, seat)) {
    const v = vehicleOf(w, seat)
    v.speed = v.slide = 0
    const next = w.people.find(
      (q, j) =>
        j !== i && active(s.players[j]) && q.seat >= 0 && vehicleIndex(w, q.seat) === vehicleIndex(w, seat),
    )
    if (next) next.seat = seat
  }
  p.seat = -1
  delete p.lastSeat
  delete p.phone
  a.caught = 'Home with ' + wifeOf(i)
  a.sentHome = true
  a.last = 'Taken home'
  p.tag = 'HOME'
  t.say(names[i] + ' went home with ' + wifeOf(i))
}
export function tickConversation(t: Street, i: number, c: Phone, dt: number, finish: () => void) {
  const { w, now } = t,
    call = c.talk
  if (c.state === 'talking' && call) {
    call.paused = !!w.people[i].ring || !!w.incident
    if (call.paused) {
      delay(c, dt * 1000)
      return
    }
    if (call.ring && !call.whisper && difficulty(t, i).whisper) {
      ask(t, i, c)
      return
    }
    if (now < c.due) return
    if (call.ring) respond(t, i, c, false)
    else if (call.misses >= 2) visit(t, i, c)
    else if (call.line === 'relieved') finish()
    else if (call.hits >= call.need) {
      call.line = 'relieved'
      call.speaker = 'wife'
      call.at = now
      c.due = now + 1900
    } else ask(t, i, c)
    return
  }
  if (c.state === 'thanks') {
    if (now >= c.due) finish()
    return
  }
  c.paused = !canShop(w, i)
  if (c.paused) {
    delay(c, dt * 1000)
    return
  }
  if (c.state === 'home' && now >= c.due) leaveWithPartner(t, i)
  if (c.state === 'seeking' && now >= c.due) {
    c.state = 'visit'
    c.due = now + visitMs
    c.sound = now
    c.arrived = false
    const p = w.people[i]
    c.approach = p.seat < 0 ? p.yaw : vehicleOf(w, p.seat).yaw + p.yaw
  }
  if (c.state === 'visit') {
    c.arrived = now >= c.due - visitMs + approachMs
    if (now >= c.due) {
      c.state = 'home'
      c.due = now + 1940
      c.sound = now
    }
  }
}
