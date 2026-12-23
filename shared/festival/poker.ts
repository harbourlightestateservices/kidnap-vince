import type { Competition, Match } from './index.ts'
import { approach, decisionTime } from './poker-style.ts'

// 0..12 are deuce through ace. The following suits repeat that order.
// Chips live entirely at this table and are never deducted from a wallet.
export const ranks = '23456789TJQKA'
export const suits = '♣♦♥♠'
export const house = 6
const stack = 1000
const finalReveal = 3400
const showdownTime = 2950
const lastDeal = 7000

interface Seat {
  stack: number
  hole: number[]
  dealt: boolean
  folded: boolean
  bet: number
  total: number
  answered: number
  action: string
  actedAt: number
  award: number
  refund?: number
  wins: number
  outAt: number
  missed: number
  moves: number
  raises: number
  folds: number
  took?: number
}

export interface PokerState {
  seats: Seat[]
  dealer: number
  bigBlind: number
  handNo: number
  blind: number
  /** Community cards that have already been turned up. */
  board: number[]
  /** Server only. Always removed before sending a snapshot. */
  reserve: number[]
  phase: 'deal' | 'bet' | 'cards' | 'show'
  turn: number
  serial: number
  handAt: number
  boardAt: number
  since: number
  until: number
  top: number
  step: number
  raiser: number
  reveal: boolean
  pots: number
  paid: number
  /** Public receipts in main-pot then side-pot order. Winners take odd chips clockwise. */
  payouts: { amount: number; winners: number[] }[]
}

function seat(inPlay: boolean): Seat {
  return {
    stack: inPlay ? stack : 0,
    hole: [],
    dealt: false,
    folded: false,
    bet: 0,
    total: 0,
    answered: -1,
    action: '',
    actedAt: 0,
    award: 0,
    wins: 0,
    outAt: -1,
    missed: 0,
    moves: 0,
    raises: 0,
    folds: 0,
  }
}

function initial(m: Match): PokerState {
  const seats = m.people.map((a) => seat(a.active))
  if (m.people.filter((a) => a.active).length === 1) seats.push(seat(true))
  return {
    seats,
    dealer: -1,
    bigBlind: -1,
    handNo: 0,
    blind: 20,
    board: [],
    reserve: [],
    phase: 'deal',
    turn: -1,
    serial: 0,
    handAt: 0,
    boardAt: 0,
    since: 0,
    until: 0,
    top: 0,
    step: 0,
    raiser: -1,
    reveal: false,
    pots: 0,
    paid: 0,
    payouts: [],
  }
}

const titles = [
  'High card',
  'One pair',
  'Two pair',
  'Three of a kind',
  'Straight',
  'Flush',
  'Full house',
  'Four of a kind',
  'Straight flush',
]
function scored(category: number, ...cards: number[]) {
  let value = category
  for (let i = 0; i < 5; i++) value = value * 15 + (cards[i] ?? 0)
  return {
    value,
    category,
    primary: cards[0],
    secondary: cards[1],
    label: category === 8 && cards[0] === 14 ? 'Royal flush' : titles[category],
  }
}

function straight(values: number[]) {
  let run = 1
  for (let i = 1; i < values.length; i++) {
    run = values[i] === values[i - 1] - 1 ? run + 1 : 1
    if (run === 5) return values[i] + 4
  }
  return run === 4 && values[0] === 14 && values.at(-1) === 2 ? 5 : 0
}

