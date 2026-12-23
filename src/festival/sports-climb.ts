import * as T from 'three'
import { ball, box, group, line, ring, tube } from '../art'
import {
  sample,
  catchPhase,
  catchBand,
  catchWidth,
  steepStarts,
  steep,
  perfectWidth,
  rating,
  climbingRoute,
  clamp,
  summit,
  type Climber,
} from '../../shared/festival/sports-rules'
import {
  Arena,
  pack,
  hand,
  forearm,
  card,
  sign,
  pi,
  tau,
  ink,
  metal,
  teal,
  white,
  coral,
  gold,
  mint,
  navy,
  ease,
  mix,
  type Frame,
  type Activity,
} from './sports-art'
import {
  layout,
  action,
  badge,
  loading,
  panel,
  sparkle,
  deep,
  dark,
  cream,
  aqua,
  warn,
  gold as yellow,
} from './sports-hud'
import { cue } from './sports-audio'
import { climbContact, motionAge, rise } from './climb-guide'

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
  for (let i = 1; i <= 5; i++) {
    const n = i * 4
    for (const s of [-1, 1])
      sign(o, n + ' M', s * 0.526, n * 2 * rise - 0.149, -0.005, 0.196, 0.083, '#fff1d7', '#233749')
  }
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
  return pack(g)
}
export function climb(stage: Arena): Activity {
  wall(stage)
  const steady = grip(stage, mint),
    fast = grip(stage, gold),
    bad = grip(stage, coral)
  const arms = [-1, 1].map((s) => ({
    s,
    anchor: grip(stage, 0x349aa9),
    palm: hand(stage.scene, s, stage.skin, 'grip'),
    arm: forearm(stage.scene, stage.skin, stage.shirt),
    elbow: new T.Vector3(),
  }))
  const pins = Array.from({ length: 3 }, () => ({ x: 0, y: 0, z: 0 }))
  const player = (f: Frame) => f.event.data.players[stage.index] as Climber
  let sent = -1000,
    heard = -1
  function reach(f: Frame, n: number) {
    const p = player(f)
    if (f.interrupted || f.time - sent < 172 || f.event.elapsed < p.wait || p.height >= summit) return
    sent = f.time
    f.send('hold:' + n)
  }
  return {
    key(f, k, down) {
      if (!down) return
      if (k === 'KeyA' || k === 'ArrowLeft') reach(f, 0)
      if (k === 'KeyS' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'Space') reach(f, 1)
      if (k === 'KeyD' || k === 'ArrowRight') reach(f, 2)
    },
    pointer(f, e) {
      if (e.type !== 'down') return
      const { button, base } = layout(f)
      if (e.y > base - button * 0.58) {
        reach(f, Math.min(2, Math.floor((e.x * 3) / f.w)))
        return
      }
      let best = Math.max(48, Math.min(0.117 * f.h, 0.141 * f.w)),
        hit = -1
      for (const [j, point] of pins.entries()) {
        const d = Math.hypot(point.x - e.x, point.y - e.y)
        if (d < best) {
          hit = j
          best = d
        }
      }
      if (hit >= 0) reach(f, hit)
    },
    draw(f) {
      const { w, h, flat, button, base, gap } = layout(f),
        t = f.time,
        c = f.ctx,
        p = player(f),
        seed = f.event.data.seed
      const age = motionAge(p, t),
        slip = t - p.miss
      const reset = Math.max(0, f.event.elapsed) < p.wait
      const pull = ease(age, 266, 859)
      const bob = f.reduced ? 0 : Math.sin(pi * clamp(slip / 693)) * 0.049
      const body = mix(p.from, p.height, pull) * rise
      const xStep = Math.min(0.497, (0.391 * w) / h)
      const offset = (n: number) => (n - 1) * xStep
      stage.cam.position.set(
        f.reduced ? 0 : 0.0157 * (p.column - 1) * Math.sin(pull * pi),
        body + 0.199 - bob,
        0.996,
      )
      stage.cam.rotation.set(0.075, 0, 0)
      stage.projection(f, 72)
      const previous = age < 477
      const rung = previous ? p.from : p.height
      const row = climbingRoute(seed, rung)
      const edge = f.event.edges[stage.index] ?? 0
      const width = catchWidth(edge, stage.impairment(f), row.steep)
      const on = catchBand(row, t, edge, stage.impairment(f))
      const full = rung + 2 <= summit
      const fastSize = full ? '1 m' : '0.5 m'
      const step = p.height - p.from
      const capped = p.height >= summit
      const fresh = previous ? 1 - ease(age, 328, 477) : ease(age, 479, 801)
      const rocks = [bad, bad, bad]
      rocks[row.steady] = steady
      rocks[row.fast] = fast
      for (const [k, rock] of rocks.entries()) {
        rock.position.set(
          offset(k),
          Math.min(summit, rung + (k === row.fast ? 2 : k === row.steady ? 1 : 1.45)) * rise,
          0,
        )
        rock.scale.setScalar(fresh)
        rock.rotation.z = Math.sin(k * 2.11 + rung) * 0.34
        rock.visible = (!capped || previous) && fresh > 0.005
      }
      for (const [i, { s, anchor, palm, elbow, arm }] of arms.entries()) {
        const left = i === 0
        const col = left ? p.left : p.right
        const reaching = p.hand === i
        const { u, y, anchor: bolt, arc } = climbContact(p, i, age)
        const lane = reaching ? mix(offset(p.above), offset(col), u) : offset(col)
        const dx = lane + s * 0.027 * clamp(1 - Math.abs(lane) / 0.13)
        const anchorX = offset(reaching && u < 0.5 ? p.above : col)
        anchor.position.set(anchorX, bolt, 0)
        anchor.visible = reaching ? age >= 425 || u < 0.36 : arc < 0.82
        const extra = (!reaching ? 0.047 : 0) * arc
        palm.position.set(dx, y - 0.078 + arc * 0.039, 0.083 + 0.137 * arc + extra)
        palm.rotation.set(-0.245 - 0.26 * arc, s * (0.119 + 0.15 * arc), s * 0.133 - (dx - lane) * arc)
        elbow.set(s * xStep * 0.879, body - 0.746, 0.523)
        arm(elbow, palm.position)
      }
      stage.render(f)
      for (let j = 0; j < 3; j++) pins[j] = stage.project(rocks[j], f, 0.003, 0.047)
      const r = clamp(h * 0.064, 22, Math.min(50, w * 0.107))
      // The route is visible during the last part of the pull so a player
      // can plan the next reach, but don't call GO until the room is ready.
      const preview = reset && p.held > p.miss && age > 715
      if ((!reset || preview) && !capped) {
        for (const [i, point] of pins.entries()) {
          const quick = i === row.fast,
            safe = i === row.steady
          const col = quick ? (on ? aqua : yellow) : safe ? aqua : warn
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
          } else if (!safe) {
            for (const s of [-1, 1]) {
              c.beginPath()
              c.moveTo(-0.39 * r, s * 0.39 * r)
              c.lineTo(0.39 * r, -s * 0.39 * r)
              c.strokeStyle = cream
              c.lineWidth = 4
              c.stroke()
            }
          }
          if (!flat && (safe || quick))
            badge(
              c,
              quick ? (preview ? 'Next' : on ? 'GO! +' + fastSize : 'Wait') : '+0.5 m',
              0,
              r + 19,
              quick ? 85 : 78,
              23,
              col,
              dark,
            )
          c.restore()
        }
      }
      if (p.held > heard || p.miss > heard) {
        heard = Math.max(p.held, p.miss)
        if (t - heard < 203) cue(p.held === heard ? 'climb' : 'slip')
      }
      if (age >= 287 && !f.reduced) {
        const tag = stage.project(arms[p.hand].palm, f, 0.097)
        sparkle(c, tag.x, tag.y, age - 287, 0.194 * h, 509)
      }
      if (capped || reset) {
        const failed = p.miss > p.held
        const error =
          p.feedback === 'early'
            ? 'Early · wait for GO!'
            : p.feedback === 'late'
              ? 'Late · try GRIP'
              : 'Loose hold · on the rope'
        const perfect = p.feedback === 'perfect'
        const title = capped
          ? 'Summit!  ' + rating(p) + ' pts'
          : failed
            ? error
            : perfect
              ? 'Perfect!  +1 m'
              : step === 2
                ? 'Double!  +1 m'
                : steep(p.from)
                  ? 'Steep pull · +0.5 m'
                  : '+0.5 m'
        const width = Math.min(265, w * 0.816)
        badge(
          c,
          title,
          w * 0.5,
          base - 7,
          width,
          flat ? 31 : 42,
          failed ? warn : perfect || capped ? yellow : aqua,
          dark,
        )
        if (!capped) {
          const y = base + (flat ? 15 : 23)
          panel(c, w * 0.5, y, width, 11, dark)
          loading(
            c,
            w * 0.5,
            y,
            width - 9,
            4,
            (t - Math.max(p.held, p.miss)) / (p.wait - Math.max(p.held, p.miss)),
          )
        }
        return
      }
      const bw = Math.min((w - gap * 4) / 3, 219)
      if ((row.steep || !p.height || (!p.doubles && p.height < 5)) && !flat) {
        const tip = row.steep
          ? 'Steep · time GO for a faster pull'
          : p.height
            ? 'Hit gold for a faster pull'
            : f.touch
              ? 'Tap GRIP or wait for GO!'
              : 'Use A, S, D or click a hold'
        badge(
          c,
          tip,
          w / 2,
          base - button / 2 - 25,
          Math.min(w - 2 * gap, 284),
          29,
          deep,
          p.height ? yellow : cream,
        )
      }
      for (let j = 0; j < 3; j++) {
        const safe = j === row.steady,
          quick = j === row.fast
        const color = safe || (quick && on) ? aqua : quick ? yellow : deep
        const title = safe ? 'GRIP' : quick ? (on ? 'GO!' : 'WAIT') : '×'
        const sub = (f.touch ? '' : ['A  ', 'S  ', 'D  '][j]) + (quick ? fastSize : safe ? '0.5 m' : 'Avoid')
        action(c, (w * (j + 0.5)) / 3, base, bw, button, title, sub, color)
      }
    },
  }
}
