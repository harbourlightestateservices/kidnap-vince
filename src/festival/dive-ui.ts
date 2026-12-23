import { active, colors, names } from '../../shared/data'
import { intox } from '../../shared/buzz'
import {
  airRadius,
  clearance,
  leapBy,
  recharge,
  safeInside,
  steerAt,
  tau,
  type Wave,
  type Zone,
} from '../../shared/festival/dive-course'
import {
  flareOpen,
  flareClose,
  flareTarget,
  flareTolerance,
  landingCall,
  projectDiver,
  readyAt,
  skimCredit,
  type Diver,
} from '../../shared/festival/dive'
import { escapeRoute } from './dive-flight'
import type { Box, Flight, FlightScene } from './dive-scene'

const { sin, cos, PI, min, max, hypot } = Math
const ink = '#102539',
  cream = '#fff5da',
  gold = '#ffcf46',
  mint = '#50f5ce',
  red = '#ff745d'
const clamp = (x: number, a = 0, b = 1) => max(a, min(b, x))
type Brush = CanvasRenderingContext2D
export type Steering = { x: number; z: number; goal?: { x: number; z: number }; braking?: boolean }
const titles = {
  plane: 'STUNT PLANES',
  balloon: 'BALLOONS',
  parcel: 'WEDDING GIFTS',
  gulls: 'GULL FLOCK',
  storm: 'STORM CLOUD',
  eye: 'FINAL EYE',
}
export function stickAt(l: Box, f: Flight) {
  const r = l.buttonRadius
  return { x: f.w - l.rollX, y: l.rollY, r }
}
export function brakeAt(l: Box) {
  const r = max(23, l.buttonRadius * 0.74)
  return { x: l.rollX, y: l.rollY - l.buttonRadius - r - 16, r }
}
export function jumpAt(f: Flight) {
  return {
    x: 0.5 * f.w,
    y: f.h - (f.h < 400 ? 41 : 69),
    w: min(f.w * 0.724, 270),
    h: clamp(f.h * 0.1, 54, 78),
  }
}
function plate(
  c: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
  edge = '',
  thickness = 2,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = color
  c.fill()
  if (edge) {
    c.lineWidth = thickness
    c.strokeStyle = edge
    c.stroke()
  }
}
function disc(c: Brush, x: number, y: number, r: number, color: string, edge = '', thickness = 2) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = color
  c.fill()
  if (edge) {
    c.lineWidth = thickness
    c.strokeStyle = edge
    c.stroke()
  }
}
function text(
  c: Brush,
  label: string,
  x: number,
  y: number,
  size: number,
  color: string,
  width: number,
  sans = false,
) {
  c.font = '900 ' + size + 'px "' + (sans ? 'Nunito Sans' : 'Barlow Condensed') + '",sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(label, x, y, max(1, width))
}
function arc(c: Brush, x: number, y: number, r: number, progress: number, color: string, thickness = 3) {
  c.beginPath()
  c.arc(x, y, r, -PI / 2, -PI / 2 + clamp(progress) * tau)
  c.strokeStyle = color
  c.lineWidth = thickness
  c.stroke()
}
function mark(c: Brush, x: number, y: number, r: number, angle: number, color: string) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.beginPath()
  c.moveTo(0, -r)
  c.lineTo(0.72 * r, 0.62 * r)
  c.lineTo(0, 0.269 * r)
  c.lineTo(-0.72 * r, 0.62 * r)
  c.closePath()
  c.fillStyle = color
  c.fill()
  c.restore()
}
function badge(c: Brush, x: number, y: number, r: number, color: string) {
  c.beginPath()
  c.moveTo(x, y - r)
  c.lineTo(x + r * 0.84, y - r * 0.663)
  c.lineTo(x + r * 0.739, y + r * 0.39)
  c.lineTo(x, y + r)
  c.lineTo(x - r * 0.739, y + r * 0.39)
  c.lineTo(x - r * 0.84, y - r * 0.663)
  c.closePath()
  c.fillStyle = color
  c.fill()
  c.strokeStyle = ink
  c.lineWidth = 1.4
  c.stroke()
  c.fillStyle = '#ffffff99'
  c.fillRect(x - r * 0.184, y - r * 0.647, r * 0.314, r * 0.96)
}

