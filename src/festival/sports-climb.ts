import * as T from 'three'
import { ball, box, group, line, ring, tube } from '../art'
import {
  sample,
  catchPhase,
  catchBand,
  catchWidth,
  steepStarts,
  braceTime,
  perfectWidth,
  jumpCost,
  shakeTime,
  stamina,
  climbingRoute,
  summit,
} from '../../shared/festival/sports-rules'
import {
  Arena,
  pack,
  card,
  sign,
  pi,
  tau,
  ink,
  metal,
  white,
  coral,
  gold,
  mint,
  navy,
  ease,
  type Activity,
} from './sports-art'
import { badge, sparkle, dark, cream, aqua, warn, gold as yellow } from './sports-hud'
import { cue } from './sports-audio'
import { climbActionAt, climbPose, rise } from './climb-guide'
import { belayLine, climbArm } from './sports-climb-arms'
import { climbControls, climbLayout } from './sports-climb-input'
import { climbHud, ropeBlue } from './sports-climb-hud'

function wall(stage: Arena) {
  const o = stage.scene
  const tile = card(
    o,
    0,
    8.7,
    -0.023,
    4.28,
    21.4 / 15,
    (c, w, h) => {
      c.fillStyle = '#24778a'
      c.fillRect(0, 0, w, h)
      for (const d of [-1, 1]) {
        c.save()
        c.translate(0.5 * w, h * 0.5)
        c.scale(d, 1)
        for (const [i, col] of ['#186675', '#154758', '#18354a'].entries()) {
          c.fillStyle = col
          c.beginPath()
          c.moveTo((0.21 + 0.069 * i) * w, -h * 0.5)
          c.lineTo((0.042 + 0.072 * i) * w, -h * 0.125)
          c.lineTo((0.23 + 0.047 * i) * w, 0.5 * h)
          c.lineTo(0.52 * w, 0.5 * h)
          c.lineTo(0.52 * w, -h * 0.5)
          c.closePath()
          c.fill()
        }
        c.strokeStyle = '#fde79d'
        c.lineWidth = 8
        for (let j = 0; j < 3; j++) {
          c.beginPath()
          c.moveTo((0.163 + 0.026 * j) * w, 0.238 * h)
          c.lineTo((0.197 + 0.026 * j) * w, 0.099 * h)
          c.lineTo((0.231 + 0.026 * j) * w, 0.238 * h)
          c.stroke()
        }
        c.restore()
      }
      for (let j = 0; j < 14632; j++) {
        c.fillStyle = j % 2 ? '#0524391c' : '#f2f6e81b'
        c.fillRect(sample(17, j) * w, sample(92, j) * h, 1 + sample(296, j) * 3.51, 1.75)
      }
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 18; k++) {
          const x = ((k + 0.5) * w) / 18,
            y = ((j + 0.5) * h) / 6
          c.beginPath()
          c.arc(x, y + 2, 4, 0, tau)
          c.fillStyle = '#60b6be'
          c.fill()
          c.beginPath()
          c.arc(x, y, 4.3, 0, tau)
          c.fillStyle = '#12324a'
          c.fill()
        }
      c.fillStyle = '#122d43'
      c.fillRect(0, 0, w, 5)
    },
    1792,
  )
  tile.scale.y = 15
  const texture = tile.material.map!
  texture.wrapT = T.RepeatWrapping
  texture.repeat.set(1, 15)
  const g = group(o)
  for (const side of [-1, 1]) {
    line(g, side === 1 ? gold : coral, [side * 0.826, -1, 0.103], [side * 0.826, 19, 0.103], 0.009)
    for (let i = 0; i < 19; i++) {
      const x = side * (0.667 + 0.09 * sample(349, i))
      const y = i + 0.323
      box(g, navy, side * 1.24, y, -0.019, 0.015, 1, 0.012)
      box(g, metal, side * 0.826, y, 0.005, 0.035, 0.082, 0.027, 1)
      ring(g, 0xcedfe2, side * 0.826, y, 0.076, 0.043, 0.008).rotation.y = 0.786
      const rock = group(g, x, y + 0.2, 0.014)
      rock.rotation.z = 0.328 * (i % 4) - 0.491
      ball(rock, 0x173e56, 0, -0.025, 0, 0.118, 0.073, 0.037)
      ball(rock, [0xb364db, 0xf79430, 0x66c3e1][i % 3], 0, 0, 0.018, 0.108, 0.065, 0.046)
      box(rock, ink, 0, 0, 0.063, 0.016, 0.016, 0.007)
      const wedge = group(g, side * (i % 2 ? 0.954 : 1.342), y - 0.34, 0.018)
      wedge.rotation.z = side * 0.48
      box(wedge, i % 3 === 0 ? 0xf15d5e : 0x2a85a7, 0, 0, 0, 0.372, 0.242, 0.121).rotation.y = 0.352
      box(wedge, white, 0.088, 0, 0.046, 0.012, 0.243, 0.011)
    }
  }
  // Pair the steep routes with amber seams and foothold chevrons on
  // the actual wall so the change is readable before the next pull.
  for (const start of steepStarts) {
    const bottom = (start - 0.44) * rise
    for (const n of [0, 6]) {
      box(g, ink, 0, bottom + n * rise, -0.015, 3.87, 0.052, 0.007)
      box(g, gold, 0, bottom + n * rise, -0.01, 3.87, 0.012, 0.005)
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const mid = bottom + (i + 0.5) * rise
        const x = 0.292 * side
        for (const s of [-1, 1])
          box(g, i % 2 ? white : gold, x + s * 0.028, mid, -0.011, 0.069, 0.012, 0.004).rotation.z = -s * 0.59
      }
    }
  }
  box(g, 0xe9633f, 0, 17.77, 0, 4, 0.117, 0.13)
  box(g, 0xffd06a, 0, 17.874, 0.044, 4, 0.093, 0.236)
  pack(g)
  sign(o, 'SUMMIT', 0, 18.079, 0.082, 0.691, 0.241, '#102437', '#ffcf46')
  const distances = group(o)
  for (let i = 1; i <= 5; i++) {
    const n = i * 4
    for (const s of [-1, 1])
      sign(distances, n + ' M', s * 0.684, n * 2 * rise, -0.005, 0.16, 0.069, '#fff1d7', '#233749')
  }
  return distances
}
function grip(stage: Arena, color: number) {
  const g = group(stage.scene)
  // Carved lip, undercut and recessed anchor.
  ball(g, 0x132e43, 0, -0.019, -0.002, 0.068, 0.043, 0.015)
  ball(g, color, 0, 0.004, 0.016, 0.066, 0.037, 0.037)
  ball(g, color, 0.014, 0.017, 0.024, 0.059, 0.039, 0.034)
  box(g, color, 0, 0.003, 0.044, 0.105, 0.044, 0.042, 1).rotation.z = -0.21
  const bolt = (r: number, z: number, c: number) => {
    tube(g, c, 0.015, 0.011, z, r, 0.0075).rotation.x = 0.5 * pi
  }
  bolt(0.0106, 0.063, 0x153951)
  bolt(0.0078, 0.067, metal)
  bolt(0.004, 0.069, ink)
  for (const x of [-0.044, -0.029, -0.014]) box(g, white, x, 0.034, 0.04, 0.008, 0.004, 0.004)
  if (color === coral) {
    line(g, ink, [-0.009, 0.04, 0.058], [-0.025, 0.007, 0.067], 0.003)
    line(g, ink, [-0.025, 0.007, 0.067], [-0.011, -0.002, 0.065], 0.003)
    line(g, ink, [-0.011, -0.002, 0.065], [-0.028, -0.03, 0.056], 0.003)
  }
  return pack(g)
}
function clipLedge(stage: Arena) {
  const g = group(stage.scene)
  box(g, ink, 0, -0.01, 0, 0.151, 0.075, 0.035, 1)
  box(g, 0x52ade7, 0, 0.009, 0.026, 0.148, 0.064, 0.066, 1)
  box(g, white, 0, 0.032, 0.059, 0.085, 0.006, 0.005)
  for (const s of [-1, 1]) tube(g, ink, 0.052 * s, 0.009, 0.06, 0.007, 0.006).rotation.x = pi / 2
  ring(g, metal, 0, 0.008, 0.067, 0.015, 0.005).rotation.y = 1.19
  const hook = group(g, 0, -0.014, 0.075)
  hook.rotation.z = -0.39
  ring(hook, gold, 0, 0, 0, 0.023, 0.005).scale.y *= 1.38
  tube(hook, white, 0.021, 0, 0, 0.0055, 0.027)
  return pack(g)
}
export function climb(stage: Arena): Activity {
  const distances = wall(stage)
  const steady = grip(stage, mint),
    fast = grip(stage, gold),
    bad = grip(stage, coral),
    clip = clipLedge(stage)
  const arms = [0, 1].map((i) => ({ anchor: grip(stage, 0x349aa9), ...climbArm(stage, i) }))
  const rope = belayLine(stage)
  const pins = Array.from({ length: 3 }, () => ({ x: 0, y: 0, z: 0 }))
  let heard = -1
  return {
    ...climbControls(stage.index, pins),
    draw(f) {
      const { w, h, time: t, ctx: c } = f
      const box = climbLayout(f)
      const { players, seed } = f.event.data
      const p = players[stage.index]
      const reset = Math.max(0, f.event.elapsed) < p.wait
      const pose = climbPose(p, seed, t, f.reduced)
      const { age, sway, body } = pose
      const xStep = box.step
      const offset = (n: number) => (n - 1) * xStep
      stage.cam.position.set(sway, body + 0.199, box.distance)
      stage.cam.rotation.set(box.pitch, 0, -0.48 * sway)
      stage.projection(f, 72)
      const dropping = p.fall === 'dropped'
      const progress = dropping ? (t - p.miss - braceTime) * 1.76 : age
      const previous = progress < 477
      const rung = previous ? p.from : p.height
      const row = climbingRoute(seed, rung)
      const edge = f.event.edges[stage.index] ?? 0
      const width = catchWidth(edge, stage.impairment(f), row.steep)
      const tired = stamina(p) < jumpCost(p, row)
      const on = !tired && catchBand(row, t, edge, stage.impairment(f))
      const full = rung + 2 <= summit
      const fastSize = full ? '1 m' : '0.5 m'
      const capped = p.height >= summit
      const fresh = previous ? 1 - ease(progress, 328, 477) : ease(progress, 479, 801)
      bad.visible = clip.visible = false
      const third = row.clip >= 0 ? clip : bad
      const rocks = [third, third, third]
      rocks[row.steady] = steady
      rocks[row.fast] = fast
      for (const [k, rock] of rocks.entries()) {
        const gain = k === row.fast ? 2 : rock === bad ? 1.45 : 1
        rock.position.set(offset(k), Math.min(summit, rung + gain) * rise, 0)
        rock.scale.setScalar(fresh)
        rock.rotation.z = rock === clip ? 0 : Math.sin(k * 2.11 + rung) * 0.34
        rock.visible = (!capped || previous) && fresh > 0.005
      }
      for (const [i, arm] of arms.entries()) {
        const contact = pose.hands[i]
        arm.anchor.position.set(offset(contact.bolt), contact.anchor, 0)
        arm.anchor.visible = i === p.hand ? age >= 425 || age < 130 : contact.open < 0.85 || contact.loose > 0
        arm.place(pose, xStep, t, f.reduced)
      }
      rope(pose, xStep, arms[pose.slippingHand].palm)
      distances.visible = (w / h) * box.distance > 1.16
      stage.render(f)
      if (f.event.elapsed < 0) return
      for (let j = 0; j < 3; j++) pins[j] = stage.project(rocks[j], f, 0.003, 0.047)
      const r = box.radius
      // Show the next line as the arms settle, before the buttons reactivate.
      const preview = reset && p.wait - f.event.elapsed < 255 && !previous
      if ((!reset || preview) && !capped) {
        for (const [i, point] of pins.entries()) {
          const quick = i === row.fast,
            safe = i === row.steady,
            ledge = i === row.clip
          const col = ledge ? ropeBlue : safe || (quick && on) ? aqua : quick && !tired ? yellow : warn
          c.save()
          c.translate(point.x, point.y)
          c.lineWidth = 3.2
          c.strokeStyle = dark
          c.beginPath()
          c.arc(0, 0, r + 1, 0, tau)
          c.stroke()
          c.lineWidth = 2.7
          c.strokeStyle = col
          c.beginPath()
          c.arc(0, 0, r, 0, tau)
          c.stroke()
          if (quick) {
            const arc = (a: number, b: number, color: string, width: number) => {
              c.lineWidth = width
              c.strokeStyle = color
              c.beginPath()
              c.arc(0, 0, r + 6, tau * a - pi / 2, tau * b - pi / 2)
              c.stroke()
            }
            arc(0, 1, dark, 7)
            arc(0.5 - width, 0.5 + width, aqua, 5)
            if (full) arc(0.5 - perfectWidth, 0.5 + perfectWidth, yellow, 7)
            const phase = catchPhase(row, t)
            arc(phase - 0.023, phase + 0.023, cream, 9)
          } else if (!safe && !ledge) {
            for (const s of [-1, 1]) {
              c.beginPath()
              c.moveTo(-0.39 * r, s * 0.39 * r)
              c.lineTo(0.39 * r, -s * 0.39 * r)
              c.strokeStyle = cream
              c.lineWidth = 4
              c.stroke()
            }
          }
          if (h >= 392 && (safe || quick || ledge)) {
            const jump = preview ? 'Next' : tired ? 'Tired' : on ? 'GO! +' + fastSize : 'Wait'
            badge(
              c,
              ledge ? 'Clip' : quick ? jump : '+0.5 m',
              0,
              r + 19,
              Math.min(w * 0.24, 84),
              23,
              col,
              dark,
            )
          }
          c.restore()
        }
      }
      const shake = p.feedback === 'shake'
      const caught = p.fall === 'caught'
      const at = climbActionAt(p)
      if (at > heard) {
        heard = at
        if (t - at < 240) {
          if (shake) f.sound('tap')
          else if (caught || p.feedback === 'clip') cue('pearl')
          else cue(p.held === heard ? 'climb' : 'slip')
        }
      }
      if (!f.reduced && age >= 287 && age < 796) {
        const tag = stage.project(arms[p.hand].palm, f, 0.097)
        if (capped || p.feedback === 'perfect') sparkle(c, tag.x, tag.y, age - 287, h * 0.15, 509)
        else chalk(c, tag.x, tag.y, age - 287, r)
      }
      if (pose.shake > 0 && !f.reduced) {
        const tag = stage.project(arms[1 - p.hand].palm, f, 0.102)
        chalk(c, tag.x, tag.y, (t + shakeTime - p.wait) % 508, r)
      }
      climbHud(f, p, previous ? climbingRoute(seed, p.height) : row, on, reset, box)
    },
  }
}

function chalk(c: CanvasRenderingContext2D, x: number, y: number, time: number, r: number) {
  const u = time / 509
  c.save()
  c.fillStyle = cream
  c.globalAlpha = 0.75 * (1 - u)
  for (let i = 0; i < 14; i++) {
    const dx = (sample(11, i) - 0.5) * 3.3 * r * u
    const dy = r * u * (1.25 * u - 1.7 * sample(24, i))
    c.fillRect(x + dx, y + dy, 2 + (i % 3), 2)
  }
  c.restore()
}
