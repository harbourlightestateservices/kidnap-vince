import { colors, names } from '../../shared/data'
import { buoy, canFinish, counterWindow, linkWindow } from '../../shared/festival/brawl'
import {
  box,
  clamp,
  cream,
  disk,
  gold,
  grad,
  hintLine,
  ink,
  label,
  mint,
  mix,
  path,
  pink,
  stroke,
  tau,
  type Brush,
  type Camera,
  type Frame,
} from './brawl-stage'

export const paint = (i: number) => (i === buoy ? '#fb7b9b' : colors[i])
export const nick = (i: number) => (i === buoy ? 'Buoy' : names[i])
export const damageTone = (n: number) => (n < 45 ? cream : n < 90 ? gold : n < 130 ? '#ff955f' : '#ff625f')

export function portrait(f: Frame, i: number, x: number, y: number, r: number) {
  if (i !== buoy) {
    f.face(i, x, y, r)
    return
  }
  const c = f.ctx
  disk(c, x, y, r, '#f5566f', ink, r * 0.114)
  box(c, x - r * 0.84, y - r * 0.35, r * 1.68, r * 0.87, r * 0.28, ink)
  for (const sign of [-1, 1])
    disk(c, x + sign * 0.32 * r, y + 0.06 * r, r * 0.116, mint, undefined, 0, r * 0.21)
  stroke(c, cream, r * 0.13, [x - r * 0.26, y - r * 0.61, x + r * 0.25, y - r * 0.61])
}

function hat(c: Brush, i: number, t: number) {
  const color = paint(i)
  if (i === 0 || i === 2) {
    const ribbon = i === 0 ? '#46e4c7' : '#ff795d'
    path(
      c,
      ribbon,
      [-19, -12, -28, -16, -41, -14 + Math.sin(t / 88) * 4, -34, -9, -27, -8, -21, -5],
      ink,
      2.4,
    )
    path(c, ribbon, [-17, -10, -32, -5, -37, 4, -22, 0, -15, -6], ink, 2.2)
    path(c, ribbon, [-20, -10, -15, -17, 15, -17, 20, -10, 12, -12, -16, -11], ink, 2.2)
    stroke(c, cream, 1.6, [-11, -14, -1, -14])
  } else if (i === 1) {
    path(c, '#fdf2da', [-17, -10, -24, -23, -12, -19, 1, -24, 21, -21, 16, -11], ink, 2.6)
    box(c, -18, -15, 37, 6, 2, '#388ac7', ink, 2)
  } else if (i === 3) {
    path(c, color, [-20, -10, -19, -19, -10, -25, 4, -27, 17, -20, 20, -11], ink, 2.8)
    disk(c, 1, -26, 5, '#ffecac', ink, 2)
    box(c, -20, -17, 41, 7, 3, '#7760af', ink, 2.5)
    for (let x = -13; x <= 15; x += 6) stroke(c, '#c790e3', 1.9, [x, -15, x - 1, -12])
  } else if (i === 4) {
    path(c, '#ffa248', [-21, -10, -20, -20, -7, -25, 11, -23, 19, -14, 25, -9], ink, 2.6)
    box(c, 3, -14, 25, 6, 3, gold, ink, 2)
    path(c, cream, [-5, -21, 1, -19, -2, -14, -8, -16])
  } else if (i === 5) {
    path(c, cream, [-17, -16, -25, -23, -14, -29, 13, -29, 25, -21, 16, -13], ink, 2.8)
    disk(c, 2, -22, 5, gold, ink, 1.7)
    box(c, -18, -16, 36, 5, 1, '#ffb132', ink, 2.2)
    path(c, ink, [-1, -12, 17, -14, 26, -10, 19, -7, 4, -10])
  } else {
    stroke(c, ink, 3, [0, -18, 0, -27])
    disk(c, 0, -29, 5, mint, ink, 2)
  }
}

function shoe(c: Brush, x: number, y: number, color: string, angle: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  path(c, color, [-7, -11, 4, -12, 6, -8, 14, -6, 16, -1, -6, 0], ink, 3.4)
  stroke(c, cream, 3, [-4, -2, 12, -3])
  stroke(c, ink, 2, [4, -7, 7, -10])
  c.restore()
}

