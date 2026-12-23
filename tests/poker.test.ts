import { describe, expect, it } from 'vitest'
import { bestFive, chairOrder, shownHand, TableLens, tableLayout, visibleHand } from '../src/festival/poker-table'
import { decisionTime, publicRead } from '../shared/festival/poker-style'
import { practice } from '../shared/festival'
import poker, { hand, options, callPrice, drawCards, sizedRaise, raisePreview } from '../shared/festival/poker'

const cards = (symbols: string) =>
  symbols.split(' ').map((s) => '23456789TJQKA'.indexOf(s[0]) + 13 * 'cdhs'.indexOf(s[1]))
const value = (s: string) => hand(cards(s)).value
function table(count = 6) {
  const m = practice(10, poker.duration)
  m.people.forEach((a) => {
    a.active = a.i < count
    a.bot = false
  })
  m.random = () => 0
  const d = poker.init(m)
  function tick(ms: number) {
    for (let t = 0; t < ms; t += 50) {
      m.elapsed += 50
      if (poker.tick(d, m, 0.05)) return true
    }
    return false
  }
  function play(command: string, i = d.turn) {
    poker.act(d, m, i, d.serial + ':' + command)
  }
  function showdown() {
    for (let n = 0; n < 200 && d.phase !== 'show'; n++) {
      if (d.turn >= 0) play(d.seats[d.turn].bet === d.top ? 'check' : 'call')
      tick(50)
    }
    expect(d.phase).toBe('show')
  }
  tick(950)
  return { m, d, tick, play, showdown }
}

describe('best five of seven', () => {
  it('ignores the sixth and seventh cards when everyone plays a board pair or trips', () => {
    const { d, showdown } = table(2)
    for (const board of ['Qd Qs Ac Kh Jc', 'Qd Qs Qc Kh Jc']) {
      expect(value(board + ' 9s 7h')).toBe(value(board + ' 4c 2s'))
      expect(value(board + ' 9s 7h')).toBe(value(board))
    }
    d.seats[0].hole = cards('9s 7h')
    d.seats[1].hole = cards('4c 2s')
    d.reserve = cards('Qd Qs Qc Kh Jc')
    showdown()
    expect(d.seats.slice(0, 2).map((q) => q.award)).toEqual([20, 20])
    expect(new Set(bestFive(d, 1))).toEqual(new Set(d.board))
  })
  it('lets a useful kicker replace a board card without dragging in a second private card', () => {
    const { d } = table(3)
    d.board = cards('Qs Qc Ad 9s 6h')
    d.seats[0].hole = cards('Kd 3h')
    expect(new Set(bestFive(d, 0))).toEqual(new Set(cards('Qs Qc Ad Kd 9s')))
    expect(value('Qs Qc Ad 9s 6h Kd 3h')).toBeGreaterThan(value('Qs Qc Ad 9s 6h Jd Th'))
  })
  it('can always name five legal cards with the full score, including on a paired board', () => {
    const { d } = table(2)
    const m = practice(10, poker.duration, 83)
    for (let n = 0; n < 700; n++) {
      const drawn = new Set<number>()
      while (drawn.size < 7) drawn.add(Math.floor(m.random() * 52))
      d.board = [...drawn].slice(0, 5)
      d.seats[0].hole = [...drawn].slice(5)
      const picked = bestFive(d, 0)
      expect(new Set(picked).size).toBe(5)
      expect(picked.every((x) => drawn.has(x))).toBe(true)
      expect(hand(picked).value).toBe(hand([...drawn]).value)
      // Check all 21 legal hands, including combinations the picker skipped.
      let best = 0
      for (let a = 0; a < 6; a++) {
        for (let b = a + 1; b < 7; b++) {
          const five = [...drawn].filter((_, j) => j !== a && j !== b)
          best = Math.max(best, hand(five).value)
        }
      }
      expect(hand(picked).value).toBe(best)
    }
  })
  it('counts unique straight and flush cards from the visible cards alone, including wheels', () => {
    const combo = drawCards(cards('As Ks'), cards('Qs Js 2h'))
    expect(combo).toEqual({ straight: 4, flush: 9, total: 12 })
    expect(drawCards(cards('6d 7c'), cards('4s 5d Qh 2c')).total).toBe(8)
    expect(drawCards(cards('Ad 4c'), cards('2h 3d Ts')).straight).toBe(4)
    expect(drawCards(cards('Js 8s'), cards('4s 7s 9s')).flush).toBe(0)
    expect(drawCards(cards('Jd 8h'), cards('4s 7s 9s 3s')).flush).toBe(0)
    expect(drawCards(cards('Td 3h'), cards('4s 5c 6s 7c')).straight).toBe(0)
    expect(drawCards(cards('As Ks'), cards('Qs Js 2h 3d 5c')).total).toBe(0)
    expect(drawCards([], cards('Qs Js 2h')).total).toBe(0)
  })
  it('excludes inaccessible side pots when pricing a short call and keeps eligible folded money', () => {
    const { d } = table(3)
    Object.assign(d.seats[0], { stack: 60, bet: 40, total: 40 })
    Object.assign(d.seats[1], { stack: 100, bet: 900, total: 900 })
    Object.assign(d.seats[2], { stack: 950, bet: 50, total: 50, folded: true })
    d.top = 900
    expect(callPrice(d, 0)).toEqual({ after: 250, percent: 24 })
    expect(callPrice(d, 1)).toBeUndefined()
    expect(sizedRaise(d, 0, 0.5)).toBeUndefined()
  })
  it('sizes raises after calling, including the minimum and short all-in limits', () => {
    const { d } = table(3)
    expect(sizedRaise(d, 0, 0.5)).toBe(45)
    expect(sizedRaise(d, 0, 1)).toBe(70)
    d.step = 45
    expect(sizedRaise(d, 0, 0.5)).toBe(65)
    d.seats[0].stack = 37
    expect(sizedRaise(d, 0, 1)).toBe(37)
  })
  it('distinguishes a wheel, a six-high straight and repeated ranks', () => {
    expect(value('As 2d 2c 3s 4h 5d Qs')).toBeLessThan(value('2s 3d 4c 4s 5h 6d Ts'))
    expect(value('As 2d 2c 3s 4h 5d Qs')).toBeGreaterThan(value('2c 2s 2d 3d 5h 7c 9s'))
    expect(hand(cards('As Js Ts Qs Ks Kh Ad')).label).toBe('Royal flush')
  })
  it('orders all categories, resolves kickers and plays the board for ties', () => {
    const scores = [
      'As 2d 8s 6h Tc',
      '2d 2c 5d 7s 9s',
      '2d 2s 3c 3h 6s',
      '2c 2h 2d 3c 4s',
      'Ac 2s 3d 4h 5s',
      '2s 3s 4s 5s 8s',
      '2d 2c 2h 3d 3c',
      '2d 2c 2h 2s 3h',
      '2s 3s 4s 5s 6s',
    ].map(value)
    for (let i = 1; i < scores.length; i++) expect(scores[i]).toBeGreaterThan(scores[i - 1])
    expect(value('Qh Qs Ac 3d 8d 7s 4c')).toBeGreaterThan(value('Qc Qd Kh Js 8h 7h 2c'))
    expect(value('As Ks Qs Js Ts 2d 4h')).toBe(value('As Ks Qs Js Ts 3d 3h'))
    expect(value('3c 3s 3h Kc Kd Kh 2s')).toBe(value('Kc Kd Kh 3c 3s'))
    expect(value('4h 4s 7c 7d 9h 9s Kc')).toBe(value('7c 7d 9h 9s Kc'))
  })
})

