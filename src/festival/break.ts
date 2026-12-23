import {
  countFor,
  instructions,
  nextBeat,
  signs,
  spaTarget,
  spaBand,
  spaGoal,
  spaHeld,
  bands,
  table,
  ticket,
  breakScore,
  slide,
  pose,
  voiceWindow,
  type BreakState,
} from '../../shared/festival/break'
import { bonusText } from '../../shared/activity-perks'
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

export default function create(): GameView<BreakState> {
  let scene: CounterScene | undefined,
    buttons: Button[] = [],
    blink = 0,
    pressed = -1,
    choice = -1
  const press = (f: ViewFrame<BreakState>, k: number) => {
    if (k < 0 || !buttons.some((b) => b.i === k)) return
    f.send(String(k))
    if (f.event.data.mode === 4) pluck(k)
    else f.sound('tap')
    choice = k
    pressed = f.time
  }
  return {
    how: ['', ''],
    dispose() {
      scene?.dispose()
    },
    remaining(f) {
      const m = f.event.data.mode
      if (m === 3) return f.event.duration - Math.max(0, f.time)
      const n = countFor(m) - 1
      const end = m === 2 ? bands(n).deadline : nextBeat(m, n) + (m === 4 ? 250 : 0)
      return end - Math.max(0, f.time)
    },
    key(f, code, down) {
      if (!down) return
      if (code === 'Space' && f.event.data.mode === 0 && f.event.data.crew[f.me]?.selected >= 0) {
        press(f, 0)
        return
      }
      const k = code.match(/^(?:Digit|Numpad)([0-9])$/)
      if (k) press(f, (Number(k[1]) + 9) % 10)
    },
    pointer(f, p) {
      if (p.type !== 'down') return
      const hit = buttons.find((b) => p.x >= b.x && p.y >= b.y && p.x <= b.x + b.w && p.y <= b.y + b.h)
      if (hit) press(f, hit.i)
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
          ? Math.max(
              0,
              f.s.players.findIndex((p) => !p.caught && !p.passed),
            )
          : f.me
      const b = d.crew[i],
        count = countFor(m),
        n = b.step,
        done = n >= count
      const sym = d.pattern[n] ?? 0,
        beat = nextBeat(m, n),
        flash = t > 0 && Math.abs(b.blink) > t
      const buzz = intox(f.s.world!.people[i]),
        edge = f.event.edges?.[i] ?? 0
      if (blink !== b.blink) {
        if (t > 0 && (m !== 4 || b.blink < 0)) f.sound(b.blink > 0 ? 'good' : 'bad')
        blink = b.blink
      }
      scene ??= new CounterScene(m + 16)
      scene.draw(f, n, b.level, t - pressed < 344 ? choice : -1)
      const pad = Math.max(7, Math.min(22, w * 0.023)),
        mid = w / 2,
        width = Math.min(660, w - 2 * pad),
        left = mid - width / 2
      const head = short ? 34 : Math.min(59, h * 0.111)
      box(left, 6, width, head, 12, '#0c2134f5')
      const cleared = breakScore(d, i),
        perfect = b.misses === 0,
        score = b.hits + ' / ' + count
      const prize = bonusText(m + 16, f.s.players[i]?.safetyPass)
      const taken = f.s.world?.city?.scores?.[m + 16]?.[i]
      const status = taken?.perfect
        ? 'Best ' + taken.best
        : perfect
          ? 'Gold · ' + prize
          : cleared >= 60
            ? 'Cleared'
            : taken?.awarded
              ? 'Beat ' + taken.best
              : '60 to clear'
      const size = short ? 15 : small ? 16 : 20
      label(score, left + width * 0.115, head / 2 + 6, size + 1, mint, width * 0.2)
      label(cleared + ' rating', left + width * 0.348, head / 2 + 6, size, cream, width * 0.232)
      label(status, left + width * 0.733, head / 2 + 6, size, gold, width * 0.472)
      const offset = head + 12,
        foot = card ? Math.min(h * (short ? 0.47 : 0.515), 305) : Math.min(short ? 62 : 100, h * 0.207),
        bottom = h - pad - foot,
        barHeight = short ? 30 : 44,
        by = bottom - barHeight - 7,
        maxWidth = Math.min(580, width),
        panel = mid - maxWidth / 2
      const H = Math.max(38, Math.min(card ? 58 : short ? 109 : 174, (by - offset) * (short ? 0.935 : 0.59)))
      const y = offset + H / 2,
        r = Math.max(17, Math.min(48, H * 0.253, width * 0.105))
      box(panel, offset, maxWidth, H, 13, '#102539e8')
      const pack = table(n),
        sequence = bands(n),
        pos = ticket(m, n, t)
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
        f.face(i, mid - r * 1.68, y, r * 0.65)
        label(
          done ? (perfect ? 'Flawless!' : 'All done') : 'Next round in ' + tickText(pos.start),
          mid + r * 0.67,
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
          (loading ? 'Load ' + signs[0][sym] : 'Tap at the ring') + '   ·   ' + tickText(pos.end),
          mid,
          offset + H * 0.16,
          short ? 15 : 20,
          cream,
          width * 0.92,
        )
        for (let j = 0; j < 3; j++) {
          const x = mid + (j - 1) * span
          const chosen = j === bar.guest
          disk(x, cy, r * 0.8, chosen ? gold : '#fffa')
          f.face((i + 1 + ((n + j) % 5)) % 6, x, cy, r * 0.66)
        }
        const trayY = offset + H * 0.8
        box(mid - span * 1.4, trayY - 2, span * 2.8, 4, 2, '#acbdd1')
        const zone = (bar.tolerance / 0.206) * span
        box(mid + (bar.guest - 1) * span - zone, trayY - 6, zone * 2, 12, 5, mint)
        if (!loading) {
          const xx = mid + span * Math.max(-1.42, Math.min(1.42, bar.position - 1))
          disk(xx, trayY, r * 0.55, navy)
          medal(xx, trayY, r * 0.57, sym, 0)
        }
        timer(1 - pos.fraction)
        callout = loading
          ? 'Choose ' + signs[0][sym]
          : bar.ready
            ? 'SLIDE!'
            : 'Slide at ' + ['left', 'middle', 'right'][bar.guest] + ' guest'
      } else if (m === 1) {
        const target = spaTarget(sym, t),
          band = spaBand(n, buzz, edge)
        const length = maxWidth * 0.82,
          x = mid - length / 2
        const gauge = c.createLinearGradient(x, 0, x + length, 0)
        gauge.addColorStop(0, '#75cbfc')
        gauge.addColorStop(1, '#ff6d58')
        const pct = spaHeld(b.inside),
          need = spaGoal(n)
        label('BELL ' + (n + 1) + '   ·   ' + tickText(beat), mid, offset + H * 0.16, short ? 14 : 20)
        const yy = offset + H * 0.4
        c.fillStyle = gauge
        c.fillRect(x, yy - 5, length, 10)
        box(x + (target - band) * length, yy - 9, length * band * 2, 18, 5, mint)
        disk(x + b.level * length, yy, 10, navy)
        disk(x + b.level * length, yy, 6.5, cream)
        label(
          'Held ' + Math.floor(pct * 100) + '%   /   Need ' + Math.round(100 * need) + '%',
          mid,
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
              ? 'In range · hold steady'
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
          'BOX ' + (group + 1) + ' / 5    ·    ' + tickText(pending ? open : shown ? hide : deadline),
          mid,
          offset + H * 0.18,
          short ? 14 : 20,
          cream,
        )
        if (!pending) {
          for (let j = start; j < end; j++) {
            const x = mid + (j - (start + end - 1) * 0.5) * dx,
              yy = offset + H * 0.57
            const at = j === n && !shown
            box(x - rr, yy - rr, rr * 2, rr * 2, 9, at ? '#eac34c75' : '#ffffff1f')
            if (shown || j < n) medal(x, yy, rr * 0.94, d.pattern[j], 2)
            else label(at ? '?' : '·', x, yy, rr * 1.2)
          }
          timer(shown ? (hide - t) / (hide - open) : (deadline - t) / (deadline - hide))
        } else label('Next box', mid, y + H * 0.05, short ? 19 : 24, gold)
        enabled = !shown
        callout = pending
          ? 'Get ready'
          : shown
            ? 'Remember the colours'
            : 'Pack band ' + (n - start + 1) + ' of ' + (end - start)
      } else if (card) {
        const preview = t < b.next && b.pair === -1,
          pending = t < b.picture
        label(
          'TABLE ' + (pack.group + 1) + ' / 4    ·    ' + (pack.end - n) + ' pairs left',
          mid,
          y,
          short ? 15 : 22,
          cream,
          width * 0.92,
        )
        enabled = t >= b.next
        if (preview) timer((b.next - t) / pack.study)
        callout = pending
          ? 'Shuffling…'
          : preview
            ? 'Remember the pairs   ' + tickText(b.next)
            : b.selected === -1
              ? 'Pick a card'
              : 'Find its match'
      } else if (m === 4) {
        const x = mid - maxWidth * 0.286,
          len = maxWidth * 0.663,
          span = 2110
        const window = voiceWindow(n, buzz, edge),
          on = Math.abs(t - beat) <= window
        label('VERSE ' + (Math.floor(n / 8) + 1) + ' / 4', mid, offset + H * 0.155, short ? 13 : 18, gold)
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
          const off = (nextBeat(4, j) - t) / span
          if (off > 1 || off < -0.2) continue
          const hit = x + off * len
          disk(hit, yy, r * 0.545, '#101d2e')
          medal(hit, yy, r * 0.594, d.pattern[j], 4)
        }
        callout = on ? 'Sing ' + signs[m][sym] + '!' : signs[m][sym] + ' on the ring'
      } else {
        const cue = pose(d, n, t)
        for (const dir of [-1, 1]) {
          const xx = mid + dir * maxWidth * 0.29,
            k = dir < 0 ? cue.shown : b.selected
          const yy = offset + H * 0.47
          if (k >= 0) medal(xx, yy + r * 0.33, r * 1.08, k, 5)
          f.face(dir < 0 ? (i === 5 ? 0 : 5) : i, xx, yy - r * 0.31, r * 0.52)
          label(dir < 0 ? (i === 5 ? 'BRANDON' : 'VINCE') : 'YOU', xx, offset + H * 0.823, short ? 11 : 15)
        }
        label('FLASH', mid, y - r * 0.51, short ? 12 : 16)
        label(tickText(cue.end), mid, y + r * 0.28, short ? 17 : 24, cue.fraction > 0.82 ? inks[2] : gold)
        timer(1 - cue.fraction)
        enabled = cue.shown >= 0
        callout =
          cue.shown < 0
            ? i === 5
              ? 'Watch Brandon'
              : 'Watch Vince'
            : b.selected === cue.shown
              ? 'Hold the pose'
              : (cue.changes && cue.fraction >= cue.switchAt ? 'Switch to ' : 'Copy ') + signs[m][cue.shown]
      }
      box(panel, by, maxWidth, barHeight, 10, '#0d2338f5')
      const msg = flash
        ? (b.blink > 0 ? 'Great!' : b.reason) + ((m === 2 || m === 4) && !done ? ' · ' + callout : '')
        : callout
      label(
        msg,
        mid,
        by + barHeight / 2,
        short ? 16 : Math.min(23, Math.max(18, w * 0.053)),
        flash ? (b.blink > 0 ? mint : inks[2]) : cream,
        maxWidth - 14,
      )
      buttons = []
      const choices = card ? pack.size : 3,
        cols = card ? choices / 2 : 3,
        gap = short ? 6 : 8
      const bw = (width - (cols - 1) * gap) / cols,
        bh = card ? (foot - gap) * 0.5 : foot
      for (let j = 0; j < choices; j++) {
        const x = left + (j % cols) * (bw + gap),
          yy = bottom + Math.floor(j / cols) * (bh + gap)
        const xx = x + bw / 2,
          ym = yy + bh / 2
        const k = card ? d.cards[pack.group][j] : j
        const picked = b.selected === j && [0, 1, 3, 5].includes(m)
        const cleared = card && !!(b.cleared & (1 << j))
        const preview = card && b.pair === -1 && t >= b.picture && t < b.next
        const back = card && !preview && !cleared && !picked && b.pair !== j
        const loaded = m === 0 && b.selected !== -1
        const fill = cleared ? '#194f4d' : picked ? '#315a5d' : back ? '#2c5773' : navy
        box(x, yy + 3, bw, bh - 2, 12, '#0004')
        box(
          x,
          yy,
          bw,
          bh - 3,
          12,
          picked ? mint : back ? '#77b8d5' : cleared ? '#63d9b5' : loaded ? gold : '#ffffff65',
        )
        box(x + 2, yy + 2, bw - 4, bh - 7, 11, fill)
        if (!done && enabled && !cleared) buttons.push({ i: j, x, y: yy, w: bw, h: bh })
        const rr = Math.min(42, bh * 0.317, bw * 0.33)
        if (back) {
          label('?', xx, ym - 2, rr * 1.32, gold)
          for (const side of [-1, 1]) disk(xx + side * bw * 0.303, ym, 2.5, '#f7eacb7a')
        } else {
          medal(xx, ym - (card ? 0 : bh * 0.135), rr, loaded ? b.selected : k, m)
          if (!card)
            label(
              loaded ? 'Slide!' : signs[m][k],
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
    },
  }
}
