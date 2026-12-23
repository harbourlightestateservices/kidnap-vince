import {startPaint,paintTick,paintControl} from './paintball.ts'
import { betweenEvents, openCrew } from '../shared/lateJoin.ts'
import {credit} from './rewards.ts'
import {prizeChoice} from '../shared/crew-roles.ts'
import {prizeTip} from '../shared/gear.ts'
import {resumeNight,type Bookmark} from './bookmark.ts'
import {validRules,sameRules} from '../shared/rules.ts'
import {walletStart} from '../shared/commerce.ts'
import { poses,photoAt } from '../shared/ceremony.ts'
import { newRun, readBook, type Moment } from '../shared/journal.ts'
import { cheerDuration, cheerGap, mayCheer } from '../shared/gallery.ts'
import { patchFor } from '../shared/patches.ts'
import { normalizeStyle } from '../shared/style.ts'
import { vehicleStats, outfitStats, kits } from '../shared/loadout.ts'
import { Street } from './street.ts'
import {
  centre,
  matchBeats,
  catalog,
  finishLine,
  targetOf,
  names,
  rides,
  rideTasks,
  costumes,
  props,
  propGags,
  scenes,
  seasons,
  powers,
  wear,
  cfg,
  active,
  eventName,
  rounds,
  standout,
  timeWindow,
  fullAvailable,
  type GameInput,
  type Player,
  type RoomState,
  type Phase,
  type Cue,
} from '../shared/data.ts'
export { standout }
export const ending = (passed: string[]) => passed.includes('Vince') && passed.length >= 2
export function ballot(
  v: number[][],
  eligible: number,
  length: number,
  multi: boolean,
  rnd: () => number,
  late = false,
  spent = 0,
  topOnly = false,
) {
  const count = (x: number) => v.filter((b) => b.includes(x)).length,
    ids = Array.from({ length }, (_, i) => i)
  const equal =
    v.length === eligible && v.every((a) => a.length === v[0].length && a.every((i) => v[0].includes(i)))
  const most = Math.max(...ids.map(count), count(-1), 0)
  let picks: number[] = []
  if (multi && count(-1) > eligible / 2) picks = []
  else if (multi && eligible === 1 && v.length) picks = v[0]
  else if (multi)
    picks = ids
      .map((i) => ({ i, n: count(i), tie: rnd() }))
      .filter((x) => x.n >= 2)
      .sort((a, b) => b.n - a.n || a.tie - b.tie)
      .slice(0, 3)
      .map((x) => x.i)
  else if (topOnly && most > 0) {
    const best = ids.filter((i) => count(i) === most)
    if (best.length === 1) picks = best
  } else picks = ids.filter((i) => count(i) > eligible / 2)
  const random = !picks.length && !(multi && count(-1) > eligible / 2)
  if (random) {
    const range = topOnly ? ids.filter((i) => count(i) === most) : ids
    picks = [range[Math.floor(rnd() * range.length)]]
  }
  const cost = random
    ? 15
    : equal
      ? 0
      : Math.min(
          14,
          Math.round(
            (late ? 3 : 3 * spent) +
              6 * (1 - v.length / Math.max(1, eligible)) +
              5 * (1 - most / Math.max(1, eligible)),
          ) + 1,
        )
  return { picks, cost, random }
}
function fresh(id: string): Player {
  return {
    id,
    nick: '',
    style:undefined,
    cash:walletStart,
    online: false,
    ready: false,
    caught: '',
    passed: false,
    gear: [],
    score: 0,
    total: 0,
    secondary: 0,
    strikes: 0,
    out: false,
    power: -1,
    used: false,
    status: '',
    last: '',
    hits: 0,
    history: [],
    turn: 0,
    noise: 0,
    tagged: 0,
    finish: 0,
    hook: false,
    lane: 1,
    stirred: false,
    panel: -1,
  }
}
function startState(): RoomState {
  return {
    solo: false,
    listed: false,
    players: names.map(fresh),
    phase: 'LOBBY',
    epoch: 0,
    start: 0,
    end: 0,
    host: '',
    quick: false,
    full: false,
    skill: 1,
    sus: 0,
    logs: [],
    ride: 0,
    outfit: 0,
    props: [],
    scene: 0,
    season: 0,
    setup: false,
    pool: [],
    round: 0,
    locked: [],
    event: 0,
    order: [],
    hand: [],
    turn: '',
    cue: null,
    gag: [],
    snack: 0,
    group: false,
    awards: [],
    skip: [],
    fast: [],
    fastMode: false,
    call: '',
    interrupts: 0,
    lastPhase: '',
    pick: -1,
    bonus: '',
    roll: 0,
    first: '',
    votesDone: false,
  }
}
const ok = (x: any, n: number) => Number.isInteger(x) && x >= 0 && x < n
const arrows = ['←', '↑', '→', '↓']
type Attempt = { value: number; at: number }
type Save = {
  phase: Phase
  left: number
  elapsed: number
  beat: number
  count: number
  next: number
  players: Player[]
}
export class Game {
  s = startState()
  now = 0
  seed: number
  random: () => number
  waiting = new Map<string, string>()
  tokens = new Map<string, string>()
  disconnected = new Map<string, number>()
  votes = new Map<string, number[]>()
  eligible: string[] = []
  beat = 0
  count = 0
  next = 0
  serial = 0
  actions = new Map<string, Attempt>()
  bots = new Map<string, Attempt>()
  used = new Set<number>()
  saved: Save | null = null
  after: 'resume' | 'finish' = 'resume'
  lastInterrupt = -999999
  lastSegment = -5
  segment = 0
  trigger = -1
  readyAt = 0
  street?: Street
  savedNight?:Bookmark
  constructor(
    seed: number,
    public legacyTest = false,
  ) {
    this.s.full = !legacyTest
    this.seed = seed
    this.random = () => {
      this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
      return this.seed / 4294967296
    }
  }
  get live() {
    return this.s.players.filter(active)
  }
  pick(n: number) {
    return Math.floor(this.random() * n)
  }
  shuffle<T>(a: T[]) {
    const r = a.slice()
    for (let i = r.length - 1; i > 0; i--) {
      const j = this.pick(i + 1)
      ;[r[i], r[j]] = [r[j], r[i]]
    }
    return r
  }
  seat(key: string) {
    return this.s.players.find((p) => p.id === this.tokens.get(key))
  }
  canEnter(token?: unknown) {
    if (typeof token === 'string' && this.tokens.has(token)) return true
    if (this.s.solo) return !this.tokens.size
    if (this.s.roomLocked) return false
    // Reserve six sockets for players even if one is currently offline.
    return this.waiting.size < 10 || (this.s.phase === 'LOBBY' &&
      this.s.players.some((p, i) => !p.nick && !this.s.resume?.locked?.[i]))
  }
  join(key: string, nick: string) {
    const s = this.s
    let p = this.seat(key)
    if (!this.canEnter(key)) return ''
    if (!p && s.phase === 'LOBBY' && (!s.solo || !this.tokens.size)) {
      const old=this.savedNight?.state
      if(old&&!this.tokens.size){
        const previous=old.players.findIndex(q=>q.id===old.host&&active(q))
        p=s.players[previous>=0?previous:old.players.findIndex(active)]
      }
      p ??= s.players.find((p, i) => !p.nick && !s.resume?.locked?.[i])
    }
    if (!p) {
      if (!s.solo) this.waiting.set(key, nick)
      return ''
    }
    this.waiting.delete(key)
    if (!p.nick) {
      p.nick = nick.slice(0, 18) || 'Guest'
      this.tokens.set(key, p.id)
    }
    this.street?.reconnect(names.indexOf(p.id))
    p.online = true
    delete p.away
    this.disconnected.delete(key)
    if (!s.host) s.host = p.id
    return p.id
  }
  drop(key: string, temporary = true) {
    this.waiting.delete(key)
    const p = this.seat(key)
    if (!p) return
    this.street?.drop(names.indexOf(p.id),temporary)
    p.online = false
    delete p.away
    this.disconnected.set(key, this.now)
    if (this.s.phase === 'LOBBY') p.ready = false
    if (p.id === this.s.host) this.s.host = this.s.players.find((a) => a.online)?.id || ''
  }
  forget(key: string) {
    this.waiting.delete(key)
    const p = this.seat(key)
    if (p) {
      if (p.online) this.drop(key, false)
      this.tokens.delete(key)
      this.disconnected.delete(key)
      if (this.s.phase === 'LOBBY') {
        Object.assign(p, fresh(p.id))
      } else {
        // A deliberate departure retires the connection in every phase.
        // Keep the character and their progress in the current activity.
        p.nick = ''
        if (this.s.phase === 'VOTE' && !this.votes.has(p.id))
          this.eligible = this.eligible.filter(id => id !== p.id)
      }
    }
  }
  lastCheer = new Map<number,number>()
  tallies = readBook()
  creditMoment(i: number, kind: Moment) {
    if (!Number.isInteger(i) || !this.tallies[i]) return
    const row = this.tallies[i]
    row[kind] = Math.min(9999, (row[kind] || 0) + 1)
  }
  log(reason: string, amount = 0) {
    const s = this.s
    const delta = Math.max(-s.sus, Math.min(amount, cfg.susMax - s.sus))
    s.sus += delta
    if (delta < 0) this.street?.side.trimClock(s.sus)
    const shown=Math.round(delta*100)/100
    s.logs.unshift(reason + (shown ? (shown > 0 ? '  +' : '  ') + shown + ' Sus' : ''))
    s.logs.length = Math.min(12, s.logs.length)
  }
  phase(phase: Phase, ms: number) {
    const s = this.s
    s.phase = phase
    s.epoch++
    s.start = this.now
    s.end = ms ? this.now + ms : 0
    s.cue = null
    s.skip = []
    s.turn = ''
    this.actions.clear()
    this.bots.clear()
  }
  input(key: string, m: GameInput, lag = cfg.latency) {
    if (
      this.s.phase === 'LOBBY' &&
      this.waiting.has(key) &&
      m?.type === 'claim' &&
      this.s.players.some((p, i) => p.id === m.value && !p.nick && !this.s.resume?.locked?.[i])
    )
      this.join(key, this.waiting.get(key)!)
    const p = this.seat(key),
      s = this.s
    if (m?.type === 'cheer' && m.epoch === s.epoch && (p?.online || this.waiting.has(key))) {
      const from = p ? s.players.indexOf(p) : -1, to = names.indexOf(m.value)
      if (!mayCheer(s, from, to) || (s.cheer && this.now < s.cheer.at + cheerDuration) ||
         this.now < (this.lastCheer.get(from) ?? -Infinity) + cheerGap) return
      this.lastCheer.set(from, this.now)
      s.cheer = { from, to, at: this.now }
      this.creditMoment(from, 'cheer')
      return
    }
    if (!p && m?.type === 'standin' && m.epoch === s.epoch &&
      this.street && this.waiting.has(key) && betweenEvents(s)) {
      const npc = openCrew(s).find(a => a.id === m.value)
      if (!npc) return
      npc.nick = this.waiting.get(key)!.slice(0,18) || 'Guest'
      this.waiting.delete(key)
      this.tokens.set(key,npc.id)
      this.join(key,npc.nick)
      s.fast = []
      s.fastMode = false
      this.street.say(npc.nick + ' joined as ' + npc.id)
      return
    }
    if (!p?.online || !m || typeof m.type !== 'string') return
    const v = m.value,
      host = p.id === s.host
    if (m.type === 'lock' || m.type === 'handoff' || m.type === 'remove') {
      if (!host || s.solo || m.epoch !== s.epoch) return
      if (m.type === 'lock') {
        s.roomLocked = !s.roomLocked
        return
      }
      const target = s.players.find(a => a.id === v && a.online && a !== p)
      if (!target) return
      if (m.type === 'handoff') {
        if (!target.away) s.host = target.id
        return
      }
      const removed = [...this.tokens].find(([, id]) => id === target.id)?.[0]
      if (!removed) return
      // Nicknames are disposable. Close admission until the host reopens
      // it, without stranding friends who already hold a reservation.
      s.roomLocked = true
      this.forget(removed)
      return { removed }
    }
    if (s.phase === 'LOBBY') {
      if (m.type === 'claim' && names.includes(v)) {
        const a = s.players.find((a) => a.id === v)!
        if (a.nick || s.resume?.locked?.[s.players.indexOf(a)]) return
        a.online = true
        a.nick = p.nick
        this.tokens.set(key, v)
        if (host) s.host = v
        Object.assign(p, fresh(p.id))
      }
      if (m.type === 'patch' && (v === '' || patchFor(v))) p.patch = v || undefined
      if (m.type === 'style') p.style = normalizeStyle(v)
      if (m.type === 'ready') p.ready = !p.ready
      if (host && m.type === 'option'&&!this.savedNight) {
        if (!this.legacyTest && [0,1,2,3].includes(v?.paint) && (!v.paint||s.players.filter(a=>a.online).length<=v.paint*2)) {
          if((s.paintSize||0)!==v.paint)for(const a of s.players)if(a.id!==s.host)a.ready=false
          s.paintSize=v.paint||undefined
        }
        if (!this.legacyTest && typeof v === 'object' && [3,6,11].includes(v?.night)) {
          s.night=v.night
          s.skill=v.night===3?0:v.night===11?2:1
        }
        if (!this.legacyTest && validRules(v?.rules) && !sameRules(s.rules, v.rules)) {
          s.rules = sameRules(v.rules) ? undefined : { ...v.rules }
          for(const a of s.players) if(a.id!==s.host) a.ready=false
        }
        if (v === 'quick') s.quick = !s.quick
        if (typeof v === 'object' && ok(v?.ride, rides.length)) s.ride = v.ride
        if (v === 'full' && fullAvailable && this.legacyTest) s.full = !s.full
        if (ok(v, 3)) s.skill = v
      }
      if (host && m.type === 'start' && s.players.filter((a) => a.online).every((a) => a.ready)) {
        // A guest refreshing as we start keeps their reserved character.
        if(this.savedNight)return resumeNight(this,this.savedNight)
        if(s.paintSize){
          if(s.players.filter(a=>a.online).length<=s.paintSize*2)startPaint(this,s.paintSize)
          return
        }
        if (s.quick) {
          s.ride = this.legacyTest ? this.pick(rides.length) : s.ride
          s.outfit = this.pick(costumes.length)
          if (this.legacyTest) s.props = this.shuffle(props.map((_, i) => i)).slice(0, 2)
          else s.kit = this.pick(kits.length)
          this.setup()
          this.open()
        } else this.poll()
      }
      return
    }
    if (m.epoch !== s.epoch) return
    if(s.phase==='PAINTBALL')return paintControl(this,s.players.indexOf(p),m)
    if (s.phase === 'RECAP' && m.type === 'rematch' && host) {
      this.reset()
      return
    }
    if (m.type === 'fast' && !s.players.some((a) => active(a) && a.nick) && p.caught) {
      if (!s.fast.includes(p.id)) s.fast.push(p.id)
      s.fastMode = s.players.filter((a) => a.online).every((a) => s.fast.includes(a.id))
      return
    }
    if (m.type === 'standin' && p.caught && s.phase === 'WORLD' && this.street) {
      // Move the connection, never the characters' inventory, score or jail record.
      // A disconnected friend's reserved seat retains its nickname.
      const slot = s.players.findIndex((a) => a.id === v && active(a) && !a.nick && !a.online)
      if (slot < 0 || s.world?.step === 'morning') return
      const next = s.players[slot]
      next.nick = p.nick
      next.online = true
      this.tokens.set(key, next.id)
      if (host) s.host = next.id
      p.online = false
      p.nick = ''
      s.fast = []
      s.fastMode = false
      this.street.pads[names.indexOf(p.id)].hold = false
      this.street.reconnect(slot)
      this.street.say(next.nick + ' is playing as ' + next.id)
      return
    }
    if (p.caught && s.phase === 'WORLD' && m.type === 'jailKnock') {
      this.street?.jail.knock(names.indexOf(p.id))
      return
    }
    if (p.caught) return
    if (s.phase === 'WORLD') {
      this.street?.control(p, m)
      return
    }
    if (s.phase==='WEDDING' && m.type==='photoPose' && p.passed && this.now<photoAt(s) && ok(v,poses.length)) {
      p.pose=v
      return
    }
    if (m.type === 'skip' && ['REVEAL', 'INTRO', 'WEDDING', 'MORNING'].includes(s.phase) && !s.cue) {
      if (!s.skip.includes(p.id)) s.skip.push(p.id)
      if (s.players.filter((a) => a.online && !a.caught).every((a) => s.skip.includes(a.id))) {
        if (s.phase === 'REVEAL' && this.beat === 0) {
          this.next = this.now
          s.start = this.now - 10900
          s.end = this.now + 8700
        } else s.end = this.now
      }
      return
    }
    if (!active(p)) return
    if (s.phase === 'VOTE' && this.now < s.end) {
      if (m.type === 'setup' && p.id === 'Vince' && !s.setup) {
        if (v === 'random') this.setup()
        else if (
          ok(v?.scene, scenes.length) &&
          ok(v?.season, seasons.length) &&
          Array.isArray(v?.pool) &&
          v.pool.length === 2 &&
          new Set(v.pool).size === 2 &&
          v.pool.every((i: number) => ok(i, powers.length))
        )
          this.setup(v)
      }
      if (m.type === 'vote' && this.eligible.includes(p.id) && !this.votes.has(p.id) && !s.votesDone) {
        const len = [rides, costumes, this.legacyTest ? props : kits][s.round].length
        if (
          !Array.isArray(v) ||
          !v.length ||
          v.length > (this.legacyTest && s.round === 2 ? 3 : 1) ||
          new Set(v).size !== v.length ||
          !v.every((i) => ok(i, len) || (this.legacyTest && s.round === 2 && i === -1 && v.length === 1))
        )
          return
        this.votes.set(p.id, [...v])
        s.locked.push(p.id)
      }
      this.pollTick()
      return
    }
    if (
      m.type === 'draft' &&
      s.phase === 'DRAFT' &&
      p.id === s.turn &&
      this.now < s.end &&
      s.hand.includes(v)
    ) {
      this.choose(p, v)
      return
    }
    if (m.type === 'call' && p.id === 'Vince' && s.phase === 'RESULTS' && !s.call && this.now < s.end) {
      if (v === 'bonus' || (ok(v, 3) && (!s.full || s.event < rounds(s) - 1)))
        s.call = v === 'bonus' ? 'bonus' : 'snack' + v
      return
    }
    if (
      m.type === 'treat' &&
      s.phase === 'SNACK' &&
      this.now < s.end &&
      ok(v, 3) &&
      !this.votes.has(p.id) &&
      s.pick < 0
    ) {
      this.votes.set(p.id, [v])
      s.locked.push(p.id)
      return
    }
    if (
      m.type === 'power' &&
      !p.used &&
      s.pool.includes(v) &&
      s.cue &&
      m.id === s.cue.id &&
      !this.actions.has(p.id)
    ) {
      if (v === 0 && !p.status) return
      if (v === 0) p.status = ''
      p.power = v
      p.used = true
      p.last = ['Cleared', 'Warmed up', 'Retry armed'][v]
      return
    }
    const c = s.cue
    if (
      m.type === 'hit' &&
      c &&
      m.id === c.id &&
      ok(v, c.choices.length) &&
      !this.actions.has(p.id) &&
      !p.out &&
      !(s.phase === 'REVEAL' && p.id === 'Vince') &&
      Number.isFinite(m.at)
    ) {
      const t = Math.max(this.now - Math.min(cfg.latency, lag), Math.min(this.now, m.at!))
      if (t < centre(s, p) - 1400 || t > centre(s, p) + timeWindow(s, p)) return
      this.actions.set(p.id, { value: v, at: t })
      p.turn = c.id
    }
  }
  reset() {
    this.street = undefined
    const old = this.s
    this.s = startState()
    this.s.epoch = old.epoch + 1
    this.s.host = old.host
    this.s.solo = old.solo
    this.s.listed = old.listed
    this.s.roomLocked = old.roomLocked
    this.s.full = old.full
    this.s.night = old.night
    this.s.quick = old.quick
    this.s.ride = old.ride
    this.s.skill = old.skill
    this.s.rules = old.rules
    for (const p of old.players) {
      if (p.online) Object.assign(this.s.players[names.indexOf(p.id)], { online: true, nick: p.nick, style: p.style, patch: p.patch })
    }
    for (const k of this.disconnected.keys()) this.tokens.delete(k)
    this.disconnected.clear()
    for (const [key, nick] of [...this.waiting]) this.join(key, nick)
    this.saved = null
    this.used.clear()
    this.lastInterrupt = -999999
    this.segment = 0
    this.lastSegment = -5
    this.trigger = -1
    this.votes.clear()
  }
  setup(v?: any) {
    const s = this.s
    s.scene = v?.scene ?? this.pick(scenes.length)
    s.season = v?.season ?? this.pick(seasons.length)
    s.pool = v?.pool ?? this.shuffle([0, 1, 2]).slice(0, 2)
    s.setup = true
  }
  poll() {
    const s = this.s
    delete s.reveal
    this.phase('VOTE', cfg.vote)
    s.locked = []
    s.votesDone = false
    this.votes.clear()
    this.eligible = s.players.filter((p) => p.online && p.id !== 'Vince').map((p) => p.id)
    if (!s.players[5].online && !s.setup) this.setup()
  }
  pollTick() {
    const s = this.s,
      late = this.now >= s.end,
      all = this.eligible.length === this.votes.size && (s.setup || this.eligible.length > 0)
    if (s.reveal) {
      if (!late) return
      delete s.reveal
      if (s.round < 2) {
        s.round++
        this.poll()
        return
      }
      if (!s.setup) this.setup()
      this.open()
      return
    }
    if (!s.votesDone && (late || all)) {
      const len = [rides, costumes, this.legacyTest ? props : kits][s.round].length
      const res = this.eligible.length
        ? ballot(
            [...this.votes.values()],
            this.eligible.length,
            len,
            this.legacyTest && s.round === 2,
            this.random,
            late,
            (this.now - s.start) / cfg.vote,
            !this.legacyTest,
          )
        : { picks: [this.pick(len)], random: false, cost: 0 }
      if (!s.round) s.ride = res.picks[0]
      else if (s.round === 1) s.outfit = res.picks[0]
      else if (this.legacyTest) s.props = res.picks
      else s.kit = res.picks[0]
      this.log(
        ['Ride', 'Outfit', this.legacyTest ? 'Props' : 'Supply kit'][s.round] +
          (res.random ? ' • split vote, lucky draw' : res.cost ? ' • scattered votes' : ' • everyone agreed'),
        res.cost,
      )
      s.votesDone = true
      if (!this.legacyTest) {
        s.start = this.now
        const until = this.now + 4500
        s.reveal = {
          round: s.round,
          picks: Object.fromEntries(this.eligible.map((id) => [id, this.votes.get(id)?.[0] ?? -1])),
          winner: res.picks[0],
          until,
        }
        s.end = until
        return
      }
      if ((!this.legacyTest || s.full) && s.round < 2) {
        s.round++
        this.poll()
        return
      }
    }
    if (late && !s.setup) this.setup()
    if (s.votesDone && s.setup) this.open()
  }
  open() {
    this.s.runId = newRun()
    this.tallies = readBook()
    this.lastCheer.clear()
    if (!this.legacyTest) {
      const s = this.s
      if(s.rules) for(const a of s.players) a.cash=s.rules.wallet
      s.kit ??= this.pick(kits.length)
      this.log('Crew rolls out', 6)
      this.log(rides[s.ride], vehicleStats[s.ride].sus)
      this.log(costumes[s.outfit], outfitStats[s.outfit].sus)
      this.street = new Street(this)
      return
    }
    this.phase('REVEAL', cfg.reveal)
    this.beat = 0
    this.count = 1
    this.next = this.now + 10900
    this.planInterrupt()
    this.s.logs.unshift('Vince is in on the surprise. The outfit is another story.')
  }
  intro() {
    this.phase('INTRO', cfg.intro)
    this.s.players.forEach((p) => {
      p.tagged = 0
      p.hook = false
      p.lane = 1
      p.finish = 0
      p.score = 0
      p.secondary = 0
      p.strikes = 0
      p.out = false
      p.hits = 0
      p.last = ''
    })
  }
  planInterrupt() {
    const s = this.s
    this.segment++
    this.trigger = -1
    if (
      s.full
        ? this.segment - this.lastSegment > 1 &&
          this.now - this.lastInterrupt >= cfg.cooldown &&
          this.random() < 0.16 + s.sus * 0.006
        : s.phase === 'TRAVEL'
    )
      this.trigger =
        s.phase === 'SNACK' ? 0 : Math.max(1, Math.floor(this.count * (0.31 + this.random() * 0.38)))
  }
  play(ph: Phase, count: number) {
    this.phase(ph, 0)
    this.count = count
    this.beat = 0
    this.next = this.now + 850
    this.live.forEach((p) => {
      p.strikes = 0
      p.out = false
      p.last = ''
    })
    if (['EVENT', 'HOME', 'TRAVEL'].includes(ph)) this.planInterrupt()
    else this.trigger = -1
  }
  makeCue() {
    const s = this.s,
      i = this.beat
    let label = '',
      choices = arrows,
      dir = this.pick(4),
      span: number = cfg.window,
      lead = cfg.lead,
      extra = 0
    if (s.phase === 'REVEAL') {
      label = 'Unroll the banner'
      choices = ['REVEAL']
      dir = 0
      span = 650
      lead = 1950
    }
    if (s.phase === 'EVENT' || s.phase === 'BONUS') {
      label = 'Lean with the bull'
      lead = 1810 - 65 * i
      span = Math.max(cfg.minWindow, 585 - 16 * i)
    }
    if (s.phase === 'EVENT' && s.full) {
      switch (s.event) {
        case 0:
          label = 'Release at the centre'
          choices = ['Release']
          dir = 0
          lead = cfg.axeLead
          span = 1030
          break
        case 1:
          label = 'Tag the lit zone'
          choices = ['Star', 'Bolt', 'Moon']
          dir = this.pick(3)
          extra = this.pick(Math.max(1, this.live.length - 1))
          lead = 1280
          break
        case 2:
          label = i % 2 ? 'Balance tension' : 'Bite! Hook the fish'
          choices = i % 2 ? ['Ease', 'Reel'] : ['Hook']
          dir = this.pick(choices.length)
          lead = i % 2 ? 1360 : 1220 + this.pick(495)
          extra = 2 + this.pick(6)
          break
        case 3:
          label = 'Through the gate'
          choices = ['Left', 'Centre', 'Right']
          dir = this.pick(3)
          lead = 1380 - 20 * i
          break
      }
    }
    if (s.phase === 'TRAVEL' || s.phase === 'HOME') {
      label = rideTasks[s.ride]
      lead = 1250 + this.pick(411)
      choices = [
        ['Left', 'Centre', 'Right'],
        ['Catch', 'Duck'],
        ['Left', 'Right'],
        ['Back', 'Play', 'Next'],
        ['Bell', 'Wave'],
        ['Steady', 'Tilt'],
        ['Catch', 'Bounce'],
        ['Pedal'],
        ['Clink', 'Cheers'],
        ['Do', 'Re', 'Mi'],
      ][s.ride]
      dir = this.pick(choices.length)
    }
    if (s.phase === 'ENCOUNTER') {
      label = ['Painted wave', 'Singing cod', 'Disco cloud'][dir % 3]
      dir %= 3
      choices = ['Wave', 'Cod', 'Cloud']
      span = Math.max(470, 650 - 34 * s.interrupts)
      lead = Math.max(1050, 1870 - 100 * s.interrupts)
    }
    if (s.phase === 'BEDROOM') {
      label = ['Turn the knob', 'Tiptoe across', 'Slide into bed', 'Quiet now'][Math.min(i, 3)]
      choices = ['Hush']
      dir = 0
      lead = 1990 + this.pick(650)
      span = 505
    }
    if (s.phase === 'ENCOUNTER') lead += this.pick(Math.min(485, s.interrupts * 140))
    const c = (s.cue = {
      id: ++this.serial,
      number: i + 1,
      count: this.count,
      label,
      key: dir,
      at: this.now + lead,
      span,
      choices,
      extra,
    })
    this.actions.clear()
    this.bots.clear()
    for (const p of this.live) {
      p.turn = 0
      p.last = ''
      if (!p.online) this.bot(p, c)
    }
  }
  bot(p: Player, c: Cue) {
    const sigma = 1 - cfg.npc[this.s.skill]
    const a = this.random(),
      err = a < sigma ? c.span + 155 : this.pick(Math.max(140, Math.floor(c.span * 0.84)))
    this.bots.set(p.id, { at: centre(this.s, p) + err * (this.random() < 0.5 ? -1 : 1), value: c.key })
  }