it('deals unique cards and shares only a seat’s own hand until a contested showdown', () => {
  const { d, play, showdown } = table(3)
  expect(new Set([...d.seats.flatMap((q) => q.hole), ...d.reserve]).size).toBe(11)
  const v = poker.view!(d, 0)
  expect(v.reserve).toEqual([])
  expect(v.seats[0].hole).toHaveLength(2)
  expect(v.seats[1].hole).toEqual([])
  expect(poker.view!(d, -1).seats.every((q) => !q.hole.length)).toBe(true)
  expect(d.seats[1].hole).toHaveLength(2)
  play('fold')
  showdown()
  const spectator = poker.view!(d, -1)
  expect(spectator.seats[0].hole).toHaveLength(0)
  expect(spectator.seats[1].hole).toHaveLength(2)
  expect(spectator.seats[2].hole).toHaveLength(2)
  expect(spectator.board).toHaveLength(5)
})

it('requires turn, correct price, an active seat and a fresh turn token', () => {
  const { d, m, play } = table(3)
  expect(d.turn).toBe(0)
  expect(d.seats.slice(0, 3).map((q) => q.bet)).toEqual([0, 10, 20])
  const pristine = JSON.stringify(d)
  play('call', 1)
  play('check')
  play('raise:0')
  play('raise:39')
  play('raise:99999999999999999999')
  play('raise:45.5')
  play('raise:NaN')
  m.people[0].locked = true
  play('call')
  m.people[0].locked = false
  expect(JSON.stringify(d)).toBe(pristine)
  const serial = d.serial
  play('call')
  expect(d.turn).toBe(1)
  poker.act(d, m, 1, serial + ':fold')
  expect(d.turn).toBe(1)
  play('call')
  expect(d.turn).toBe(2)
  expect(options(d, 2)?.call).toBe(0)
  play('check')
  expect(d.turn).toBe(-1)
})