function radar(f: Flight, scene: FlightScene, w: Wave | undefined, aim: Steering) {
  const {
    ctx: c,
    time: t,
    event: { data: d },
  } = f
  const { cx, cy, radar, px } = scene.frame
  const r = radar * 0.5
  const plot = (x: number, z: number) => ({ x: cx + x * px, y: cy + z * px })
  const player = d.crew[scene.actor]
  const inverse = w && safeInside(w.kind)
  disc(c, cx, cy + 2, r, ink, ink, 2)
  disc(c, cx, cy, r, '#102f46ed', cream, 1.8)
  c.save()
  c.beginPath()
  c.arc(cx, cy, airRadius * px, 0, tau)
  c.clip()
  for (const i of [1, 2, 3]) disc(c, cx, cy, (airRadius * px * i) / 3, '#0000', '#d1f7ff49', 1)
  c.strokeStyle = '#b1dcee55'
  c.beginPath()
  c.moveTo(cx - r, cy)
  c.lineTo(cx + r, cy)
  c.moveTo(cx, cy - r)
  c.lineTo(cx, cy + r)
  c.stroke()
  if (w && t >= w.open) {
    const path = (q: Zone) => {
      const p = plot(q.x, q.z),
        a = q.angle
      const x = cos(a) * q.half * px,
        y = sin(a) * q.half * px
      c.moveTo(p.x + x + q.radius * px * sin(a), p.y + y - q.radius * px * cos(a))
      c.arc(p.x + x, p.y + y, q.radius * px, a - PI * 0.5, a + PI * 0.5)
      c.arc(p.x - x, p.y - y, q.radius * px, a + PI * 0.5, a + 1.5 * PI)
      c.closePath()
    }
    c.beginPath()
    if (inverse) c.arc(cx, cy, r, 0, tau)
    for (const q of w.zones) path(q)
    c.fillStyle = inverse ? '#c9393f92' : '#fa4e3d97'
    c.fill(inverse ? 'evenodd' : 'nonzero')
    c.strokeStyle = inverse ? mint : '#ff9583'
    c.lineWidth = 1.54
    c.stroke()
    if (inverse) {
      const q = w.zones[0],
        v = plot(q.x, q.z)
      disc(c, v.x, v.y, q.radius * px, '#50f5ce44')
      disc(c, v.x, v.y, 2.2, mint, ink, 1)
    }
  }
  c.restore()
  const size = clamp(r * 0.093, 4.31, 7.52)
  for (const [i, dv] of d.crew.entries()) {
    if (i === scene.actor || dv.out || !active(f.s.players[i])) continue
    const v = plot(dv.x, dv.z)
    disc(c, v.x, v.y, size * 0.56, colors[i], ink, 1.1)
  }
  const p = plot(player.x, player.z)
  if (!aim.goal && f.me === scene.actor && w && t >= w.open && hypot(aim.x, aim.z) > 0.08) {
    // The dotted line extrapolates held steering for half a second, or to
    // the actual crossing if closer. Tapped destinations use a solid line.
    const guest = f.s.world?.people[f.me]
    const next = projectDiver(
      player,
      aim.x,
      aim.z,
      t,
      min(504, w.at - t),
      f.event.edges[f.me] || 0,
      guest ? intox(guest) : 0,
      !!aim.braking,
      f.me,
    )
    const q = plot(next.x, next.z)
    const color = clearance(w, next.x, next.z) < 0 ? red : mint
    c.save()
    c.setLineDash([2, 3])
    c.strokeStyle = cream
    c.lineWidth = 1.7
    c.beginPath()
    c.moveTo(p.x, p.y)
    c.lineTo(q.x, q.y)
    c.stroke()
    c.restore()
    disc(c, q.x, q.y, 3.7, color, ink, 1.4)
  }
  if (aim.goal) {
    const q = plot(aim.goal.x, aim.goal.z)
    c.strokeStyle = cream
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(p.x, p.y)
    c.lineTo(q.x, q.y)
    c.stroke()
    disc(c, q.x, q.y, 3, '#0000', cream, 1.6)
  }
  disc(c, p.x, p.y, size + 1, gold, ink, 1.7)
  disc(c, p.x, p.y, size * 0.41, ink)
  if (hypot(player.vx, player.vz) > 0.32) {
    const a = Math.atan2(player.vx, -player.vz)
    mark(c, p.x + sin(a) * (size + 3.4), p.y - cos(a) * (size + 3.4), 4.6, a, cream)
  }
}

