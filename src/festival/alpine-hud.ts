import {keys as gameKeys} from '../bindings'
import { setName, type FreestylePad } from './freestyle'
import { colors, names } from '../../shared/data'
import { canMove, cue, parkMove, tension, type Rider } from '../../shared/festival/alpine'
import { offWater, recovery, ropeLoad, waterTime } from '../../shared/festival/alpine-water'
import { crossWind } from '../../shared/festival/alpine-flight'
import { sledTime } from '../../shared/festival/alpine-sled'
import {
  barrierAt,
  barrierWidth,
  clamp,
  curve,
  curlAt,
  flight,
  fork,
  jumps,
  marker,
  parkFeature,
  park,
  proBonus,
  railRide,
  rating,
  runAt,
  sledFeature,
  foamLine,
  water,
  type Run,
} from '../../shared/festival/alpine-course'
import type { FrameGuide } from './alpine-scene'
import type { MountainFrame } from './alpine-rider'

const navy = '#0b2239',
  shell = '#fff7e0',
  lime = '#66f4cc',
  gold = '#ffd24e',
  red = '#ff855c'
const glass = 'rgba(7,28,45,.9)'
const { min, max, abs, PI, sin } = Math
const tau = PI * 2
type Ctx = CanvasRenderingContext2D
export interface Stick {
  id: number
  x: number
  y: number
  dx: number
  dy: number
}
export function layout(f: MountainFrame) {
  const { w, h } = f,
    flat = h < 440,
    small = w < 530
  const gap = flat || w < 355 ? 8 : small ? 11 : 17
  const r = flat ? 43 : small ? clamp(w * 0.147, 44, 58) : 56
  const bottom = gap + r + (flat ? 0 : 10)
  const stick = { x: r + gap + 7, y: h - bottom, r }
  const action = { x: w - r - gap - 7, y: h - bottom, r: r * 0.873 }
  return { flat, small, gap, stick, action }
}