function arm(
  c: Brush,
  x: number,
  y: number,
  midX: number,
  midY: number,
  gx: number,
  gy: number,
  color: string,
  r = 11,
) {
  const joints = [x, y, midX, midY, gx, gy]
  stroke(c, ink, 13, joints)
  stroke(c, '#624961', 7, joints)
  stroke(c, color, 8, [x, y, midX, midY])
  disk(c, gx, gy, r, color, ink, 3, r * 0.91)
  disk(c, gx - r * 0.56, gy + r * 0.38, r * 0.44, color, ink, 2)
  stroke(c, '#fff4cfbc', 2.3, [gx - r * 0.45, gy - r * 0.4, gx + r * 0.072, gy - r * 0.52])
}

// The painted oar sweeps through the active hitbox. Its broad blade and
// charging arc let the other players read the wind-up before contact.
function oar(c: Brush, x: number, y: number, angle: number, charge: number, color: string, dive: boolean) {
  c.save()
  c.translate(x, y)
  const end = dive ? 1.83 : 0.57
  if (charge > 0.035 && charge < 0.99) {
    const len = dive ? 84 : 101
    c.beginPath()
    c.arc(0, 0, len, angle - 1.62, angle)
    c.strokeStyle = '#ffdb6077'
    c.lineWidth = 24
    c.stroke()
    c.beginPath()
    c.arc(0, 0, len + 10, angle - 1.84, angle)
    c.strokeStyle = '#fff6c8'
    c.lineWidth = 3.8
    c.stroke()
  }
  c.rotate(Math.min(angle, end))
  c.scale(dive ? 0.81 : 1, 1)
  box(c, -12, -4, 104, 8, 3, '#c87243', ink, 3)
  stroke(c, '#ffd88a', 2, [-8, -1, 62, -1])
  path(c, gold, [54, -4, 68, -14, 100, -13, 106, -8, 106, 10, 103, 13, 69, 12, 54, 5], ink, 3.6)
  path(c, color, [69, -12, 91, -11, 87, 11, 68, 11])
  path(c, '#f49244', [59, 4, 102, 6, 101, 11, 70, 10])
  path(c, cream, [79, -12, 86, -12, 82, 12, 75, 12])
  stroke(c, '#fff5c4', 2, [91, -9, 100, -9])
  c.restore()
}

export interface Position {
  x: number
  y: number
}

export function shade(c: Brush, a: Camera, p: Position) {
  const below = a.scene.decks
    .filter((k) => k.y <= p.y + 8 && Math.abs(k.x - p.x) < k.half)
    .sort((u, v) => v.y - u.y)[0]
  if (!below) return
  const power = 1 - clamp((p.y - below.y) / 300)
  disk(c, a.X(p.x), a.Y(below.y) + a.size * 3, a.size * 26 * power, '#24173878', undefined, 0, a.size * 4.4)
}