function crew(f: Flight, l: Box) {
  const {
    ctx: c,
    event: { data: d },
    s,
    me,
  } = f
  const list = s.players.flatMap((p, i) => (active(p) ? [i] : []))
  const width = l.wide ? min(223, f.w * 0.269) : min(254, l.bannerW)
  const step = min(width / max(1, list.length), l.short ? 24 : 36)
  const r = min(14.4, step * 0.403)
  const x = l.gap,
    y = l.wide ? l.gap : l.gap + l.bannerH + 5
  const alive = list.filter((i) => !d.crew[i].out).length
  const row = 2 * r + 8
  const title = l.wide && !l.short ? 21 : 0
  if (title || !l.wide) {
    const barWidth = step * list.length + (!l.wide ? 0 : 6)
    plate(c, x, y, barWidth, row + title, 11, '#102b42d7')
    if (title) text(c, alive + ' STILL FLYING', x + barWidth * 0.5, y + 13, 16, cream, barWidth - 9)
  }
  list.forEach((i, j) => {
    const u = x + step * (j + 0.5) + (l.wide ? 3 : 0),
      v = y + title + 0.5 * row
    const p = d.crew[i]
    if (i === me) disc(c, u, v, r + 2.7, gold)
    if (p.out) {
      disc(c, u, v, r, ink, '#497486', 1)
      text(c, '#' + p.out, u, v, r * 1.134, red, 1.57 * r)
    } else {
      f.face(i, u, v, r)
      badge(c, u + r * 0.694, v + r * 0.615, max(4.41, r * 0.419), p.hit < 0 ? mint : red)
    }
  })
}

function guidance(f: Flight, scene: FlightScene, w: Wave | undefined) {
  const {
    ctx: c,
    time: t,
    event: { data: d },
  } = f
  const l = scene.frame,
    p = d.crew[scene.actor]
  const wait = !w || t < w.open
  const skim = p.skim !== undefined && t - p.skim < 720 && !wait && w.at - t > 960
  const eye = w?.kind === 'eye',
    inside = w && safeInside(w.kind)
  const hit = p.hit > 0 && t - p.hit < 807
  const danger = !!w && !wait && clearance(w, p.x, p.z) < 0.026
  const color = hit ? gold : danger ? red : mint
  const { gap, bannerH: h, bannerX: x, bannerW: width } = l
  const left = x - width * 0.5,
    r = min(h * 0.353, 23)
  const y = gap + h * 0.5
  const center = x - r - 6
  const title = wait ? 'FREE FALL' : hit ? 'VEST SAVED YOU' : skim ? 'CLOSE ROLL!' : titles[w.kind]
  const detail = wait
    ? 'Stay clear of red'
    : hit
      ? 'Next hit knocks you out'
      : skim
        ? 'Roll ready ' + (skimCredit / 1000).toFixed(2) + ' s sooner'
        : eye
          ? 'Get closest to centre'
          : danger
            ? inside
              ? 'Fly into the ring'
              : 'Follow the arrow'
            : inside
              ? 'Hold inside the ring'
              : 'Path clear'
  const labelW = width - 2 * r - 23
  plate(c, left, gap, width, h, 12, '#0a2239ec', ink, 1.4)
  text(c, title, center, gap + h * 0.302, min(26, h * 0.453), color, labelW)
  text(c, detail, center, gap + h * 0.729, clamp(h * 0.248, 10, 15), cream, labelW, true)
  const clock = left + width - r - 9
  disc(c, clock, y, r, '#0b2032', '#5e8194', 1.6)
  if (wait) badge(c, clock, y, 0.631 * r, mint)
  else {
    const time = max(0, w.at - t)
    arc(c, clock, y, r, time / (w.at - w.open), color, 2.9)
    text(c, (Math.ceil(time / 100) / 10).toFixed(1), clock, y, 1.082 * r, cream, 1.73 * r)
  }
  const u = f.w * 0.5,
    v = f.h * 0.5
  // A visor sight stays at the direction of travel as nearby objects expand
  // past the frame. Only point out a way out when a collision is imminent.
  const radius = clamp(min(f.w, f.h) * 0.037, 12, 23)
  c.save()
  c.translate(u, v)
  if (!f.reduced) c.rotate(-scene.camera.rotation.z)
  c.lineCap = 'round'
  for (const stroke of [ink, danger ? gold : '#ecfff7']) {
    c.strokeStyle = stroke
    c.lineWidth = stroke === ink ? 4.1 : 1.94
    for (let j = 0; j < 4; j++) {
      c.rotate(PI / 2)
      c.beginPath()
      c.arc(0, 0, radius, 0.422, 1.149)
      c.stroke()
      c.beginPath()
      c.moveTo(radius * 0.73, 0)
      c.lineTo(radius * 1.37, 0)
      c.stroke()
    }
  }
  disc(c, 0, 0, 2.4, danger ? gold : mint, ink, 1.2)
  if (w && !wait && (danger || eye)) {
    const to = escapeRoute(w, p.x, p.z)
    const a = Math.atan2(to.x - p.x, p.z - to.z)
    if (hypot(to.x - p.x, to.z - p.z) > 0.19) {
      const n = radius + 15
      mark(c, n * sin(a), -n * cos(a), 12, a, ink)
      mark(c, n * sin(a), -n * cos(a), 8.4, a, gold)
    }
  }
  c.restore()
  if (hit && !f.reduced) {
    const pulse = (1 - clamp((t - p.hit) / 807)) * 0.46
    const shade = c.createRadialGradient(u, v, 0.226 * min(f.w, f.h), u, v, 0.54 * max(f.w, f.h))
    shade.addColorStop(0, '#ff7c2300')
    shade.addColorStop(1, 'rgba(255,108,59,' + pulse + ')')
    c.fillStyle = shade
    c.fillRect(0, 0, f.w, f.h)
  }
}