// Descending distinct ranks make the wheel, a second triple and a third
// pair unambiguous. The base-15 score compares all five kickers lexically.
export function hand(cards: number[]) {
  const count = Array<number>(15).fill(0),
    suited: number[][] = [[], [], [], []]
  for (const c of cards) {
    const r = (c % 13) + 2
    count[r]++
    suited[Math.floor(c / 13)].push(r)
  }
  const high: number[] = [],
    pairs: number[] = [],
    triples: number[] = []
  let four = 0
  for (let r = 14; r >= 2; r--) {
    if (count[r]) high.push(r)
    if (count[r] >= 2) pairs.push(r)
    if (count[r] === 3) triples.push(r)
    if (count[r] === 4) four = r
  }
  const flush = suited.find((a) => a.length >= 5)?.sort((a, b) => b - a)
  const sf = flush && straight(flush)
  if (sf) return scored(8, sf)
  if (four)
    return scored(
      7,
      four,
      high.find((r) => r !== four)!,
    )
  const triple = triples[0],
    second = pairs.find((r) => r !== triple)
  if (triple && second) return scored(6, triple, second)
  if (flush) return scored(5, ...flush)
  const line = straight(high)
  if (line) return scored(4, line)
  // Only five physical cards play. An extra kicker would break board ties
  // and produce a seven-card score no five-card subset can match.
  if (triple) return scored(3, triple, ...high.filter((r) => r !== triple).slice(0, 2))
  if (pairs.length >= 2)
    return scored(
      2,
      pairs[0],
      pairs[1],
      high.find((r) => r !== pairs[0] && r !== pairs[1])!,
    )
  if (pairs.length) return scored(1, pairs[0], ...high.filter((r) => r !== pairs[0]).slice(0, 3))
  return scored(0, ...high)
}

const live = (q: Seat) => q.dealt && !q.folded

// A spectator can borrow a chair, never the private cards that go with it.
// Check at both the room boundary and the local first-person camera.
export function visibleHand(d: PokerState, i: number, viewer: number) {
  const q = d.seats[i]
  const own = i === viewer && i !== house && q?.action !== 'Out'
  return q?.dealt && (own || (d.reveal && !q.folded)) ? q.hole : []
}

// Count distinct next cards that complete a straight or flush using at
// least one of the player's cards. These are draws, not guaranteed wins.
// The helper never receives a deck, a room or another seat.
export function drawCards(hole: number[], board: number[]) {
  const draw = { straight: 0, flush: 0, total: 0 }
  if (hole.length !== 2 || (board.length !== 3 && board.length !== 4)) return draw
  const cards = [...hole, ...board]
  const current = hand(cards).category
  if (current >= 5) return draw
  const rank = (c: number) => (c % 13) + 2
  const suit = (c: number) => Math.floor(c / 13)
  const suited = hole.map(suit).find((s) => cards.filter((c) => suit(c) === s).length === 4)
  const line = (pool: number[], v: number) =>
    straight([...new Set([...pool.map(rank), v])].sort((a, b) => b - a))
  for (let n = 0; n < 13; n++) {
    const connects = current < 4 && line(cards, n + 2) > line(board, n + 2)
    if (!connects && suited === undefined) continue
    for (let s = 0; s < 4; s++) {
      if (cards.includes(s * 13 + n)) continue
      if (connects) draw.straight++
      if (s === suited) draw.flush++
      if (connects || s === suited) draw.total++
    }
  }
  return draw
}
const eligible = (m: Match, i: number) => i === house || m.people[i]?.active
const canBet = (q: Seat) => live(q) && q.stack > 0
const clockwise = (d: PokerState, i: number) => (i - d.dealer - 1 + d.seats.length) % d.seats.length
export function pot(d: PokerState) {
  return d.seats.reduce((sum, q) => sum + q.total, 0)
}

export function finalHand(d: PokerState, duration: number, time: number) {
  return duration - (d.phase === 'show' ? d.until : time + showdownTime) < lastDeal
}

export function options(d: PokerState, i: number) {
  const q = d.seats[i]
  if (d.phase !== 'bet' || d.turn !== i || !q || !canBet(q)) return
  const maxTo = q.stack + q.bet
  // Short all-ins increase the price without reopening the action until
  // their cumulative increase equals a full raise for this particular seat.
  const reopen = q.answered < 0 || d.top - q.answered >= d.step
  return {
    call: Math.min(q.stack, Math.max(0, d.top - q.bet)),
    canRaise: reopen && maxTo > d.top && d.seats.some((p, k) => k !== i && canBet(p)),
    minTo: Math.min(maxTo, d.top + d.step),
    maxTo,
  }
}

