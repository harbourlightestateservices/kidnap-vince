import {
  countFor,
  instructions,
  nextBeat,
  signs,
  spaTarget,
  spaBand,
  spaGoal,
  spaHeld,
  spaDraft,
  bands,
  bandSlot,
  table,
  cardFace,
  cardExchange,
  ticket,
  breakScore,
  slide,
  pose,
  voiceWindow,
  noteLength,
  type BreakState,
} from '../../shared/festival/break'
import { bonusText, clearCash, clearSeconds, clearRating } from '../../shared/activity-perks'
import { bestSync, syncGoal, syncRelief, syncWindow } from '../../shared/festival/refresh-sync'
import { names } from '../../shared/data'
import { sessionFor } from '../../shared/visits'
import type { CounterState } from '../../shared/festival/counter'
import { keys } from '../bindings'
import { intox } from '../../shared/buzz'
import { pluck } from '../audio'
import type { GameView, ViewFrame } from './view'
import { CounterScene } from './counter-scene'

type Button = { x: number; y: number; w: number; h: number; i: number }
const inks = ['#ffcd53', '#57e1c2', '#ff846a', '#f99bd3', '#a8afff']
const cream = '#fff1d2',
  navy = '#0d2537',
  mint = inks[1],
  gold = inks[0]
export function brush(c: CanvasRenderingContext2D) {
  const box = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x, y, Math.max(0, w), Math.max(0, h), r)
    c.fill()
  }
  const disk = (x: number, y: number, r: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, Math.max(0, r), 0, Math.PI * 2)
    c.fill()
  }
  const label = (
    v: string,
    x: number,
    y: number,
    size: number,
    color = cream,
    width = 1000,
    sans = false,
  ) => {
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = '900 ' + size + 'px "' + (sans ? 'Nunito Sans' : 'Barlow Condensed') + '", sans-serif'
    c.fillText(v, x, y, width)
  }
  function medal(x: number, y: number, r: number, k: number, mode: number) {
    c.save()
    c.translate(x, y)
    c.scale(r / 40, r / 40)
    const accent = inks[k]
    if (mode === 0) {
      c.strokeStyle = '#d8f8f5'
      c.lineWidth = 5
      c.beginPath()
      c.roundRect(10, -16, 19, 34, 7)
      c.stroke()
      box(-23, -25, 41, 54, 7, '#dffbf9')
      box(-19, -20, 33, 42, 4, ['#e08e28', '#622f20', '#e26153'][k])
      box(-16, -17, 6, 36, 4, '#ffffff70')
      for (let j = 0; j < 4; j++) disk(-16 + j * 9, -20 - (j % 2) * 4, 8, '#fff3d8')
      for (let j = 0; j < 5; j++) disk(-9 + ((j * 9) % 21), -8 + 5 * j, 1.4, '#fff8e5')
    } else if (mode === 2) {
      c.rotate(-0.88)
      box(-36, -9, 72, 18, 9, '#4e2c23')
      box(-34, -8, 68, 12, 6, '#a95f38')
      box(-29, -6, 54, 2, 1, '#fab771')
      box(-17, -10, 18, 20, 1, accent)
      box(-14, -10, 1.5, 20, 1, navy)
      box(-5, -10, 1.5, 20, 1, navy)
      disk(-8, 0, 5, navy)
      disk(-8, 0, 3, accent)
      c.rotate(0.88)
      disk(17, 15, 14, accent)
      label(['G', 'M', 'R'][k], 17, 15, 20, navy)
    } else if (mode === 1) {
      if (k === 0) {
        for (let j = 0; j < 3; j++) {
          box(-28, -2, 56, 4, 2, '#80dfff')
          c.rotate(Math.PI / 3)
        }
        disk(0, 0, 6, cream)
      } else if (k === 1) {
        for (let j = 0; j < 2; j++) box(-18 + 22 * j, -19, 12, 38, 3, mint)
      } else {
        disk(0, 0, 13, gold)
        for (let j = 0; j < 8; j++) {
          box(-2, 19, 4, 11, 3, '#ff8057')
          c.rotate(Math.PI / 4)
        }
      }
    } else if (mode === 3) {
      label(['⚓', '★', '♛', '♥', '☾'][k], 0, 2, 50, accent, 70)
    } else if (mode === 4) {
      for (let j = 0; j <= k; j++) {
        disk((j - k / 2) * 20 - 5, 14, 7, accent)
        box((j - k / 2) * 20, -20, 4, 35, 2, accent)
        box((j - k / 2) * 20, -20, 13, 6, 3, accent)
      }
    } else {
      c.strokeStyle = accent
      c.lineWidth = 6
      c.lineCap = 'round'
      c.lineJoin = 'round'
      disk(0, -13, 10, accent)
      box(-10, 0, 20, 26, 10, accent)
      for (const dir of [-1, 1]) {
        c.beginPath()
        c.moveTo(0, 5)
        c.lineTo(dir * 22, k === 0 ? 4 : k === 1 ? -12 : 15)
        c.lineTo(dir * (k === 2 ? 10 : 24), k === 2 ? -2 : -17)
        c.stroke()
      }
      if (k === 2) label('♥', 19, -18, 26, '#ff7e90')
    }
    c.restore()
  }
  return { disk, box, label, medal }
}

