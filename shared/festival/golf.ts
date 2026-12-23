import type { Competition, Entrant, Match } from './index.ts'

// Coordinates are metres across (x) and up the green (y). A shot always
// belongs to one ball. Other players can never knock a perfect putt off line.
export type Point = [number, number]
type Rail = { x: number; y: number; dx: number; dy: number; sq: number }
export type Peg = [x: number, y: number, radius: number, travel?: number, frequency?: number]
export type Patch = [kind: 'sand' | 'jet' | 'eddy', x: number, y: number, rx: number, ry: number]
type Layout = {
  name: string
  par: number
  hint: string
  tee: number
  cup: Point
  /** Fairway cross sections, from the tee towards the cup. */
  lane: [y: number, left: number, right: number][]
  pegs: Peg[]
  patches: Patch[]
  path: Point[]
  grades?: [from: number, to: number, rise: number][]
  springs?: boolean
  wheel?: [x: number, y: number, length: number, rpm: number, arms: number]
  canal?: [from: number, to: number, travel: number, half: number]
  tunnel?: [from: Point, to: Point]
}
export interface Course extends Layout {
  rails: Rail[]
}
const layouts: Layout[] = [
  {
    name: 'First Light',
    par: 2,
    hint: 'Line up the dots with the pin.',
    tee: 0,
    cup: [0, 12.5],
    lane: [
      [0, -2.4, 2.4],
      [1.5, -3.55, 3.55],
      [4.6, -3.55, 3.55],
      [7, -2.65, 2.65],
      [9.6, -4.2, 4.2],
      [12.95, -4.2, 4.2],
      [14.65, -2.6, 2.6],
    ],
    pegs: [
      [-2.54, 4.6, 0.44],
      [2.54, 4.6, 0.44],
      [-3.1, 10.4, 0.52],
      [3.1, 10.4, 0.52],
    ],
    patches: [],
    path: [],
  },
  {
    name: 'Crab Crossing',
    par: 2,
    hint: 'Shoot between the scuttling crabs.',
    tee: -1.8,
    cup: [1.95, 14],
    lane: [
      [0, -4.2, 0.7],
      [2.9, -4.65, 1.25],
      [5.6, -4.65, 4.35],
      [9.8, -4.65, 4.35],
      [12.7, -1.2, 4.85],
      [15.4, -0.5, 4.85],
      [16.1, 0.25, 3.9],
    ],
    pegs: [
      [0, 6.45, 0.68, 3.34, 1.33],
      [0, 9.8, 0.55, 3.28, -1.05],
    ],
    patches: [],
    path: [
      [-2.5, 8.05],
      [2.55, 11.45],
    ],
  },
  {
    name: 'Bunker Bay',
    par: 3,
    hint: 'Sand slows you down. Green arrows boost.',
    tee: 1.55,
    cup: [-1.7, 15.45],
    lane: [
      [0, -1.05, 4.25],
      [2.6, -1.5, 4.75],
      [6.4, -4.8, 4.75],
      [8.9, -4.8, 4.75],
      [13.5, -5.1, 0.7],
      [16.35, -4.15, 0.7],
      [17.4, -3.1, -0.35],
    ],
    pegs: [
      [-3.7, 7.9, 0.48],
      [3.67, 6.6, 0.5],
    ],
    patches: [
      ['sand', 0.88, 6.25, 1.65, 2.05],
      ['sand', -2.92, 11.8, 1.57, 1.42],
      ['jet', -1.97, 6.3, 0.91, 1.1],
    ],
    path: [
      [-2.1, 6.5],
      [0.45, 10.65],
      [-0.1, 13.5],
    ],
    grades: [
      [1.8, 6.35, 0.62],
      [8.6, 14, -0.55],
    ],
  },
  {
    name: 'Windmill Wharf',
    par: 3,
    hint: 'Time the sweep or take the outside lane.',
    tee: 0,
    cup: [0, 15.25],
    lane: [
      [0, -2.8, 2.8],
      [4.3, -2.8, 2.8],
      [6.7, -5.3, 5.3],
      [10, -5.3, 5.3],
      [12.45, -3.1, 3.1],
      [15.9, -3.1, 3.1],
      [17.3, -1.8, 1.8],
    ],
    pegs: [],
    wheel: [0, 8.25, 2.62, 9, 3],
    patches: [
      ['sand', -1.9, 13.4, 0.82, 1.17],
      ['sand', 1.9, 13.4, 0.82, 1.17],
    ],
    path: [
      [-3.72, 8.4],
      [3.72, 8.4],
      [0, 12.9],
    ],
  },
  {
    name: 'Ferry Good',
    par: 3,
    hint: 'Cross on the moving ferry. Water costs a shot.',
    tee: 0,
    cup: [1.9, 15.55],
    lane: [
      [0, -2.1, 2.1],
      [2.6, -3.6, 3.6],
      [4.5, -4.8, 4.8],
      [11.4, -4.8, 4.8],
      [13.35, -2.3, 4.8],
      [16.45, -1.45, 4.8],
      [17.6, -0.25, 3.65],
    ],
    pegs: [
      [-1.86, 12.55, 0.62],
      [2.95, 12.55, 0.55],
    ],
    canal: [7.1, 9.8, 2.87, 1.83],
    patches: [],
    path: [
      [0, 5.7],
      [-2.42, 5.7],
      [2.42, 5.7],
      [0.3, 12.55],
    ],
  },
  {
    name: 'Pinball Pier',
    springs: true,
    par: 3,
    hint: 'Spring buoys bounce. Bank off the rails.',
    tee: 0,
    cup: [-1.85, 16],
    lane: [
      [0, -2.65, 2.65],
      [2.9, -3.2, 3.2],
      [5.6, -5.2, 5.2],
      [12, -5.2, 5.2],
      [14.75, -4.9, 1.15],
      [16.9, -4.9, 1.15],
      [18.1, -3.8, 0.15],
    ],
    pegs: [
      [0, 5.45, 0.75],
      [-2.7, 8.7, 0.77],
      [2.7, 8.7, 0.77],
      [0.35, 11.9, 0.81],
      [-3.95, 12.8, 0.49],
    ],
    patches: [
      ['jet', -3.42, 5.55, 0.7, 1.03],
      ['jet', 3.42, 5.55, 0.7, 1.03],
    ],
    path: [
      [-1.35, 8.8],
      [1.25, 8.8],
      [-1.7, 12.75],
    ],
    grades: [
      [2.6, 8.6, 0.94],
      [9, 14.4, -0.94],
    ],
  },
  {
    name: 'The Narrows',
    par: 3,
    hint: 'The blue tunnel sends you to the gold exit.',
    tee: -2.1,
    cup: [-2.35, 16.6],
    lane: [
      [0, -4.4, 0.2],
      [3.5, -4.8, 0.2],
      [5, -4.8, 4.7],
      [7.7, -2.25, 4.7],
      [9.3, 0.78, 4.7],
      [10.8, 0.78, 4.7],
      [13.15, -5, 4.7],
      [16, -5, 1],
      [18.55, -3.8, -0.3],
    ],
    pegs: [
      [3.43, 8.25, 0.58],
      [1.6, 12.6, 0.58],
    ],
    tunnel: [
      [-2.72, 5.4],
      [-2.44, 13.65],
    ],
    patches: [['jet', 2.45, 10.5, 0.94, 1.05]],
    path: [
      [-2.72, 5.4],
      [2.3, 6.75],
      [2.2, 10.85],
      [0.45, 14.34],
    ],
    grades: [
      [4.1, 7.3, 0.55],
      [10.8, 14.3, -0.47],
    ],
  },
  {
    name: 'Kraken Cove',
    par: 3,
    hint: 'Swirling water bends your putt.',
    tee: 2.15,
    cup: [-2.15, 16.6],
    lane: [
      [0, -0.6, 4.3],
      [3.65, -1, 4.95],
      [6.55, -5.35, 5.35],
      [12, -5.35, 5.35],
      [15.1, -4.95, 0.85],
      [17.4, -4.3, 0.85],
      [18.6, -3.5, -0.4],
    ],
    pegs: [
      [-2.9, 8.2, 0.58, 1.42, 1.28],
      [2.9, 11.4, 0.6, 1.42, -1.56],
    ],
    patches: [['eddy', 0.2, 9.2, 3.85, 4.9]],
    path: [
      [3.8, 7],
      [-3.7, 10.9],
      [-2.45, 13.4],
    ],
    grades: [
      [2.4, 7.6, -0.65],
      [11.8, 16.15, 0.65],
    ],
  },
  {
    name: 'Last Orders',
    par: 4,
    hint: 'Dodge the sweep. Ride the arrows uphill.',
    tee: -2.25,
    cup: [0, 18.3],
    lane: [
      [0, -4.65, 0.1],
      [3.3, -4.65, 1.65],
      [6.25, -4.9, 5.15],
      [9.3, -4.9, 5.15],
      [12.2, -0.5, 5.15],
      [14.4, -1.65, 4.85],
      [16, -3.75, 3.75],
      [19, -3.75, 3.75],
      [20.4, -2.3, 2.3],
    ],
    pegs: [[0.65, 15.45, 0.62, 2.22, 1.38]],
    wheel: [-0.7, 7.85, 2.2, -10.5, 2],
    patches: [
      ['sand', -3.4, 6.65, 0.98, 1.5],
      ['jet', 2.64, 11.9, 1.06, 1.53],
    ],
    path: [
      [2.85, 7.2],
      [2.82, 11.85],
      [1.9, 14.25],
      [0, 16.75],
    ],
    grades: [[10.3, 15.9, 1.3]],
  },
]

