import { chatBit, drives, pendingChat, type RideChat } from '../shared/car-talk.ts'
import { active, names } from '../shared/data.ts'
import type { Street } from './street.ts'

/** Jokes only fill quiet stretches. Never use the simulation RNG here.
 * A pause, the end of a drive or a call can take the conversation away. */
export class RoadTalk {
  private response?: { chat: RideChat; at: number }
  private afterRaid = false
  private next = 0

  tick(t: Street) {
    const { s, w, now } = t
    const c = w.city
    if (w.step === 'squad' && w.raid?.interrupted === 'road') this.afterRaid = true
    if (
      !c ||
      w.step !== 'road' ||
      w.raid ||
      w.jail ||
      w.incident ||
      (w.watch && w.watch.until > now) ||
      (w.voice && !w.voice.car) ||
      w.until > now
    ) {
      this.response = undefined
      if (w.voice?.car) delete w.voice
      return
    }
    if (!w.voice && !this.response && (now < this.next || now - w.since < 4400)) return
    const riding = (i: number) => {
      const p = w.people[i],
        phone = p.phone
      return (
        p.seat >= 0 &&
        active(s.players[i]) &&
        !c.guests?.[i] &&
        !p.ring &&
        !phone?.talk &&
        phone?.state !== 'call' &&
        phone?.state !== 'talking'
      )
    }
    const say = (speaker: number, listener: number, line: string, duration: number) => {
      w.voice = { name: names[speaker], line, id: now, until: now + duration, car: { speaker, listener } }
    }
    const pair = w.voice?.car
    if (pair && (!riding(pair.speaker) || !riding(pair.listener))) {
      delete w.voice
      this.response = undefined
      return
    }
    if (this.response) {
      const { chat, at } = this.response
      if (now < at) return
      this.response = undefined
      if (now - at < 1200 && riding(chat.a) && riding(chat.b)) say(chat.b, chat.a, chat.y, 3100)
      return
    }
    if (w.voice || now < this.next) return
    this.next = now + 650
    if (!(w.fleet || [w.van]).some((v) => Math.abs(v.speed) > 3)) return
    const completed = c.done.length
    const available = (q: RideChat) => !((c.roadTalk ?? 0) & chatBit(q)) && riding(q.a) && riding(q.b)
    let chat = pendingChat(w, this.afterRaid)
    if (chat && !available(chat)) chat = undefined
    if (!chat && !completed && !this.afterRaid && !((c.roadTalk ?? 0) & 3))
      chat = drives.find((q) => (q.id === 'limo' || q.id === 'toast') && available(q))
    if (!chat && w.fleet?.some((v) => (v.damage ?? 0) >= 30))
      chat = drives.find((q) => q.id === 'ding' && available(q))
    this.afterRaid = false
    if (!chat) return
    c.roadTalk = (c.roadTalk ?? 0) | chatBit(chat)
    this.response = { chat, at: now + chat.delay }
    this.next = now + 21500
    say(chat.a, chat.b, chat.x, chat.delay)
  }
}