function tags(f: Flight, scene: FlightScene) {
  const { ctx: c } = f
  const placed: { x: number; y: number }[] = []
  for (const [i, rig] of scene.rigs.entries()) {
    if (!rig.root.visible) continue
    const p = f.event.data.crew[i]
    const pt = scene.project(rig.eye.x, rig.eye.y + 0.631, rig.eye.z)
    if (!pt || pt.x < 18 || pt.x > f.w - 18 || pt.y < f.h * 0.134 || pt.y > f.h * 0.773) continue
    const r = scene.frame.short ? 7 : 10
    const u = pt.x,
      v = pt.y - 8
    if (hypot(u - f.w * 0.5, v - f.h * 0.5) < 52 || placed.some((q) => hypot(q.x - u, q.y - v) < 2 * r + 5))
      continue
    disc(c, u, v, r, p.out ? red : colors[i], ink, 1.67)
    text(c, p.out ? '×' : names[i][0], u, v, 1.56 * r, ink, r * 1.39)
    placed.push({ x: u, y: v })
  }
}

function controls(f: Flight, scene: FlightScene, aim: Steering) {
  const {
    ctx: c,
    time: t,
    touch,
    me,
    event: { data: d },
  } = f
  const p = d.crew[me],
    l = scene.frame
  const { rollX: x, rollY: y, buttonRadius: r } = l
  const watch = !p || !!p.out || p.locked
  const pad = stickAt(l, f)
  if (!watch) {
    if (touch || !l.wide) {
      disc(c, pad.x, pad.y, r, '#102539e8', cream, 2)
      for (let j = 0; j < 4; j++) {
        const a = j * PI * 0.5
        mark(c, pad.x + sin(a) * r * 0.743, pad.y - cos(a) * r * 0.743, r * 0.165, a, cream)
      }
      disc(c, pad.x + 0.567 * r * aim.x, pad.y + 0.567 * r * aim.z, r * 0.391, mint, ink)
    }
    const edge = f.event.edges[me] || 0
    const slow = brakeAt(l)
    const held = aim.braking || p.braking
    disc(c, slow.x, slow.y, slow.r, held ? mint : '#18344aec', held ? ink : cream, 2)
    text(c, 'BRAKE', slow.x, slow.y - slow.r * 0.18, slow.r * 0.49, held ? ink : cream, slow.r * 1.72)
    text(
      c,
      touch ? 'Hold' : 'Hold E',
      slow.x,
      slow.y + slow.r * 0.36,
      slow.r * 0.36,
      held ? ink : mint,
      slow.r * 1.53,
      true,
    )
    const wait = max(0, readyAt(p, edge) - t),
      fraction = 1 - wait / (recharge - 280 * edge)
    disc(c, x, y + 2, r, ink, ink, 3)
    disc(c, x, y, r, wait ? '#18344ad9' : gold, ink, 3)
    if (wait) arc(c, x, y, r - 2, fraction, mint, 3)
    const color = wait ? cream : ink
    text(c, wait ? (wait * 0.001).toFixed(1) : 'ROLL', x, y - r * 0.162, r * 0.624, color, r * 1.515)
    text(c, touch ? 'Boost' : 'Space', x, y + r * 0.394, r * 0.327, color, r * 1.603, true)
  }
  const current = Math.round(scene.view.altitude)
  const width = min(275, f.w * 0.412, f.w - 4 * r - 2 * l.gap - 25)
  const bh = l.short ? 36 : 45
  const cy = f.h - l.gap - bh * 0.5 - 4
  const mid = f.w * 0.5
  plate(c, mid - width * 0.5, cy - bh * 0.5, width, bh, 10, '#10263fdc')
  if (watch) {
    text(
      c,
      !p ? 'SPECTATING' : p.out ? 'OUT #' + p.out : 'HOLD ON',
      mid,
      cy - bh * 0.18,
      bh * 0.436,
      gold,
      width - 7,
    )
    text(c, 'Watching ' + names[scene.actor], mid, cy + bh * 0.219, bh * 0.28, cream, width - 8, true)
  } else {
    text(
      c,
      current + ' m   /   ' + (p.hit < 0 ? 'VEST ON' : 'NO VEST'),
      mid,
      cy - bh * 0.175,
      bh * 0.433,
      p.hit < 0 ? mint : red,
      width - 8,
    )
    text(
      c,
      p.braking ? 'Braking · fine steering' : touch ? 'Drag or tap radar' : 'WASD or click to steer',
      mid,
      cy + bh * 0.227,
      bh * 0.288,
      cream,
      width - 8,
      true,
    )
  }
}
function strip(
  c: Brush,
  x: number,
  y: number,
  width: number,
  title: string,
  subtitle: string,
  color: string,
  h: number,
) {
  plate(c, x - 0.5 * width, y - 0.5 * h + 3, width, h, 14, ink)
  plate(c, x - 0.5 * width, y - 0.5 * h, width, h, 14, color, ink)
  text(c, title, x, y - 0.167 * h, 0.481 * h, ink, width - 18)
  text(c, subtitle, x, y + 0.254 * h, clamp(0.24 * h, 11, 17), ink, width - 14, true)
}