function prepare(q: Layout): Course {
  const pts: Point[] = [
    ...q.lane.map(([y, x]) => [x, y] as Point),
    ...q.lane.map(([y, , x]) => [x, y] as Point).reverse(),
  ]
  const rails = pts.map(([x, y], i) => {
    const b = pts[(i + 1) % pts.length],
      dx = b[0] - x,
      dy = b[1] - y
    return { x, y, dx, dy, sq: dx * dx + dy * dy }
  })
  return { ...q, rails }
}
export const courses = layouts.map(prepare)
export const strokeLimit = 6
export const holeLimit = 21000
const grace = 2300,
  changeover = 1600
export const ballRadius = 0.186,
  friction = 5.8,
  range = 24
const clamp = (n: number, l: number, h: number) => Math.max(l, Math.min(h, n))
export function height(c: Course, y: number) {
  if (!c.grades) return 0
  let h = 0
  for (const [a, b, rise] of c.grades) {
    const u = clamp((y - a) / (b - a), 0, 1)
    h += rise * u * u * (3 - 2 * u)
  }
  return h
}
function slope(c: Course, y: number) {
  if (!c.grades) return 0
  for (const [a, b, rise] of c.grades) {
    if (y >= a && y < b) {
      const u = (y - a) / (b - a)
      return (6 * rise * u * (1 - u)) / (b - a)
    }
  }
  return 0
}

