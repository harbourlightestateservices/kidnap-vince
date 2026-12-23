// Table for Six. Each seat uses its cast index. Seat 6 is the librarian
// in a solo game. Nobody is given a second, private copy of the board.
export const boardNames = ['Pearl Cove', 'Star Stack', 'Lantern Lane', 'Match Catch'] as const
export type BoardName = (typeof boardNames)[number]
export interface Cove {
  kind: 'Pearl Cove'
  size: number
  pearls: number[] // 0 means occupied or sunk
  pawns: number[]
}
export interface Stack {
  kind: 'Star Stack'
  slots: number[] // six columns, row-major, top to bottom
}
export interface Lane {
  kind: 'Lantern Lane'
  size: number // lots per side
  edges: number[] // -1 free, 7 prebuilt, otherwise the builder's seat
  lots: number[]
}
export interface Pairs {
  kind: 'Match Catch'
  faces: number[] // always -1 on the wire unless currently face up
  claimed: number[]
  first: number
  second: number
  memory: number[] // server only, recently seen tile indices
}
export type Board = Cove | Stack | Lane | Pairs
export interface Tabletop {
  phase: 'vote' | 'turn' | 'show' | 'end'
  votes: number[]
  order: number[]
  house: number
  board?: Board
  started: number
  turn: number
  serial: number
  since: number
  until: number
  rounds: number // 0 for games that finish when the last piece is taken
  plays: number[]
  points: number[]
  missed: number[]
  clear: number
  gold: number
  last?: {
    i: number
    move: number // -1 for a pass
    from: number
    cells: number[]
    points: number
    at: number
  }
}

export const toMove = (d: Tabletop, k: number) => d.serial + ':' + k
export function boardRating(d: Tabletop, i: number) {
  const n = d.points[i]
  if (!n) return 0
  return Math.min(
    100,
    Math.round(n <= d.clear ? (60 * n) / d.clear : 60 + (30 * (n - d.clear)) / (d.gold - d.clear)),
  )
}
export const unit = (kind: BoardName) =>
  ({ 'Pearl Cove': 'pearls', 'Star Stack': 'points', 'Lantern Lane': 'blocks', 'Match Catch': 'pairs' })[kind]
export const distance = (n: number, a: number, b: number) =>
  Math.abs((a % n) - (b % n)) + Math.abs(Math.floor(a / n) - Math.floor(b / n))

// Sailing always spends the raft. The tide carries a stranded player to
// the nearest surviving raft, so even a squeezed-in sixth player can finish.
export function sailing(b: Cove, from: number) {
  let nearest = Infinity
  const list: number[] = []
  for (let k = 0; k < b.pearls.length; k++) {
    if (!b.pearls[k]) continue
    const steps = distance(b.size, from, k)
    if (steps > nearest) continue
    if (steps < nearest) {
      nearest = steps
      list.length = 0
    }
    list.push(k)
  }
  return list
}

// Seats which can use an opening before we play again. The final player
// of a round-limited game can concentrate entirely on their own score.
export function replies(d: Tabletop) {
  const start = d.order.indexOf(d.turn) + 1
  return [...d.order.slice(start), ...d.order.slice(0, start - 1)].filter(
    (i) => !d.rounds || d.plays[i] < d.rounds,
  )
}

export function covePlan(b: Cove, k: number, rivals: number[], last: boolean) {
  const after = { ...b, pearls: b.pearls.slice() }
  after.pearls[k] = 0
  const routes = last ? [] : sailing(after, k)
  const best = (moves: number[]) => Math.max(0, ...moves.map((j) => b.pearls[j]))
  let denied = 0,
    blocked = -1,
    exposed = -1
  for (const i of rivals) {
    const pawn = b.pawns[i]
    const before = sailing(b, pawn)
    const next = before.includes(k) ? sailing(after, pawn) : before
    // A tide lift can put a better raft within reach. Only count a block
    // when the rival's actual best available haul goes down.
    const loss = best(before) - best(next)
    if (loss > denied) {
      denied = loss
      blocked = i
    }
    if (routes.length === 1 && next.includes(routes[0]) && exposed < 0) exposed = i
  }
  return { routes, best: best(routes), denied, blocked, exposed }
}

export const columns = 6
export function drop(b: Stack, col: number) {
  if (col < 0 || col >= columns) return -1
  for (let k = b.slots.length - columns + col; k >= 0; k -= columns) if (b.slots[k] === -1) return k
  return -1
}

// One point per same-colour neighbour. Count only the three-in-a-row
// windows containing the new disc, including overlaps and diagonals.
export function gain(b: Stack, col: number, i: number) {
  const k = drop(b, col)
  let neighbours = 0,
    lines = 0
  const cells = new Set<number>()
  if (k < 0) return { points: 0, neighbours, lines, cells: [] }
  cells.add(k)
  for (const [x, y] of [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ]) {
    const step = x + y * columns
    const same = (s: number) => {
      const c = col + s * x
      return c >= 0 && c < columns && b.slots[k + s * step] === i
    }
    for (const side of [-1, 1]) {
      if (!same(side)) continue
      neighbours++
      cells.add(k + side * step)
      if (same(2 * side)) {
        lines++
        cells.add(k + side * 2 * step)
      }
    }
    if (same(-1) && same(1)) lines++
  }
  return { points: neighbours + 3 * lines, neighbours, lines, cells: [...cells] }
}

