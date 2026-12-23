import skate from '../../shared/festival/skate.ts'
import court from '../../shared/festival/court.ts'
import workout from '../../shared/festival/workout.ts'
import tabletop from '../../shared/festival/tabletop.ts'
import { pinFor } from '../../shared/city.ts'
import { assignments, jobFor } from '../../shared/commerce.ts'
import { tradeFor } from '../../shared/exchange.ts'
import counter from '../../shared/festival/counter.ts'
import vault from '../../shared/festival/vault.ts'
import flight from '../../shared/festival/flight.ts'
import alpine from '../../shared/festival/alpine.ts'
import sports from '../../shared/festival/sports.ts'
import bumper from '../../shared/festival/bumper.ts'
import dive from '../../shared/festival/dive.ts'
import brawl from '../../shared/festival/brawl.ts'
import golf from '../../shared/festival/golf.ts'
import pottery from '../../shared/festival/pottery.ts'
import poker from '../../shared/festival/poker.ts'
import {
  stageName,
  type Match,
  type Festival,
  type Competition,
  type StageName,
} from '../../shared/festival/index.ts'
import { active, names, type RoomState } from '../../shared/data.ts'
import { intox } from '../../shared/buzz.ts'
import { isEvent } from '../../shared/city.ts'
import refreshment from '../../shared/festival/break.ts'
import type { Street } from '../street.ts'
import { refresh } from '../rewards.ts'