export function ferryX(c: Course, t: number) {
  return c.canal![2] * Math.sin(t * 1.08)
}
export function rotorAngle(c: Course, t: number) {
  return (t * c.wheel![3] * Math.PI) / 30
}
export function pegX(p: Peg, t: number) {
  return p[3] ? p[0] + p[3] * Math.sin(t * p[4]!) : p[0]
}

export type Spin = -1 | 0 | 1
export interface Roll {
  x: number
  y: number
  vx: number
  vy: number
  boost?: boolean
  warped?: boolean
  /** Signed side speed at the surface. Decays continuously while rolling. */
  spin?: number
  rim?: boolean
  banks?: number
}
export type Contact =
  'rail' | 'spring' | 'sand' | 'jet' | 'eddy' | 'sweep' | 'tunnel' | 'splash' | 'lip' | 'cup' | 'rest'
export interface GolfBall extends Roll {
  /** The card contains only holes that have been scored, including this one when done. */
  card: number[]
  shots: number
  /** Accumulated milliseconds to finish. A pickup costs the full time. */
  ms: number
  at: number
  ready: number
  from?: Point
  spray?: Point
  hit?: Contact
  hitAt?: number
}
export interface GolfState {
  hole: number
  start: number
  next: number
  phase: number
  /** Seeded tee order rotates each hole and resolves otherwise identical scores. */
  draw: number
  balls: GolfBall[]
}
export type Advantage = Pick<Entrant, 'edge' | 'impairment'>
export function cupRadius(p: Advantage) {
  return 0.535 + 0.053 * p.edge - 0.075 * p.impairment
}
export const moving = (b: Roll) => b.vx !== 0 || b.vy !== 0
export const complete = (d: GolfState, b: GolfBall) => b.card.length > d.hole
export const sum = (card: number[]) => card.reduce((a, b) => a + b, 0)
export const clock = (d: GolfState, ms: number) => d.phase + Math.max(0, ms - d.start) * 0.001