function panel(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  c.fillStyle = fill
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = 1.35
    c.stroke()
  }
}
function text(
  c: Ctx,
  value: string,
  x: number,
  y: number,
  size: number,
  color = shell,
  align: CanvasTextAlign = 'center',
  width = 999,
  bold = true,
) {
  c.font = '900 ' + size + 'px ' + (bold ? '"Barlow Condensed", sans-serif' : '"Nunito Sans", sans-serif')
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillText(value, x, y, width)
}
function circle(c: Ctx, x: number, y: number, r: number, color: string, stroke = '', line = 2) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = color
  c.fill()
  if (stroke) {
    c.lineWidth = line
    c.strokeStyle = stroke
    c.stroke()
  }
}
function chevron(c: Ctx, x: number, y: number, size: number, angle: number, color: string) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.fillStyle = color
  c.beginPath()
  c.moveTo(0, -size)
  c.lineTo(size * 0.82, size * 0.63)
  c.lineTo(0, size * 0.28)
  c.lineTo(-size * 0.82, size * 0.63)
  c.closePath()
  c.fill()
  c.restore()
}
function bar(f: MountainFrame, p: Rider, r: Run) {
  const c = f.ctx,
    a = layout(f),
    { gap, flat, small } = a
  const compact = small || flat
  const width = compact ? min(138, (f.w - 3 * gap - 68) * 0.54) : 196
  const h = flat ? 53 : compact ? 56 : 63
  const pts = rating(r, p.points)
  const tint = pts >= 90 ? gold : pts >= 60 ? lime : shell
  panel(c, gap, gap, width, h, 13, glass, '#ffffff52')
  const baseline = gap + (flat ? 16 : compact ? 18 : 22)
  const icon = compact ? 9 : 14,
    x = gap + icon + 10
  c.fillStyle = tint
  c.beginPath()
  for (let j = 0; j < 10; j++) {
    const a = (j * PI) / 5,
      d = icon * (j % 2 ? 0.54 : 1)
    c.lineTo(x + d * sin(a), baseline - d * Math.cos(a))
  }
  c.closePath()
  c.fill()
  text(c, String(pts), x + icon + 4, baseline + 1, compact ? 22 : 31, tint, 'left', compact ? 31 : 56)
  text(
    c,
    pts >= 90 ? 'GOLD' : pts >= 60 ? 'GOLD 90' : f.w < 355 ? 'PASS 60' : '60 TO PASS',
    gap + width - 11,
    baseline + 1,
    compact ? 13 : 15,
    pts >= 60 ? tint : '#bed5e6',
    'right',
    compact ? 58 : 95,
  )
  const bw = width - 21,
    y = gap + h - 18
  panel(c, gap + 10, y - 6, bw, 4, 2, '#4c6474')
  if (pts > 0) panel(c, gap + 10, y - 6, (bw * pts) / 100, 4, 2, tint)
  for (const mark of [0.6, 0.9]) panel(c, gap + 10 + mark * bw, y - 8, 2, 8, 1, mark === 0.6 ? lime : gold)
  text(c, p.points + ' PTS', gap + 10, y + 7, compact ? 12 : 14, shell, 'left', bw * 0.6)
  text(
    c,
    p.chain > 1 ? p.chain + ' CHAIN' : 'BEST ' + p.best,
    gap + width - 11,
    y + 7,
    compact ? 12 : 14,
    p.chain > 1 ? gold : '#b9d6e4',
    'right',
    bw * 0.49,
  )

  const right = f.w - gap - 68
  const rw = compact ? max(73, min(112, right - gap - width - 9)) : 148
  const left = right - rw
  panel(c, left, gap, rw, h, 13, glass, '#ffffff52')
  const cx = left + rw * 0.5
  const speed = f.time < r.start || p.finish ? 0 : Math.round(Math.hypot(p.speed, p.vx, p.vy) * 3.6)
  text(c, speed + ' KM/H', cx, baseline, compact ? 17 : 23, shell, 'center', rw - 12)
  const yb = gap + h - 10
  text(
    c,
    p.hits + '/' + r.count + ' ' + (jumps(r) ? 'RAMPS' : flight(r) ? 'RINGS' : 'GATES'),
    cx,
    yb - 1,
    compact ? 12 : 14,
    lime,
    'center',
    rw - 12,
  )
  panel(c, left + 9, y - 6, rw - 18, 4, 2, '#4c6474')
  if (p.s > 0) panel(c, left + 9, y - 6, ((rw - 18) * p.s) / r.length, 4, 2, lime)
}

function goldWindow(r: Run) {
  return park(r) ? 285 : 180
}