it('has the button post small blind heads up, acts first preflop and last postflop, then rotates', () => {
  const { d, play, tick, showdown } = table(2)
  expect(d.turn).toBe(d.dealer)
  expect(d.seats[0].bet).toBe(10)
  play('call')
  play('check')
  tick(1100)
  expect(d.board).toHaveLength(3)
  expect(d.turn).toBe(1)
  showdown()
  tick(4000)
  expect(d.dealer).toBe(1)
  expect(d.handNo).toBe(2)
})

it('returns an uncalled shove and pays a walk without exposing cards or drawing a board', () => {
  const { d, play } = table(3)
  play('all')
  play('fold')
  play('fold')
  expect(d.phase).toBe('show')
  expect(d.seats.slice(0, 3).map((q) => q.stack)).toEqual([1030, 990, 980])
  expect(poker.view!(d, -1).seats[0].hole).toEqual([])
  expect(d.board).toEqual([])
  expect(d.seats[0].refund).toBe(980)
  expect(d.seats[0].award).toBe(50)
  expect(d.seats[0].wins).toBe(1)
})

it('settles the main pot and side pot separately when two stacks are all in', () => {
  const { d, play, showdown } = table(3)
  const totals = [100, 300, 500]
  for (let i = 0; i < 3; i++) {
    d.seats[i].stack = totals[i] - d.seats[i].bet
    d.seats[i].hole = cards(['As Ad', 'Ks Kd', 'Qs Qd'][i])
  }
  d.reserve = cards('2d 4s 8h 9c Jd')
  play('all')
  play('all')
  play('call')
  showdown()
  expect(d.seats.slice(0, 3).map((q) => q.stack)).toEqual([300, 400, 200])
  expect(d.pots).toBe(2)
  expect(d.payouts).toEqual([
    { amount: 300, winners: [0] },
    { amount: 400, winners: [1] },
  ])
  const v = poker.view!(d, -1)
  v.payouts[0].winners.length = 0
  expect(d.payouts[0].winners).toEqual([0])
})

it('pays a split main pot, a solo side pot and the uncalled excess separately', () => {
  const { d, m, tick } = table(4)
  d.reserve = cards('2d 4s 8h 9c Jd')
  for (const [i, total] of [80, 80, 300, 720].entries()) {
    Object.assign(d.seats[i], {
      stack: 0, total, bet: total, hole: cards(['As Ad', 'Ac Ah', 'Ks Kd', 'Qc Qs'][i]),
    })
  }
  m.elapsed = m.duration - 3500
  tick(150)
  expect(d.payouts).toEqual([
    { amount: 320, winners: [1, 0] },
    { amount: 440, winners: [2] },
  ])
  expect(d.seats.slice(0, 4).map((q) => q.stack)).toEqual([160, 160, 440, 420])
  expect(d.seats[3].refund).toBe(420)
  expect(d.seats[3].wins).toBe(0)
  expect(d.paid).toBe(760)
})

it('does not count an even chop as a win and clears payout receipts at the next deal', () => {
  const { d, tick, showdown } = table(3)
  for (const [i, hole] of ['Ac 2d', 'Kh 3d', 'Qc 4d'].entries()) d.seats[i].hole = cards(hole)
  d.reserve = cards('As Ks Qs Js Ts')
  showdown()
  expect(d.seats.slice(0, 3).map((q) => q.stack)).toEqual([1000, 1000, 1000])
  expect(d.seats.slice(0, 3).map((q) => q.wins)).toEqual([0, 0, 0])
  tick(3300)
  expect(d.payouts).toEqual([])
  expect(d.seats.every((q) => !q.refund)).toBe(true)
})

it('describes a dead heat in stack order without changing chip counts or double-paying', () => {
  const { d, m, tick, showdown } = table(3)
  for (const [i, hole] of ['Ac 2d', 'Kh 3d', 'Qc 4d'].entries()) d.seats[i].hole = cards(hole)
  d.reserve = cards('As Ks Qs Js Ts')
  showdown()
  const rows = poker.rank(d, m)
  expect(rows.map((r) => r.i)).toEqual([1, 2, 0])
  expect(rows.map((r) => r.score)).toEqual([1000, 1000, 1000])
  expect(new Set(rows.map((r) => r.detail)).size).toBe(3)
  tick(1200)
  expect(poker.rank(d, m)).toEqual(rows)
})

