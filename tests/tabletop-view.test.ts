import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival/index.ts'
import game from '../shared/festival/tabletop.ts'
import { boardNames, gain, roads, toMove } from '../shared/festival/tabletop-rules.ts'
import { focusAlong, goalLine, guideMove, readFace } from '../src/festival/tabletop-guide'
import type { Frame, Spot } from '../src/festival/tabletop-room'
import { TableCursor } from '../src/festival/tabletop-input'
import { layout, tableMessage } from '../src/festival/tabletop-hud'

function fixture(id: number) {
  const m = practice(62, game.duration)
  m.people.forEach((a, i) => {
    a.bot = false
    a.active = i === 0
  })
  const d = game.init(m)
  game.act(d, m, 0, 'vote:' + id)
  expect(d.board?.kind).toBe(boardNames[id])
  return { d, m }
}

describe('Public board previews', () => {
  it('previews reachable pearls and possible exits without spending a raft', () => {
    const { d } = fixture(0)
    const b = d.board!
    if (b.kind !== 'Pearl Cove') throw Error()
    b.pearls.fill(0)
    b.pearls[12] = 2
    b.pearls[11] = b.pearls[13] = 3
    const before = structuredClone(d)
    expect(guideMove(d, 12)).toMatchObject({ points: 2, tip: expect.stringMatching(/2 routes/) })
    expect(guideMove(d, 11)).toBeUndefined()
    expect(d).toEqual(before)
  })
  it('explains a triple and warns about a rival winning above a drop without placing it', () => {
    const { d } = fixture(1)
    const b = d.board!
    if (b.kind !== 'Star Stack') throw Error()
    b.slots[24] = b.slots[25] = 0
    b.slots[18] = b.slots[19] = 6
    const before = structuredClone(d)
    expect(gain(b, 2, 0)).toMatchObject({ points: 4, neighbours: 1, lines: 1 })
    const guide = guideMove(d, 2)!
    expect(guide).toMatchObject({ points: 4, risk: true })
    expect(guide.tip).toMatch(/4 above/)
    expect(d).toEqual(before)
    d.plays[6] = d.rounds
    expect(guideMove(d, 2)).toMatchObject({ risk: false })
  })
  it('flags a third side and identifies two blocks closed with one shared road', () => {
    const { d } = fixture(2)
    const b = d.board!
    if (b.kind !== 'Lantern Lane') throw Error()
    const left = roads(b, 0),
      right = roads(b, 1)
    const shared = left.find((k) => right.includes(k))!
    b.edges.fill(-1)
    b.edges[left[0]] = b.edges[left[1]] = 7
    expect(guideMove(d, shared)).toMatchObject({ points: 0, risk: true })
    for (const k of [...left, ...right]) if (k !== shared) b.edges[k] = 6
    expect(guideMove(d, shared)).toMatchObject({ points: 2, risk: false })
  })
  it('never reads the selected tile or a private face in a pair preview', () => {
    const { d, m } = fixture(3)
    const b = d.board!
    if (b.kind !== 'Match Catch') throw Error()
    const before = guideMove(d, 1)
    b.faces[1] = (b.faces[1] + 4) % 12
    expect(guideMove(d, 1)).toEqual(before)
    expect(readFace(b, 1)).toBeUndefined()
    game.act(d, m, 0, toMove(d, 0))
    const shown = readFace(b, 0)
    expect(shown).toBeTruthy()
    expect(guideMove(d, 1)!.tip).toContain(shown)
    expect(guideMove(d, 1)).toEqual(guideMove(game.view!(d, 0), 1))
    expect(readFace(b, 1)).toBeUndefined()
  })
  it.each([0, 1, 2, 3])('ties progress to the exact awarded rating for board %i', (id) => {
    const { d, m } = fixture(id)
    for (const n of [0, d.clear - 1, d.clear, d.gold - 1, d.gold, d.gold * 2]) {
      d.points[0] = n
      const rating = game.rank(d, m)[0].score
      const label = goalLine(d, 0)
      if (n < d.clear) expect(label).toContain(d.clear - n + ' to clear')
      else if (n < d.gold) expect(label).toContain(d.gold - n + ' for gold')
      else expect(label).toContain(rating + '/100')
    }
  })
})

describe('Tabletop arrow navigation', () => {
  it('wraps a sparse row, follows its visual column and never selects an unavailable cell', () => {
    const spots: Spot[] = [0, 1, 3, 4, 6, 7, 8, 11].map((k) => ({
      k,
      x: (k % 4) * 66 + Math.floor(k / 4) * 2,
      y: Math.floor(k / 4) * 53,
      w: 53,
      h: 42,
    }))
    expect(focusAlong(spots, -1, -1, 0)).toBe(11)
    expect(focusAlong(spots, 0, 1, 0)).toBe(1)
    expect(focusAlong(spots, 1, 1, 0)).toBe(3)
    expect(focusAlong(spots, 3, 1, 0)).toBe(0)
    expect(focusAlong(spots, 3, 0, 1)).toBe(7)
    expect(focusAlong(spots, 11, 0, 1)).toBe(3)
    expect(focusAlong([], 1, 0, 1)).toBe(-1)
  })
})