function action(f: MountainFrame, p: Rider, r: Run) {
  const c = f.ctx,
    t = f.time
  const { action: button, flat } = layout(f)
  const delta = cue(r, f.event.data.seed, p, t)
  const can = canMove(r, p, t)
  const ready = can && abs(delta) <= goldWindow(r)
  const soon = can && delta < 1080 && delta > 0
  const approach = flight(r) && p.next >= r.count
  const fired = t - (approach ? p.flare ?? -5000 : p.move) < 520
  const color = fired ? lime : ready ? gold : shell
  const x = button.x,
    y = button.y
  const rad = button.r
  const charging = p.press !== undefined
  const wake = r.stop === 54,
    surf = r.stop === 53,
    air = water(r) && offWater(r, p, t)
  const setup = water(r) && delta < (wake ? 1530 : 1380) && delta > 345 && !air
  const land = (air && (surf || p.move >= p.jump || t - p.jump > waterTime(r, p) * 0.75)) ||
    (r.stop === 57 && t - p.jump < sledTime(p))
  let caption = parkMove(r, p, t).toUpperCase()
  let lead = ready ? 'NOW' : fired ? 'SET' : jumps(r) ? 'IN AIR' : 'AT GATE'
  if (land) {
    caption = 'LEVEL'
    lead = 'CENTRE'
  } else if (approach) {
    caption = p.flare === undefined ? 'FLARE' : 'LAND'
    lead = p.flare !== undefined ? 'CENTRE' : ready ? 'NOW' : 'ON GOLD'
  } else if (charging) {
    caption = ready ? 'LET GO' : 'HOLD'
    lead = ready ? 'NOW' : wake ? 'TO APEX' : 'TO GOLD'
  } else if (setup) {
    caption = 'LOAD'
    lead = 'HOLD'
  }
  circle(c, x, y, rad + 5, glass, '#ffffff99', 1.6)
  circle(c, x, y, rad, ready ? gold : fired ? lime : '#153951', ready ? gold : '#6290a1', 2)
  if (charging) {
    const level = tension(p, t)
    c.lineWidth = 5
    c.strokeStyle = ready ? lime : t - p.press! > 1660 ? red : gold
    c.beginPath()
    c.arc(x, y, rad + 1, -PI * 0.5, -PI * 0.5 + tau * level)
    c.stroke()
  } else if (soon || ready) {
    c.lineWidth = 5
    c.strokeStyle = ready ? lime : gold
    c.beginPath()
    c.arc(x, y, rad + 1, -PI * 0.5, -PI * 0.5 + tau * clamp((1100 - delta) / 960, 0, 1))
    c.stroke()
  }
  text(c, caption, x, y - (flat ? 5 : 7), flat ? 18 : 22, ready || fired ? navy : shell, 'center', rad * 1.65)
  text(
    c,
    f.touch || charging || land || p.flare !== undefined ? lead : ready ? gameKeys.prompt('SPACE!') : gameKeys.prompt('SPACE'),
    x,
    y + (flat ? 11 : 14),
    flat ? 12 : 14,
    ready || fired ? navy : color,
    'center',
    rad * 1.66,
  )
}
function joystick(f: MountainFrame, stick?: Stick) {
  const c = f.ctx,
    a = layout(f)
  const r = a.stick.r
  const x = stick?.x ?? a.stick.x,
    y = stick?.y ?? a.stick.y
  circle(c, x, y, r, '#0a223994', '#fff8dcac', 2)
  for (let j = 0; j < 4; j++)
    chevron(
      c,
      x + sin(j * PI * 0.5) * r * 0.774,
      y - Math.cos(j * PI * 0.5) * r * 0.774,
      7,
      j * PI * 0.5,
      shell,
    )
  const dx = stick?.dx ?? 0,
    dy = stick?.dy ?? 0
  const q = max(1, Math.hypot(dx, dy))
  circle(
    c,
    x + (dx * r * 0.615) / q,
    y - (dy * r * 0.615) / q,
    r * 0.366,
    stick ? gold : '#fff6dbcc',
    navy,
    2,
  )
  if (!stick) {
    panel(c, x - 26, y - r - 22, 52, 17, 7, glass)
    text(c, 'STEER', x, y - r - 13, 12, shell, 'center', r * 1.77)
  }
}