export function velocity(b: Roll, angle: number, power: number, spin: Spin = 0) {
  const v = Math.sqrt(2 * friction * range * power)
  b.vx = Math.sin(angle) * v
  b.vy = Math.cos(angle) * v
  delete b.warped
  delete b.boost
  delete b.rim
  delete b.banks
  if (spin) b.spin = spin * 0.19 * v
  else delete b.spin
}

function bend(b: Roll, angle: number, retain = 1) {
  const x = b.vx,
    y = b.vy
  const c = Math.cos(angle) * retain,
    s = Math.sin(angle) * retain
  b.vx = x * c + y * s
  b.vy = y * c - x * s
}

// Normal impulse relative to a moving obstacle. Keep tangential velocity so
// that glancing blows skim along a rail, and cap energy from spring bumpers.
function repel(b: Roll, dx: number, dy: number, r: number, elastic: number, ux = 0, uy = 0) {
  const d2 = dx * dx + dy * dy
  if (d2 >= r * r) return false
  const len = Math.sqrt(d2)
  if (len < 1e-7) {
    dx = 0
    dy = -1
  } else {
    dx /= len
    dy /= len
  }
  b.x += dx * (r - len)
  b.y += dy * (r - len)
  const dot = (b.vx - ux) * dx + (b.vy - uy) * dy
  if (dot >= 0) return false
  b.vx -= dx * (1 + elastic) * dot
  b.vy -= dy * (1 + elastic) * dot
  if (b.spin) {
    // The contact patch transfers some of the remaining spin into motion
    // along the cushion. A graze transfers less than a square impact.
    const speed = Math.hypot(b.vx, b.vy)
    const transfer = clamp(b.spin * 0.33, dot * 0.19, -dot * 0.19)
    b.vx += dy * transfer
    b.vy -= dx * transfer
    const limit = Math.min(1, speed / (Math.hypot(b.vx, b.vy) || 1))
    b.vx *= limit
    b.vy *= limit
    b.spin -= transfer * 2.55
  }
  return true
}

// One deterministic 10 ms slice, shared by live rolls, practice lines and bots.
// Even a full-power shot moves less than a ball radius between contacts.
const slice = 10,
  flight = 4400