export function refreshHeader(
  f: ViewFrame<BreakState> | ViewFrame<CounterState>,
  k: number,
  i: number,
  left: number,
  width: number,
  hits: number,
  total: number,
  missed: number,
  score: number,
) {
  const { box, label } = brush(f.ctx)
  const city = f.s.world?.city,
    sync = f.event.data.sync,
    record = city?.scores?.[k]?.[i]
  const short = f.h < 395,
    height = short ? 30 : Math.min(49, f.h * 0.089)
  const size = short ? 15 : width < 450 ? 16 : 20
  const paired = sync && city && bestSync(sync, i, sessionFor(city, i)?.members ?? [])
  const partner = paired && paired.other >= 0 ? paired : undefined
  const bonus = bonusText(k, f.s.players[i]?.safetyPass)
  const danger = score < 30 && (hits + missed >= total * 0.65 || f.time > f.event.duration - 5500)
  const goal = record?.perfect
    ? 'Best ' + record.best + ' · claimed'
    : danger
      ? 'Under 30 · risk +3 Sus'
      : !missed
        ? (score === 100 ? 'Flawless! ' : 'Gold → ') + bonus
        : record?.awarded
          ? 'Clear paid · best ' + record.best
          : score >= clearRating
            ? 'Clear · $' + clearCash(k) + ' · ' + clearSeconds + 's speed'
            : 'Reach 60 for $' + clearCash(k)
  const row = partner ? (short ? 21 : 27) : 0
  box(left, 5, width, height + row, 10, '#0c2134f5')
  const y = 5 + height * 0.5
  label(hits + ' / ' + total, left + width * 0.103, y, size + 1, mint, width * 0.187)
  label(score + ' rating', left + width * 0.317, y, size, cream, width * 0.207)
  label(goal, left + width * 0.708, y, size, danger ? inks[2] : gold, width * 0.536)
  if (partner) {
    const { hits, other } = partner,
      yy = 5 + height + row * 0.42
    f.face(other, left + row * 0.62, yy, row * 0.395)
    const fresh = !record?.perfect && !city?.scores?.[k]?.[other]?.perfect
    const cue = !fresh
      ? 'Personal best only'
      : hits >= syncGoal
        ? 'Both earn rewards → −' + syncRelief + ' Sus'
        : 'Match within ' + syncWindow / 1000 + 's for −' + syncRelief + ' Sus'
    label(
      'Sync ' + Math.min(hits, syncGoal) + '/' + syncGoal + ' · ' + names[other],
      left + width * 0.243,
      yy,
      size - 1,
      hits >= syncGoal ? mint : gold,
      width * 0.34,
    )
    label(cue, left + width * 0.713, yy, size - 1, cream, width * 0.55)
  }
  return height + row + 10
}