export function overlay(f: Flight, scene: FlightScene, wave: Wave | undefined, aim: Steering) {
  const {
      ctx: c,
      time: t,
      w,
      h,
      event: { data: d },
      me,
    } = f,
    l = scene.frame
  const p = d.crew[me]
  if (t < 0) return
  if (d.winner >= 0) {
    const age = scene.view.age
    if (age < 984) return
    const h0 = clamp(0.091 * h, 43, 65)
    const name = me === d.winner ? 'YOU WIN!' : names[d.winner].toUpperCase() + ' WINS!'
    const stage =
      d.flare !== undefined
        ? landingCall(d.flare)
        : age < 2860
          ? 'Chute open'
          : age < 4030
            ? 'Coming in to land'
            : 'Touchdown!'
    strip(
      c,
      w * 0.5,
      l.gap + h0 * 0.5,
      min(w - 24, 320),
      name,
      stage + '  ·  ' + d.crew[d.winner].passed + ' clear',
      gold,
      h0,
    )
    if (me === d.winner && !p.locked && age >= 1460 && age <= flareClose && d.flare === undefined) {
      const width = min(w - 22, 310),
        height = l.short ? 46 : 55
      const x = (w - width) / 2,
        y = h - l.gap - height - 4
      const value = (ms: number) => x + 14 + clamp((ms - 1460) / (flareClose - 1460)) * (width - 28)
      const now = Math.abs(age - flareTarget) <= flareTolerance
      const action = f.touch ? 'Tap' : 'Space'
      const prompt = now
        ? action + ' to flare!'
        : age > flareTarget
          ? action + ' to flare'
          : age < flareOpen
            ? 'Get ready to flare'
            : action + ' in green for a soft landing'
      plate(c, x, y, width, height, 11, '#0e233dea', cream, 1.5)
      text(c, prompt, w / 2, y + height * 0.31, l.short ? 14 : 17, now ? mint : cream, width - 15)
      const y0 = y + height * 0.71
      plate(c, x + 14, y0 - 4, width - 28, 8, 4, '#7189a3')
      const lo = value(flareTarget - flareTolerance)
      plate(c, lo, y0 - 5, value(flareTarget + flareTolerance) - lo, 10, 4, mint)
      disc(c, value(age), y0, 7, gold, ink, 1.6)
    }
    return
  }
  if (t < steerAt) {
    const j = jumpAt(f)
    if (p && p.jump < 0 && t <= leapBy) {
      strip(c, j.x, j.y, j.w, 'JUMP!', f.touch ? 'Tap to leave the plane' : 'Press Space or click', gold, j.h)
      const u = clamp(1 - t / leapBy)
      plate(c, j.x - 0.381 * j.w, j.y + 0.463 * j.h, 0.762 * j.w * u, 3, 1.5, ink)
    } else if (t > 1870) {
      strip(
        c,
        j.x,
        j.y,
        min(w - 20, 286),
        'VEST ON',
        'One free hit. Last one flying wins.',
        cream,
        min(j.h, 52),
      )
    }
    return
  }
  tags(f, scene)
  guidance(f, scene, wave)
  radar(f, scene, wave, aim)
  crew(f, l)
  controls(f, scene, aim)
}
