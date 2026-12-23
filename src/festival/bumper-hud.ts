import { active, colors, names } from '../../shared/data'
import {
  boosting,
  bracing,
  braceWindow,
  incoming,
  pad,
  post,
  radius,
  living,
  podium,
  protectedAt,
  refuge,
  shieldMs,
  stunned,
  tideStarts,
  victoryMs,
  waveAt,
  type BumpEvent,
} from '../../shared/festival/bumper'
import { clamp, smooth, tau, type BasinFrame } from './bumper-art'
import { BumperScene, type Layout } from './bumper-scene'

type Ctx = CanvasRenderingContext2D
type Point = [number, number]
const ink = '#0b1e37',
  light = '#fff8e3',
  gold = '#ffcf46',
  mint = '#50e3cb',
  hot = '#ff765f',
  sky = '#92dcff'
const strong = '"Barlow Condensed",sans-serif',
  body = '"Nunito Sans",sans-serif'
const nth = (n: number) => n + (['TH', 'ST', 'ND', 'RD'][n] ?? 'TH')
export function seats(f: BasinFrame) {
  return f.s.players.flatMap((p, i) => (active(p) ? [i] : []))
}
function label(
  q: Ctx,
  text: string,
  x: number,
  y: number,
  px: number,
  max: number,
  fill = light,
  align: CanvasTextAlign = 'center',
  large = false,
) {
  q.font = '900 ' + px + 'px ' + (large ? strong : body)
  q.fillStyle = fill
  q.textAlign = align
  q.textBaseline = 'middle'
  q.fillText(text, x, y, Math.max(2, max))
}
function slab(
  q: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  bg = ink + 'ef',
  radius = 13,
  stroke?: string,
) {
  q.beginPath()
  q.roundRect(x, y, w, h, radius)
  q.fillStyle = bg
  q.fill()
  if (stroke) {
    q.lineWidth = 1.4
    q.strokeStyle = stroke
    q.stroke()
  }
}
function dot(q: Ctx, x: number, y: number, r: number, bg: string, stroke?: string, weight = 2) {
  q.beginPath()
  q.arc(x, y, r, 0, tau)
  q.fillStyle = bg
  q.fill()
  if (stroke) {
    q.strokeStyle = stroke
    q.lineWidth = weight
    q.stroke()
  }
}
function line(q: Ctx, points: Point[], color: string, width = 2) {
  q.lineCap = 'round'
  q.lineJoin = 'round'
  q.strokeStyle = color
  q.lineWidth = width
  q.beginPath()
  for (const p of points) q.lineTo(...p)
  q.stroke()
}
function poly(q: Ctx, points: Point[], bg: string, stroke?: string, width = 2) {
  q.beginPath()
  for (const p of points) q.lineTo(...p)
  q.closePath()
  q.fillStyle = bg
  q.fill()
  if (stroke) {
    q.strokeStyle = stroke
    q.lineWidth = width
    q.stroke()
  }
}
function bolt(q: Ctx, x: number, y: number, size: number, color: string) {
  q.save()
  q.translate(x, y)
  q.scale(size / 20, size / 20)
  poly(
    q,
    [
      [2, -23],
      [-15, 2],
      [-3, 2],
      [-7, 20],
      [16, -5],
      [5, -5],
      [10, -23],
    ],
    color,
  )
  q.restore()
}
function lamps(q: Ctx, x: number, y: number, w: number, h: number, hp: number) {
  const gap = w > 52 ? 4 : 2,
    each = (w - gap * 2) / 3
  for (let j = 0; j < 3; j++) {
    const left = x + j * (each + gap),
      fill = j < hp ? (hp === 1 ? hot : hp === 2 ? gold : mint) : '#465672'
    slab(q, left, y - h / 2, each, h, fill, Math.min(3, h * 0.49))
    if (h > 7 && j < hp) slab(q, left + 2, y - h * 0.5 + 1, each - 4, 2.2, '#ffffff68', 1)
  }
}
function stamp(f: BasinFrame, i: number, x: number, y: number, r: number, alive: boolean) {
  const q = f.ctx
  q.save()
  q.globalAlpha = alive ? 1 : 0.54
  dot(q, x, y, r + 2.5, colors[i], ink, 1.6)
  f.face(i, x, y, r)
  q.restore()
  if (!alive) {
    line(
      q,
      [
        [x - r * 0.62, y - r * 0.62],
        [x + r * 0.62, y + r * 0.62],
      ],
      hot,
      3.2,
    )
    line(
      q,
      [
        [x - r * 0.62, y + r * 0.62],
        [x + r * 0.62, y - r * 0.62],
      ],
      hot,
      3.2,
    )
  }
}
function salute(f: BasinFrame) {
  if (f.reduced) return
  const age = (f.time - f.event.data.finish + victoryMs) * 0.001
  const q = f.ctx,
    size = Math.min(f.w, f.h)
  for (let i = 0; i < 68; i++) {
    const u = age - 0.21 - (i % 7) * 0.094
    if (u < 0 || u > 1.43) continue
    const s = i % 2 ? 1 : -1,
      phase = i * 2.412
    const x = f.w * (s > 0 ? 0.022 : 0.978) + s * u * f.w * (0.341 + 0.31 * Math.cos(phase))
    const y = f.h * (0.755 - u * (1.42 + 0.348 * Math.sin(phase)) + 0.91 * u * u)
    q.save()
    q.translate(x, y)
    q.rotate(phase + u * 6.7)
    q.fillStyle = [gold, mint, hot, light, sky][i % 5]
    q.globalAlpha = 1 - smooth((u - 1) * 2.34)
    const r = clamp(size * 0.009, 3.1, 6)
    q.fillRect(-r * 0.51, -r, r * Math.sin(u * 8 + phase), r * 2)
    q.restore()
  }
}
function finalBanner(f: BasinFrame, l: Layout) {
  const d = f.event.data,
    i = d.winner
  const w = Math.min(f.w - 2 * l.gap, 408),
    h = l.flat ? 61 : 82,
    x = f.w / 2 - w / 2,
    y = f.h - h - l.gap - 6
  const q = f.ctx
  slab(q, x, y, w, h, ink + 'f3', 16, gold)
  const radius = l.flat ? 20 : 25
  stamp(f, i, x + h * 0.5, y + h * 0.5, radius, true)
  const title = i === f.me ? 'LAST KART STANDING' : names[i].toUpperCase() + ' WINS'
  const tx = x + h + 3
  label(q, title, tx, y + h * 0.353, l.flat ? 23 : 31, w - h - 12, gold, 'left', true)
  const points = d.cars[i]
  label(
    q,
    points.hits +
      (points.hits === 1 ? ' HIT' : ' HITS') +
      '    /    ' +
      points.kos +
      ' KO    /    ' +
      points.hp +
      (points.hp === 1 ? ' LIFE LEFT' : ' LIVES LEFT'),
    tx,
    y + h * 0.755,
    l.flat ? 11 : 13,
    w - h - 13,
    light,
    'left',
  )
}