it('requires a full raise to reopen betting for a player who has already acted', () => {
  const { d, play } = table(4)
  d.seats[1].stack = 90
  play('raise:80')
  play('call')
  play('all')
  expect(d.top).toBe(100)
  play('fold')
  expect(d.turn).toBe(3)
  expect(options(d, 3)?.canRaise).toBe(false)
  play('raise:180')
  expect(d.top).toBe(100)
  play('call')
  expect(d.turn).toBe(0)
})

describe('public betting reads', () => {
  it('makes the scout pause over a costly call while the showman reacts more quickly', () => {
    const all = decisionTime(3, 4, 500, 500)
    const free = decisionTime(3, 4, 0, 500)
    expect(all - free).toBeGreaterThan(520)
    expect(all).toBeGreaterThan(decisionTime(0, 4, 500, 500))
    expect(all).toBeLessThan(2000)
    const { d } = table(4)
    d.seats[3].took = all
    expect(publicRead(d.seats[3]).pace).toBe('Slow')
  })
  it('can explain a fast re-raise from the spectator feed and does not expose a folded hand', () => {
    const { d, play, tick } = table(3)
    play('raise:70')
    tick(260)
    play('raise:140')
    const v = poker.view!(d, -1)
    const read = publicRead(v.seats[1])
    expect(read).toMatchObject({ pace: 'Quick', aggression: 1 })
    d.seats[1].hole = cards('2s 4d')
    d.reserve = cards('As Qs 9s 4c 6d')
    expect(publicRead(d.seats[1])).toEqual(read)
    tick(2850)
    play('fold')
    const folded = poker.view!(d, -1).seats[2]
    expect(folded.hole).toEqual([])
    expect(publicRead(folded)).toMatchObject({ pace: 'Slow', aggression: 0 })
  })
  it('remembers only actual voluntary bets behind a tell through the next deal', () => {
    const { d, m, play, tick } = table(3)
    play('raise:1')
    play('call', 1)
    expect(d.seats[0].moves).toBe(0)
    play('raise:80')
    expect(d.raiser).toBe(0)
    expect(d.seats[0]).toMatchObject({ moves: 1, raises: 1, folds: 0 })
    play('fold')
    expect(d.seats[1]).toMatchObject({ moves: 1, raises: 0, folds: 1 })
    m.people[2].locked = true
    tick(1600)
    expect(d.seats[2].moves).toBe(0)
    expect(d.phase).toBe('show')
    m.people[2].locked = false
    tick(3550)
    const v = poker.view!(d, -1)
    expect(v.raiser).toBe(-1)
    expect(v.seats[0]).toMatchObject({ moves: 1, raises: 1, folds: 0, hole: [] })
    expect(v.seats[1]).toMatchObject({ moves: 1, raises: 0, folds: 1, hole: [] })
  })
  it('previews the chips to add and the callable part of a shove using only public stacks', () => {
    const { d, play } = table(3)
    play('fold')
    expect(raisePreview(d, 1, 41)).toEqual({ add: 31, left: 959, risk: 31 })
    expect(raisePreview(d, 1, 29)).toBeUndefined()
    expect(raisePreview(d, 1, NaN)).toBeUndefined()
    expect(raisePreview(d, 2, 70)).toBeUndefined()
    d.seats[2].stack = 55
    const before = JSON.stringify(d)
    expect(raisePreview(poker.view!(d, 1), 1, 1000)).toEqual({ add: 990, left: 0, risk: 65 })
    expect(JSON.stringify(d)).toBe(before)
  })
  it('allows a short all-in call in the preview even when no raise is legal', () => {
    const { d, play } = table(3)
    play('all')
    d.seats[1].stack = 25
    expect(raisePreview(d, 1, 35)).toEqual({ add: 25, left: 0, risk: 25 })
    expect(raisePreview(d, 1, 36)).toBeUndefined()
  })
  it('distinguishes a showman from a scout facing the same cards and price', () => {
    function choice(i: number) {
      const { d, m, tick } = table(6)
      m.people[i].bot = true
      m.random = () => 0.315
      d.turn = i
      d.seats[i].hole = cards('As Ks')
      tick(1100)
      return d.seats[i].action
    }
    expect(choice(0)).toMatch(/^Raise/)
    expect(choice(3)).toBe('Call 20')
  })
  it('protects an unbeatable lead on the final hand but bets for value earlier', () => {
    function choice(at: number) {
      const { d, m, tick } = table(3)
      m.elapsed = d.since = at
      d.until = at + 2400
      m.people[0].bot = true
      m.random = () => 0.2
      m.difficulty = 2
      d.seats[0].hole = cards('As Ad')
      d.seats[0].stack = 2000
      d.seats[1].stack = 490
      d.seats[2].stack = 480
      tick(1000)
      return d.seats[0].action
    }
    expect(choice(10000)).toMatch(/^Raise/)
    expect(choice(114000)).toBe('Fold')
  })
  it('chases the leader in a final hand where a passive call cannot win the tournament', () => {
    const { d, m, tick } = table(3)
    m.elapsed = d.since = 113000
    d.until = 116000
    m.people[0].bot = true
    m.random = () => 0.7
    m.difficulty = 2
    d.seats[0].hole = cards('As Ks')
    d.seats[0].stack = 840
    d.seats[1].stack = 1360
    d.seats[2].stack = 770
    tick(1100)
    expect(d.seats[0].action).toBe('All in')
  })
})