export function callPrice(d: PokerState, i: number) {
  const o = options(d, i)
  if (!o?.call) return
  // Folded money is still in the pot, but a short stack cannot claim
  // chips above its own contribution cap.
  const cap = d.seats[i].total + o.call
  const after = d.seats.reduce((sum, q) => sum + Math.min(q.total, cap), o.call)
  return { after, percent: Math.round((100 * o.call) / after) }
}
export function sizedRaise(d: PokerState, i: number, fraction: 0.5 | 1) {
  const o = options(d, i)
  if (!o?.canRaise) return
  return Math.min(o.maxTo, Math.max(o.minTo, d.top + Math.round((pot(d) + o.call) * fraction)))
}

// A raise is quoted as this street's total. The actual cost excludes
// chips already posted, including blinds. Uncallable excess comes back.
export function raisePreview(d: PokerState, i: number, to: number) {
  const o = options(d, i)
  if (!o || !Number.isSafeInteger(to) || to < o.minTo || to > o.maxTo) return
  const q = d.seats[i]
  if (!o.canRaise && !(to === o.maxTo && o.call === q.stack)) return
  const add = to - q.bet
  const limit = d.seats.reduce(
    (max, seat, j) => (j === i ? max : Math.max(max, seat.total + (live(seat) ? seat.stack : 0))),
    q.total,
  )
  return { add, left: q.stack - add, risk: Math.min(add, limit - q.total) }
}

function next(d: PokerState, after: number, include: (q: Seat) => boolean) {
  for (let n = 1; n <= d.seats.length; n++) {
    const i = (after + n) % d.seats.length
    if (include(d.seats[i])) return i
  }
  return -1
}

function commit(q: Seat, n: number) {
  const amount = Math.min(n, q.stack)
  q.stack -= amount
  q.bet += amount
  q.total += amount
}

function deal(d: PokerState, m: Match) {
  const active = d.seats.flatMap((q, i) => (eligible(m, i) && q.stack > 0 ? [i] : []))
  if (active.length < 2) {
    d.phase = 'show'
    d.turn = -1
    return
  }
  const t = m.elapsed
  d.handNo++
  d.dealer =
    d.dealer < 0
      ? active[Math.floor(m.random() * active.length)]
      : (active.find((i) => i > d.dealer) ?? active[0])
  d.blind = [20, 40, 80, 120][Math.min(3, Math.floor(t / 30000))]
  d.phase = 'deal'
  d.handAt = d.since = t
  d.until = t + 850
  d.turn = -1
  d.boardAt = d.paid = d.pots = 0
  d.payouts = []
  d.reveal = false
  d.step = d.top = d.blind
  d.raiser = -1
  d.board = []
  const deck = Array.from({ length: 52 }, (_, i) => i)
  for (let k = 51; k > 0; k--) {
    const r = Math.floor(m.random() * (k + 1))
    ;[deck[k], deck[r]] = [deck[r], deck[k]]
  }
  d.seats.forEach((q, i) => {
    q.hole = []
    q.dealt = active.includes(i)
    q.folded = false
    q.bet = q.total = q.award = 0
    delete q.refund
    q.answered = -1
    q.action = ''
    q.actedAt = t
  })
  const sb = active.length === 2 ? d.dealer : next(d, d.dealer, live),
    bb = next(d, sb, live)
  d.bigBlind = bb
  for (let round = 0; round < 2; round++) {
    let i = d.dealer
    for (let n = 0; n < active.length; n++) {
      i = next(d, i, live)
      d.seats[i].hole.push(deck.pop()!)
    }
  }
  // Burn before the flop, turn and river. Only five board cards need storage.
  d.reserve = [deck[1], deck[2], deck[3], deck[5], deck[7]]
  commit(d.seats[sb], d.blind / 2)
  commit(d.seats[bb], d.blind)
  d.seats[sb].action = 'Small blind'
  d.seats[bb].action = 'Big blind'
}