export function fighter(f: Frame, a: Camera, i: number, pos: Position) {
  const {
      ctx: c,
      time: t,
      event: { data: d },
    } = f,
    p = d.fighters[i]
  const hero = i === f.me || (f.me < 0 && i === f.follow)
  const winner = d.winner === i
  const color = paint(i)
  const u = a.size,
    x = a.X(pos.x),
    y = a.Y(pos.y)
  const clock = f.reduced ? 0 : t
  const hit = t < p.stun
  const running = p.deck >= 0 && Math.abs(p.vx) > 45 && !p.out
  const airborne = p.deck < 0 && !winner
  const jab = p.move === 'jab',
    upper = p.move === 'upper',
    smash = p.move === 'smash',
    dive = p.move === 'dive'
  const dodge = p.move === 'dash' && t - p.start < 245
  const vault =
    !f.reduced && airborne && p.vaultAt === p.jumpAt ? Math.sin(Math.PI * clamp((t - p.jumpAt) / 396)) : 0
  const age = t - p.start
  const speed = clamp(Math.abs(p.vx) / 240)
  const cycle = clock / 60 + (i * tau) / 5
  const gait = running ? Math.sin(cycle) * speed : 0
  const spring = t - p.landAt
  const squat = spring > 0 && spring < 159 && !f.reduced ? Math.sin((Math.PI * spring) / 159) : 0
  const punch = jab ? clamp(age / 74) * (1 - clamp((age - 130) / 141)) : 0
  const liftGlove = upper ? clamp(age / 83) * (1 - clamp((age - 157) / 176)) : 0
  const backswing = smash ? clamp(age / 200) * (1 - clamp((age - 173) / 110)) : 0
  const swing = smash ? clamp((age - 187) / 127) : dive ? clamp(age / 144) : 0
  const showOar = dive || smash
  const lift = winner ? Math.abs(Math.sin(clock / 192)) * 15 : 0
  const lean = hit
    ? -13 * clamp((p.vx * p.face) / 240, -1, 1)
    : dodge
      ? 17
      : (running ? 7 : 0) + punch * 12 - backswing * 13 + (showOar ? swing * 8 : 0) + 13 * vault - 8 * liftGlove
  const bob = hit
    ? 4
    : dodge
      ? 12
      : 2 * Math.sin(clock / 199 + i) - Math.abs(gait) * 4 + 7 * squat + backswing * 5
  const chestX = lean * 0.68,
    chestY = -35 + bob
  const headX = lean,
    headY = chestY - 23
  const glow = hero ? '#fff5aa' : color

  if (!f.reduced && hit && Math.abs(p.vy) > 445) {
    const dy = Math.sign(p.vy) * u
    for (const offset of [-21, 0, 21]) {
      const x1 = x + u * offset
      stroke(c, p.vy > 0 ? '#fff3acce' : '#72fff4cf', u * 4, [
        x1 - p.vx * u * 0.057, y - 35 * u + (offset === 0 ? 103 : 76) * dy,
        x1, y - 35 * u + 18 * dy,
      ])
    }
  } else if (!f.reduced && (dodge || (hit && Math.abs(p.vx) > 290))) {
    for (let k = 0; k < 4; k++) {
      const sign = Math.sign(p.vx) || p.face
      const length = hit ? 96 : 69
      const y1 = y - u * (20 + k * 10)
      stroke(c, k % 2 ? '#fff6d2ad' : color + 'c7', u * (6 - k), [
        x - sign * length * u * (0.77 + 0.23 * Math.sin(k * 33 + clock / 44)),
        y1 + (hit ? p.vy * u * 0.038 : 0),
        x - sign * 7 * u,
        y1,
      ])
    }
  }
  c.save()
  c.translate(x, y - lift * u)
  c.scale(p.face * u, u)
  if (hit && !f.reduced) c.rotate(-Math.sign(p.vx) * p.face * 0.175)
  if (p.inv > t && !hit) {
    disk(c, 1, -37, 39, '#ffffff24', dodge ? mint : '#fff2a3', 2.6, 49)
  }
  const counter = (p.counterUntil ?? -Infinity) - t
  const follow = f.me >= 0 && canFinish(p, f.me, t)
  if (!winner && (counter > 0 || follow)) {
    // A mint arc tracks your counter, a gold one marks a rival you just
    // jabbed. Give each opponent their own clock in a crowd.
    const left = counter > 0 ? counter / counterWindow : (p.openUntil! - t) / linkWindow
    c.beginPath()
    c.arc(0, -37, 46, -tau / 4, -tau / 4 + tau * clamp(left))
    c.lineWidth = 8
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = 4.5
    c.strokeStyle = counter > 0 ? mint : gold
    c.stroke()
  }
  if (hero) {
    disk(c, 0, -5, 26, '#fffacd44', cream, 2.6, 6)
  }
  if (smash && age < 215) {
    const radius = 28 + backswing * 12
    c.beginPath()
    c.arc(chestX, chestY, radius, -Math.PI * 0.5, -Math.PI * 0.5 + tau * backswing)
    c.strokeStyle = gold
    c.lineWidth = 4
    c.stroke()
  }
  // Shoes and knees follow the stride separately from the upper body.
  for (const side of [-1, 1]) {
    const back = side < 0
    const step = side * gait
    const legX = airborne ? (back ? -18 : 18) : side * 11 + step * 14
    const legY = airborne
      ? back
        ? -13
        : -1 - 18 * vault
      : dodge
        ? back
          ? -11
          : 0
        : -Math.max(0, step) * 13
    const kneeX = legX * 0.56 + 5 + squat * 5
    const kneeY = (legY - 24 + bob) * 0.56 - (airborne && !back ? 8 : 0)
    const leg = [chestX * 0.42 + side * 4, chestY + 10, kneeX, kneeY, legX, legY - 5]
    stroke(c, ink, 13, leg)
    stroke(c, back ? '#394062' : '#53577a', 7, leg)
    shoe(c, legX, legY, back ? '#d85c4f' : color, airborne ? side * 0.43 : step * 0.47)
  }
  const backX = chestX - (hit ? 31 : 22) - gait * 7
  const backY = chestY + (winner ? -26 : hit ? -15 : airborne ? 7 : -1) + gait * 9
  arm(c, chestX - 8, chestY, chestX - 18, chestY + 8, backX, backY, color)
  path(
    c,
    color,
    [
      chestX - 8,
      chestY - 10,
      chestX + 12,
      chestY - 5,
      12 + chestX * 0.5,
      -16 + bob,
      -11 + chestX * 0.5,
      -16 + bob,
      chestX - 14,
      chestY + 3,
    ],
    ink,
    3.1,
  )
  path(c, '#502a5b55', [
    chestX - 11,
    chestY + 1,
    chestX + 6,
    chestY + 13,
    chestX + 2,
    chestY + 18,
    chestX - 10,
    chestY + 17,
  ])
  stroke(c, cream, 3.1, [chestX - 9, chestY + 10, chestX * 0.63 + 9, chestY + 12])
  if (i === 5) {
    path(c, ink, [chestX - 7, chestY - 1, chestX + 4, chestY + 4, chestX - 7, chestY + 6])
    path(c, ink, [chestX + 8, chestY, chestX - 3, chestY + 4, chestX + 8, chestY + 6])
  }
  c.save()
  c.translate(headX, headY)
  c.scale(p.face, 1)
  disk(c, 0, 0, 24, glow, ink, 2.8)
  portrait(f, i, 0, 0, 21)
  if (hit && t - p.hitAt < 98) disk(c, 0, 0, 21, '#fff1c989')
  c.scale(p.face, 1)
  hat(c, i, clock)
  c.restore()
  let gx = chestX + 21 + punch * 30 - gait * 6
  let gy = chestY - 1 - punch * 4 + gait * 11
  if (dodge) {
    gx = chestX + 18
    gy = chestY - 6
  }
  if (airborne) {
    gx += 3
    gy -= 4
  }
  if (upper) {
    // Curl the fist from hip to overhead. Keep the elbow bent until the
    // glove clears the fighter's face and the launch hitbox is active.
    const arc = mix(0.57, -1.03, liftGlove)
    gx = chestX + 15 + Math.cos(arc) * (15 + 26 * liftGlove)
    gy = chestY + Math.sin(arc) * (32 + 29 * liftGlove)
    if (age < 194) {
      c.beginPath()
      c.arc(chestX + 10, chestY, 49, arc, arc + 1.28)
      c.strokeStyle = '#71ffe3aa'
      c.lineWidth = 13
      c.stroke()
      c.strokeStyle = cream
      c.lineWidth = 3
      c.stroke()
    }
  }
  if (hit) {
    gx = chestX + 19
    gy = chestY - 23
  }
  if (winner) {
    gx = chestX + 24
    gy = chestY - 30 + Math.sin(clock / 102) * 5
  }
  if (showOar) {
    const angle = dive ? mix(-0.62, 1.45, swing) : mix(-1.42 - backswing * 1.05, 0.39, swing)
    gx = chestX + Math.cos(angle) * 16
    gy = chestY + Math.sin(angle) * 15
    oar(c, chestX, chestY, angle, swing, color, dive)
  }
  arm(
    c,
    chestX + 6,
    chestY + 3,
    mix(chestX, gx, 0.56) + liftGlove * 14,
    mix(chestY + 12, gy, 0.56),
    gx,
    gy,
    color,
    jab || upper ? 14 : 10,
  )
  c.restore()
}

