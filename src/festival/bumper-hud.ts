import { active, colors, names } from '../../shared/data'
import { keys as gameKeys } from '../bindings'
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
  sliding,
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
  const others = podium(d, seats(f)).slice(1)
  const extra = others.length ? (l.flat ? 46 : 55) : 0
  const w = Math.min(f.w - 2 * l.gap, 408),
    h = l.flat ? 61 : 82,
    x = f.w / 2 - w / 2,
    y = f.h - h - extra - l.gap - 6
  const q = f.ctx
  slab(q, x, y, w, h + extra, ink + 'f3', 16, gold)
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
  if (!extra) return
  const slot = (w - 12) / others.length
  others.forEach((driver, index) => {
    const cx = x + 6 + slot * (index + 0.5)
    const top = y + h
    const color = driver === f.me ? gold : light
    slab(q, cx - slot / 2 + 2, top, slot - 4, extra - 6, '#203855', 8)
    label(q, nth(index + 2), cx, top + extra * 0.24, l.flat ? 13 : 15, slot - 9, color)
    const name = driver === f.me ? 'YOU' : names[driver].toUpperCase()
    label(q, name, cx, top + extra * 0.64, l.flat ? 14 : 17, slot - 9, color, 'center', true)
  })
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
    if (p.r) {
      if (p.vx || p.vz) line(q, [locate(p), locate(post(d, j, t + 1300))], '#ffc1ae', 2.1)
      dot(q, ...locate(p), p.r * scale, '#e07454', ink, 1)
    }
    bolt(q, ...locate(pad(d, j, t)), 4.3, t < d.pads[j] ? '#71839b' : gold)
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
  for (const j of alive) {
    if (j === i) continue
    const p = v.location(j)
    const [u, g] = locate(p)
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
}

function drivers(
  f: BasinFrame, l: Layout, v: BumperScene, i: number, alive: number[],
  prompt?: { y: number; w: number },
) {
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
    // Reserve the complete nameplate, including its pointer. The
    // projected point alone can fall just below a prompt on a short phone.
    const top = y - 32
    const lower = y + 9
    if (prompt && Math.abs(x - f.w / 2) < prompt.w / 2 + r + 3 && top < prompt.y + 34 && lower > prompt.y)
      continue
    if (top < (l.flat ? 117 : l.small ? 143 : 179) && x + r > f.w - (l.flat ? 92 : l.small ? 118 : 155)) continue
    if (top < (l.flat ? 94 : 119) && x - r < (l.flat ? 134 : l.phone ? 149 : 181)) continue
    if (f.touch && lower > l.trigger.y - l.trigger.r - 5 && x + r > l.brace.x - l.brace.r - 4) continue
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

function call(e: BumpEvent, i: number, ready: boolean) {
  switch (e.kind) {
    case 'block':
      if (e.from !== i) return 'DEFLECTED'
      if (!e.perfect) return 'BLOCKED'
      return ready ? 'PERFECT  ·  BOOST READY' : 'PERFECT  ·  COUNTER'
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
  if (f.me < 0) return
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
        ? gameKeys.prompt('SPACE   NEXT').toUpperCase()
        : cool && !active
          ? 'BOOST   ' + (cool / 1000).toFixed(1) + 's'
          : gameKeys.prompt('SPACE   BOOST').toUpperCase(),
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
        guard ? 'BRACED' : gameKeys.prompt(warn ? 'F   BRACE NOW' : 'F   BRACE').toUpperCase(),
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
      const drive = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((k) => gameKeys.label(k)).join(' ')
      label(q, drive.toUpperCase() + '    DRIVE', l.gap + 70, y + 19, 16, 126, light, 'center', true)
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
  radar(f, l, v, i, alive)
  const a = l.gap,
    b = l.flat ? 120 : l.phone ? 131 : 160,
    h = l.flat ? 54 : l.phone ? 60 : 71
  slab(q, a, a, b, h)
  const title = watch ? names[i] : car.hp + (car.hp === 1 ? ' LIFE' : ' LIVES')
  label(q, title, a + 11, a + h * 0.27, l.small ? 18 : 23, b * 0.5, light, 'left', true)
  label(
    q,
    alive.length + ' LEFT',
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
  const canAct = !watch && !f.interrupted
  const danger = canAct && !bracing(car, t) ? incoming(d, i, t, true) : undefined
  const warn = danger?.bearing === 'front' && car.ready <= t && danger.ms <= braceWindow
  const tide = t >= tideStarts ? refuge(d, alive) : undefined
  const bad = tide?.danger.includes(i)
  let prompt = ''
  if (tide) {
    let direction = 'TIDE  ·  SAFE'
    if (bad) {
      const dx = tide.spot.x - car.x,
        dz = tide.spot.z - car.z
      const angle = Math.atan2(
        dx * Math.cos(car.yaw) + dz * Math.sin(car.yaw),
        dx * Math.sin(car.yaw) - dz * Math.cos(car.yaw),
      )
      direction = Math.abs(angle) < 0.32 ? 'DIAMOND AHEAD' : angle < 0 ? '← DIAMOND' : 'DIAMOND →'
    }
    prompt = direction + '   ' + Math.max(0, (waveAt(d.wave) - t) / 1000).toFixed(1) + 's'
  } else if (danger) {
    if (warn) prompt = f.touch ? 'TAP BRACE' : gameKeys.prompt('F   BRACE NOW').toUpperCase()
    else if (danger.bearing === 'rear') prompt = 'BEHIND!   EVADE'
    else if (danger.bearing === 'left') prompt = '← RAM FROM LEFT'
    else if (danger.bearing === 'right') prompt = 'RAM FROM RIGHT →'
    else prompt = names[danger.seat].toUpperCase() + '  CLOSING'
  } else if (canAct && sliding(car, t)) {
    prompt = car.ready <= t ? 'SLIDE   ·   BOOST NOW' : 'BRAKE TURN'
  } else if (recent) prompt = call(recent, i, car.ready <= t)
  else if (canAct && t < 3400) prompt = 'RAM NOSE FIRST'
  else if (canAct && t > 4600 && t < 8250) {
    const brake = f.touch ? 'REV' : gameKeys.label('KeyS').toUpperCase()
    prompt = 'STEER + ' + brake + ' TO SLIDE'
  } else if (canAct && t > 9500 && t < 15400 && car.ready > t + 950) prompt = 'BOLTS REFILL BOOST'
  else if (canAct && t > 16700 && t < 19500 && car.ready <= t) prompt = 'BRACE JUST BEFORE HIT'
  const pw = Math.min(204, l.phone ? w - 2 * a - 10 : w * 0.4),
    y = l.phone ? a + h + 59 : a + 7
  drivers(f, l, v, i, alive, prompt ? { y, w: pw } : undefined)
  if (prompt) {
    let tint = gold
    if (tide) tint = bad ? hot : mint
    else if (danger) tint = danger.bearing === 'front' ? gold : hot
    else if (recent?.kind === 'block' && recent.from === i) tint = mint
    else if (recent?.kind === 'ram' && recent.to === i) tint = hot
    slab(q, (w - pw) * 0.5, y, pw, 32, ink + 'ec', 10, tint)
    label(q, prompt, w / 2, y + 16, 18, pw - 14, tint, 'center', true)
  }
  steering(f, l, i, s, pushed, pedal, watch, warn)
}