function finishHand(d: PokerState, m: Match) {
  const t = m.elapsed
  d.phase = 'show'
  d.turn = -1
  d.since = t
  d.until = t + showdownTime
  const contenders = d.seats.flatMap((q, i) => (live(q) ? [i] : []))
  d.reveal = contenders.length > 1
  if (d.reveal && d.board.length < 5) {
    d.board.push(...d.reserve)
    d.boardAt = t
  }
  d.reserve = []
  const scores = d.seats.map((q) => (live(q) && d.reveal ? hand([...q.hole, ...d.board]).value : 0))
  // Settle each layer using only the players who paid for it. Folded chips
  // remain in their pot. A single contributor gets an uncalled excess back.
  const levels = [...new Set(d.seats.map((q) => q.total))].filter((n) => n > 0).sort((a, b) => a - b)
  const pots: { claimants: number[]; amount: number }[] = []
  let previous = 0
  for (const level of levels) {
    const contributors = d.seats.flatMap((q, i) => (q.total >= level ? [i] : []))
    const width = level - previous
    previous = level
    if (contributors.length === 1 || !contenders.length) {
      for (const i of contributors) {
        const q = d.seats[i]
        q.stack += width
        q.refund = (q.refund ?? 0) + width
      }
      continue
    }
    const eligible = contributors.filter((i) => live(d.seats[i]))
    // A removal during a raid can leave only folded contributors in a layer.
    const claimants = eligible.length ? eligible : contenders
    // A folded seat's limit does not create a separate side pot. Keep all
    // money for the same claimants together before rounding split awards.
    const previousPot = pots.at(-1)
    const amount = width * contributors.length
    if (
      previousPot &&
      previousPot.claimants.length === claimants.length &&
      previousPot.claimants.every((i, k) => i === claimants[k])
    )
      previousPot.amount += amount
    else pots.push({ claimants, amount })
  }
  for (const { claimants, amount } of pots) {
    const best = Math.max(...claimants.map((i) => scores[i]))
    const winners = claimants
      .filter((i) => scores[i] === best)
      .sort((a, b) => clockwise(d, a) - clockwise(d, b))
    d.pots++
    d.paid += amount
    d.payouts.push({ amount, winners })
    winners.forEach((i, k) => {
      const prize = Math.floor(amount / winners.length) + Number(k < amount % winners.length)
      d.seats[i].award += prize
      d.seats[i].stack += prize
    })
  }
  for (const q of d.seats) {
    // A split that just sends your own chips back must not buy a tiebreak.
    if (q.award + (q.refund ?? 0) > q.total) q.wins++
    q.total = q.bet = 0
    if (q.dealt && !q.stack) q.outAt = d.handNo
  }
}

function advance(d: PokerState, m: Match, after: number) {
  if (d.seats.filter(live).length < 2) return finishHand(d, m)
  const nextTurn = next(d, after, (q) => canBet(q) && (q.answered < 0 || q.bet < d.top))
  const t = m.elapsed
  if (
    nextTurn >= 0 &&
    (d.seats.filter(canBet).length > 1 || d.seats.some((q) => live(q) && q.bet > d.seats[nextTurn].bet))
  ) {
    d.phase = 'bet'
    d.turn = nextTurn
    d.serial++
    d.since = t
    const a = m.people[nextTurn]
    const think = 8200 + (a?.edge ?? 0) * 600 - (a?.impairment ?? 0) * 1450
    d.until = Math.min(
      m.duration - finalReveal,
      t + (d.seats[nextTurn].missed > 0 ? 2350 : Math.round(think)),
    )
  } else if (d.board.length === 5) finishHand(d, m)
  else {
    d.phase = 'cards'
    d.turn = -1
    d.since = t
    d.until = t + 670
  }
}

function play(d: PokerState, m: Match, i: number, command: string, timeout = false) {
  const o = options(d, i)
  if (!o) return
  const q = d.seats[i]
  if (command === 'fold') {
    q.folded = true
    q.action = 'Fold'
  } else if (command === 'check' && !o.call) {
    q.action = 'Check'
  } else if ((command === 'call' && o.call) || (command === 'all' && o.call === q.stack)) {
    commit(q, o.call)
    q.action = q.stack ? 'Call ' + o.call : 'All in'
  } else if (o.canRaise && (command === 'all' || /^raise:[1-9]\d{0,5}$/.test(command))) {
    const to = command === 'all' ? o.maxTo : Number(command.slice(6))
    if (to < o.minTo || to > o.maxTo) return
    const diff = to - d.top
    commit(q, to - q.bet)
    q.action = q.stack ? (d.top ? 'Raise ' : 'Bet ') + to : 'All in'
    if (diff >= d.step) d.step = diff
    d.top = to
    d.raiser = i
    q.raises++
  } else return
  if (timeout) q.action = 'Auto ' + q.action.toLowerCase()
  else {
    q.moves++
    if (q.folded) q.folds++
    q.took = Math.round(Math.max(0, m.elapsed - d.since))
  }
  // A freeze can force a check or fold. Only voluntary idle turns shorten
  // later decisions, so the player comes back to a full clock.
  q.missed = timeout && !m.people[i]?.locked ? q.missed + 1 : 0
  q.answered = d.top
  q.actedAt = m.elapsed
  advance(d, m, i)
}

