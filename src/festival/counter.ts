import { batch, counterHelp, orders, pastry, type CounterState } from '../../shared/festival/counter'
import { intox } from '../../shared/buzz'
import { brush } from './break'
import { CounterScene } from './counter-scene'
import type { GameView, ViewFrame } from './view'

const blue = '#102839ee',
  gold = '#ffcf48',
  cream = '#fff3d6',
  aqua = '#58e9c4'
export default function counter(k: number): GameView<CounterState> {
  const mode = (k - 1) / 2,
    how = counterHelp[mode]
  let scene: CounterScene | undefined,
    selected = -1,
    last = -1,
    held = false
  let buttons: { index: number; x: number; y: number; w: number; h: number }[] = []
  const use = (f: ViewFrame<CounterState>, index: number, down: boolean) => {
    if (mode === 0) {
      if (held === down) return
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
        use(f, -1, false)
        return
      }
      if (p.type !== 'down') return
      const hit = buttons.find((b) => p.x >= b.x && p.y >= b.y && p.x <= b.x + b.w && p.y <= b.y + b.h)
      if (hit || mode !== 3) use(f, hit?.index ?? 0, true)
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
      const value = batch(d, i, Math.max(0, time), intox(f.s.world!.people[i]))
      const mission =
        a.n >= orders
          ? 'Complete'
          : mode === 3
            ? 'Box the ' + pastry[value.recipe].toLowerCase()
            : ['Release in the stripe', 'Lift at golden brown', 'Land the scoop'][mode]
      const feedback = time > 0 && a.next > time
      if (a.last > last) {
        last = a.last
        if (time > 0) f.sound(a.result > 0 ? 'good' : 'bad')
      }
      scene ??= new CounterScene(k)
      scene.draw(f, a.n, value.level, feedback ? selected : -1)
      const width = Math.min(486, w - 22),
        left = w / 2 - width / 2,
        top = small ? 6 : 13
      const head = small ? 44 : 67,
        bar = small ? 9 : 13,
        margin = small ? 8 : 16
      box(left, top, width, head, 12, blue)
      label(
        a.hits + ' / ' + orders,
        left + width * 0.13,
        top + head * 0.5,
        small ? 20 : 27,
        aqua,
        width * 0.23,
      )
      const txt = feedback ? (a.result === 2 ? 'Perfect!' : a.result ? 'Served!' : 'Missed') : mission
      label(
        txt,
        w / 2 + width * 0.11,
        top + head * 0.5,
        small ? 18 : 25,
        feedback && !a.result ? '#ff9178' : cream,
        width * 0.69,
      )
      buttons = []
      const bh = Math.min(79, Math.max(48, h * 0.12)),
        y = h - bh - margin
      const choices = mode === 3 ? 3 : 1,
        bw = (width - (choices - 1) * 8) / choices
      if (mode !== 3) {
        const x = left + 15,
          top = y - (small ? 34 : 51),
          length = width - 30
        box(left, top - 2, width, small ? 31 : 43, 12, blue)
        const yy = top + (small ? 13 : 19),
          mark = mode === 0 ? value.mark - 0.042 : value.mark
        box(x, yy - bar / 2, length, bar, bar / 2, '#536878')
        if (mode === 1) {
          const g = c.createLinearGradient(x, 0, x + length, 0)
          g.addColorStop(0, '#fff7d7')
          g.addColorStop(0.69, '#f3a522')
          g.addColorStop(1, '#924132')
          c.fillStyle = g
          c.fillRect(x, yy - bar / 2, length, bar)
        }
        const range = Math.min(value.tolerance, mark, 1 - mark)
        box(x + (mark - range) * length, yy - bar * 0.82, length * 2 * range, bar * 1.64, 4, aqua)
        const pointer = x + value.level * length
        disk(pointer, yy, bar * 0.96, '#15273a')
        disk(pointer, yy, bar * 0.66, cream)
      }
      for (let j = 0; j < choices; j++) {
        const x = left + (bw + 8) * j
        const title =
          mode === 3
            ? pastry[j]
            : mode === 0
              ? held
                ? 'Release to stop'
                : 'Hold to pour'
              : mode === 1
                ? 'Lift basket'
                : 'Drop scoop'
        const key = f.touch ? '' : choices > 1 ? j + 1 + '  ' : 'SPACE   '
        const color = a.next > time || a.n >= orders ? '#bcb8ab' : held ? aqua : gold
        box(x, y + 4, bw, bh - 2, 12, '#644426')
        box(x, y, bw, bh - 3, 12, color)
        label(key + title, x + bw * 0.5, y + bh * 0.48, small ? 17 : 23, '#172838', bw - 16, true)
        if (!feedback && a.n < orders) buttons.push({ index: j, x, y, w: bw, h: bh })
      }
    },
    dispose() {
      scene?.dispose()
    },
  }
}