export default function create(): GameView<BreakState> {
  let scene: CounterScene | undefined,
    buttons: Button[] = [],
    blink = 0,
    pressed = -1,
    choice = -1
  let drag: { id: number; x: number; y: number; first: number; loaded: boolean } | undefined
  let vocal: string | number | undefined
  const press = (f: ViewFrame<BreakState>, k: number, source?: string | number) => {
    const d = f.event.data,
      a = d.crew[f.me]
    if (!a || k < 0 || !buttons.some((b) => b.i === k)) return
    if (d.mode === 4) {
      if (noteLength(a.step) && !a.noteEnd) vocal = source
      pluck(k)
    } else f.sound('tap')
    f.send(String(k))
    choice = k
    pressed = f.time
  }
  function lift(f: ViewFrame<BreakState>, source: string | number) {
    if (vocal === source) {
      f.send('lift')
      vocal = undefined
    }
  }
  return {
    how: ['', ''],
    dispose() {
      scene?.dispose()
    },
    cancelInputs() {
      drag = undefined
      vocal = undefined
    },
    remaining(f) {
      const m = f.event.data.mode
      if (m === 3) return f.event.duration - Math.max(0, f.time)
      const n = countFor(m) - 1
      const end = m === 2 ? bands(n).deadline : nextBeat(m, n) + (m === 4 ? noteLength(n) + 250 : 0)
      return end - Math.max(0, f.time)
    },
    key(f, code, down) {
      if (!down) {
        lift(f, code)
        return
      }
      if (code === 'Space' && f.event.data.mode === 0 && f.event.data.crew[f.me]?.selected >= 0) {
        press(f, 0)
        return
      }
      const k = code.match(/^(?:Digit|Numpad)([0-9])$/)
      if (k) press(f, (Number(k[1]) + 9) % 10, code)
    },
    pointer(f, p) {
      const d = f.event.data,
        b = d.crew[f.me],
        m = d.mode
      const hit = buttons.find((c) => p.x >= c.x && p.y >= c.y && p.x <= c.x + c.w && p.y <= c.y + c.h)
      if (p.type === 'down') {
        if (drag) return
        const loaded = m === 0 && b.selected >= 0
        drag = { id: p.id, x: p.x, y: p.y, first: hit?.i ?? -1, loaded }
        if (hit && !loaded) press(f, hit.i, p.id)
        return
      }
      if (!drag || p.id !== drag.id) return
      if (p.type === 'move') {
        if (hit && (m === 1 || m === 5) && drag.first !== hit.i) {
          press(f, hit.i)
          drag.first = hit.i
        }
        return
      }
      if (p.type === 'up') {
        if (m === 0 && b.selected >= 0 && ((hit && drag.loaded) || drag.y - p.y > 34)) press(f, 0)
        if (m === 3 && hit && drag.first >= 0 && hit.i !== drag.first) press(f, hit.i)
        lift(f, p.id)
      } else vocal = undefined
      drag = undefined
    },
    draw(f) {
      const { ctx: c, w, h } = f,
        t = Math.max(0, f.time),
        d = f.event.data,
        m = d.mode
      this.how = instructions[m] as [string, string]
      const { box, disk, label, medal } = brush(c),
        short = h < 395,
        small = w < 520,
        card = m === 3
      const i =
        f.me < 0
          ? (f.follow ??
            Math.max(
              0,
              f.s.players.findIndex((p) => !p.caught && !p.passed),
            ))
          : f.me
      const b = d.crew[i],
        count = countFor(m),
        n = b.step,
        done = n >= count
      const sym = d.pattern[n] ?? 0,
        beat = b.noteEnd || nextBeat(m, n)
      const flash = t > 0 && Math.abs(b.blink) > t
      const buzz = intox(f.s.world!.people[i]),
        edge = f.event.edges?.[i] ?? 0
      if (blink !== b.blink) {
        if (flash && (m !== 4 || b.blink < 0)) f.sound(b.blink > 0 ? 'good' : 'bad')
        blink = b.blink
      }
      const pad = Math.max(7, Math.min(22, w * 0.023)),
        mid = w / 2,
        width = Math.min(660, w - 2 * pad),
        left = mid - width / 2
      const cleared = breakScore(d, i),
        perfect = b.misses === 0
      const offset = refreshHeader(f, m + 16, i, left, width, b.hits, count, b.misses, cleared)
      const split = short && w / h > 1.4
      const foot = card ? Math.min(h * (short ? 0.47 : 0.515), 305) : Math.min(short ? 62 : 100, h * 0.207),
        bottom = h - pad - foot,
        barHeight = short ? 27 : 44,
        by = bottom - barHeight - 7,
        maxWidth = split ? width * 0.5 : Math.min(580, width),
        panel = split ? left : mid - maxWidth / 2,
        cx = panel + maxWidth / 2
      const H = Math.max(33, Math.min(card ? 58 : short ? 108 : 148, (by - offset) * (split ? 0.97 : 0.53)))
      const y = offset + H / 2,
        r = Math.max(14, Math.min(45, H * 0.247, maxWidth * 0.095))
      scene ??= new CounterScene(m + 16)
      scene.draw(f, n, b.level, t - pressed < 344 ? choice : -1, {
        left: split ? mid : 0,
        top: split ? offset : offset + H,
        bottom: by,
        width: split ? w * 0.5 : w,
      })
      box(panel, offset, maxWidth, H, 13, '#102539ef')
      const pack = table(n),
        sequence = bands(n),
        pos = ticket(m, n, t)
      const swap = card ? cardExchange(d, b, t) : undefined
      const pause = t < pos.start && (m === 0 || m === 5)
      let callout = '',
        enabled = true
      const tickText = (end: number) => Math.max(0, (end - t) / 1000).toFixed(1) + 's'
      const timer = (frac: number) => {
        box(panel + 11, offset + H - 6, maxWidth - 22, 3, 2, '#456478')
        box(
          panel + 11,
          offset + H - 6,
          (maxWidth - 22) * Math.max(0, Math.min(1, frac)),
          3,
          2,
          frac < 0.2 ? inks[2] : mint,
        )
      }
      if (done || pause) {
        f.face(i, cx - r * 1.68, y, r * 0.65)
        label(
          done ? (perfect ? 'Flawless!' : 'All done') : 'Next round in ' + tickText(pos.start),
          cx + r * 0.67,
          y,
          short ? 16 : 22,
          gold,
          maxWidth * 0.6,
        )
        callout = done ? cleared + ' rating' : m === 0 ? 'New order coming' : 'Get ready'
        enabled = false
      } else if (m === 0) {
        const bar = slide(d, n, t, buzz, edge),
          span = maxWidth * 0.28,
          loading = b.selected < 0,
          cy = y + H * 0.018
        label(
          (bar.changing ? 'Seats changing' : loading ? 'Load ' + signs[0][sym] : 'Slide at the ring') +
            '   ·   ' +
            tickText(pos.end),
          cx,
          offset + H * 0.16,
          short ? 15 : 20,
          cream,
          maxWidth * 0.92,
        )
        for (let j = 0; j < 3; j++) {
          const x = cx + (j - 1) * span
          const chosen = j === bar.guest
          disk(x, cy, r * 0.8, chosen ? gold : '#fffa')
          const seat = !bar.changing ? j : chosen ? d.guests[n] : j === d.guests[n] ? bar.guest : j
          f.face((i + 1 + ((n + seat) % 5)) % 6, x, cy, r * 0.66)
          if (chosen) label('▼', x + r * 0.98, cy, short ? 15 : 20, gold)
        }
        const trayY = offset + H * 0.8
        box(cx - span * 1.4, trayY - 2, span * 2.8, 4, 2, '#acbdd1')
        const zone = (bar.tolerance / 0.206) * span
        box(cx + (bar.guest - 1) * span - zone, trayY - 6, zone * 2, 12, 5, mint)
        if (!loading) {
          const xx = cx + span * Math.max(-1.42, Math.min(1.42, bar.position - 1))
          disk(xx, trayY, r * 0.55, navy)
          medal(xx, trayY, r * 0.57, sym, 0)
        }
        timer(1 - pos.fraction)
        callout = loading
          ? 'Choose ' + signs[0][sym]
          : bar.ready
            ? 'SLIDE!'
            : bar.changing
              ? 'Wait for the switch'
              : 'Slide at ' + ['left', 'middle', 'right'][bar.guest] + ' guest'
      } else if (m === 1) {
        const target = spaTarget(sym, t),
          band = spaBand(n, buzz, edge)
        const length = maxWidth * 0.82,
          x = cx - length / 2
        const gauge = c.createLinearGradient(x, 0, x + length, 0)
        gauge.addColorStop(0, '#75cbfc')
        gauge.addColorStop(1, '#ff6d58')
        const pct = spaHeld(b.inside),
          need = spaGoal(n)
        const draft = spaDraft(n, sym, t)
        const weather = !draft ? '' : draft < 0 ? 'COLD DRAFT   ·   ' : 'STEAM BURST   ·   '
        label(
          weather + 'BELL ' + (n + 1) + '   ·   ' + tickText(beat),
          cx,
          offset + H * 0.16,
          short ? 14 : 20,
          draft ? gold : cream,
          maxWidth * 0.95,
        )
        const yy = offset + H * 0.4
        c.fillStyle = gauge
        c.fillRect(x, yy - 5, length, 10)
        box(x + (target - band) * length, yy - 9, length * band * 2, 18, 5, mint)
        for (const dir of [-1, 1]) box(x + (target + dir * band) * length - 1.5, yy - 10, 3, 20, 1, cream)
        disk(x + b.level * length, yy, 10, navy)
        disk(x + b.level * length, yy, 6.5, cream)
        label(
          'Held ' + Math.floor(pct * 100) + '%   /   Need ' + Math.round(100 * need) + '%',
          cx,
          offset + H * 0.68,
          short ? 14 : 18,
          pct >= need ? mint : gold,
        )
        box(x, offset + H * 0.82, length, 6, 3, '#ffffff45')
        box(x, offset + H * 0.82, length * pct, 6, 3, mint)
        box(x + length * need - 2, offset + H * 0.82 - 3, 4, 12, 2, cream)
        callout =
          pct >= need
            ? 'Bell secured'
            : Math.abs(target - b.level) <= band
              ? b.at < pos.start || b.selected !== 1
                ? 'Tap Rest to steady'
                : 'In range · hold steady'
              : target > b.level
                ? 'Heat up'
                : 'Cool down'
      } else if (m === 2) {
        const { start, end, open, hide, deadline, group } = sequence
        const shown = t < hide,
          pending = t < open,
          dx = (maxWidth * 0.95) / (end - start),
          rr = Math.min(r, dx * 0.442)
        label(
          (sequence.reverse ? '←  RIGHT FIRST' : '→  LEFT FIRST') +
            '    ·    BOX ' +
            (group + 1) +
            ' / 5    ·    ' +
            tickText(pending ? open : shown ? hide : deadline),
          cx,
          offset + H * 0.18,
          short ? 14 : 20,
          cream,
          maxWidth * 0.95,
        )
        if (!pending) {
          for (let j = start; j < end; j++) {
            const x = cx + (bandSlot(n, j) - (end - start - 1) * 0.5) * dx,
              yy = offset + H * 0.57
            const at = j === n && !shown
            box(x - rr, yy - rr, rr * 2, rr * 2, 9, at ? '#eac34c75' : '#ffffff1f')
            if (shown || (j < n && b.cleared & (1 << j))) medal(x, yy, rr * 0.94, d.pattern[j], 2)
            else if (j < n) label('×', x, yy, rr * 1.25, inks[2])
            else label(at ? '?' : '·', x, yy, rr * 1.2)
          }
          timer(shown ? (hide - t) / (hide - open) : (deadline - t) / (deadline - hide))
        } else label('Next box', cx, y + H * 0.05, short ? 19 : 24, gold)
        enabled = !shown
        callout = pending
          ? 'Get ready'
          : shown
            ? 'Remember the letters'
            : 'Pack band ' + (n - start + 1) + ' of ' + (end - start)
      } else if (card) {
        const preview = t < b.next && b.pair === -1,
          pending = t < b.picture
        label(
          'TABLE ' +
            (pack.group + 1) +
            ' / 4    ·    ' +
            (pack.end - n) +
            (pack.end - n === 1 ? ' pair left' : ' pairs left'),
          cx,
          y,
          short ? 15 : 22,
          cream,
          maxWidth * 0.92,
        )
        enabled = t >= b.next
        if (preview) timer((b.next - t) / pack.study)
        callout = pending
          ? 'Shuffling…'
          : preview
            ? (swap && swap.progress < 1 ? 'Gold cards swap   ' : 'Study pairs   ') + tickText(b.next)
            : b.selected === -1
              ? 'Pick a card'
              : 'Find its match'
      } else if (m === 4) {
        const x = cx - maxWidth * 0.286,
          len = maxWidth * 0.663,
          span = 2110
        const window = voiceWindow(n, buzz, edge),
          on = Math.abs(t - beat) <= window
        label('VERSE ' + (Math.floor(n / 8) + 1) + ' / 4', cx, offset + H * 0.155, short ? 13 : 18, gold)
        const yy = offset + H * 0.56
        box(x - len * 0.155, yy - 2, len * 1.155, 4, 1, '#91a6af')
        box(
          x - (len * window) / span,
          yy - r * 1.03,
          (2 * len * window) / span,
          r * 2.06,
          10,
          on ? '#64ffcf90' : '#5ad9bc47',
        )
        disk(x, yy, r * 0.73, mint)
        disk(x, yy, r * 0.59, navy)
        for (let j = n; j < Math.min(count, n + 5); j++) {
          const holding = j === n && !!b.noteEnd
          const off = ((holding ? b.noteEnd : nextBeat(4, j)) - t) / span
          if (off > 1 || off < -0.2) continue
          const hit = x + off * len
          const length = noteLength(j)
          if (length) {
            const tail = holding ? hit : Math.min(cx + maxWidth * 0.454, hit + (length / span) * len)
            const begin = holding ? Math.min(x, hit) : hit
            box(begin, yy - 4, tail - begin, 8, 4, inks[d.pattern[j]])
            box(tail - 3, yy - r * 0.32, 6, r * 0.64, 2, cream)
          }
          disk(hit, yy, r * 0.545, '#101d2e')
          medal(hit, yy, r * 0.594, d.pattern[j], 4)
        }
        callout = b.noteEnd
          ? on
            ? 'Release or tap ' + signs[m][sym] + '!'
            : 'Hold ' + signs[m][sym] + ' to the end'
          : noteLength(n)
            ? 'Hold ' + signs[m][sym] + (on ? ' now!' : ' on the ring')
            : on
              ? 'Sing ' + signs[m][sym] + '!'
              : signs[m][sym] + ' on the ring'
      } else {
        const cue = pose(d, n, t)
        for (const dir of [-1, 1]) {
          const xx = cx + dir * maxWidth * 0.29,
            k = dir < 0 ? cue.shown : b.selected
          const yy = offset + H * 0.47
          if (k >= 0) medal(xx, yy + r * 0.33, r * 1.08, k, 5)
          f.face(dir < 0 ? (i === 5 ? 0 : 5) : i, xx, yy - r * 0.31, r * 0.52)
          label(dir < 0 ? (i === 5 ? 'BRANDON' : 'VINCE') : 'YOU', xx, offset + H * 0.823, short ? 11 : 15)
        }
        const first = cue.double && cue.fraction < cue.switchAt
        label(
          cue.double ? (first ? '1 OF 2' : b.captured ? '✓  2 OF 2' : '×  2 OF 2') : 'FLASH',
          cx,
          y - r * 0.51,
          short ? 12 : 16,
        )
        label(
          tickText(first ? cue.start + (cue.end - cue.start) * cue.switchAt : cue.end),
          cx,
          y + r * 0.28,
          short ? 17 : 24,
          cue.fraction > 0.82 ? inks[2] : gold,
        )
        timer(1 - cue.fraction)
        enabled = cue.shown >= 0
        callout =
          cue.shown < 0
            ? i === 5
              ? 'Watch Brandon'
              : 'Watch Vince'
            : b.selected === cue.shown
              ? first
                ? 'First pose · watch for 2'
                : 'Hold the pose'
              : (cue.changes && cue.fraction >= cue.switchAt ? 'Switch to ' : 'Copy ') + signs[m][cue.shown]
      }
      box(panel, by, maxWidth, barHeight, 10, '#0d2338f5')
      const msg = flash
        ? (b.blink > 0
            ? ['Served!', 'Bell earned!', 'Packed!', 'Pair!', 'On pitch!', 'Pose matched!'][m]
            : b.reason) + ((m === 2 || m === 4 || (m === 5 && n >= 7)) && !done ? ' · ' + callout : '')
        : callout
      label(
        msg,
        cx,
        by + barHeight / 2,
        short ? 16 : Math.min(23, Math.max(18, w * 0.053)),
        flash ? (b.blink > 0 ? mint : inks[2]) : cream,
        maxWidth - 14,
      )
      buttons = []
      if (m === 0 && b.selected >= 0 && !done && !pause) {
        const ready = slide(d, n, t, buzz, edge).ready
        box(left, bottom, width, foot, 12, ready ? mint : gold)
        medal(mid - width * 0.36, bottom + foot * 0.47, foot * 0.32, b.selected, 0)
        label(
          f.touch ? 'Swipe up or tap Slide' : keys.label('Space') + '   Slide',
          mid + width * 0.06,
          bottom + foot * 0.5,
          short ? 18 : 23,
          navy,
          width * 0.7,
          true,
        )
        for (let j = 0; j < 3; j++) buttons.push({ i: j, x: left, y: bottom, w: width, h: foot })
        return
      }
      const choices = card ? pack.size : 3,
        cols = card ? choices / 2 : 3,
        gap = short ? 6 : 8
      const bw = (width - (cols - 1) * gap) / cols,
        bh = card ? (foot - gap) * 0.5 : foot
      const moving =
        swap && !f.reduced && swap.progress > 0 && swap.progress < 1
          ? ([] as [number, number, number, number][])
          : undefined
      for (let j = 0; j < choices; j++) {
        const x = left + (j % cols) * (bw + gap),
          yy = bottom + Math.floor(j / cols) * (bh + gap)
        const xx = x + bw / 2,
          ym = yy + bh / 2
        const k = card ? cardFace(d, b, j, t) : j
        const picked = b.selected === j && [0, 1, 3, 5].includes(m)
        const cleared = card && !!(b.cleared & (1 << j))
        const preview = card && b.pair === -1 && t >= b.picture && t < b.next
        const back = card && k < 0
        const marked = swap && (j === swap.from || j === swap.to)
        const fill = cleared ? '#194f4d' : picked ? '#315a5d' : back ? '#2c5773' : navy
        box(x, yy + 3, bw, bh - 2, 12, '#0004')
        box(
          x,
          yy,
          bw,
          bh - 3,
          12,
          marked ? gold : picked ? mint : back ? '#77b8d5' : cleared ? '#63d9b5' : '#ffffff65',
        )
        box(x + 2, yy + 2, bw - 4, bh - 7, 11, fill)
        if (!done && enabled && !cleared) buttons.push({ i: j, x, y: yy, w: bw, h: bh })
        const rr = Math.min(42, bh * 0.317, bw * 0.33)
        if (back) {
          label('?', xx, ym - 2, rr * 1.32, gold)
          for (const side of [-1, 1]) disk(xx + side * bw * 0.303, ym, 2.5, '#f7eacb7a')
        } else {
          if (marked && swap && moving) {
            const target = j === swap.from ? swap.to : swap.from
            const u = swap.progress < 0.5 ? swap.progress : 1 - swap.progress
            const other = swap.progress < 0.5 ? j === swap.from : j !== swap.from
            const dy = (Math.floor(target / cols) - Math.floor(j / cols)) * (bh + gap) * u
            moving.push([
              xx + ((target % cols) - (j % cols)) * (bw + gap) * u,
              ym + dy + (other ? 1 : -1) * Math.sin(u * Math.PI) * rr * 0.84,
              rr,
              k,
            ])
          } else medal(xx, ym - (card ? 0 : bh * 0.135), rr, k, m)
          if (!card)
            label(
              signs[m][k],
              xx,
              yy + bh * 0.765,
              Math.max(13, Math.min(20, bh * 0.225)),
              cream,
              bw * 0.86,
              true,
            )
        }
        if (!f.touch) {
          box(x + 5, yy + 5, 19, 19, 5, '#091820cd')
          label(String((j + 1) % 10), x + 14, yy + 15, 13)
        }
        if (!enabled && !preview) box(x, yy, bw, bh - 2, 12, '#0d203775')
      }
      // A symbol crossing a later cell must stay on top of its background.
      if (moving)
        for (const [x, y, r, k] of moving) {
          disk(x, y, r * 1.1, navy)
          medal(x, y, r, k, m)
        }
    },
  }
}