function target(f: MountainFrame, g: FrameGuide, r: Run) {
  const { me: p } = g,
    a = layout(f)
  const c = f.ctx,
    t = f.time
  const q = p.next >= r.count ? { s: r.length, x: 0, y: 0, radius: 6 } : marker(r, f.event.data.seed, p.next)
  const extra = fork(r, f.event.data.seed, p.next, q)
  const dx = q.x - p.x,
    dy = flight(r) ? q.y - p.y : 0
  const aligned = Math.hypot(dx, dy) < q.radius
  const tint = aligned ? lime : gold
  const dz = max(0, q.s - p.s),
    end = p.next >= r.count
  const clear = f.touch ? max(65, f.w - 2 * (a.stick.x + a.stick.r) - 27) : Infinity
  const flightMode = flight(r)
  const half = f.w * 0.5
  // On a landscape phone the pilot and the instrument would both
  // occupy the lower centre. Split the cues between the two thumbs.
  const apart = flightMode && a.flat && !f.firstPerson && f.w >= 480
  const inset = a.stick.x + a.stick.r + 15
  const width = apart ? min(153, half - inset - 49) :
    min(clear, flightMode ? min(167, f.w * 0.36) : min(214, f.w * 0.396))
  const x = apart ? inset + width * 0.5 : half,
    y = f.h - (a.flat ? 29 : 43)
  const left = x - width * 0.5
  const cross = (s: number) => clamp((s / r.edge) * 0.5, -0.5, 0.5) * width + x
  // The alignment strip is expressed in terrain coordinates. It stays
  // useful when a tight turn takes the next gate off the screen.
  if (!flightMode) {
    panel(c, left - 10, y - 15, width + 20, 30, 12, glass, '#ffffff48')
    panel(c, left, y - 2, width, 4, 2, '#547387')
    const start = cross(q.x - q.radius), finish = cross(q.x + q.radius)
    panel(c, start, y - 6, finish - start, 12, 4, aligned ? '#32a991' : '#b78931')
    for (const edge of [start, finish]) panel(c, edge - 1.5, y - 8, 3, 16, 1, tint)
    if ('sled' in q && q.sled === 'chicane') {
      const pad = cross(barrierAt(q)), halfWidth = barrierWidth * width / (4 * r.edge)
      panel(c, pad - halfWidth, y - 5, 2 * halfWidth, 10, 2, red)
      chevron(c, pad, y, 5, Math.sign(q.x) * PI * 0.5, navy)
    }
    if (extra) {
      const centre = cross(extra.x)
      const reach = extra.radius * width / (2 * r.edge)
      panel(c, centre - reach, y - 6, 2 * reach, 12, 4, abs(extra.x - p.x) < extra.radius ? '#32a991' : '#845195', gold)
    }
    chevron(c, cross(p.x), y - 1, 10, 0, shell)
    if (r.stop === 57) {
      const riders = f.event.data.crew.filter((a) => !!a)
      const place = 1 + riders.filter((a) => a && (a.finish || a.s > p.s)).length
      const label = (riders.length > 1 ? place + '/' + riders.length + ' · ' : '') + (t / 1000).toFixed(2) + ' S'
      panel(c, x - width / 2, y - 57, width, 24, 9, glass)
      text(c, label, x, y - 44, 15, shell, 'center', width - 8)
    }
  } else {
    const hh = a.flat ? 45 : 63
    const boxY = y - hh * 0.5 + 13
    panel(c, left - 6, boxY - hh * 0.5 - 5, width + 12, hh + 10, 12, glass, '#ffffff48')
    const up = (s: number) => boxY - (s * hh) / 21
    const radiusX = (q.radius / r.edge) * width * 0.5
    const radiusY = (q.radius * hh) / 21
    c.beginPath()
    c.ellipse(cross(q.x), up(q.y), radiusX, radiusY, 0, 0, tau)
    c.fillStyle = aligned ? '#26a28e88' : '#caa23455'
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = tint
    c.stroke()
    chevron(c, cross(p.x), up(p.y), 8, 0, shell)
    const wind = crossWind(r, f.event.data.seed, p.s, t)
    const drift = Math.round(abs(wind) * 3.6)
    const arrow = drift === 0 ? '·' : wind < 0 ? '←' : '→'
    const direction = end ? 'LAND' : abs(dy) < 1.27 ? 'LEVEL' : dy > 0 ? 'CLIMB' : 'DIVE'
    const desc = direction + '  ·  WIND ' + arrow + ' ' + drift
    const ww = min(135, width + 16)
    const yy = boxY - hh * 0.5 - 15
    panel(c, x - ww * 0.5, yy - 10, ww, 20, 8, glass)
    text(c, desc, x, yy + 1, 13, shell, 'center', ww - 6)
  }
  // The bottom alignment strip remains live throughout a trick. Keep the
  // distant gate label out of the rider's silhouette during the main move.
  const busy =
    !f.firstPerson &&
    abs(g.target.x - half) < 97 &&
    ((p.set && !p.set.caught && p.set.end - t > 360) || (r.stop <= 54 && dz < r.pace * 0.586))
  const top = f.w < 780 && t - p.at < 990 ? (a.flat ? 123 : 138) : a.flat ? 83 : 99
  let bottom = f.h - (a.flat ? 86 : 144)
  // A surfer or tow rider can cross the camera centre during a cut.
  // Project both ends of the silhouette to leave the next arrow above it.
  if (g.rider?.top.on && g.rider.deck.on) {
    const { top, deck } = g.rider
    const margin = 34 + abs(deck.y - top.y) * 0.42 + abs(deck.x - top.x) * 0.5
    if (abs(clamp(g.target.x, 38, f.w - 38) - (deck.x + top.x) * 0.5) < margin)
      bottom = min(bottom, top.y - 29)
  }
  const show = !busy && g.target.on && top <= bottom && dz > max(2.5, r.pace * 0.312)
  const pro = extra && g.option
  const proX = pro ? clamp(pro.x, 57, f.w - 57) : 0
  const nearby = pro && abs(proX - clamp(g.target.x, 66, f.w - 66)) < 119
  const preferPro = extra && p.x * extra.x > 0
  if (show && !(nearby && preferPro)) {
    const near = clamp(dz / r.pace, 0, 1)
    const feature = r.stop === 57 ? sledFeature(f.event.data.seed, p.next) : parkFeature(r, p.next)
    const w = end ? 65 : feature ? 112 : 55
    const cx = clamp(g.target.x, w / 2 + 10, f.w - w / 2 - 10)
    const cy = clamp(g.target.y - (flightMode ? 51 : 30), top, bottom)
    const off = g.target.x < 35 || g.target.x > f.w - 35
    const label = end ? 'FINISH' : (feature ? feature.toUpperCase() + ' · ' : '') + Math.ceil(dz) + ' M'
    c.save()
    c.globalAlpha = near * 0.83 + 0.17
    panel(c, cx - w * 0.5, cy - 12, w, 24, 10, glass, tint)
    text(c, label, cx, cy + 1, 14, tint, 'center', w - 9)
    if (off) chevron(c, cx + (dx > 0 ? 1 : -1) * (w * 0.5 + 8), cy, 8, dx > 0 ? PI * 0.5 : -PI * 0.5, tint)
    else chevron(c, cx, cy + 20, 7, PI, tint)
    c.restore()
  }
  if (pro?.on && extra && !busy && (!nearby || preferPro) && dz > r.pace * 0.312) {
    const cy = clamp(pro.y - 30, top, bottom)
    const name = extra.feature === 'rail' ? 'RAIL' : 'AIR'
    const color = abs(extra.x - p.x) < extra.radius ? lime : gold
    panel(c, proX - 49, cy - 12, 98, 24, 10, '#301e47', color)
    text(c, 'PRO ' + name + '  +' + proBonus, proX, cy + 1, 14, color, 'center', 90)
    chevron(c, proX, cy + 20, 7, PI, color)
  }
  if (water(r)) {
    waterHint(f, r, p, x, y - 38, min(clear + 12, 190), end ? null : q.x)
    return
  }
  const ready = canMove(r, p, t) && abs(cue(r, f.event.data.seed, p, t)) <= goldWindow(r)
  if (!park(r) && ready && (!end || jumps(r) || flightMode)) {
    const action = end && flightMode ? 'FLARE' : parkMove(r, p, t).toUpperCase()
    const label =
      p.press !== undefined
        ? f.touch
          ? 'LET GO'
          : 'RELEASE'
        : f.touch
          ? action + ' NOW'
          : gameKeys.prompt('SPACE  ') + action
    const cueX = apart ? f.w - x : x
    const cy = apart ? y - 11 : y - (flightMode ? (a.flat ? 76 : 103) : r.stop === 57 ? 76 : 38)
    const w = min(apart ? width : clear + 12, 122)
    panel(c, cueX - w / 2, cy - 13, w, 26, 10, gold)
    text(c, label, cueX, cy + 1, 15, navy, 'center', w - 10)
  }
}