function roll(c: Course, b: Roll, t: number, p: Advantage): Contact | undefined {
  let contact: Contact | undefined
  const dt = slice * 0.001
  let drag = friction
  for (const [kind, x, y, rx, ry] of c.patches) {
    const dx = (b.x - x) / rx,
      dy = (b.y - y) / ry
    if (dx * dx + dy * dy > 1) continue
    if (kind === 'sand') {
      drag = 19
      contact = 'sand'
    } else if (kind === 'jet') {
      if (!b.boost) {
        b.boost = true
        b.vy += 5.7
        contact = 'jet'
      }
    } else {
      const pull = (1 - dx * dx - dy * dy) * 22
      b.vx += (dy + 0.24) * pull * dt
      b.vy -= dx * pull * dt
      contact = 'eddy'
    }
  }
  b.vy -= slope(c, b.y) * 9.81 * dt
  if (b.spin) {
    bend(b, b.spin * dt * 0.12)
    b.spin *= drag > friction ? 0.936 : 0.989
    if (Math.abs(b.spin) < 0.008) delete b.spin
  }
  const speed = Math.hypot(b.vx, b.vy)
  const factor = speed ? Math.min(18.3, Math.max(0, speed - drag * dt)) / speed : 0
  b.x += b.vx * (1 + factor) * dt * 0.5
  b.y += b.vy * (1 + factor) * dt * 0.5
  b.vx *= factor
  b.vy *= factor

  const dx = b.x - c.cup[0],
    dy = b.y - c.cup[1],
    radius = cupRadius(p)
  const d2 = dx * dx + dy * dy
  if (d2 >= radius ** 2) {
    if (b.rim) delete b.rim
  } else if (!b.rim) {
    // A ball clipping the edge spends less time above the hole. Evaluate
    // entry once per crossing so a fast putt cannot sink at the back lip.
    const miss = (dx * b.vy - dy * b.vx) / Math.max(0.001, speed * radius)
    const capture = (6.55 + 0.43 * p.edge - 0.51 * p.impairment) * (1 - 0.375 * miss * miss)
    if (speed <= capture) {
      b.x = c.cup[0]
      b.y = c.cup[1]
      b.vx = b.vy = 0
      return 'cup'
    }
    bend(b, 0.23 * miss, 0.92)
    b.rim = true
    contact = 'lip'
  }
  if (
    c.canal &&
    b.y > c.canal[0] &&
    b.y < c.canal[1] &&
    (Math.abs(b.x - ferryX(c, t)) > c.canal[3] || !moving(b))
  )
    return 'splash'
  if (c.tunnel && !b.warped) {
    const [entrance, exit] = c.tunnel
    if ((b.x - entrance[0]) ** 2 + (b.y - entrance[1]) ** 2 < 0.79 ** 2) {
      b.x = exit[0]
      b.y = exit[1]
      b.vx *= 0.22
      b.vy = Math.min(7.2, 1.5 + Math.abs(b.vy) * 0.55)
      b.warped = true
      return 'tunnel'
    }
  }
  for (const peg of c.pegs) {
    const x = pegX(peg, t),
      vel = peg[3] ? peg[3] * peg[4]! * Math.cos(t * peg[4]!) : 0
    const spring = c.springs
    if (repel(b, b.x - x, b.y - peg[1], peg[2] + ballRadius, spring ? 1.12 : 0.83, vel))
      contact = spring ? 'spring' : 'sweep'
  }
  if (c.wheel) {
    const [x, y, r, rpm, n] = c.wheel,
      omega = (rpm * Math.PI) / 30
    const angle = rotorAngle(c, t)
    for (let i = 0; i < n; i++) {
      const a = angle + (i * 2 * Math.PI) / n,
        dx = Math.cos(a),
        dy = Math.sin(a)
      const h = clamp((b.x - x) * dx + (b.y - y) * dy, 0, r)
      if (
        repel(b, b.x - x - h * dx, b.y - y - h * dy, 0.19 + ballRadius, 0.81, -omega * h * dy, omega * h * dx)
      )
        contact = 'sweep'
    }
    if (repel(b, b.x - x, b.y - y, 0.51 + ballRadius, 0.89)) contact = 'sweep'
  }
  for (const a of c.rails) {
    const dx = b.x - a.x,
      dy = b.y - a.y
    const h = clamp((dx * a.dx + dy * a.dy) / a.sq, 0, 1)
    if (repel(b, dx - h * a.dx, dy - h * a.dy, ballRadius, 0.8)) {
      if (contact !== 'rail') b.banks = (b.banks ?? 0) + 1
      contact = 'rail'
    }
  }
  return moving(b) ? contact : 'rest'
}

export type Preview = {
  path: Point[]
  end: Point
  result: Contact
  hit?: Contact
  banks: number
  firstBank?: Point
}
// The UI can plot a complete result. Bots ask only for the final position,
// avoiding all the polyline allocations in the server's path search.
export function preview(
  c: Course,
  o: Point,
  angle: number,
  power: number,
  t: number,
  p: Advantage,
  plot = true,
  spin: Spin = 0,
): Preview {
  const b: Roll = { x: o[0], y: o[1], vx: 0, vy: 0 }
  velocity(b, angle, power, spin)
  const path: Point[] = [o]
  let hit: Contact | undefined
  let firstBank: Point | undefined
  for (let n = slice; n <= flight; n += slice) {
    const ev = roll(c, b, t + n * 0.001, p)
    const end = ev === 'splash' || ev === 'rest' || ev === 'cup'
    if (plot) {
      const last = path[path.length - 1]
      if (ev === 'rail') firstBank ??= [b.x, b.y]
      if (end || ev === 'tunnel' || ev === 'rail' || (last[0] - b.x) ** 2 + (last[1] - b.y) ** 2 > 0.39 ** 2)
        path.push([b.x, b.y])
    }
    if (end) return { path, result: ev, end: [b.x, b.y], hit, banks: b.banks ?? 0, firstBank }
    if (ev && (!hit || ev !== 'rail')) hit = ev
  }
  return { path, end: [b.x, b.y], result: 'rest', hit, banks: b.banks ?? 0, firstBank }
}

function shoot(b: GolfBall, m: Match, angle: number, power: number, spin: Spin = 0) {
  b.from = [b.x, b.y]
  b.at = m.elapsed
  b.shots++
  delete b.hit
  delete b.hitAt
  delete b.spray
  velocity(b, angle, power, spin)
}