type Callout = Position & { size: number }
export function markerSpot(a: Camera, pos: Position): Callout {
  const size = Math.max(11, 11.2 * a.size)
  return {
    x: clamp(a.X(pos.x), size * 1.5, a.w - size * 1.5),
    y: Math.max(hintLine(a) + size * 0.92, a.Y(pos.y) - 89 * a.size - size * 1.18),
    size,
  }
}
export function marker(f: Frame, a: Camera, pos: Position) {
  const c = f.ctx
  if (f.event.data.winner < 0) {
    const { size: gap, y: markY, x: x1 } = markerSpot(a, pos)
    box(c, x1 - gap * 1.49, markY - gap * 0.754, gap * 2.98, gap * 1.48, gap * 0.36, gold, ink, 2)
    path(
      c,
      gold,
      [x1 - gap * 0.435, markY + gap * 0.6, x1 + gap * 0.435, markY + gap * 0.6, x1, markY + gap * 1.22],
      ink,
      1.6,
    )
    label(c, f.me < 0 ? nick(f.follow!).toUpperCase() : 'YOU', x1, markY, gap, ink, gap * 2.65)
  }
}

export interface Effect extends Position {
  at: number
  kind: 'launch' | 'smash' | 'jab' | 'land' | 'ko' | 'heal' | 'spring'
  i: number
  dir: number
  amount: number
}