function waterHint(f: MountainFrame, r: Run, p: Rider, x: number, y: number, w: number, gate: number | null) {
  const c = f.ctx, t = f.time
  const wake = r.stop === 54
  const air = offWater(r, p, t)
  const delta = cue(r, f.event.data.seed, p, t)
  const key = f.touch ? '↑' : gameKeys.label('KeyW')
  const hold = f.touch ? 'HOLD' : gameKeys.prompt('HOLD SPACE')
  const ready = canMove(r, p, t) && abs(delta) <= goldWindow(r)
  const loaded = p.press !== undefined
  const crest = !wake && gate !== null && gate < 0
  const s = t * 0.001
  const curl = wake ? 0 : curlAt(p.s, s)
  const breaking = curl > 0.62 && p.x < foamLine(p.s, s, curl) + 0.33
  let label = '', color = shell
  if (recovery(p, t) > 0.1) {
    label = 'RECOVERING'
    color = red
  } else if (air && (!wake || p.move >= p.jump || t - p.jump > waterTime(r, p) * 0.75)) {
    const flat = abs(p.vx) < r.steer * 0.39
    label = flat ? 'LEVEL' : 'CENTRE TO LAND'
    color = flat ? lime : gold
  } else if (breaking) {
    label = 'CURL · TURN →'
    color = red
  } else if (ready) {
    label = loaded ? 'RELEASE' : f.touch ? 'TAP NOW' : gameKeys.prompt('SPACE NOW')
    if (loaded && (crest || wake) && tension(p, t) > 0.48) label += ' + ' + key
    color = gold
  } else if (loaded) {
    const fade = t - p.press! > 1660
    label = fade ? 'LOSING POWER' : crest || wake
      ? key + (wake ? ' FOR SHIFTY' : ' FOR AIR')
      : 'HOLD TO GOLD'
    color = fade ? red : tension(p, t) > 0.68 ? lime : shell
  } else if (!air && delta < 1390 && delta > 345) {
    label = hold
  } else if (!air && gate !== null && delta > 1390) {
    if (wake) {
      const pull = ropeLoad(r, p)
      const linedUp = abs(gate - p.x) < r.radius * 0.61
      if (pull > 0.2) label = 'ROPE ' + Math.round(100 * pull) + '%'
      else label = linedUp ? 'LINED UP' : gate < p.x ? 'CUT ←' : 'CUT →'
      if (pull > 0.54 || linedUp) color = lime
    } else label = crest ? 'CREST' : 'BOTTOM TURN'
  }
  if (!label) return
  const width = min(w, max(79, label.length * 8.45 + 23))
  panel(c, x - width * 0.5, y - 13, width, 26, 10, ready ? gold : glass, ready ? undefined : '#ffffff52')
  text(c, label, x, y + 1, w < 122 ? 14 : 16, ready ? navy : color, 'center', width - 10)
}

