import { competitions, isEvent } from '../shared/city.ts'
import { names, type RoomState } from '../shared/data.ts'
import { lineFor, validRun } from '../shared/journal.ts'
import { recapPlaces } from '../shared/report.ts'
import { patches, patchFor, type PatchId } from '../shared/patches.ts'
import { preference, remember } from './preferences'

type Night = {
  date: number
  actor: number
  points: number
  won: number
  count: number
  target: number
  home: boolean
  raids: number
  group: boolean
}
const blankTotals = () => ({
  nights: 0,
  home: 0,
  groups: 0,
  events: 0,
  points: 0,
  wins: 0,
  top3: 0,
  calls: 0,
  rescues: 0,
  revivals: 0,
  clean: 0,
  help: 0,
  delivery: 0,
  raids: 0,
  cuffs: 0,
  busted: 0,
  cheers: 0,
  streak: 0,
  album: 0,
  safe: 0,
  six: 0,
  slip: 0,
  long: 0,
})
export function emptyCareer() {
  return {
    version: 1,
    patch: '' as '' | PatchId,
    seen: [] as string[],
    history: [] as Night[],
    pending: [] as { id: string; actor: number }[],
    totals: blankTotals(),
    best: { points: 0, cash: 0, wins: 0 },
    cast: [] as number[],
    wins: [] as number[],
    gold: [] as number[],
  }
}
export type Career = ReturnType<typeof emptyCareer>
function valid(v: unknown, max = 1e9): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max
}
export function readCareer(raw: string | null) {
  const p = emptyCareer()
  if (!raw) return p
  try {
    const data = JSON.parse(raw)
    if (data?.version !== 1) return p
    for (const key of ['totals', 'best'] as const) {
      const obj: Record<string, number> = p[key]
      for (const col of Object.keys(obj)) if (valid(data[key]?.[col])) obj[col] = data[key][col]
    }
    if (Array.isArray(data.seen))
      p.seen = Array.from(new Set<string>(data.seen.filter(validRun))).slice(-1024)
    if (Array.isArray(data.history))
      for (const h of data.history.slice(0, 12)) {
        if (
          !h ||
          !valid(h.date, 8e15) ||
          !valid(h.actor, 5) ||
          !valid(h.points) ||
          !valid(h.won, 11) ||
          !valid(h.count, 11) ||
          !valid(h.raids) ||
          ![3, 6, 11].includes(h.target)
        )
          continue
        const { date, actor, points, won, count, target, raids } = h
        p.history.push({
          date,
          actor,
          points,
          won,
          count,
          target,
          home: h.home === true,
          raids,
          group: h.group === true,
        })
      }
    if (Array.isArray(data.pending))
      for (const j of data.pending.slice(-10)) {
        if (validRun(j?.id) && (j.actor === -1 || valid(j.actor, 5)))
          p.pending.push({ id: j.id, actor: j.actor })
      }
    for (const k of ['cast', 'gold', 'wins'] as const)
      if (Array.isArray(data[k]))
        for (const i of data[k]) {
          if (valid(i, k === 'cast' ? 5 : 128) && (k !== 'wins' || isEvent(i)) && !p[k].includes(i))
            p[k].push(i)
        }
    applyPatch(p, data.patch)
    return p
  } catch {
    return emptyCareer()
  }
}
export function progressFor(p: Career, k: PatchId) {
  const t = p.totals
  return {
    first: t.nights,
    home: t.six,
    streak: t.streak,
    safe: t.safe,
    gold: p.gold.length,
    rescue: t.rescues,
    drive: t.clean,
    revive: t.revivals,
    call: t.calls,
    album: t.album,
    city: t.delivery + t.help,
    slip: t.slip,
    cash: p.best.cash,
    length: t.long,
    cast: p.cast.length,
    circuit: p.wins.length,
  }[k]
}
export function earned(p: Career) {
  return patches.filter(([id, , , goal]) => progressFor(p, id) >= goal).map((a) => a[0])
}
export function applyPatch(p: Career, k: unknown) {
  if (k === '') {
    p.patch = ''
    return true
  }
  const patch = patchFor(k)
  if (!patch || !earned(p).includes(patch[0])) return false
  p.patch = patch[0]
  return true
}
export function eligible(s: RoomState, me: string) {
  return (
    s.phase === 'RECAP' &&
    !!s.world?.city &&
    validRun(s.runId) &&
    !s.practicing &&
    !s.lesson &&
    names.includes(me)
  )
}
// A stand-in gives guests control of another avatar but never retroactive
// career credit for the bot's work. Keep the same anchor across a reload.
export function takeSeat(p: Career, s: RoomState, me: string) {
  const id = s.runId
  if (!validRun(id) || s.practicing || s.lesson) return ''
  const old = p.pending.find((j) => j.id === id)
  if (old) return names[old.actor] ?? ''
  if (s.phase !== 'WORLD' || p.seen.includes(id)) return ''
  const actor = names.indexOf(me)
  p.pending.push({ id, actor })
  p.pending = p.pending.slice(-10)
  return names[actor] ?? ''
}
const add = (a: number[], i: number) => {
  if (!a.includes(i)) a.push(i)
}
export function recordFinish(p: Career, s: RoomState, me: string, date = Date.now()) {
  const id = s.runId!
  if (!eligible(s, me) || p.seen.includes(id)) return []
  const before = earned(p)
  const i = names.indexOf(me),
    line = lineFor(s, i),
    c = s.world!.city!,
    t = p.totals
  p.pending = p.pending.filter((v) => v.id !== id)
  p.seen.push(id)
  if (p.seen.length > 1024) p.seen.shift()
  p.history.unshift({
    date,
    actor: i,
    points: line.points,
    won: line.wins,
    count: c.done.length,
    target: c.target,
    home: !!line.home,
    raids: s.interrupts,
    group: s.group,
  })
  p.history = p.history.slice(0, 12)
  add(p.cast, i)
  for (const [venue, score] of Object.entries(c.scores ?? {})) if (score[i]?.perfect) add(p.gold, +venue)
  let previous = false
  for (const k of c.done) {
    const win = recapPlaces(c, k)[0] === me
    if (win && competitions.includes(k)) add(p.wins, k)
    if (win && previous) t.streak = 1
    previous = win
  }
  t.nights++
  t.home += line.home
  t.groups += Number(s.group)
  t.events += line.entered
  t.points += line.points
  t.wins += line.wins
  t.top3 += line.top3
  t.calls += line.call
  t.rescues += line.rescue
  t.revivals += line.revive
  t.clean += line.clean
  t.help += line.help
  t.delivery += line.delivery
  t.raids += s.interrupts
  t.cuffs += line.breakout
  t.busted += line.busted
  t.cheers += line.cheer
  if (line.pictures >= 3) t.album = 1
  if (line.home && !line.busted && s.interrupts > 0) t.safe = 1
  if (s.players.every((a) => a.passed)) t.six = 1
  if (line.home && line.breakout) t.slip = 1
  if (line.home && c.done.length === 11) t.long = 1
  p.best.points = Math.max(p.best.points, line.points)
  p.best.cash = Math.max(p.best.cash, line.cash)
  p.best.wins = Math.max(p.best.wins, line.wins)
  return earned(p).filter((v) => !before.includes(v))
}