  resolve() {
    const s = this.s,
      c = s.cue!,
      fallen: string[] = [],
      tags: string[] = []
    let misses = 0
    for (const p of this.live) {
      if (p.out || (s.phase === 'REVEAL' && p.id === 'Vince')) continue
      const a = this.actions.get(p.id)
      const dx = a ? Math.abs(a.at - centre(s, p)) : 99999
      let good = !!a && a.value === c.key && dx <= timeWindow(s, p)
      if (!good && p.power === 2) {
        good = true
        p.power = -1
        p.last = 'Chicken save!'
      } else p.last = good ? (dx <= 160 ? 'Perfect!' : 'Nice!') : 'Miss'
      if (p.power === 1) p.power = -1
      if (!good) misses++
      if (s.phase === 'EVENT' && s.full && s.event !== 4) {
        const sharp = dx <= cfg.precision,
          precision = Math.max(0, c.span - dx)
        if (good) p.hits++
        switch (s.event) {
          case 0: {
            const points = good ? (sharp ? 10 : dx < 415 ? 8 : dx < 709 ? 5 : 2) : 0
            p.score += points
            p.secondary += good ? precision : 0
            p.last = points === 10 ? 'Bullseye! +10' : points ? 'Ring +' + points : 'Wide!'
            break
          }
          case 1:
            if (good) {
              const target = targetOf(s, p, c)
              if (target !== p.id) tags.push(target)
              p.score += sharp ? 3 : 2
              p.secondary += precision
              p.last = 'Tagged ' + (target === p.id ? 'the star' : target) + '!'
            }
            break
          case 2:
            if (c.number % 2) {
              p.hook = good
              p.last = good ? 'Hooked!' : 'It got away'
            } else {
              if (p.hook && good) {
                p.score++
                p.secondary += c.extra
                p.last = 'Landed a ' + c.extra + ' kg cod!'
              } else p.last = 'Slack line'
              p.hook = false
            }
            break
          case 3:
            if (a) p.lane = a.value
            if (good) {
              p.score = Math.min(finishLine, p.score + (sharp ? 2 : 1))
              p.last = sharp ? 'Boost! +2' : 'Gate! +1'
              p.secondary += precision
              if (p.score === finishLine) {
                p.finish = c.number
                p.out = true
                p.last = 'Finish line!'
              }
            } else p.last = 'Missed gate'
            break
        }
      } else if (s.phase === 'EVENT' || s.phase === 'BONUS') {
        if (good) {
          p.hits++
          p.secondary += Math.max(0, 550 - dx)
          p.strikes = 0
        } else if (++p.strikes > 1) {
          p.out = true
          p.last = 'Tossed!'
        } else p.last = 'Wobble • recover!'
        if (!p.out && s.phase === 'EVENT') p.score++
      }
      if (s.phase === 'ENCOUNTER' || s.phase === 'BEDROOM') {
        if (s.phase === 'ENCOUNTER' && a) p.panel = a.value
        if (good) {
          if (p.strikes) p.last = 'Saved!'
          p.strikes = 0
          p.noise = 0
        } else if (p.strikes || (s.phase === 'BEDROOM' && p.stirred)) {
          fallen.push(p.id)
        } else {
          if (s.phase === 'BEDROOM') p.stirred = true
          p.strikes = 1
          p.noise = 1
          p.last = s.phase === 'BEDROOM' ? 'Baby stirring!' : 'Spotted!'
        }
      }
    }
    if (s.phase === 'EVENT' && s.full && s.event === 1)
      for (const p of this.live) {
        if (p.out) {
          p.out = false
          p.last = 'Back in!'
          continue
        }
        p.tagged += tags.filter((id) => id === p.id).length
        if (p.tagged >= 2) {
          p.out = true
          p.tagged = 0
          p.last = 'Recharge • one beat'
        }
      }
    this.beat++
    s.cue = null
    this.next = this.now + cfg.between
    if (s.phase === 'REVEAL') {
      this.log(misses ? 'A banner upside down' : 'Surprise landed!', misses * 2)
      if (s.props.length)
        this.log(
          s.props.map((i) => propGags[i]).join(' '),
          s.props.reduce((sum, x) => sum + catalog.prop[x].modifier, 0),
        )
      if (this.trigger === this.beat) {
        this.trigger = -1
        this.interrupt()
      }
      return
    }
    if ((s.phase === 'HOME' || s.phase === 'TRAVEL') && misses) this.log('Wobbly ride', Math.min(3, misses))
    if (s.phase === 'ENCOUNTER' || s.phase === 'BEDROOM') {
      const bed = s.phase === 'BEDROOM'
      if (this.beat >= this.count) {
        for (const p of this.live)
          if (!p.strikes) {
            if (bed) p.passed = true
            else p.out = true
          }
        if (this.live.some((p) => p.strikes && !fallen.includes(p.id))) this.count++
      }
      if (fallen.length) {
        this.catchGroup(fallen, bed)
        return
      }
      if (this.beat >= this.count) {
        if (bed) this.morning()
        else this.resume()
        return
      }
    }
    if (this.trigger === this.beat && this.beat < this.count) {
      this.trigger = -1
      this.interrupt()
      return
    }
    if (
      this.beat >= this.count ||
      (s.phase === 'EVENT' && (!s.full || s.event !== 1) && this.live.every((p) => p.out))
    )
      this.finishPlay()
  }
  finishPlay() {
    const s = this.s
    if (s.phase === 'EVENT') {
      const sorted = this.shuffle(this.live).sort(
        (a, b) =>
          b.score - a.score ||
          a.finish - b.finish ||
          (s.full && s.event !== 4
            ? b.secondary - a.secondary || b.hits - a.hits
            : b.hits - a.hits || b.secondary - a.secondary),
      )
      s.order = sorted.map((p) => p.id)
      for (const p of sorted) {
        p.history.push(p.score)
        p.total += p.score
        p.out = false
      }
      this.phase('RESULTS', cfg.results)
      return
    }
    if (s.phase === 'BONUS') {
      s.bonus = this.shuffle(this.live).sort((a, b) => b.hits - a.hits || b.secondary - a.secondary)[0].id
      this.draft()
      return
    }
    if (s.phase === 'TRAVEL') {
      this.live.forEach((p) => (p.status = ''))
      this.phase('SNACK', cfg.snack)
      s.locked = []
      this.votes.clear()
      s.pick = -1
      if (s.call.startsWith('snack')) {
        s.pick = +s.call.slice(-1)
        s.call = 'used'
      }
      this.planInterrupt()
      return
    }
    if (s.phase === 'HOME') {
      this.live.forEach((p) => (p.status = ''))
      this.play('BEDROOM', 3)
    }
  }
  prepareDraft() {
    const s = this.s
    s.draftPicks = {}
    s.draftTimeouts = []
    s.order = s.order.filter((id) => !s.players.find((a) => a.id === id)?.caught)
    const all = wear.map((_, i) => i)
    const fresh = this.shuffle(all.filter(i=>!this.used.has(i)))
    // Eleven rounds need up to 66 picks. Finish a bag before refilling.
    // Keep the current hand distinct and avoid items already worn by its first picker.
    if (fresh.length < s.order.length) {
      this.used.clear()
      const first = s.players.find(p=>p.id===s.order[0])
      const refill=this.shuffle(all.filter(id=>!fresh.includes(id)))
      refill.sort((a,b)=>Number(!!first?.gear.includes(a))-Number(!!first?.gear.includes(b)))
      fresh.push(...refill)
    }
    s.hand=fresh.slice(0,s.order.length)
  }
  draft() {
    this.prepareDraft()
    this.draftTurn()
  }
  draftTurn() {
    const s = this.s
    if (!s.hand.length) {
      if (this.street) {
        this.phase('WORLD', 0)
        this.street.nextLeg()
        return
      }
      if (s.full && s.event === rounds(s) - 1) this.play('HOME', 5)
      else this.play('TRAVEL', 5)
      return
    }
    this.phase('DRAFT', cfg.draft)
    s.turn = s.order[s.order.length - s.hand.length]
  }
  choose(p: Player, v: number) {
    const s = this.s
    this.used.add(v)
    if (s.draftPicks) s.draftPicks[p.id] = v
    p.gear.push(v)
    if (s.world?.city) credit(p,prizeTip(v))
    s.hand.splice(s.hand.indexOf(v), 1)
    this.log(p.id + (s.draftTimeouts?.includes(p.id) ? ' timed out and got ' : ' picked ') + wear[v].name)
    this.draftTurn()
  }
  interrupt() {
    const s = this.s
    if (this.saved || !['EVENT', 'REVEAL', 'SNACK', 'TRAVEL', 'HOME'].includes(s.phase) || s.cue) return
    this.saved = {
      phase: s.phase,
      left: s.end ? Math.max(1, s.end - this.now) : 0,
      elapsed: this.now - s.start,
      beat: this.beat,
      count: this.count,
      next: Math.max(0, this.next - this.now),
      players: structuredClone(s.players),
    }
    s.lastPhase = s.phase
    s.interrupts++
    this.lastSegment = this.segment
    this.play('ENCOUNTER', Math.min(6, 2 + s.interrupts))
    this.next = this.now + 2650
  }
  resume() {
    const s = this.s,
      k = this.saved!
    this.saved = null
    this.lastInterrupt = this.now
    this.phase(k.phase, k.left)
    s.start = this.now - k.elapsed
    this.beat = k.beat
    this.count = k.count
    this.next = this.now + Math.max(k.next, 750)
    this.trigger = -1
    for (const p of this.live) {
      let b = k.players[names.indexOf(p.id)]
      p.strikes = b.strikes
      p.out = b.out
      p.noise = b.noise
      p.last = 'All clear'
    }
  }
  catchGroup(ids: string[], bed: boolean) {
    const s = this.s
    for (const p of this.live)
      if (ids.includes(p.id)) {
        p.caught = bed ? 'Bedroom' : s.lastPhase === 'EVENT' ? eventName(s) : s.lastPhase
        p.last = 'Caught'
        if (!s.first) s.first = p.id
      }
    s.gag = ids
    this.after = bed ? 'finish' : 'resume'
    this.phase('CAUGHT', cfg.caught)
  }
  morning() {
    const s = this.s
    s.tallies = readBook(this.tallies)
    s.group = ending(s.players.filter((p) => p.passed).map((p) => p.id))
    if (s.players.some((p) => p.passed)) this.phase('MORNING', 4600)
    else this.recap()
  }
  recap() {
    const s = this.s
    this.phase('RECAP', 0)
    s.tallies = readBook(this.tallies)
    s.awards = []
    if(s.paintResult){
      const r=s.paintResult
      s.awards.push('Last Call • Crew '+r.score[0]+' – '+r.score[1]+' SWAT')
      if(r.outs)s.awards.push('Top marker • '+names[r.best]+' · '+r.outs+' outs')
    }
    if (s.first) s.awards.push('First One Caught — ' + s.first)
    if (s.world?.people[5].escapes) s.awards.push('Vince escaped ' + (s.world.people[5].escapes === 1 ? 'once' : s.world.people[5].escapes + ' times'))
    if (s.world && s.interrupts) s.awards.push('SWAT raids · ' + s.interrupts)
    if (s.bonus) s.awards.push('Overtime Legend — ' + s.bonus)
    const dressed = s.players
      .filter((p) => p.gear.length)
      .sort((a, b) => standout(b.gear) - standout(a.gear))[0]
    if (dressed) s.awards.push('Best Dressed, Technically — ' + dressed.id)
    const high = Math.max(...s.players.map(p => p.total))
    if (high > 0) s.awards.push('High Score — ' + s.players.filter(p => p.total === high).map(p => p.id).join(' & '))
  }
  advance(now: number) {
    const step = Math.max(0, Math.min(100, now - this.now)) / 1000
    this.now = now
    const s = this.s,
      dt = now - s.start,
      due = now >= s.end
    if (s.phase === 'LOBBY') {
      for (const [k, t] of this.disconnected)
        if (now - t >= 30000) this.forget(k)
      return
    }
    if (s.phase==='PAINTBALL')return paintTick(this,step)
    if (s.phase === 'WORLD' && this.street) {
      if (s.cheer && this.now >= s.cheer.at + cheerDuration) delete s.cheer
      this.street.tick(step)
      return
    }
    if (s.phase === 'RECAP') return
    if (s.phase === 'VOTE') {
      this.pollTick()
      return
    }
    if (s.phase === 'INTRO') {
      if (due) this.play('EVENT', matchBeats[s.full ? s.event : 4])
      return
    }
    if (s.phase === 'RESULTS') {
      if (!s.players[5].online && !s.players[5].caught && !s.call && dt >= 1500)
        s.call =
          this.random() < 0.4 || (s.full && s.event === rounds(s) - 1) ? 'bonus' : 'snack' + this.pick(3)
      if (due) {
        if (s.call === 'bonus') {
          s.call = 'used'
          this.live.forEach((p) => {
            p.hits = 0
            p.secondary = 0
          })
          this.play('BONUS', 3)
        } else this.draft()
      }
      return
    }
    if (s.phase === 'DRAFT') {
      const p = s.players.find((a) => a.id === s.turn)!
      // A disconnected human still owns the seat until the original deadline.
      if (due) {
        s.draftTimeouts?.push(p.id)
        this.choose(p, s.hand[this.pick(s.hand.length)])
      } else if (!p.online && !p.nick && dt >= (this.legacyTest ? 790 : 1650)) {
        const hand = this.shuffle(s.hand)
        this.choose(p, s.world?.city ? prizeChoice(s,names.indexOf(p.id),hand) :
          hand.sort((a,b)=>wear[a].rating-wear[b].rating)[0])
      }
      return
    }
    if (s.phase === 'SNACK') {
      if (dt > 2500 && this.trigger === 0) {
        this.trigger = -1
        this.interrupt()
        return
      }
      if (dt >= 6200 && s.pick < 0) {
        const a = this.live.map((p) => this.votes.get(p.id)?.[0] ?? this.pick(3))
        s.pick = this.shuffle(a).sort(
          (x, y) => a.filter((z) => z === y).length - a.filter((z) => z === x).length,
        )[0]
      }
      if (due) {
        if (s.pick === 0) this.live.forEach((p) => (p.status = 'Brain Freeze'))
        this.log(
          ['Brain Freeze • a change of rhythm', 'Fizzy chorus', 'Crumbs everywhere'][s.pick],
          [0, 2, 1][s.pick],
        )
        if (s.full && s.event < rounds(s) - 1) {
          s.event++
          this.intro()
        } else this.play('HOME', 5)
      }
      return
    }
    if (s.phase === 'CAUGHT') {
      if (due) {
        if (!this.live.length) {
          if (this.after === 'finish') this.morning()
          else this.recap()
          return
        }
        if (this.beat >= this.count) {
          if (this.after === 'finish') this.morning()
          else this.resume()
          return
        }
        this.phase(this.after === 'finish' ? 'BEDROOM' : 'ENCOUNTER', 0)
        this.next = now + 800
      }
      return
    }
    if (s.phase === 'MORNING') {
      if (due) {
        if (s.group) this.phase('WEDDING', cfg.wedding)
        else this.recap()
      }
      return
    }
    if (s.phase === 'WEDDING') {
      if (due) this.recap()
      return
    }
    if (s.phase === 'REVEAL' && this.beat > 0) {
      if (due) this.intro()
      return
    }
    if (!s.cue) {
      if (now >= this.next) this.makeCue()
      return
    }
    const c = s.cue
    for (const p of this.live)
      if (!p.online && !p.out && !this.actions.has(p.id)) {
        if (!this.bots.has(p.id)) this.bot(p, c)
        const b = this.bots.get(p.id)!
        if (now >= b.at) {
          this.actions.set(p.id, b)
          p.turn = c.id
        }
      }
    if (
      now >
      c.at +
        c.span +
        cfg.latency +
        (this.live.some((p) => p.power === 1) ? 300 : 0) +
        (this.live.some((p) => p.status) ? 250 : 0)
    )
      this.resolve()
  }
}
