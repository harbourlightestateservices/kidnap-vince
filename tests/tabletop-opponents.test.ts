import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival/index.ts'
import game from '../shared/festival/tabletop.ts'
import { choices, toMove } from '../shared/festival/tabletop-rules.ts'
import { guideMove } from '../src/festival/tabletop-guide'

function gameAt(id: number, order = [6, 0]) {
  const m = practice(62, game.duration)
  m.difficulty = 2
  for (const a of m.people) {
    a.active = order.includes(a.i)
    a.bot = false
  }
  const d = game.init(m)
  for (const i of d.order) game.act(d, m, i, 'vote:' + id)
  d.order = order
  d.turn = order[0]
  // Compare the strategic choice, holding untimed tie breaks and mistakes fixed.
  m.random = () => 0.62
  function reply() {
    const legal = choices(d)
    if (d.turn !== d.house) m.people[d.turn].bot = true
    m.elapsed = d.since + 1700
    game.tick(d, m, 0.04)
    expect(legal).toContain(d.last?.move)
    return d.last!.move
  }
  return { d, m, reply }
}

describe('Reading the whole table', () => {
  it('takes the last three pearls instead of blocking a player who already finished', () => {
    const { d, reply } = gameAt(0)
    const b = d.board!
    if (b.kind !== 'Pearl Cove') throw Error()
    d.plays[0] = d.rounds
    d.plays[6] = d.rounds - 1
    b.pawns[6] = 12
    b.pawns[0] = 2
    b.pearls.fill(0)
    b.pearls[6] = 1
    b.pearls[7] = 2
    b.pearls[8] = b.pearls[11] = 3
    expect(reply()).toBe(11)
    expect(d.points[6]).toBe(3)
  })

  it.each([
    [22, 17],
    [2, 7],
  ])('cuts off the last haul when the rival sails to %i', (pawn, cut) => {
    const { d, reply } = gameAt(0)
    const b = d.board!
    if (b.kind !== 'Pearl Cove') throw Error()
    d.plays[0] = d.plays[6] = d.rounds - 1
    b.pawns[6] = 12
    b.pawns[0] = pawn
    b.pearls.fill(0)
    b.pearls[21] = b.pearls[16] = b.pearls[1] = 1
    b.pearls[7] = b.pearls[8] = b.pearls[17] = 3
    expect(guideMove(d, cut)?.tip).toMatch(/block|deny/i)
    expect(reply()).toBe(cut)
  })

  it('spots a vulnerable way out before spending a raft', () => {
    const { d } = gameAt(0)
    const b = d.board!
    if (b.kind !== 'Pearl Cove') throw Error()
    b.pawns[6] = 12
    b.pearls.fill(0)
    b.pearls[7] = b.pearls[8] = 3
    b.pawns[0] = 9
    const before = structuredClone(d)
    expect(guideMove(d, 7)).toMatchObject({ points: 3, risk: true })
    expect(d).toEqual(before)
  })

  it('lets a Showman chase a rich route where a Scout would intercept', () => {
    function choose(i: number) {
      const { d, reply } = gameAt(0, [i, 1])
      const b = d.board!
      if (b.kind !== 'Pearl Cove') throw Error()
      b.pawns[i] = 12
      b.pawns[1] = 2
      b.pearls.fill(0)
      b.pearls[1] = b.pearls[6] = 1
      b.pearls[7] = b.pearls[16] = b.pearls[17] = 3
      return reply()
    }
    expect(choose(0)).toBe(17)
    expect(choose(3)).toBe(7)
  })

  it('blocks a later seat’s tower even when the next chair poses no immediate threat', () => {
    const { d, reply } = gameAt(1, [3, 1, 2])
    const b = d.board!
    if (b.kind !== 'Star Stack') throw Error()
    b.slots[24] = b.slots[18] = 2
    const preview = guideMove(d, 0)
    expect(reply()).toBe(0)
    expect(preview?.tip).toMatch(/block.*4/i)
    expect(d.last?.points).toBe(0)
  })

  it('warns about a later seat’s reply above a chip only while they have a turn', () => {
    const { d } = gameAt(1, [3, 1, 2])
    const b = d.board!
    if (b.kind !== 'Star Stack') throw Error()
    b.slots[24] = b.slots[25] = 3
    b.slots[18] = b.slots[19] = 2
    expect(guideMove(d, 2)).toMatchObject({ risk: true, points: 4, tip: expect.stringMatching(/4 above/) })
    d.plays[2] = d.rounds
    expect(guideMove(d, 2)?.risk).toBe(false)
  })

  it('takes a block without gifting an immediate double across a shared road', () => {
    const { d, reply } = gameAt(2)
    const b = d.board!
    if (b.kind !== 'Lantern Lane') throw Error()
    b.edges.fill(7)
    b.lots.fill(0)
    for (const k of [0, 1, 2, 6, 7, 8]) b.lots[k] = -1
    // Completing either upper square leaves the other two sharing their last
    // road. The bottom row instead has one extra open road on the boundary.
    for (const k of [13, 14, 21, 22, 23]) b.edges[k] = -1
    const preview = guideMove(d, 13)
    expect(reply()).toBe(21)
    expect(d.last?.cells).toEqual([6])
    expect(preview).toMatchObject({ points: 1, risk: true, tip: expect.stringMatching(/double|two/i) })
  })
})

describe('Fair memory', () => {
  it('has a chance to recall even the oldest face when the first flip turns up its mate', () => {
    const { d, m, reply } = gameAt(3, [0, 6])
    m.difficulty = 1
    const b = d.board!
    if (b.kind !== 'Match Catch') throw Error()
    b.faces = [0, 0, 1, 2, 3, 4, 5, 6, 7, 1, 2, 3, 4, 5, 6, 7]
    b.memory = [0, 2, 3, 4, 5, 6, 7]
    game.act(d, m, 0, toMove(d, 1))
    expect(reply()).toBe(0)
    expect(d.points[0]).toBe(1)
  })

  it('never changes an exploratory flip when only unseen pictures are swapped', () => {
    function probe(flip: boolean) {
      const { d, reply } = gameAt(3)
      const b = d.board!
      if (b.kind !== 'Match Catch') throw Error()
      b.faces = [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7]
      b.memory = [0, 1, 2, 3]
      if (flip) b.faces.splice(4, 12, ...b.faces.slice(4).reverse())
      const k = reply()
      const publicBoard = game.view!(d, -1).board!
      if (publicBoard.kind !== 'Match Catch') throw Error()
      expect(publicBoard.memory).toEqual([])
      expect(publicBoard.faces.filter((i) => i !== -1)).toHaveLength(1)
      expect(k).toBeGreaterThanOrEqual(4)
      return k
    }
    expect(probe(true)).toBe(probe(false))
  })
})