it('splits uneven pots clockwise from the dealer without inventing half chips', () => {
  const { d, showdown } = table(3)
  Object.assign(d.seats[1], { stack: 0, bet: 9, total: 9 })
  d.seats[0].hole = cards('As Kd')
  d.seats[1].hole = cards('Qh Jd')
  d.seats[2].hole = cards('Ac Ks')
  d.reserve = cards('2d 2s 3h 4c 7d')
  showdown()
  expect(d.seats.slice(0, 3).map((q) => q.stack)).toEqual([1004, 0, 1005])
})

it('handles a mid-hand arrest, a bot takeover and a paused clock', () => {
  const { d, m, tick } = table(3)
  const current = JSON.stringify(d)
  for (let n = 0; n < 120; n++) poker.tick(d, m, 0)
  expect(JSON.stringify(d)).toBe(current)
  m.people[0].active = false
  tick(100)
  expect(d.seats[0].folded).toBe(true)
  expect(poker.view!(d, 0).seats[0].hole).toEqual([])
  expect(visibleHand(d, 0, 0)).toEqual([])
  expect(d.turn).toBe(1)
  m.people[1].bot = true
  tick(1200)
  expect(d.turn).not.toBe(1)
  expect(
    poker
      .rank(d, m)
      .map((q) => q.i)
      .sort(),
  ).toEqual([1, 2])
})

it('gives one active survivor a house opponent without putting the house on the podium', () => {
  const { d, m } = table(1)
  expect(d.seats.filter((q) => q.hole.length)).toHaveLength(2)
  expect(poker.rank(d, m).map((q) => q.i)).toEqual([0])
})

it.each([0, 1, 2])('finishes seeded bot tournaments without losing chips on difficulty %i', (difficulty) => {
  for (let seed = 1; seed <= 18; seed++) {
    const m = practice(10, poker.duration, seed)
    m.difficulty = difficulty
    const d = poker.init(m)
    for (m.elapsed = 0; m.elapsed <= m.duration; m.elapsed += 80) {
      if (poker.tick(d, m, 0.08)) break
    }
    const ranks = poker.rank(d, m)
    expect(ranks.map((r) => r.i).sort()).toEqual([0, 1, 2, 3, 4, 5])
    expect(ranks.map((r) => r.score)).toEqual(d.seats.map((q) => q.stack).sort((a, b) => b - a))
    expect(d.seats.every((q) => Number.isInteger(q.stack) && q.stack >= 0)).toBe(true)
    expect(d.seats.reduce((a, q) => a + q.stack, 0)).toBe(6000)
    expect(d.phase).toBe('show')
  }
})

it('checks or folds idle players and settles all committed chips before the time cap', () => {
  const { d, m, tick } = table(6)
  tick(m.duration)
  expect(d.handNo).toBeGreaterThan(1)
  expect(d.phase).toBe('show')
  expect(d.seats.reduce((sum, q) => sum + q.stack, 0)).toBe(6000)
})

it('does not leak extra private cards or future actions into a house game', () => {
  const { d } = table(1)
  const view = poker.view!(d, 0)
  expect(view.seats[6].hole).toEqual([])
  expect(view.board).toEqual([])
  view.seats[0].hole.length = 0
  expect(d.seats[0].hole).toHaveLength(2)
})

it('reopens betting after two short all-ins cumulatively reach the required raise', () => {
  const { d, play } = table(5)
  d.seats[0].stack = 100
  d.seats[1].stack = 130
  play('raise:80')
  play('call')
  play('all')
  play('all')
  play('fold')
  expect(d.turn).toBe(3)
  expect(options(d, 3)?.canRaise).toBe(true)
  expect(options(d, 3)?.minTo).toBe(200)
  play('raise:200')
  expect(d.top).toBe(200)
})