// Estimate from the seat's own two cards and the exposed board. No future
// community cards, opponent hands or secret deck are passed to this routine.
function botMove(
  hole: number[],
  board: number[],
  price: NonNullable<ReturnType<typeof options>>,
  amount: number,
  blind: number,
  m: Match,
  i: number,
  rivals: number,
  position: boolean,
  style: ReturnType<typeof approach>,
) {
  if (style.protect) return price.call ? 'fold' : 'check'
  const [a, b] = hole.map((c) => (c % 13) + 2)
  const suited = Math.floor(hole[0] / 13) === Math.floor(hole[1] / 13)
  const player = m.people[i],
    difficulty = m.difficulty
  let strength = (a + b) / 48 + (suited ? 0.06 : 0) + (Math.abs(a - b) <= 2 ? 0.06 : 0)
  if (a === b) strength = 0.52 + a / 40
  let draw = 0
  if (board.length) {
    const all = hand([...board, ...hole])
    const shared = hand(board)
    const improve = all.category > shared.category
    strength =
      Math.max(a, b) / 70 +
      [0.05, 0.24, 0.43, 0.61, 0.72, 0.78, 0.84, 0.91, 0.98][all.category] +
      (improve ? 0.075 : -0.15)
    if (all.category === 1 && improve) {
      const high = Math.max(...board.map((c) => (c % 13) + 2))
      const pair = a === b || board.some((c) => (c % 13) + 2 === a) ? a : b
      strength += pair >= high ? 0.083 : -0.059
    }
    // Value a draw by the number of *different* unseen cards that would
    // complete it. A call may only buy the next card, so discount the river.
    const direct = drawCards(hole, board).total
    draw = direct / (50 - board.length)
    strength += draw * (0.54 + 0.194 * difficulty) * (board.length === 3 ? 1.29 : 1)
  }
  const noise = (m.random() - 0.5) * (0.38 - 0.1 * difficulty)
  const edge = (player?.edge ?? 0) * 0.03 - (player?.impairment ?? 0) * 0.08
  const crowded = Math.max(0, rivals - 1)
  const pressure = (position ? 0.039 : 0) - crowded * (board.length ? 0.019 : 0.014)
  const confidence = strength + noise + edge + pressure * (0.3 + difficulty * 0.35) + style.confidence
  const odds = price.call / Math.max(1, amount + price.call)
  const risk = Math.min(0.32, (price.call / Math.max(1, price.maxTo)) * 0.5)
  if (price.canRaise && style.needAction && confidence > 0.37) return 'all'
  const bluffChance = 0.025 + 0.012 * difficulty + (position ? 0.041 : 0) + draw * 0.29
  const bluff = m.random() < (style.bluff * bluffChance) / (1 + crowded * 0.45)
  if (
    price.canRaise &&
    (bluff || confidence > 0.57) &&
    m.random() < (bluff ? 0.67 : 0.22 + 0.09 * difficulty + style.pressure)
  ) {
    const fraction = confidence > 0.8 ? 0.67 : bluff || draw ? 0.46 : 0.31
    const target = price.minTo + Math.floor(((amount + price.call) * fraction) / 10) * 10
    return 'raise:' + Math.min(price.maxTo, target)
  }
  if (!price.call) return 'check'
  const thin = price.call <= blind ? 0.1 : 0
  return confidence + thin < 0.055 + 0.025 * difficulty + odds + risk ? 'fold' : 'call'
}

