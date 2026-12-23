import {keys as gameKeys} from '../bindings'
import { batch, counterHelp, orders, pastry, type CounterState } from '../../shared/festival/counter'
import { intox } from '../../shared/buzz'
import { brush } from './break'
import { CounterScene } from './counter-scene'
import type { GameView, ViewFrame } from './view'

const blue = '#102839f3',
  gold = '#ffcf48',
  cream = '#fff3d6',
  aqua = '#58e9c4',
  coral = '#ff9178'
export default function counter(k: number): GameView<CounterState> {
  const mode = (k - 1) / 2,
    how = counterHelp[mode]
  let scene: CounterScene | undefined,
    selected = -1,
    last = -1,
    held = false,
    contact = -1
  let buttons: { index: number; x: number; y: number; w: number; h: number }[] = []
  const use = (f: ViewFrame<CounterState>, index: number, down: boolean) => {
    const a = f.event.data.crew[f.me]
    if (!a || a.n >= orders || (down && f.time < a.next)) return
    if (mode === 0) {
      if (held === down && !(!down && a.pour)) return
      held = down
      f.send(down ? 'pour' : 'stop')
      if (down) f.sound('tap')
    } else if (down && index >= 0) {
      selected = index
      f.send(mode === 3 ? String(index) : 'take')
      f.sound('tap')
    }
  }
  return {
    how: [how[0], how[1]],
    pointer(f, p) {
      if (p.type === 'up' || p.type === 'cancel') {
        if (p.id === contact) {
          contact = -1
          use(f, -1, false)
        }
        return
      }
      if (p.type !== 'down' || (mode === 0 && contact >= 0)) return
      const hit = buttons.find((b) => p.x >= b.x && p.y >= b.y && p.x <= b.x + b.w && p.y <= b.y + b.h)
      if (hit || mode !== 3) {
        contact = p.id
        use(f, hit?.index ?? 0, true)
      }
    },
    key(f, code, down) {
      if (mode === 3) {
        const m = code.match(/^(?:Digit|Numpad)([1-3])$/)
        if (m) use(f, Number(m[1]) - 1, down)
      } else if (code === 'Space' || code === 'KeyE') use(f, 0, down)
    },
    draw(f) {
      const { ctx: c, time, w, h, me } = f,
        d = f.event.data,
        i = me < 0 ? 0 : me,
        a = d.crew[i]
      const { box, disk, label } = brush(c),
        small = h < 390
      const value = batch(d, i, Math.max(0, time), intox(f.s.world!.people[i]), f.event.edges?.[i] ?? 0)
      const finished = a.n >= orders,
        wait = a.next > time && time >= 0,
        feedback = wait && a.part === 0
      if (a.last > last) {
        last = a.last
        if (time > 0) f.sound(a.result > 0 ? 'good' : 'bad')
        held = false
      }
      const milk = mode === 0 && a.part > 0,
        salt = mode === 1 && a.part > 0
      const sceneLevel = feedback ? a.finalLevel : salt ? 0.74 : value.level
      scene ??= new CounterScene(k)
      scene.draw(f, feedback ? a.n - 1 : a.n, sceneLevel, wait ? selected : -1)
      const width = Math.min(516, w - 20),
        left = (w - width) / 2,
        top = small ? 5 : 12,
        head = small ? 49 : 72,
        bar = small ? 9 : 13,
        margin = small ? 8 : 16
      const title =
        mode === 0
          ? milk
            ? 'Top up with milk'
            : value.parts > 1
              ? 'Pour espresso'
              : 'Pour coffee'
          : mode === 1
            ? salt
              ? 'Season the fries'
              : 'Lift at golden brown'
            : mode === 2
              ? 'Land scoop ' + (a.part + 1) + ' of ' + value.parts
              : 'Box the ' + pastry[value.recipe].toLowerCase()
      const number = Math.min(orders, a.n + (feedback ? 0 : 1))
      const txt = feedback
        ? a.result === 2
          ? 'Spot on!'
          : a.result
            ? 'Served!'
            : a.issue
        : finished
          ? 'Shift complete'
          : title
      const score = Math.round((100 * a.hits) / orders),
        missed = a.n - a.hits
      const sub = feedback
        ? missed
          ? score +
            ' rating · ' +
            (score < 60 ? Math.max(0, Math.ceil(orders * 0.6) - a.hits) + ' more to clear' : 'Clear secured')
          : 'Flawless so far'
        : finished
          ? score + ' rating'
          : mode === 3
            ? d.boxes[a.n].map((id, j) => (j < a.part ? '✓' : pastry[id])).join('   ›   ')
            : mode === 0 && value.parts > 1
              ? 'Espresso   +   Milk'
              : mode === 1 && value.parts > 1
                ? 'Lift   +   Season'
                : mode === 2
                  ? 'Drop above the cone'
                  : mode === 1
                    ? 'Lift in the mint band'
                    : 'Release in the mint band'
      box(left, top, width, head, 12, blue)
      const x1 = left + width * 0.132,
        x2 = w / 2 + width * 0.12
      const y1 = top + head * 0.34,
        y2 = top + head * 0.718
      label(a.hits + ' / ' + orders, x1, y1, small ? 18 : 25, aqua, width * 0.22)
      label('SERVED', x1, y2, small ? 11 : 14, cream, width * 0.23)
      label(txt, x2, y1, small ? 18 : 25, feedback && !a.result ? coral : cream, width * 0.685)
      label(sub, x2, y2, small ? 13 : 17, gold, width * 0.69, true)
      const remaining = Math.min(1, Math.max(0, (a.until - time) / 6200))
      if (!feedback && !finished) {
        box(left + 11, top + head - 5, width - 22, 3, 2, '#466173')
        box(left + 11, top + head - 5, (width - 22) * remaining, 3, 2, remaining < 0.28 ? coral : aqua)
      }
      buttons = []
      const bh = Math.min(74, Math.max(46, h * 0.117)),
        y = h - bh - margin
      const choices = mode === 3 ? 3 : 1,
        bw = (width - (choices - 1) * 8) / choices
      const x = left + 15,
        start = y - (small ? 46 : 66),
        length = width - 30
      box(left, start, width, y - start - 5, 12, blue)
      const yy = start + (small ? 27 : 40),
        mark = value.aim
      const labelY = start + (small ? 10 : 14)
      if (finished || feedback || !value.timed) {
        const note = finished
          ? 'All orders in'
          : feedback
            ? a.n < orders
              ? 'Next order  ' + (number + 1) + ' / ' + orders
              : 'Closing time'
            : 'Choose the matching pastry'
        label(note, w / 2, (start + y - 4) * 0.5, small ? 17 : 21, cream, width - 24)
      } else {
        const hint = mode === 0 ? 'Release in mint' : mode === 3 ? 'Match in mint' : 'Tap in mint'
        label(
          'ORDER ' + number + ' / ' + orders,
          left + width * 0.154,
          labelY,
          small ? 13 : 16,
          aqua,
          width * 0.25,
        )
        label(hint, w / 2, labelY, small ? 14 : 17, cream, width * 0.42)
        label(
          (Math.max(0, a.until - time) / 1000).toFixed(1) + 's',
          left + width * 0.889,
          labelY,
          small ? 13 : 16,
          remaining < 0.28 ? coral : gold,
          width * 0.18,
        )
        box(x, yy - bar / 2, length, bar, bar / 2, '#536878')
        if (mode === 1 && !salt) {
          const g = c.createLinearGradient(x, 0, x + length, 0)
          g.addColorStop(0, '#fff7d7')
          g.addColorStop(0.69, '#f3a522')
          g.addColorStop(1, '#924132')
          c.fillStyle = g
          c.fillRect(x, yy - bar / 2, length, bar)
        }
        const lo = Math.max(0, mark - value.tolerance),
          hi = Math.min(1, mark + value.tolerance)
        box(x + lo * length, yy - bar * 0.78, length * (hi - lo), bar * 1.56, 4, aqua)
        box(
          x + (mark - value.tolerance * 0.52) * length,
          yy - bar * 0.5,
          length * value.tolerance * 1.04,
          bar,
          3,
          '#16665c',
        )
        const pointer = x + Math.min(1, value.level) * length
        disk(pointer, yy, bar * 0.94, '#15273a')
        disk(pointer, yy, bar * 0.66, cream)
      }
      for (let j = 0; j < choices; j++) {
        const x = left + (bw + 8) * j
        const title =
          mode === 3
            ? pastry[j]
            : mode === 0
              ? held || a.pour
                ? 'Release to stop'
                : milk
                  ? 'Hold for milk'
                  : 'Hold to pour'
              : mode === 1
                ? salt
                  ? 'Season'
                  : 'Lift basket'
                : 'Drop scoop'
        const key = f.touch ? '' : choices > 1 ? j + 1 + '  ' : gameKeys.prompt('SPACE   ')
        const color = wait || finished ? '#bcb8ab' : held ? aqua : gold
        box(x, y + 4, bw, bh - 2, 12, '#644426')
        box(x, y, bw, bh - 3, 12, color)
        label(key + title, x + bw * 0.5, y + bh * 0.48, small ? 17 : 22, '#172838', bw - 14, true)
        if (!wait && !finished) buttons.push({ index: j, x, y, w: bw, h: bh })
      }
    },
    dispose() {
      scene?.dispose()
    },
  }
}
