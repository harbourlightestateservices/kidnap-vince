import { validRun, readBook, type Scorebook } from '../shared/journal.ts'
import { isEvent } from '../shared/city.ts'
import { stopRide } from './handling.ts'
import { active, names, wear, type RoomState } from '../shared/data.ts'
import type { Game } from './game.ts'
import type { Raid } from './raid.ts'
import type { Witnesses } from './witnesses.ts'

/** Portable rest points exclude connection credentials, input buffers,
 * unfinished contests, hidden poker cards, and live robberies/raids.
 * All deadlines remain relative to the saved simulation clock. */
export type Bookmark = {
  format: 1
  now: number
  seed: number
  state: RoomState
  tallies?: Scorebook
  used: number[]
  patrol: ReturnType<Raid['clockState']>
  watch: ReturnType<Witnesses['clockState']>
}
export type SaveInfo = { events: number; total: number; time: number; character: string }

const conditionPercent = (n: number) => Number.isInteger(n) && n >= 0 && n <= 100

export function canBookmark(g: Game) {
  const { s } = g,
    w = s.world
  return !!(
    s.phase === 'WORLD' &&
    g.street &&
    g.live.length &&
    w?.city &&
    !w.city.gather &&
    !Object.keys(w.city.acts ?? {}).length &&
    !Object.keys(w.city.guests ?? {}).length &&
    (w.step === 'road' || w.step === 'return') &&
    !w.raid &&
    !w.hunt &&
    !w.festival &&
    !w.incident &&
    !w.jail &&
    !w.chase &&
    !w.people.some((p) => p.ring || p.phone?.state === 'talking')
  )
}

