import type { Player } from './data.ts'
import { deckAt, ground, ladders, solid, clearShot, type XYZ } from './last-call.ts'
export const COUNTDOWN = 5000,
  ROUND = 600000,
  STORY = 47500,
  BRIEF = 16000
export const paintTeam = ['Crew', 'SWAT'],
  teamColor = ['#41ebca', '#ff7b5d'],
  teamTone = [0x16e8c3, 0xff5837]
export const cap = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export type Entry = { seat: number; team: number }
export type PaintPad = {
  go: number
  right: number
  yaw: number
  pitch: number
  lean: number
  aim: boolean
  crouch: boolean
  fire: boolean
  sprint: boolean
  jump: boolean
  reload: boolean
}
export const neutralPad = (): PaintPad => ({
  go: 0,
  right: 0,
  yaw: 0,
  pitch: 0,
  lean: 0,
  aim: false,
  crouch: false,
  fire: false,
  sprint: false,
  jump: false,
  reload: false,
})
export type Runner = Entry &
  XYZ & {
    lane: number
    yaw: number
    pitch: number
    lean: number
    vy: number
    speed: number
    crouch: boolean
    aim: boolean
    hp: number
    ammo: number
    stock: number
    barrel: boolean
    lens: boolean
    hopper: boolean
    outs: number
    masks: number
    falls: number
    hits: number
    fire: number
    load: number
    back: number
    safe: number
    got: number
    tag: number
    hurt: number
    by: number
    mask: boolean
    move?: { from: XYZ; to: XYZ; at: number; end: number; ladder: boolean }
  }