export type Stick = { id: number; x: number; y: number; dx: number; dy: number; mouse: boolean }

function radar(f: BasinFrame, l: Layout, v: BumperScene, i: number, alive: number[]) {
  const q = f.ctx,
    d = f.event.data,
    t = f.time
  const a = v.heading(i),
    co = Math.cos(a),
    sn = Math.sin(a)
  const r = l.flat ? 40 : l.small ? 48 : 67,
    bound = radius(d, t)
  const x = f.w - r - l.gap,
    y = l.gap + r,
    scale = (r - 6) / bound
  const locate = (p: { x: number; z: number }): Point => [
    x + (p.x * co + p.z * sn) * scale,
    y + (p.z * co - p.x * sn) * scale,
  ]
  dot(q, x, y, r, ink + 'ea', light + 'b0', 1.6)
  dot(q, x, y, r - 6, '#295267c0', '#94e8f7a1', 1)
  if (t >= tideStarts) {
    const { spot } = refuge(d, alive)
    dot(q, ...locate(spot), spot.r * scale, mint + '5c', mint, 1.6)
  }
  for (let j = 0; j < 3; j++) {
    const p = post(d, j, t)
    if (p.r) dot(q, ...locate(p), p.r * scale, '#e07454', ink, 1)
    bolt(q, ...locate(pad(d, j, t)), 4.3, gold)
  }
  const here = v.location(i)
  const [cx, cy] = locate(here)
  poly(
    q,
    [
      [cx, cy],
      [cx - 18, cy - 26],
      [cx + 18, cy - 26],
    ],
    '#fff4cd20',
  )
  let behind = 0
  for (const j of alive) {
    if (j === i) continue
    const p = v.location(j)
    const [u, g] = locate(p)
    if (g > cy && Math.abs(u - cx) < scale * 2.65 && g - cy < 5.9 * scale) behind = 1
    const flash = boosting(d.cars[j], t)
    dot(q, u, g, flash ? 5 : 3.8, colors[j], flash ? light : ink, 1.45)
  }
  poly(
    q,
    [
      [cx, cy - 8],
      [cx + 6, cy + 6],
      [cx, cy + 3],
      [cx - 6, cy + 6],
    ],
    light,
    ink,
    1.6,
  )
  if (behind && t >= 0) {
    slab(q, x - 36, y + r + 4, 72, 20, ink + 'ef', 8)
    label(q, 'BEHIND!', x, y + r + 14, 12, 62, hot)
  }
}