export function bookmark(g: Game): Bookmark | undefined {
  if (!canBookmark(g)) return
  const t = g.street!,
    s = g.s,
    w = t.w
  const state: RoomState = structuredClone({
    ...s,
    listed: false,
    cheer: undefined,
    roomLocked: false,
    fast: [],
    fastMode: false,
    players: s.players.map((p) => ({ ...p, online: false, nick: '', ready: false, away: undefined })),
    world: { ...w, traffic: [], crossings: [], city: { ...w.city!, votes: {}, trades: undefined } },
  })
  return {
    format: 1,
    now: g.now,
    seed: g.seed,
    state,
    tallies: readBook(g.tallies),
    used: [...g.used],
    patrol: t.raid.clockState(),
    watch: t.witnesses.clockState(),
  }
}
export function metadata(b: Bookmark): SaveInfo {
  const w = b.state.world!
  return { events: w.city!.done.length, total: w.city!.target, time: b.now, character: b.state.host }
}
import { validRules } from '../shared/rules.ts'
export function readable(b: Bookmark | undefined): b is Bookmark {
  const s = b?.state,
    w = s?.world
  return !!(
    b &&
    b.format === 1 &&
    Number.isFinite(b.now) &&
    b.now >= 0 &&
    Number.isFinite(b.seed) &&
    Array.isArray(b.used) &&
    b.used.every(Number.isInteger) &&
    Number.isFinite(b.patrol?.cooldown) &&
    Number.isFinite(b.patrol?.pressure) &&
    Number.isFinite(b.patrol?.threshold) &&
    Number.isFinite(b.watch?.seed) &&
    Array.isArray(b.watch?.reports) &&
    s?.phase === 'WORLD' &&
    (s.rules===undefined || validRules(s.rules)) &&
    s.full &&
    Number.isSafeInteger(s.epoch) && s.epoch >= 0 &&
    (w?.step === 'return' || w?.step === 'road') &&
    w.city &&
    !w.city.gather &&
    !Object.keys(w.city.guests ?? {}).length &&
    !Object.keys(w.city.acts ?? {}).length &&
    [3, 6, 11].includes(w.city.target) &&
    Array.isArray(w.city.done) &&
    w.city.done.length <= w.city.target &&
    new Set(w.city.done).size === w.city.done.length &&
    w.city.done.every(isEvent) &&
    Array.isArray(w.city.visited) &&
    Array.isArray(w.people) &&
    w.people.length === 6 &&
    w.people.every(p => Number.isFinite(p?.x) && Number.isFinite(p?.z) && Number.isFinite(p?.yaw) &&
      !p.ring && p.phone?.state !== 'talking') &&
    Array.isArray(s.players) &&
    s.players?.length === 6 &&
    s.players.every((p, i) => p?.id === names[i] && Array.isArray(p.gear) &&
      p.gear.every(k => Number.isInteger(k) && k >= 0 && k < wear.length)) &&
    Array.isArray(w.fleet) && w.fleet.length &&
    w.fleet.every(v =>
      Number.isFinite(v?.x) && Number.isFinite(v?.z) && Number.isFinite(v?.yaw) &&
      (v.damage === undefined || conditionPercent(v.damage)) &&
      (v.dents === undefined || (Array.isArray(v.dents) && v.dents.length === 4 && v.dents.every(conditionPercent)))
    ) &&
    s.players.some(active) &&
    !w.raid &&
    !w.hunt &&
    !w.chase &&
    !w.incident &&
    !w.jail &&
    !w.festival
  )
}
export function prepareResume(g: Game, b: Bookmark) {
  if (!readable(b) || g.s.phase !== 'LOBBY' || g.tokens.size) return false
  const s = g.s,
    original = b.state
  g.savedNight = b
  s.listed = false
  s.resume = { ...metadata(b), locked: original.players.map((p) => !active(p)) }
  s.skill = original.skill
  s.rules = original.rules
  s.ride = original.ride
  s.night = original.night
  s.outfit = original.outfit
  for (const [i, p] of s.players.entries()) p.style = original.players[i].style
  return true
}
export function resumeNight(g: Game, b: Bookmark) {
  const lobby = g.s
  delete g.savedNight
  const s = b.state,
    w = s.world!
  s.host = lobby.host
  s.solo = lobby.solo
  s.roomLocked = lobby.roomLocked
  s.listed = false
  s.epoch = Math.max(lobby.epoch, s.epoch) + 1
  for (const [i, p] of s.players.entries()) {
    const person = lobby.players[i]
    p.nick = person.nick
    p.online = person.online
    p.ready = person.ready
    delete p.away
    p.patch = person.patch
    if (p.online && person.style !== undefined) p.style = person.style
  }
  // Rebuild runtime-only systems against the new room's socket map, then
  // restore the world. In particular van and fleet[0] must alias each other.
  g.now = b.now
  g.open()
  if (!validRun(s.runId)) s.runId = g.s.runId
  delete s.tallies
  g.tallies = readBook(b.tallies)
  const t = g.street!
  g.s = s
  g.seed = b.seed
  g.used = new Set(b.used)
  t.w = w
  w.van = w.fleet![0]
  for (const v of w.fleet!) stopRide(v)
  w.takeover = false
  t.last = g.now
  t.raid.restoreClock(b.patrol)
  t.witnesses.restoreClock(b.watch)
  t.convoy.gps.reset()
  t.syncSeats()
  t.say('Night resumed • ' + w.city!.done.length + ' events complete')
  delete s.resume
}

/** Save on transitions and occasionally in free roam. A reconnecting
 * host gets a fresh copy, even between periodic saves. */
export class Autosave {
  private last = ''
  private at = -Infinity
  reset() {
    this.last = ''
    this.at = -Infinity
  }
  take(g: Game) {
    const w = g.s.world
    if (!w?.city || !canBookmark(g)) {
      // The first safe frame after a call, side visit or raid matters
      // even if the wallet and event count have not changed yet.
      this.reset()
      return
    }
    const key = [
      w.step,
      g.s.host,
      w.city.outing,
      w.city.done.length,
      w.fleet?.map((v) => v.damage || 0).join('.'),
      g.s.players.map((p, i) => {
        const q = w.people[i]
        return [p.caught, p.cash, p.bag?.join('.'), p.gear.length, q.held, q.buzz?.units, q.buzz?.spores].join(':')
      }).join(','),
      w.city.visited.length,
      w.city.job?.from,
      g.s.interrupts,
    ].join('/')
    if (this.last === key && g.now - this.at < 12000 && g.now >= this.at) return
    this.last = key
    this.at = g.now
    return bookmark(g)
  }
}