function burst(c: Brush, x: number, y: number, size: number, sides: number, color: string, outline: string) {
  const points: number[] = []
  for (let j = 0; j < sides * 2; j++) {
    const angle = (tau * j) / (sides * 2) - Math.PI * 0.5
    const s = size * (j % 2 ? 0.54 : 0.9 + 0.11 * Math.sin(j * 5.5))
    points.push(x + s * Math.cos(angle), y + s * Math.sin(angle))
  }
  path(c, color, points, outline, size * 0.067)
}

// A single smash can connect with five rivals. Keep each number close to
// its hit, leaving the player marker and earlier impacts readable.
export function placeCallout(spots: Callout[], w: number, hud: number, aim: Callout) {
  const { size } = aim
  for (const column of [0, 1, -1, 2, -2]) {
    const x = clamp(aim.x + column * size * 3.15, size * 1.5, w - size * 1.5)
    for (const lane of [0, 1, 2]) {
      const y = aim.y - size * 1.48 * lane
      if (y < hud + size * 0.82) break
      if (
        spots.every(
          (p) => Math.abs(p.x - x) >= (size + p.size) * 1.5 || Math.abs(p.y - y) >= (size + p.size) * 0.68,
        )
      )
        return { x, y, size }
    }
  }
}

export function effect(f: Frame, a: Camera, e: Effect, spots: Callout[]) {
  const { ctx: c, time: t } = f
  const age = t - e.at
  if (age < 0) return
  const { kind } = e
  const ko = kind === 'ko',
    heal = kind === 'heal',
    impact = kind === 'jab' || kind === 'smash',
    splash = kind === 'spring' || ko
  const life = ko ? 900 : heal ? 850 : impact ? 525 : splash ? 465 : 336
  const u = clamp(age / life)
  if (u >= 1) return
  const side = e.dir || 1
  const scale = a.size
  const x = clamp(a.X(e.x), 14, a.w - 14)
  const y = clamp(a.Y(e.y), a.hud + 22, a.water)
  const color = ko ? paint(e.i) : heal ? mint : impact ? gold : cream
  c.save()
  c.globalAlpha = 1 - clamp((u - 0.42) / 0.58)
  if (impact && u < 0.36) {
    const r = (kind === 'smash' ? 36 : 22) * scale * (1 + 0.26 * Math.sin(u * tau))
    burst(c, x, y, r, 11, kind === 'smash' ? pink : gold, ink)
    burst(c, x, y, r * 0.75, 8, cream, gold)
  }
  if (!f.reduced) {
    const count = ko ? 30 : splash ? 14 : f.low ? 7 : 13
    for (let n = 0; n < count; n++) {
      const p = u * (0.64 + (n % 5) * 0.11)
      const v = 1 - (1 - p) * (1 - p)
      const angle = n * 2.5
      const dx = Math.cos(angle) * (splash ? 83 : impact ? 94 : 44)
      const dy = splash
        ? -143 + Math.sin(angle) * 93
        : impact
          ? Math.sin(angle) * 82 - 47
          : -15 + Math.sin(angle) * 13
      const xx = x + v * dx * scale
      const yy = y + (v * dy + (splash ? 240 : impact ? 90 : 25) * p * p) * scale
      const s = scale * (splash ? 6.2 : 4.5) * (1 - 0.45 * u)
      if (splash) {
        disk(c, xx, yy, s, n % 2 ? cream : '#62f5f3', undefined, 0, s * 1.85)
      } else if (impact || heal) {
        burst(c, xx, yy, s * 1.53, 4, n % 2 ? color : cream, ink)
      } else disk(c, xx, yy, s, '#fff4d6dc', undefined, 0, s * 0.73)
    }
    if (kind === 'launch' || kind === 'spring')
      disk(c, x, y, (18 + u * 19) * scale, '#ffffff20', cream, 2 * (1 - u), 4 + u * 7)
  }
  if (ko || heal || impact || kind === 'spring') {
    const size = Math.max(ko ? 20 : 14, (ko ? 33 : 23) * scale)
    const dy = ko ? -86 : splash ? -67 : -43
    const phrase = ko ? 'KO!' : heal ? '−' + e.amount + '%' : splash ? 'BOING!' : '+' + e.amount + '%'
    const point = placeCallout(spots, a.w, hintLine(a), {
      x: x + (impact ? side * 33 * scale : 0),
      y: Math.max(hintLine(a) + size * 0.83, y + scale * (dy - (f.reduced ? 0 : u * 44))),
      size,
    })
    if (point) {
      spots.push(point)
      c.translate(point.x, point.y)
      c.rotate(-0.138)
      label(c, phrase, 0, 0, size, ko ? cream : color, size * 3, ink)
    }
  }
  c.restore()
}