function drivers(f: BasinFrame, l: Layout, v: BumperScene, i: number, alive: number[]) {
  const q = f.ctx,
    d = f.event.data,
    t = f.time
  const spots: { x: number; y: number }[] = []
  const at = alive
    .filter((j) => j !== i)
    .map((j) => {
      const pos = v.location(j)
      return { ...v.project(pos.x, pos.z, 2.18), j }
    })
    .sort((a, b) => a.depth - b.depth)
  for (const { x, y, front, depth, j } of at) {
    const r = l.small ? 28 : 33
    if (!front || depth < 1.3 || x < r || x > f.w - r || y < 32 || y > f.h * 0.62) continue
    if (spots.some((p) => Math.abs(x - p.x) < r * 2 + 2 && Math.abs(p.y - y) < 32)) continue
    if ((y < (l.small ? 110 : 145) && x > f.w - (l.small ? 126 : 172)) || (y < 90 && x < 190)) continue
    spots.push({ x, y })
    const car = d.cars[j]
    const guard = bracing(car, t)
    slab(q, x - r, y - 29, r * 2, 29, ink + 'de', 7, guard ? gold : protectedAt(car, t) ? sky : undefined)
    label(q, guard ? 'BRACED' : names[j], x, y - 19, l.small ? 12 : 13, r * 2 - 6, guard ? gold : light)
    lamps(q, x - r + 5, y - 6, r * 2 - 10, 4, car.hp)
    poly(
      q,
      [
        [x - 5, y + 1],
        [x + 5, y + 1],
        [x, y + 6],
      ],
      colors[j],
    )
  }
}

function call(e: BumpEvent, i: number) {
  switch (e.kind) {
    case 'block':
      return e.from !== i ? 'DEFLECTED' : e.perfect ? 'PERFECT  ·  BOOST READY' : 'BLOCKED'
    case 'charge':
      return 'RECHARGED'
    case 'clash':
      return 'HEAD ON'
    case 'tide':
      return 'WAVE HIT'
    case 'spring':
      return 'BOUNCE'
    case 'out':
      return names[e.to].toUpperCase() + ' OUT'
    case 'ram':
      return e.to === i ? 'HIT BY ' + names[e.from].toUpperCase() : 'HIT  ' + names[e.to].toUpperCase()
    case 'shield':
      return 'SHIELDED'
  }
}