const poker: Competition<PokerState> = {
  duration: 120000,
  init(m) {
    const d = initial(m)
    deal(d, m)
    return d
  },
  act(d, m, i, command) {
    const a = m.people[i]
    if (
      !a?.active ||
      a.locked ||
      a.bot ||
      m.elapsed < 0 ||
      m.elapsed >= d.until ||
      m.elapsed >= m.duration - finalReveal
    )
      return
    const prefix = d.serial + ':'
    if (command.startsWith(prefix)) play(d, m, i, command.slice(prefix.length))
  },
  tick(d, m, dt) {
    const t = m.elapsed
    if (t < 0 || dt <= 0 || !Number.isFinite(dt)) return
    if (d.phase === 'show') {
      if (t < d.until) return
      if (d.seats.filter((q, i) => eligible(m, i) && q.stack > 0).length < 2) return true
      if (m.duration - t < lastDeal) return t >= m.duration
      deal(d, m)
      return
    }
    for (const [i, q] of d.seats.entries())
      if (live(q) && !eligible(m, i)) {
        q.folded = true
        q.action = 'Out'
        q.actedAt = t
      }
    // Finish the last board with live contributions. Nobody is forced to
    // call a last-second shove, and every uncalled chip goes back.
    if (t >= m.duration - finalReveal || d.seats.filter(live).length < 2) return finishHand(d, m)
    if (d.phase === 'deal') {
      if (t >= d.until) advance(d, m, d.bigBlind)
      return
    }
    if (d.phase === 'cards') {
      if (t < d.until) return
      d.board.push(...d.reserve.splice(0, d.board.length ? 1 : 3))
      d.boardAt = t
      d.top = 0
      d.raiser = -1
      d.step = d.blind
      for (const q of d.seats) {
        q.bet = 0
        q.answered = -1
        if (canBet(q)) q.action = ''
      }
      advance(d, m, d.dealer)
      return
    }
    const i = d.turn,
      q = d.seats[i],
      a = m.people[i]
    const o = options(d, i)
    if (!o || (d.seats.filter(canBet).length === 1 && !o.call)) return advance(d, m, i)
    if (t >= d.until || (a?.locked && t - d.since > 1450)) play(d, m, i, o.call ? 'fold' : 'check', true)
    else if (
      (i === house || a?.bot) &&
      !a?.locked &&
      t - d.since >= decisionTime(i, d.serial, o.call, q.stack)
    ) {
      const cost = callPrice(d, i)
      const eligiblePot = cost ? cost.after - o.call : pot(d)
      const position = d.seats.every(
        (seat, j) => j === i || !canBet(seat) || (seat.answered >= 0 && seat.bet === d.top),
      )
      const style = approach(d, m, i, finalHand(d, m.duration, t))
      const rivals = d.seats.filter(live).length - 1
      play(d, m, i, botMove(q.hole, d.board, o, eligiblePot, d.blind, m, i, rivals, position, style))
    }
  },
  rank(d, m) {
    const players = m.people.filter((a) => a.active)
    return players
      .map(({ i }) => {
        const q = d.seats[i]
        const tied = players.filter(({ i: j }) => j !== i && d.seats[j].stack === q.stack)
        const sameHand = tied.filter(({ i: j }) => d.seats[j].outAt === q.outAt)
        let reason = q.wins + (q.wins === 1 ? ' win' : ' wins')
        if (sameHand.some(({ i: j }) => d.seats[j].wins === q.wins))
          reason = 'Button +' + (clockwise(d, i) + 1)
        else if (!q.stack && tied.length && !sameHand.length) reason = 'Out hand ' + q.outAt
        return {
          i,
          score: q.stack,
          detail: q.stack + ' chips · ' + reason,
        }
      })
      .sort(
        (a, b) =>
          b.score - a.score ||
          d.seats[b.i].outAt - d.seats[a.i].outAt ||
          d.seats[b.i].wins - d.seats[a.i].wins ||
          clockwise(d, a.i) - clockwise(d, b.i),
      )
  },
  view(d, viewer) {
    return {
      ...d,
      reserve: [],
      board: d.board.slice(),
      payouts: d.payouts.map(({ amount, winners }) => ({ amount, winners: [...winners] })),
      seats: d.seats.map((q, i) => ({
        ...q,
        hole: visibleHand(d, i, viewer).slice(),
      })),
    }
  },
}
export default poker