function finish(d: GolfState, b: GolfBall, m: Match, sunk: boolean, at = m.elapsed) {
  b.vx = b.vy = 0
  delete b.from
  delete b.rim
  delete b.spin
  b.ms += sunk ? Math.round(at - d.start) : holeLimit + grace
  b.card.push(sunk ? b.shots : strokeLimit + 1)
}
function stepBall(d: GolfState, b: GolfBall, p: Entrant, m: Match, dt: number) {
  const c = courses[d.hole]
  const since = m.elapsed - b.at
  const first = Math.max(1, 1 + Math.floor((since - dt * 1000 + 0.0001) / slice))
  const last = Math.floor((since + 0.0001) / slice)
  for (let i = first; i <= last; i++) {
    const at = b.at + i * slice
    if (at > d.start + holeLimit + grace) break
    const result = roll(c, b, clock(d, at), p)
    if (result && result !== 'rest' && b.hit !== result) {
      b.hit = result
      b.hitAt = Math.round(at)
    }
    if (result === 'cup') {
      finish(d, b, m, true, at)
      return
    }
    if (result === 'splash' || result === 'rest' || i * slice >= flight) {
      if (result === 'splash' && b.from) {
        b.spray = [Math.round(b.x * 100) / 100, Math.round(b.y * 100) / 100]
        b.x = b.from[0]
        b.y = b.from[1]
      }
      delete b.from
      delete b.spin
      delete b.rim
      b.vx = b.vy = 0
      b.ready = at + (result === 'splash' ? 575 : 165)
      if (b.shots >= strokeLimit) finish(d, b, m, false)
      return
    }
  }
}

// Plan around the actual cushions and tide, then add a small aiming error.
// Difficulty changes both the number of bank shots considered and accuracy.
function caddie(d: GolfState, b: GolfBall, m: Match, p: Entrant) {
  const c = courses[d.hole],
    skill = m.difficulty
  const tee: Point = [b.x, b.y],
    pin = c.cup
  let best = 1e6,
    angle = 0,
    power = 0.5
  const test = (q: Point, turn = 0, gain = 1) => {
    const dx = q[0] - b.x,
      dy = q[1] - b.y
    const a = Math.atan2(dx, dy) + turn
    const carry = Math.hypot(dx, dy) + 1.7 * (height(c, q[1]) - height(c, b.y))
    const strength = clamp(((carry + 0.95) * gain) / range, 0.015, 1)
    const shot = preview(c, tee, a, strength, clock(d, m.elapsed), p, false)
    const [x, y] = shot.end
    let cost = Math.hypot(x - pin[0], y - pin[1])
    if (shot.result === 'splash') cost += 30
    if (shot.result === 'cup') cost = -1
    if (cost < best) {
      best = cost
      angle = a
      power = strength
    }
  }
  test(pin)
  if (best > 0) {
    for (const q of c.path) {
      if (q[1] > b.y + 0.4) test(q)
      if (best < 0) break
    }
  }
  for (let j = 0; j < 3 + skill * 5 && best > 0; j++) {
    const side = j % 2 ? 1 : -1
    test(pin, side * (0.105 + 0.125 * Math.floor(j / 2)), j % 4 < 2 ? 1.11 : 0.82)
  }
  const miss = [0.265, 0.159, 0.068][skill]
  const jitter = () => m.random() * 2 - 1
  shoot(b, m, angle + miss * jitter(), clamp(power * (1 + miss * 0.94 * jitter()), 0.012, 1))
}

function teeUp(d: GolfState, m: Match) {
  const seats = m.people.filter((p) => p.active).map((p) => p.i)
  const c = courses[d.hole]
  d.next = 0
  d.start = m.elapsed
  d.phase = Math.round(m.random() * 6283) / 1000
  d.balls = m.people.map((p, i) => {
    const old = d.balls[i]
    const pos = (seats.indexOf(i) + d.draw + d.hole) % Math.max(1, seats.length)
    const shift = p.active ? (pos - (seats.length - 1) * 0.5) * 0.535 : 0
    return {
      x: c.tee + shift,
      y: 1.13 + 0.034 * shift * shift,
      vx: 0,
      vy: 0,
      card: old?.card ?? [],
      ms: old?.ms ?? 0,
      at: m.elapsed,
      shots: 0,
      ready: m.elapsed,
    }
  })
}
export function canPutt(d: GolfState, b: GolfBall, ms: number) {
  return (
    ms >= d.start &&
    ms < d.start + holeLimit &&
    !d.next &&
    !complete(d, b) &&
    !moving(b) &&
    ms >= b.ready &&
    b.shots < strokeLimit
  )
}