function steering(
  f: BasinFrame,
  l: Layout,
  i: number,
  s: Stick | undefined,
  pushed: number,
  pedal: number,
  watching: boolean,
  warn: boolean,
) {
  const { ctx: q, time: t } = f,
    { trigger: b, pedal: p, stick: o } = l
  const car = f.event.data.cars[i]
  const active = boosting(car, t) || t - pushed < 140
  const cool = Math.max(0, car.ready - t)
  const color = watching ? sky : cool ? light : gold
  const guard = bracing(car, t)
  const ready = !cool && !protectedAt(car, t)
  const guardTone = guard || warn ? ink : ready ? mint : '#9caec4'
  const guardFill = guard ? mint : warn ? gold : ink + 'e8'
  const guardLine = guard ? light : warn ? gold : ready ? mint : '#627894'
  if (!watching && f.touch) {
    const { r } = o,
      x = s?.x ?? o.x,
      y = s?.y ?? o.y
    dot(q, x, y, r, ink + 'ad', '#f8fcffbb', 2.2)
    for (const dir of [-1, 1])
      line(
        q,
        [
          [x + dir * r * 0.68, y - 6],
          [x + dir * r * 0.81, y],
          [x + dir * r * 0.68, y + 6],
        ],
        light,
        2.8,
      )
    const len = Math.max(1, Math.hypot(s?.dx ?? 0, s?.dy ?? 0))
    dot(
      q,
      x + ((s?.dx ?? 0) * r * 0.62) / len,
      y - ((s?.dy ?? 0) * r * 0.62) / len,
      r * 0.393,
      light + 'ef',
      light,
    )
    for (const go of [-1, 1]) {
      const x = p.x + (go > 0 ? p.bw + 6 : 0),
        on = pedal === go
      const tint = go > 0 ? mint : light
      slab(q, x, p.y, p.bw, p.bh, on ? tint : ink + 'db', 12, tint)
      label(
        q,
        go > 0 ? 'GO' : 'REV',
        x + p.bw * 0.5,
        p.y + p.bh * 0.5,
        21,
        p.bw - 10,
        on ? ink : tint,
        'center',
        true,
      )
    }
  }
  if (f.touch) {
    if (!watching) {
      const { x, y, r } = l.brace
      dot(q, x, y, r, guardFill, guardLine, 2.5)
      if (guard) {
        q.strokeStyle = ink
        q.lineWidth = 3
        q.beginPath()
        q.arc(x, y, r - 3, -tau / 4, tau * (clamp((car.brace! - t) / braceWindow) - 0.25))
        q.stroke()
      }
      poly(
        q,
        [
          [x - 8, y - 13],
          [x, y - 16],
          [x + 8, y - 13],
          [x + 7, y - 6],
          [x, y - 1],
          [x - 7, y - 6],
        ],
        guardTone,
      )
      label(q, guard ? 'SET' : 'BRACE', x, y + 10, l.flat ? 12 : 14, r * 1.68, guardTone, 'center', true)
    }
    dot(q, b.x, b.y, b.r, active ? gold : ink + 'e0', cool ? '#627894' : color, 2.5)
    if (cool && !watching) {
      q.strokeStyle = gold
      q.lineWidth = 3.8
      q.beginPath()
      q.arc(b.x, b.y, b.r, -tau / 4, tau * (0.75 - clamp(cool / 3650)))
      q.stroke()
    }
    if (!watching) bolt(q, b.x, b.y - 10, b.r * 0.25, active ? ink : color)
    label(
      q,
      watching ? 'NEXT' : cool && !active ? (cool / 1000).toFixed(1) + 's' : 'BOOST',
      b.x,
      b.y + (watching ? 0 : 11),
      l.flat ? 15 : 18,
      b.r * 1.62,
      active ? ink : color,
      'center',
      true,
    )
  } else {
    const y = f.h - l.gap - 38
    slab(q, f.w - l.gap - 144, y, 144, 38, active ? gold : ink + 'e8', 10, color)
    label(
      q,
      watching
        ? 'SPACE   NEXT'
        : cool && !active
          ? 'BOOST   ' + (cool / 1000).toFixed(1) + 's'
          : 'SPACE   BOOST',
      f.w - l.gap - 72,
      y + 19,
      17,
      130,
      active ? ink : color,
      'center',
      true,
    )
    if (!watching) {
      const guardX = f.w - l.gap - 144,
        guardY = y - 44
      slab(q, guardX, guardY, 144, 38, guardFill, 10, guardLine)
      label(
        q,
        guard ? 'BRACED' : warn ? 'F   BRACE NOW' : 'F   BRACE',
        guardX + 72,
        guardY + 19,
        17,
        130,
        guardTone,
        'center',
        true,
      )
      if (guard)
        slab(q, guardX + 8, guardY + 31, Math.max(3, 128 * clamp((car.brace! - t) / braceWindow)), 3, ink, 1)
      slab(q, l.gap, y, 141, 38, ink + 'e8', 10)
      label(q, 'W A S D    DRIVE', l.gap + 70, y + 19, 16, 126, light, 'center', true)
    }
  }
}