it('retains clockwise order when the big blind is removed during the deal animation', () => {
  const m = practice(10, poker.duration, 2)
  m.people.forEach((q) => {
    q.bot = false
  })
  m.random = () => 0
  const d = poker.init(m)
  m.people[2].active = false
  m.elapsed = 980
  poker.tick(d, m, 0.06)
  expect(d.turn).toBe(3)
})

it('asks for confirmation before committing a whole stack from the keyboard', async () => {
  const { default: create } = await import('../src/festival/poker')
  const { m, d } = table(3)
  const view = create()
  const f = {
    me: 0,
    time: m.elapsed,
    event: { data: poker.view!(d, 0) },
    send: (message: string) => poker.act(d, m, 0, message),
    sound: () => {},
  } as unknown as import('../src/festival/view').ViewFrame<typeof d>
  view.key!(f, 'KeyA', true)
  expect(d.seats[0].stack).toBe(1000)
  view.cancelInputs?.(f)
  view.key!(f, 'Enter', true)
  expect(d.seats[0].stack).toBe(1000)
  view.key!(f, 'KeyA', true)
  view.key!(f, 'Escape', true)
  view.key!(f, 'Enter', true)
  expect(d.seats[0].stack).toBe(1000)
  view.key!(f, 'KeyA', true)
  view.key!(f, 'Enter', true)
  expect(d.seats[0].stack).toBe(0)
  expect(d.top).toBe(1000)
})

it('never turns a forced check or fold into an idle-player penalty on the next turn', () => {
  const { m, d, tick } = table(3)
  m.people[0].locked = true
  tick(1600)
  expect(d.seats[0].action).toContain('Auto')
  expect(d.seats[0].missed).toBe(0)
})

it('defends an affordable straight-flush draw, folds an unconnected hand and ignores the deck', () => {
  const decision = (hole: string, reserve: string) => {
    const { d, m, tick } = table(3)
    m.random = () => 0.51
    m.difficulty = 2
    m.people[0].bot = true
    d.board = cards('Qs Js 2h')
    d.reserve = cards(reserve)
    d.seats[0].hole = cards(hole)
    d.top = 40
    Object.assign(d.seats[0], { stack: 950, total: 50, bet: 0, answered: -1 })
    Object.assign(d.seats[1], { stack: 910, total: 90, bet: 40, answered: 40 })
    Object.assign(d.seats[2], { stack: 950, total: 50, bet: 0, answered: 0 })
    tick(900)
    return d.seats[0].action
  }
  expect(decision('As Ks', 'Ts 8h')).toBe('Call 40')
  expect(decision('As Ks', '9c 3h')).toBe('Call 40')
  expect(decision('Ad Kc', 'Ts 8h')).toBe('Fold')
})

it('opens a half-pot raise from the keyboard and only commits it on confirmation', async () => {
  const { default: create } = await import('../src/festival/poker')
  const { m, d } = table(3)
  const f = {
    me: 0,
    time: m.elapsed,
    event: { data: poker.view!(d, 0) },
    send: (message: string) => poker.act(d, m, 0, message),
    sound: () => {},
  } as unknown as import('../src/festival/view').ViewFrame<typeof d>
  const game = create()
  game.key!(f, 'KeyR', true)
  game.key!(f, 'Digit1', true)
  expect(d.seats[0].stack).toBe(1000)
  game.key!(f, 'Enter', true)
  expect(d.top).toBe(45)
  expect(d.seats[0].stack).toBe(955)
})

it('keeps dead money in the same pot so an even chop awards no odd chip', () => {
  const { d, m, tick } = table(5)
  d.reserve = cards('As Ks Qs Js Ts')
  d.seats[0].hole = cards('Ad 2c')
  d.seats[2].hole = cards('Ac 2d')
  for (const [i, total] of [20, 10, 20, 9, 11].entries()) {
    Object.assign(d.seats[i], { total, bet: total, stack: 1000 - total, folded: i !== 0 && i !== 2 })
  }
  m.elapsed = m.duration - 3500
  tick(150)
  expect(d.seats[0].award).toBe(35)
  expect(d.seats[2].award).toBe(35)
  expect(d.pots).toBe(1)
})

it('clamps the last turn to the final board and holds that showdown until the clock ends', () => {
  const { m, d, tick, play } = table(3)
  m.elapsed = m.duration - 4600
  d.until = m.elapsed + 980
  play('call')
  expect(d.until).toBeLessThan(m.duration)
  expect(tick(4450)).toBe(false)
  expect(d.phase).toBe('show')
  expect(d.board).toHaveLength(5)
  expect(tick(200)).toBe(true)
})