function pop(f: MountainFrame, r: Run, p: Rider) {
  const a = layout(f)
  const elapsed = f.time - p.at
  if (!p.finish && (!p.moment || elapsed < 0 || elapsed > 1000)) return
  const c = f.ctx,
    t = clamp(elapsed / 1000, 0, 1)
  const score = rating(r, p.points)
  const missed = p.moment === 'bail' || p.moment === 'miss' || p.moment === 'edge'
  const words = {
    '': '',
    bail: 'MISSED LANDING',
    gate: 'CLEAN',
    edge: water(r) ? 'WIPEOUT' : flight(r) ? 'OFF LINE' : 'EASY!',
    miss: 'MISSED',
    finish: score >= 90 ? 'GOLD RUN' : score >= 60 ? 'PASSED' : 'FINISH',
    perfect: 'PERFECT',
    launch: railRide(p.park) ? (p.park === 'rail' ? 'ON THE RAIL' : 'BOX SLIDE') : 'AIRBORNE',
    trick: railRide(p.park) ? 'SLIDE' : parkMove(r, p, f.time).toUpperCase(),
  }
  const trick =
    p.set?.caught && p.set.moves.length && (p.moment === 'perfect' || p.moment === 'trick')
      ? setName(r, p.set)
      : ''
  const grade = trick && p.set?.landing
  const cue =
    grade === 'skid'
      ? 'SKID'
      : trick && p.set?.rushed && p.set.moves.length === 1
        ? 'EARLY'
        : grade === 'stomp'
          ? 'STOMP'
          : ''
  const actionCall =
    p.style && (!p.finish || flight(r)) && (!water(r) || p.moment !== 'edge') && p.moment !== 'miss' ? p.style.toUpperCase() : ''
  const name =
    actionCall || (cue && (f.w > 585 || trick.length < 26) ? cue + ' · ' + trick : trick || words[p.moment])
  const prefix = p.pro && grade && !missed ? 'PRO · ' : ''
  const label = prefix + name + (p.airPoints ? ' · ' + p.airPoints + ' AT STAKE' : p.gain ? '  +' + p.gain : '')
  const tint = missed || p.style === 'Hard landing' ? red : grade === 'skid' || p.moment === 'perfect' ? gold : lime
  const narrow = f.w < 780
  const y = narrow ? (a.flat ? 83 : 94) : a.gap + (a.flat ? 25 : 31)
  const w = min(f.w - (narrow ? 44 : 474), max(a.flat ? 125 : 153, label.length * (a.flat ? 7.6 : 9)))
  const size = a.flat ? 18 : 22
  c.save()
  c.globalAlpha = p.finish ? 1 : 1 - curve((t - 0.68) / 0.32)
  c.translate(f.w * 0.5, y)
  if (!f.reduced) c.scale(1 + 0.067 * sin(t * PI), 1 + 0.067 * sin(t * PI))
  panel(c, -w * 0.5, -17, w, 34, 12, glass, tint)
  text(c, label, 0, 1, size, tint, 'center', w - 12)
  c.restore()
}