// Three independent local profiles. A denied or full Storage object should
// only shorten the lifetime of these records, never interrupt a match.
const slotKey = 'kvs.profile'
const key = (slot: number) => 'kvs.career.1.' + slot
export const slots = [0, 1, 2]
let slot = Number(preference(slotKey))
if (!slots.includes(slot)) slot = 0
let p = readCareer(preference(key(slot)))
let temporary = false
export function career() {
  return p
}
export function isTemporary() {
  return temporary
}
export function activeProfile() {
  return slot
}
const volatile = new Map<number, Career>()
export function profile(i: number) {
  return i === slot ? p : (volatile.get(i) ?? readCareer(preference(key(i))))
}
export function selectProfile(i: number) {
  if (!slots.includes(i) || i === slot) return
  p = profile(i)
  slot = i
  temporary = volatile.has(i)
  remember(slotKey, String(i))
}
function save() {
  const value = JSON.stringify(p)
  remember(key(slot), value)
  temporary = preference(key(slot)) !== value
  if (temporary) volatile.set(slot, p)
  else volatile.delete(slot)
}
export function pin(id: string) {
  if (!applyPatch(p, id)) return false
  save()
  return true
}
let currentRun = ''
let anchor = ''
let fresh: PatchId[] = []
export function unlocks() {
  return fresh
}
export function keepCareer(s: RoomState, me: string, training = false) {
  if (training || s.practicing || s.lesson || !s.runId || !s.world || !['WORLD', 'RECAP'].includes(s.phase))
    return
  if (currentRun !== s.runId) {
    currentRun = s.runId
    fresh = []
    const was = p.pending.some((v) => v.id === currentRun)
    anchor = takeSeat(p, s, me)
    if (!was && s.phase === 'WORLD') save()
  }
  if (s.phase !== 'RECAP' || !anchor || p.seen.includes(currentRun)) return
  // Re-read at the rare commit boundary in case another tab has completed
  // a different game in this profile since this one began.
  const raw = preference(key(slot))
  if (!temporary && raw) p = readCareer(raw)
  if (p.seen.includes(currentRun)) return
  fresh = recordFinish(p, s, anchor)
  save()
}