export type Ball = XYZ & { id: number; who: number; vx: number; vy: number; vz: number; at: number }
export type Mark = XYZ & {
  who: number
  at: number
  id: number
  target: number
  mask: boolean
  out: boolean
  dx: number
  dy: number
  dz: number
}
export type Match = {
  story: boolean
  recipient: number
  players: Runner[]
  start: number
  intro: number
  go: number
  end: number
  finish: number
  score: number[]
  winner: number
  overtime: boolean
  balls: Ball[]
  marks: Mark[]
  pickups: number[]
  ready: number[]
  serial: number
}
export function makeTeams(players: Player[], size: number, rng: () => number) {
  const ids = players.map((_, i) => i)
  if (!size) {
    const active = ids.filter((i) => !players[i].caught && !players[i].passed)
    return [...active.map((seat) => ({ seat, team: 0 })), ...active.map((_, i) => ({ seat: 6 + i, team: 1 }))]
  }
  function shuffled(a: number[]) {
    for (let j = a.length - 1; j > 0; j--) {
      const i = Math.floor(rng() * (j + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  const first = rng() < 0.5 ? 0 : 1
  return [
    ...shuffled(ids.filter((i) => players[i].online)),
    ...shuffled(ids.filter((i) => !players[i].online)),
  ]
    .slice(0, size * 2)
    .map((seat, i) => ({ seat, team: (first + i) % 2 }))
}
export const roster = (m: Match, t: number) => (t === 0 ? 'Crew' : m.story ? 'SWAT' : 'Rivals')
export const eyeHeight = (p: Runner) => (p.crouch ? 0.96 : 1.57)
export const height = (p: Runner) => eyeHeight(p) + 0.21
export const mag = (p: Runner) => (p.hopper ? 36 : 24)
export function eye(p: Runner, yaw = p.yaw, lean = p.lean) {
  const b = { x: p.x, z: p.z, y: p.y + eyeHeight(p) }
  if (!lean) return b
  const q = {
    x: p.x + 0.49 * lean * Math.cos(yaw),
    z: p.z + 0.49 * lean * Math.sin(yaw),
    y: b.y - 0.075 * Math.abs(lean),
  }
  return clearShot(b, q) && !solid(q.x, q.z, q.y - 0.14, 0.32, 0.14) ? q : b
}
export const bodyAt = (p: Runner, y: number) =>
  y > height(p) + 0.025 || y < -0.015 ? null : y >= eyeHeight(p) - 0.165 ? 'mask' : 'body'
export const gunSpeed = (p: Runner) => (p.barrel ? 83 : 66)
export const range = (p: XYZ, q: XYZ) => Math.hypot(p.x - q.x, p.z - q.z, p.y - q.y)
export const stairNear = (p: XYZ) => ladders.find((a) => p.y < 0.5 && Math.hypot(p.x - a.x, p.z - a.z) < 1.8)
export function advanceRunner(p: Runner, u: PaintPad, dt: number, now: number) {
  p.yaw = u.yaw
  p.pitch = u.pitch
  p.aim = u.aim
  const head = solid(p.x, p.z, p.y, 1.78, 0.27)
  p.crouch = u.crouch || head
  p.lean += cap(u.lean - p.lean, -dt * 7, dt * 7)
  const h = height(p)
  if (p.move) {
    const m = p.move,
      f = cap((now - m.at) / (m.end - m.at), 0, 1)
    const t = m.ladder ? cap((f - 0.78) / 0.22, 0, 1) : cap((f - 0.24) / 0.76, 0, 1)
    const high = m.ladder ? cap(f / 0.78, 0, 1) : 1 - (1 - cap(f * 2, 0, 1)) ** 2
    p.x = m.from.x + (m.to.x - m.from.x) * t
    p.z = m.from.z + (m.to.z - m.from.z) * t
    p.y = m.from.y + (m.to.y - m.from.y) * high + Math.sin(f * Math.PI) * (m.ladder ? 0.08 : 0.24)
    p.speed = 0
    p.vy = 0
    if (f >= 1) delete p.move
    return
  }
  const sn = Math.sin(p.yaw),
    cs = Math.cos(p.yaw),
    length = Math.max(1, Math.hypot(u.go, u.right)),
    floor = deckAt(p.x, p.z, p.y + 0.23)
  if (u.jump && p.y <= floor + 0.055 && p.vy <= 0) {
    const ladder = stairNear(p)
    if (ladder) {
      p.move = {
        from: { x: p.x, y: p.y, z: p.z },
        to: { ...ladder.land, y: ladder.top },
        at: now,
        end: now + 1230,
        ladder: true,
      }
      return
    }
    for (const ahead of [0.57, 0.91, 1.26]) {
      const x = p.x + sn * ahead,
        z = p.z - cs * ahead,
        y = deckAt(x, z, p.y + 1.62)
      if (
        y > p.y + 0.4 &&
        !solid(x, z, y, h) &&
        !solid(p.x, p.z, p.y, h + y - p.y + 0.21) &&
        !solid((p.x + x) * 0.5, (p.z + z) * 0.5, y, h)
      ) {
        p.move = { from: { x: p.x, y: p.y, z: p.z }, to: { x, z, y }, at: now, end: now + 395, ladder: false }
        return
      }
    }
    if (!p.crouch) p.vy = 5.7
  }
  const speed =
    (p.crouch ? 2.15 : p.aim ? 2.68 : u.sprint && u.go > 0.38 && !u.fire ? 6.7 : 4.2) * (u.lean ? 0.67 : 1)
  const dx = ((sn * u.go + cs * u.right) * speed * dt) / length,
    dz = ((-cs * u.go + sn * u.right) * speed * dt) / length
  const step = (x: number, z: number) => {
    const base = deckAt(x, z, p.y + 0.265)
    const y = Math.max(p.y, base)
    if (solid(x, z, y, h)) return
    p.x = x
    p.z = z
    p.y = y
    return true
  }
  const bx = p.x,
    bz = p.z
  if (!step(p.x + dx, p.z + dz)) {
    step(p.x + dx, p.z)
    step(p.x, p.z + dz)
  }
  p.speed = Math.hypot(p.x - bx, p.z - bz) / Math.max(0.001, dt)
  const y = deckAt(p.x, p.z, p.y + 0.035)
  p.vy -= 16.3 * dt
  const dy = p.vy * dt
  if (dy > 0 && solid(p.x, p.z, p.y, h + dy)) p.vy = 0
  else p.y += dy
  if (p.y <= y + 0.01) {
    p.y = y
    p.vy = 0
  }
}
export const script = [
  [900, 'SWAT', 'you up?'],
  [4300, '', ''],
  [7200, 'SWAT', 'We know your location… We want to give you one last chance…'],
  [11100, 'Crew', 'What’s that…'],
  [12900, 'SWAT', 'Pull over and you’ll find out.'],
  [15400, '', ''],
  [24900, 'Crew', 'Where are you taking us?'],
  [27300, 'SWAT', 'You’ll see soon enough.'],
  [30200, 'Crew', 'This was all just a big misunderstanding.'],
  [33400, 'SWAT', 'Enough! We’re almost there…'],
  [36000, '', ''],
] as const