it('freezes a pending turn at the board deadline and returns a last-second uncalled shove', () => {
  const { m, d, play } = table(2)
  d.seats[0].hole = cards('Qs Qh')
  d.seats[1].hole = cards('Ks Kh')
  d.reserve = cards('2d 4s 8h 9c Jd')
  m.elapsed = m.duration - 3560
  d.until = m.duration - 3400
  play('all')
  expect(d.turn).toBe(1)
  m.elapsed = d.until
  play('call')
  poker.tick(d, m, 0)
  expect(d.phase).toBe('bet')
  expect(poker.view!(d, -1).board).toEqual([])
  expect(d.seats[1].stack).toBe(980)
  m.elapsed += 40
  poker.tick(d, m, 0.04)
  expect(d.phase).toBe('show')
  expect(d.seats[0].refund).toBe(980)
  expect(d.seats[1].award).toBe(40)
  expect(d.seats[1].stack).toBe(1020)
  expect(d.seats[0].wins).toBe(0)
})

describe('first-person poker table', () => {
  it('shows the high end of a straight or flush and both ranks of a full house', () => {
    expect(shownHand(cards('Ad 4h'), cards('2h 3c 5d Qc 9s'))).toBe('5-high straight')
    expect(shownHand(cards('Ad 4d'), cards('2d 3d 7d Qc 9s'))).toBe('Ace-high flush')
    expect(shownHand(cards('Ad 4d'), cards('As Ah 4c Qs 8d'))).toBe('Full house · A/4')
    expect(shownHand(cards('Ad 4d'), cards('As 4c 8d Qs 6c'))).toBe('Two pair · A/4')
    expect(shownHand(cards('As Ks'), cards('Js Ts Qs Ah 4c'))).toBe('Royal flush')
  })
  it('distinguishes two one-pair wins when a side pot pays a different hand', () => {
    const board = cards('2d 4s 8h 9c Jd')
    expect(shownHand(cards('As Ah'), board)).toBe('Pair of aces')
    expect(shownHand(cards('Ks Kc'), board)).toBe('Pair of kings')
    expect(shownHand([], board)).toBe('')
  })
  it.each([[568, 272], [667, 277], [844, 342]])(
    'keeps the pot plaque clear of revealed cards on the centre seat at %i × %i', (w, h) => {
      const l = tableLayout(w, h), lens = new TableLens()
      lens.fit(l)
      const seat = lens.chair(5, 2)
      const badge = lens.screen(seat.x, 0.294, seat.z + 0.127)
      const topOfEyes = lens.screen(seat.x, 0.54, seat.z).y
      const endOfCards = badge.y + 10 + 23 * 0.74
      expect(l.potY + 10.5 < topOfEyes || l.potY - 10.5 > endOfCards).toBe(true)
    },
  )
  it('accepts a tell or a private inspection without wagering even when another player acts', async () => {
    const { default: create } = await import('../src/festival/poker')
    const { m, d } = table(3)
    const commands: string[] = []
    const f = {
      me: 0, time: m.elapsed, event: { data: poker.view!(d, 0) },
      send: (cmd: string) => commands.push(cmd), sound: () => {},
    } as unknown as import('../src/festival/view').ViewFrame<typeof d>
    const game = create()
    for (const key of ['KeyT', 'Enter', 'KeyH', 'Enter', 'KeyT']) game.key!(f, key, true)
    expect(commands).toEqual([])
    game.key!(f, 'KeyR', true)
    game.cancelInputs?.(f)
    game.key!(f, 'Enter', true)
    expect(commands).toEqual([])
    game.dispose?.()
  })
  it('withdraws a pending raise if the last other stack leaves the table during a raid', async () => {
    const { default: create } = await import('../src/festival/poker')
    const { m, d } = table(3)
    const commands: string[] = []
    const f = {
      me: 0, time: m.elapsed, event: { data: poker.view!(d, 0) },
      send: (cmd: string) => commands.push(cmd), sound: () => {},
    } as unknown as import('../src/festival/view').ViewFrame<typeof d>
    const game = create()
    game.key!(f, 'KeyR', true)
    f.event.data.seats[1].folded = true
    f.event.data.seats[2].stack = 0
    game.key!(f, 'Enter', true)
    expect(commands).toEqual([])
    game.key!(f, 'KeyE', true)
    expect(commands).toEqual([d.serial + ':call'])
  })
  it('lets a spectator follow a chosen seat without borrowing their card permissions', () => {
    const { d } = table(4)
    expect(chairOrder(d, -1, 3)).toEqual({ hero: 3, rivals: [0, 1, 2] })
    expect(chairOrder(d, -1, 5).hero).toBe(0)
    expect(chairOrder(d, 1, 3).hero).toBe(1)
    expect(visibleHand(d, 3, -1)).toEqual([])
    expect(visibleHand(d, 3, 0)).toEqual([])
  })
  it.each([[320, 520], [390, 796], [1360, 762]])(
    'keeps the showdown above both rows of gallery controls at %i × %i',
    (w, h) => {
      const l = tableLayout(w, h, true)
      expect(l.h - l.H).toBeGreaterThanOrEqual(120 + 52)
      expect(l.board.y + l.board.size * 0.59).toBeLessThan(l.own.y - l.own.size * 0.72)
    },
  )

  it('keeps the camera in the player’s seat and orders the other chairs clockwise', () => {
    const { d } = table()
    d.seats[4].dealt = false
    d.seats[4].outAt = 2
    expect(chairOrder(d, 3)).toEqual({ hero: 3, rivals: [4, 5, 0, 1, 2] })
    expect(chairOrder(d, 4)).toEqual({ hero: 4, rivals: [5, 0, 1, 2, 3] })
    expect(chairOrder(table(1).d, 0)).toEqual({ hero: 0, rivals: [6] })
  })

  it('protects hidden cards on the table even when a local simulation knows them', () => {
    const { d, play, showdown } = table(3)
    expect(visibleHand(d, 0, 0)).toEqual(d.seats[0].hole)
    expect(visibleHand(d, 1, 0)).toEqual([])
    const { hero } = chairOrder(d, -1)
    expect(visibleHand(d, hero, -1)).toEqual([])
    play('fold')
    showdown()
    expect(visibleHand(d, 1, -1)).toEqual(d.seats[1].hole)
    expect(visibleHand(d, 0, -1)).toEqual([])
    expect(visibleHand(d, 0, 0)).toEqual(d.seats[0].hole)
  })

  it.each([
    [320, 512],
    [390, 796],
    [667, 277],
    [844, 342],
    [1024, 720],
    [1280, 692],
  ])('keeps both private cards and the full board in the camera frame at %i × %i', (w, h) => {
    const { board, own, bh, H } = tableLayout(w, h)
    expect(bh).toBeGreaterThanOrEqual(44)
    expect(h - H - bh).toBeGreaterThanOrEqual(44)
    expect(board.size).toBeGreaterThanOrEqual(38)
    expect(own.size).toBeGreaterThanOrEqual(40)
    expect(board.x - board.size * 2.87).toBeGreaterThan(0)
    expect(own.x - own.size * 1.06).toBeGreaterThan(0)
    expect(own.x + own.size * 1.06).toBeLessThan(w)
    expect(own.y + own.size * 0.21).toBeLessThan(H)
    expect(
      own.x + own.size < board.x - board.size * 2.78 || own.y - own.size * 0.72 > board.y + board.size * 0.59,
    ).toBe(true)
  })
})