export function putt(d: GolfState, i: number, angle: number, power: number, spin: Spin = 0) {
  const a = Math.atan2(Math.sin(angle), Math.cos(angle))
  return [
    'putt',
    d.hole,
    d.balls[i].shots,
    Math.round(a * 10000),
    Math.round(clamp(power, 0.01, 1) * 1000),
    ...(spin ? [spin] : []),
  ].join(' ')
}

const golf: Competition<GolfState> = {
  duration: courses.length * (holeLimit + grace + changeover + 200),
  init(m) {
    const d: GolfState = { hole: 0, start: 0, next: 0, phase: 0, draw: Math.floor(m.random() * 6), balls: [] }
    teeUp(d, m)
    return d
  },
  act(d, m, i, command) {
    const p = m.people[i],
      b = d.balls[i]
    if (!p?.active || p.bot || p.locked || !b || !canPutt(d, b, m.elapsed)) return
    // Include hole and shot number to reject duplicates and delayed packets.
    const parsed = /^putt ([0-8]) ([0-5]) (-?\d{1,5}) (\d{1,4})(?: (-?1))?$/.exec(command)
    if (
      !parsed ||
      +parsed[1] !== d.hole ||
      +parsed[2] !== b.shots ||
      Math.abs(+parsed[3]) > 31416 ||
      +parsed[4] < 10 ||
      +parsed[4] > 1000
    )
      return
    shoot(b, m, +parsed[3] / 10000, +parsed[4] / 1000, parsed[5] === '1' ? 1 : parsed[5] === '-1' ? -1 : 0)
  },
  tick(d, m, dt) {
    if (!Number.isFinite(dt) || dt <= 0 || !Number.isFinite(m.elapsed) || m.elapsed < 0) return
    if (d.next) {
      if (m.elapsed >= d.next) {
        if (d.hole === courses.length - 1) return true
        d.hole++
        teeUp(d, m)
      }
      return
    }
    const age = m.elapsed - d.start
    for (const p of m.people) {
      const b = d.balls[p.i]
      if (!p.active || complete(d, b)) continue
      if (moving(b)) stepBall(d, b, p, m, dt)
      if (complete(d, b)) continue
      if (age >= holeLimit && (!moving(b) || age >= holeLimit + grace)) finish(d, b, m, false)
      else if (p.bot && !p.locked && canPutt(d, b, m.elapsed)) {
        const lag =
          (b.shots ? 835 : 1370) + ((p.i * 601 + b.shots * 393 + d.hole * 79) % 1150) - m.difficulty * 140
        if (m.elapsed - b.ready >= lag) caddie(d, b, m, p)
      }
    }
    if (m.people.every((p) => !p.active || complete(d, d.balls[p.i]))) d.next = m.elapsed + changeover
  },
  rank(d, m) {
    return m.people
      .filter((p) => p.active)
      .map(({ i }) => {
        const b = d.balls[i]
        const missed = b.card.filter((s) => s > strokeLimit).length
        const aces = b.card.filter((s) => s === 1).length
        const score = sum(b.card) + (courses.length - b.card.length) * (strokeLimit + 1)
        const holes = b.card.length - missed
        return {
          i,
          score,
          holes,
          aces,
          ms: b.ms,
          detail: score + ' strokes · ' + (aces ? aces + (aces === 1 ? ' ace' : ' aces') : holes + '/9 cups'),
          perfect: holes === courses.length && b.card.every((strokes, n) => strokes <= courses[n].par),
        }
      })
      .sort(
        (a, b) =>
          a.score - b.score ||
          b.holes - a.holes ||
          b.aces - a.aces ||
          a.ms - b.ms ||
          ((a.i + 6 - d.draw) % 6) - ((b.i + 6 - d.draw) % 6),
      )
      .map(({ i, score, detail, perfect }) => ({ i, score, detail, perfect }))
  },
  view(d) {
    const mm = (v: number) => Math.round(v * 1000) / 1000
    return {
      ...d,
      balls: d.balls.map((b) => ({
        ...b,
        x: mm(b.x),
        y: mm(b.y),
        vx: mm(b.vx),
        vy: mm(b.vy),
        at: Math.round(b.at),
        ready: Math.ceil(b.ready),
        from: undefined,
        spin: b.spin ? mm(b.spin) : undefined,
        rim: undefined,
        card: [...b.card],
        spray: b.spray && [...b.spray],
      })),
    }
  },
}
export default golf