// Preview exactly the public move a player can make. The extra board
// lives only for this calculation and never changes the shared stack.
export function stackPlan(b: Stack, col: number, i: number, rivals: number[] | number) {
  const own = gain(b, col, i)
  const after = { ...b, slots: b.slots.slice() }
  if (own.cells.length) after.slots[own.cells[0]] = i
  let block = 0,
    feed = 0,
    blocked = -1,
    exposed = -1
  for (const rival of typeof rivals === 'number' ? [rivals] : rivals) {
    const before = gain(b, col, rival).points
    const above = gain(after, col, rival).points
    if (before > block) {
      block = before
      blocked = rival
    }
    if (above > feed) {
      feed = above
      exposed = rival
    }
  }
  return { ...own, after, block, feed, blocked, exposed }
}

// Row-major horizontal roads followed by row-major vertical roads.
export function roads(b: Lane, k: number) {
  const n = b.size,
    left = n * (n + 1) + k + Math.floor(k / n)
  return [k, k + n, left, left + 1]
}
export function touching(b: Lane, edge: number) {
  return b.lots.flatMap((owner, k) => (owner === -1 && roads(b, k).includes(edge) ? [k] : []))
}
export function gaps(b: Lane, k: number) {
  return roads(b, k).filter((j) => b.edges[j] === -1).length
}

// A third side can be worse than it looks. If the remaining road also
// closes the block across the street, the next seat can collect both.
export function lanePlan(b: Lane, k: number) {
  const closed: number[] = [],
    exposed: number[] = []
  let double = false
  for (const lot of touching(b, k)) {
    const open = roads(b, lot).filter((j) => b.edges[j] === -1)
    if (open.length === 1) closed.push(lot)
    if (open.length !== 2) continue
    const edge = open[0] === k ? open[1] : open[0]
    exposed.push(edge)
    if (touching(b, edge).some((other) => gaps(b, other) === 1)) double = true
  }
  return { closed, exposed, double }
}

export function choices(d: Tabletop) {
  const b = d.board
  if (!b || d.phase !== 'turn') return []
  switch (b.kind) {
    case 'Pearl Cove':
      return sailing(b, b.pawns[d.turn])
    case 'Star Stack':
      return [0, 1, 2, 3, 4, 5].filter((k) => drop(b, k) >= 0)
    case 'Lantern Lane':
      return b.edges.flatMap((owner, k) => (owner === -1 ? [k] : []))
    case 'Match Catch':
      return b.claimed.flatMap((owner, k) => (owner === -1 && k !== b.first ? [k] : []))
  }
}

export function shuffle<T>(a: T[], random: () => number) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export const seats = () => Array<number>(7).fill(0)

export function deal(d: Tabletop, kind: BoardName, random: () => number): Board {
  const n = d.order.length
  const empty = (length: number) => Array<number>(length).fill(-1)
  switch (kind) {
    case 'Pearl Cove': {
      const starts = [
        [],
        [],
        [22, 2],
        [22, 5, 9],
        [32, 3, 12, 23],
        [31, 3, 12, 17, 34],
        [43, 5, 21, 27, 47, 1],
      ][n]
      const size = n < 4 ? 5 : n < 6 ? 6 : 7
      d.rounds = [0, 0, 8, 7, 6, 5, 5][n]
      d.clear = Math.ceil(d.rounds * 1.88)
      d.gold = Math.ceil(d.rounds * 2.5)
      const pearls = empty(size * size)
      // Opposite seats get matching routes. A balanced bag prevents
      // sparse layouts where a perfect run couldn't even clear the goal.
      const bag = shuffle(
        empty(Math.ceil(pearls.length / 2)).map((_, k) => 3 - (k % 3)),
        random,
      )
      for (let k = 0; k < bag.length; k++) pearls[k] = pearls[pearls.length - k - 1] = bag[k]
      const pawns = seats().fill(-1)
      d.order.forEach((i, j) => {
        pawns[i] = starts[j]
        pearls[starts[j]] = 0
      })
      return { kind, size, pearls, pawns }
    }
    case 'Star Stack': {
      d.rounds = [0, 0, 10, 8, 7, 6, 5][n]
      d.clear = [0, 0, 18, 10, 7, 4, 3][n]
      d.gold = [0, 0, 30, 18, 13, 9, 6][n]
      return { kind, slots: empty(columns * 5) }
    }
    case 'Lantern Lane': {
      const size = n <= 3 ? 3 : 4
      const b: Lane = { kind, size, lots: empty(size * size), edges: empty(2 * size * (size + 1)) }
      // The town starts with a few public roads. No free block on turn one.
      let build = n <= 3 ? 6 : n === 4 ? 12 : 10
      for (const k of shuffle(
        b.edges.map((_, j) => j),
        random,
      )) {
        if (touching(b, k).some((lot) => gaps(b, lot) <= 2)) continue
        b.edges[k] = 7
        if (--build === 0) break
      }
      d.clear = Math.floor((0.9 * b.lots.length) / n)
      d.gold = Math.ceil((1.22 * b.lots.length) / n)
      return b
    }
    case 'Match Catch': {
      const pairs = n <= 3 ? 8 : n === 4 ? 10 : 12
      const kinds = shuffle(
        empty(12).map((_, i) => i),
        random,
      ).slice(0, pairs)
      d.clear = Math.floor((0.9 * pairs) / n)
      d.gold = Math.ceil((1.23 * pairs) / n)
      return {
        kind,
        faces: shuffle([...kinds, ...kinds], random),
        claimed: empty(pairs * 2),
        first: -1,
        second: -1,
        memory: [],
      }
    }
  }
}