export function victory(f: Frame, a: Camera, p: Position) {
  const {
    ctx: c,
    w,
    time: t,
    event: { data: d },
    me,
  } = f
  const age = Math.max(0, t - d.endAt + 2100)
  const u = f.reduced ? 1 : clamp(age / 357)
  const x = w / 2,
    y = a.hud + Math.min(115, (a.y0 - a.hud) * 0.36)
  const scale = Math.min(w / 510, (a.y0 - a.hud) / 330, 1.37)
  const i = d.winner
  c.save()
  if (!f.reduced)
    for (let k = 0; k < (f.low ? 35 : 65); k++) {
      const x = ((k * 413.739) % w) + Math.sin(k + t * 0.003) * 24
      const s = scale * (5 + (k % 6)),
        y = ((age * 0.32 + k * 76) % f.h) - 50
      c.save()
      c.translate(x, y)
      c.rotate(k + age * 0.004)
      box(c, -s * 0.5, -s * 0.27, s, 0.54 * s, 1, [mint, cream, pink, gold][k % 4])
      c.restore()
    }
  c.translate(x, y)
  const pop = (0.6 + 0.4 * u + 0.185 * Math.sin(u * Math.PI)) * scale
  c.scale(pop, pop)
  c.rotate(-0.052)
  const color = paint(i)
  path(c, ink, [-220, -29, 226, -29, 212, 0, 227, 35, -220, 35, -200, 0])
  path(c, color, [-187, -34, 193, -34, 174, 31, -199, 31], ink, 5)
  box(c, -98, -53, 196, 25, 5, ink)
  label(c, 'LAST AFLOAT', 0, -41, 21, gold)
  label(c, i === me ? 'YOU WIN!' : nick(i).toUpperCase() + ' WINS!', 0, 0, 51, cream, 322, ink)
  c.restore()
  const actorX = a.X(p.x),
    actorY = a.Y(p.y)
  if (actorY - y > 110 * scale) {
    c.save()
    c.translate(actorX, actorY - a.size * 119)
    c.scale(a.size, a.size)
    path(c, gold, [-19, 5, -24, -14, -9, -7, 0, -20, 8, -7, 23, -14, 19, 5], ink, 3)
    box(c, -20, 4, 40, 6, 2, '#ffa942', ink, 2)
    c.restore()
  }
}