export function hud(f: MountainFrame, g: FrameGuide, focus: number, stick?: Stick, tricks?: FreestylePad) {
  const d = f.event.data,
    r = runAt(d.stop)
  const a = layout(f),
    p = g.me,
    c = f.ctx
  c.save()
  c.lineCap = 'round'
  const lower = c.createLinearGradient(0, f.h - max(149, f.h * 0.24), 0, f.h)
  lower.addColorStop(0, 'rgba(5,22,41,0)')
  lower.addColorStop(1, 'rgba(5,22,41,.45)')
  c.fillStyle = lower
  c.fillRect(0, 0, f.w, f.h)
  if (f.time < 382) {
    c.restore()
    return
  }
  for (const { i, point: q } of g.tags) {
    if (!q.on || q.y < 88 || q.y > f.h - 80 || q.x < 30 || q.x > f.w - 30) continue
    circle(c, q.x, q.y, 11, navy, colors[i] || shell, 2)
    text(c, names[i].charAt(0), q.x, q.y + 1, 12, shell)
  }
  if (!g.lift && !p.finish) {
    if (focus === f.me) target(f, g, r)
    if (f.me >= 0 && f.me === focus && d.crew[f.me]) {
      if (tricks) tricks.draw(f, r, p, a.action)
      else action(f, p, r)
      if (f.touch || stick) joystick(f, stick)
      else {
        const base = f.h - a.gap - 21
        const one = flight(r) ? 'W CLIMB   S DIVE' : r.stop < 55 ? 'W DRIVE   S EASE' : 'W TUCK   S BRAKE'
        panel(c, a.gap, base - 37, 143, 57, 12, glass)
        text(c, gameKeys.prompt('A  /  D    STEER'), a.gap + 12, base - 19, 15, shell, 'left', 123)
        text(c, gameKeys.prompt(one), a.gap + 12, base + 5, 13, '#bfe3f1', 'left', 123)
      }
    }
  }
  bar(f, p, r)
  if (!g.lift) pop(f, r, p)
  if (focus !== f.me || (p.finish && d.crew.some((a) => a && !a.finish))) {
    const label = focus !== f.me ? 'WATCHING ' + names[focus].toUpperCase() : 'RUN COMPLETE'
    const canCycle = f.me >= 0 && d.crew.filter((a) => a && !a.finish).length > (focus === f.me ? 0 : 1)
    const x = f.w * 0.5,
      y = f.h - (a.flat ? 51 : 74)
    panel(c, x - 107, y - 27, 214, canCycle ? 55 : 38, 14, glass)
    f.face(focus, x - 80, y - (canCycle ? 8 : 9), 14)
    text(c, label, x + 13, y - 8, 18, gold, 'center', 176)
    if (canCycle) text(c, f.touch ? 'TAP TO WATCH NEXT' : gameKeys.prompt('SPACE TO WATCH NEXT'), x, y + 14, 14, shell)
  }
  c.restore()
}