describe('reading the table from a seated camera', () => {
  it('identifies the five real cards including the ace-low end of a straight', () => {
    const { d } = table(3)
    d.board = cards('Ks 3c 8d 2s Ah')
    d.seats[0].hole = cards('4s 5s')
    expect(new Set(bestFive(d, 0))).toEqual(new Set(cards('Ah 2s 3c 4s 5s')))
    d.board = cards('Ks 3c 6d 2s Ah')
    expect(new Set(bestFive(d, 0))).toEqual(new Set(cards('2s 3c 4s 5s 6d')))
    expect(bestFive(d, -1)).toEqual([])
    expect(bestFive(poker.view!(d, 1), 0)).toEqual([])
    d.board = cards('As Ks Qs Js Ts')
    expect(bestFive(d, 0)).toEqual(d.board)
    d.board = []
    expect(bestFive(d, 0)).toEqual([])
  })

  it.each([
    [320, 512],
    [390, 796],
    [375, 619],
    [768, 976],
    [667, 277],
    [844, 342],
    [1280, 692],
  ])('projects the nearest rail beyond the cards at %i × %i', (w, h) => {
    const l = tableLayout(w, h),
      lens = new TableLens()
    lens.fit(l)
    const { z } = lens.tableSize()
    const edge = lens.screen(0, 0.075, 1.082 * z + (z - 0.916))
    // Once behind the optical centre the near edge has left the frame.
    expect(edge.y < 0 || edge.y > l.H * 0.97).toBe(true)
    const seat = lens.chair(5, 2)
    const eyes = lens.screen(seat.x, 0.54, seat.z)
    expect(eyes.x).toBeCloseTo(l.mid)
    expect(eyes.y).toBeGreaterThan(l.H * 0.09)
    expect(eyes.y).toBeLessThan(l.H * 0.33)
  })
})