export function drawHud(
  f: BasinFrame,
  l: Layout,
  v: BumperScene,
  i: number,
  s: Stick | undefined,
  pushed: number,
  pedal = 0,
) {
  const { ctx: q, time: t, w } = f,
    d = f.event.data
  if (d.finish) {
    salute(f)
    finalBanner(f, l)
    return
  }
  const order = podium(d, seats(f))
  const alive = living(d, order),
    watch = i !== f.me,
    car = d.cars[i]
  drivers(f, l, v, i, alive)
  radar(f, l, v, i, alive)
  const a = l.gap,
    b = l.flat ? 120 : l.phone ? 131 : 160,
    h = l.flat ? 54 : l.phone ? 60 : 71
  slab(q, a, a, b, h)
  const title = watch ? names[i] : alive.length + ' LEFT'
  label(q, title, a + 11, a + h * 0.27, l.small ? 18 : 23, b * 0.5, light, 'left', true)
  label(
    q,
    car.hits + (car.hits === 1 ? ' HIT' : ' HITS'),
    a + b - 10,
    a + h * 0.27,
    l.small ? 12 : 15,
    b * 0.36,
    gold,
    'right',
  )
  lamps(q, a + 11, a + h * 0.68, b - 22, h * 0.174, car.hp)
  if (watch) {
    slab(q, a, a + h + 4, b, 24)
    label(
      q,
      f.me < 0 ? 'SPECTATING' : nth(order.indexOf(f.me) + 1) + '  ·  SPECTATING',
      a + b / 2,
      a + h + 16,
      12,
      b - 10,
      sky,
    )
  } else if (protectedAt(car, t)) {
    slab(q, a, a + h + 4, b, 24)
    label(
      q,
      stunned(car, t) ? 'STUNNED' : 'SHIELD   ' + ((shieldMs - t + car.hurt!) / 1000).toFixed(1) + 's',
      a + b / 2,
      a + h + 16,
      12,
      b - 10,
      sky,
    )
  }
  if (t < 0) return
  const recent = d.events
    .filter((e) => t - e.at < 850 && (e.to === i || e.from === i || e.kind === 'out'))
    .at(-1)
  const tide = t >= tideStarts,
    bad = tide && refuge(d, alive).danger.includes(i)
  const danger = !watch && !f.interrupted && car.ready <= t ? incoming(d, i, t) : undefined
  const warn = !!danger && danger.ms <= braceWindow
  const prompt = tide
    ? (bad ? 'GET TO GREEN' : 'SAFE') + '   ' + Math.max(0, (waveAt(d.wave) - t) / 1000).toFixed(1) + 's'
    : danger
      ? warn
        ? f.touch
          ? 'TAP BRACE'
          : 'F   BRACE NOW'
        : names[danger.seat].toUpperCase() + '  CLOSING'
      : recent
        ? call(recent, i)
        : ''
  if (prompt) {
    const pw = Math.min(204, l.phone ? w - 2 * a - 10 : w * 0.4),
      y = l.phone ? a + h + 59 : a + 7
    const tint = bad
      ? hot
      : tide
        ? mint
        : danger
          ? gold
          : recent?.kind === 'block' && recent.from === i
            ? mint
            : recent?.to === i && recent?.kind === 'ram'
              ? hot
              : gold
    slab(q, (w - pw) * 0.5, y, pw, 32, ink + 'ec', 10, tint)
    label(q, prompt, w / 2, y + 16, 18, pw - 14, tint, 'center', true)
  }
  steering(f, l, i, s, pushed, pedal, watch, warn)
}