function playBoard() {
  const { d, m } = fixture(1)
  const sent: string[] = []
  const f = {
    me: 0,
    w: 390,
    h: 796,
    time: 600,
    event: { kind: 'tabletop', elapsed: 600, duration: m.duration, edges: [], data: d },
    sound() {},
    send(cmd: string) {
      sent.push(cmd)
    },
  } as unknown as Frame
  const spots: Spot[] = Array.from({ length: 6 }, (_, k) => ({ k, x: 40 + k * 60, y: 310, w: 52, h: 260 }))
  const cursor = new TableCursor()
  cursor.prepare(f)
  const tap = (type: 'down' | 'move' | 'up' | 'cancel', k: number, id = 9) =>
    cursor.pointer(f, spots, { type, id, x: 40 + k * 60, y: 310 })
  const key = (code: string) => cursor.key(f, spots, code)
  return { d, sent, f, spots, cursor, tap, key }
}

describe('Board controls', () => {
  it.each([
    [480, 276],
    [568, 272],
    [676, 377],
    [844, 342],
  ])('keeps the board, guide and all six seats separate on %ix%i', (w, h) => {
    const { f } = playBoard()
    f.w = w
    f.h = h
    const { side, area, info, margin, rail } = layout(f)
    expect(side).toBe(true)
    expect(info).toBeGreaterThanOrEqual(Math.min(176, 0.24 * w))
    expect(area.x - area.w / 2).toBeGreaterThan(margin + info)
    expect(area.x + area.w / 2).toBeLessThan(w - margin - rail)
    expect(Math.min(area.w, area.h)).toBeGreaterThanOrEqual(231)
  })
  it('lets a player slide off a preview without calling it a bad move, but explains a missed tap', () => {
    const { cursor, f, tap, sent } = playBoard()
    tap('down', 1)
    tap('move', -4)
    expect(tableMessage(f, cursor.selected, cursor.held, cursor.invalid(f)).tip).toMatch(/cancel/i)
    tap('up', -4)
    expect(cursor.invalid(f)).toBe(false)
    tap('down', -4)
    tap('up', -4)
    expect(cursor.invalid(f)).toBe(true)
    expect(sent).toEqual([])
  })
  it('explains how to confirm or cancel the highlighted move and gives a useful correction after an illegal tap', () => {
    const { f } = playBoard()
    expect(tableMessage(f, 2, true, false)).toMatchObject({
      title: expect.stringContaining('Column 3'),
      sub: expect.stringMatching(/release/i),
    })
    expect(tableMessage(f, 2, false, false).sub).toContain('Enter')
    expect(tableMessage(f, -1, false, true).tip).toMatch(/column/i)
  })
  it('names both pictures only while they are visible then returns to ordinary instructions', () => {
    const { f } = playBoard()
    const { d, m } = fixture(3)
    f.event.data = d
    const b = d.board!
    if (b.kind !== 'Match Catch') throw Error()
    const other = b.faces.findIndex((k) => k !== b.faces[0])
    game.act(d, m, 0, toMove(d, 0))
    const first = readFace(b, 0)!
    expect(tableMessage(f, -1, false, false).tip).toContain(first)
    game.act(d, m, 0, toMove(d, other))
    expect(tableMessage(f, -1, false, false).sub).toContain(first)
    expect(tableMessage(f, -1, false, false).sub).toContain(readFace(b, other))
    m.elapsed = d.until + 1
    game.tick(d, m, 0.04)
    expect(tableMessage(f, -1, false, false).sub).not.toContain(first)
  })
  it('lets a finger preview and slide across chips without dropping until release', () => {
    const { d, sent, cursor, tap } = playBoard()
    tap('down', 0)
    tap('move', 3)
    tap('down', 2, 5)
    tap('up', 2, 5)
    expect(sent).toEqual([])
    expect(cursor.selected).toBe(3)
    tap('up', 3)
    expect(sent).toEqual([toMove(d, 3)])
    expect(cursor.selected).toBe(-1)
  })
  it.each(['cancel', 'overlay', 'turn', 'rotate', 'off board'])(
    'does not spend the move after a %s interruption',
    (reason) => {
      const { d, f, sent, cursor, tap } = playBoard()
      tap('down', 1)
      if (reason === 'cancel') tap('cancel', 1)
      if (reason === 'overlay') f.interrupted = true
      if (reason === 'turn') d.serial++
      if (reason === 'rotate') f.w = 786
      cursor.prepare(f)
      f.interrupted = false
      tap('up', reason === 'off board' ? -4 : 1)
      expect(sent).toEqual([])
      expect(cursor.selected).toBe(-1)
    },
  )
  it('previews the first chip on Enter, allows adjustment and blocks duplicate packets', () => {
    const { key, d, sent, cursor } = playBoard()
    key('Enter')
    expect(sent).toEqual([])
    expect(cursor.selected).toBe(0)
    key('ArrowRight')
    key('Enter')
    key('Digit4')
    expect(sent).toEqual([toMove(d, 1)])
  })
  it('keeps instant number shortcuts and does not allow a key to commit a touch preview', () => {
    const { key, d, sent, tap } = playBoard()
    tap('down', 2)
    key('Enter')
    expect(sent).toEqual([])
    tap('cancel', 2)
    key('Digit5')
    expect(sent).toEqual([toMove(d, 4)])
  })
  it('still accepts one arrow for a neighbouring raft and does not wrap across illegal water', () => {
    const { f, sent, cursor, spots } = playBoard()
    const { d } = fixture(0)
    f.event.data = d
    cursor.prepare(f)
    const rafts = [17, 21, 23].map((k, j) => ({ ...spots[j], k }))
    cursor.key(f, rafts, 'ArrowDown')
    expect(sent).toEqual([])
    expect(cursor.invalid(f)).toBe(true)
    cursor.key(f, rafts, 'ArrowLeft')
    expect(sent).toEqual([toMove(d, 21)])
  })
})