// Simulation modules are shared by the hosted and the offline rooms.
export const games: Partial<Record<StageName, Competition<unknown>>> = {
  court,
  workout,
  tabletop,
  skate,
  counter,
  vault,
  sports,
  alpine,
  flight,
  bumper,
  dive,
  brawl,
  golf,
  poker,
  pottery,
  break: refreshment,
}
const emptyPad = { seq: -1, yaw: 0, pitch: 0, steer: 0, go: 0, hold: false, brake: false }
export function context(t: Street, f: Festival, stop = t.w.stop, members?: number[]): Match {
  const { w, s, now } = t
  return {
    stop,
    elapsed: Math.max(0, f.elapsed),
    duration: f.duration,
    difficulty: s.skill,
    random: t.game.random,
    people: s.players.map((a, i) => {
      const p = w.people[i],
        pad = t.pads[i]
      const locked = (!!members && !a.online) || !!p.ring || !!p.buzz?.blackout || (p.buzz?.frozen ?? 0) > now
      return {
        i,
        active: active(a) && (!members || members.includes(i)),
        bot: !a.online && !members,
        impairment: intox(p),
        edge: f.edges[i] ?? 0,
        locked,
        pad: !locked && a.online && now - pad.time < 420 ? pad : emptyPad,
      }
    }),
  }
}
export function beginFestival(t: Street) {
  const { w } = t
  const kind = stageName(w.stop),
    game = games[kind]
  if (!game) return false
  const duration = game.duration,
    ready = 4600
  t.step('activity', duration + ready)
  w.goal = t.now + ready
  const f: Festival = {
    kind,
    duration,
    elapsed: -ready,
    data: null,
    edges: w.people.map((p, i) => {
      p.inside = active(t.s.players[i])
      p.speed = 0
      p.carry = -1
      const edge = p.buzz?.gameEdge
      if (edge && p.inside && isEvent(w.stop)) delete p.buzz!.gameEdge
      return edge ?? 0
    }),
  }
  f.data = game.init(context(t, f))
  w.festival = f
  t.say(w.sign + ' • Get ready')
  return true
}
export function festivalInput(t: Street, i: number, command: string) {
  const f = t.w.festival
  if (!f || f.elapsed < 0 || f.results || command.length > 90 || t.w.step !== 'activity' || t.w.raid) return
  const m = context(t, f)
  if (!m.people[i]?.active || m.people[i].bot || m.people[i].locked) return
  games[f.kind]?.act(f.data, m, i, command)
}
export function advanceFestival(t: Street, dt: number) {
  const { w, s } = t,
    f = w.festival
  if (!f || w.step !== 'activity' || w.raid) return false
  const game = games[f.kind]
  if (!game) return false
  const last = f.elapsed
  f.elapsed = Math.min(f.duration, f.elapsed + dt * 1000)
  if (f.elapsed < 0) return true
  const m = context(t, f)
  if (!m.people.some((a) => a.active)) {
    t.game.morning()
    return true
  }
  const done = game.tick(f.data, m, (f.elapsed - Math.max(0, last)) / 1000)
  if (!done && f.elapsed < f.duration) return true
  const ranks = game.rank(f.data, m).filter((r) => m.people[r.i]?.active)
  if (f.kind === 'break') {
    refresh(t, ranks)
    return true
  }
  f.results = ranks
  s.order = ranks.map((r) => names[r.i])
  ranks.forEach((r, j) => {
    const a = s.players[r.i]
    a.score = r.score
    a.total += ranks.length - j
    a.history.push(r.score)
  })
  t.step('places', 5300)
  return true
}
export function stateFor(s: RoomState, seat: string, t?: Street) {
  if(s.phase==='PAINTBALL')return {...s,world:undefined}
  if (t || s.world?.city) {
    const i = names.indexOf(seat)
    if (t) s = t.side.view(t.jail.view(s, i), i)
    const w = s.world,
      c = w?.city
    const navigating = (w?.step === 'road' || w?.step === 'return' || w?.step === 'meet') &&
      !w.raid && !w.jail && !w.incident
    const privateReplies = w?.people.some((p, k) => k !== i && p.flair !== undefined)
    // Preserve the jail scene reference when the city view needs no changes.
    const filterVisitors =
      privateReplies || c?.trades || c?.personalPins || c?.acts || c?.memories || c?.contacts || c?.localVisits || c?.grants ||
      Object.entries(c?.guests ?? {}).some(
        ([k, v]) => +k !== i && (v.menu || v.errand || v.note || v.until || v.result),
      )
    if (c && w && (navigating || filterVisitors)) {
      const guests =
        c.guests &&
        Object.fromEntries(
          Object.entries(c.guests).map(([k, v]) => {
            if (Number(k) === i) return [k, v]
            const { menu, errand, note, until, result, ...presence } = v
            return [k, presence]
          }),
        )
      const acts = c.acts?.[i] ? { [i]: c.acts[i] } : undefined
      const trade = tradeFor(s, i)
      // Side venues, raids and jail scenes also include a city snapshot.
      // Preserve who is present, but keep another player's menus private.
      const mine = <T>(rows?: Record<number, T>) => rows?.[i] !== undefined ? { [i]: rows[i] } : undefined
      const city = {
        ...c, guests, acts,
        trades: trade ? [trade] : undefined,
        contacts: mine(c.contacts),
        memories: mine(c.memories),
        localVisits: mine(c.localVisits),
        grants: mine(c.grants),
        personalPins: mine(c.personalPins),
        photoPins: mine(c.photoPins),
        streetPins: mine(c.streetPins),
      }
      if (navigating) {
        const job = jobFor(c, i)
        Object.assign(city, {
          crewPin: c.pin,
          pin: pinFor(c, i),
          job,
          otherJobs: assignments(c).filter((j) => j !== job),
        })
      }
      // Emotes are visible in the street. Receipts and the actual words
      // exchanged with an NPC only belong to the intended player.
      const people = privateReplies ? w.people.map((p, k) => {
        if (i === k || p.flair === undefined) return p
        const { flair, flairUntil, ...publicPose } = p
        return publicPose
      }) : w.people
      s = { ...s, world: { ...w, city, people } }
    }
  }
  const w = s.world,
    f = w?.festival
  if (!f || !w) return s
  const view = games[f.kind]?.view
  if (!view) return s
  return { ...s, world: { ...w, festival: { ...f, data: view(f.data, names.indexOf(seat)) } } }
}
