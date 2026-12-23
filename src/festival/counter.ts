import { keys as gameKeys } from '../bindings'
import {
  batch,
  counterHelp,
  orders,
  orderStep,
  partsFor,
  pastry,
  seasoning,
  stir,
  ticketTime,
  type CounterState,
} from '../../shared/festival/counter'
import { intox } from '../../shared/buzz'
import { brush, refreshHeader } from './break'
import { CounterScene } from './counter-scene'
import type { GameView, ViewFrame } from './view'

type Frame = ViewFrame<CounterState>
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
    started = false
  let held: string | number | undefined
  let putDown = false
  let drag: { id: number; x: number; y: number; direction?: number } | undefined
  let buttons: { index: number; x: number; y: number; w: number; h: number }[] = []
  const phase = (f: Frame) => {
    const a = f.event.data.crew[f.me]
    return orderStep(mode, a.part, partsFor(mode, a.n))
  }
  function release(f: Frame, cancel: boolean) {
    if (held !== undefined) {
      f.send(cancel ? 'cancel' : 'stop')
      putDown = cancel
    }
    held = undefined
  }
  function use(f: Frame, index: number, source: number | string) {
    const a = f.event.data.crew[f.me]
    if (!a || a.n >= orders || f.time < a.next || f.time >= a.until || held !== undefined) return
    const kind = phase(f)
    if (kind === 'pour') {
      held = source
      f.send('pour')
    } else {
      selected = index
      f.send(kind === 'pack' || kind === 'season' || kind === 'stir' ? String(index) : 'take')
    }
    f.sound('tap')
  }
  return {
    how: [how[0], how[1]],
    cancelInputs(f) {
      drag = undefined
      release(f, true)
    },
    pointer(f, p) {
      if (p.type === 'down') {
        if (drag || held !== undefined) return
        const hit = buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h)
        const kind = phase(f)
        if (hit || kind === 'pour' || kind === 'lift' || kind === 'scoop') use(f, hit?.index ?? 0, p.id)
        else if (kind === 'stir' || kind === 'toss') drag = { id: p.id, x: p.x, y: p.y }
      } else if (p.type === 'move' && drag?.id === p.id) {
        const dx = p.x - drag.x,
          dy = drag.y - p.y,
          dir = dx > 0 ? 1 : 0
        if (
          phase(f) === 'stir' &&
          Math.abs(dx) > 38 &&
          Math.abs(dx) > Math.abs(dy) &&
          dir !== drag.direction
        ) {
          if (f.time < f.event.data.crew[f.me].next) return
          use(f, dir, p.id)
          drag = { id: p.id, x: p.x, y: p.y, direction: dir }
        } else if (phase(f) === 'toss' && dy > 34 && dy > Math.abs(dx)) {
          use(f, 0, p.id)
          drag = undefined
        }
      } else if (p.type === 'up' || p.type === 'cancel') {
        if (held === p.id) release(f, p.type === 'cancel')
        if (drag?.id === p.id) drag = undefined
      }
    },
    key(f, code, down) {
      if (!down) {
        if (held === code) release(f, false)
        return
      }
      const kind = phase(f)
      if (kind === 'stir' || kind === 'pack' || kind === 'season') {
        const number = code.match(/^(?:Digit|Numpad)([1-3])$/)
        if (number) use(f, Number(number[1]) - 1, code)
        else if (kind === 'stir') {
          if (code === 'KeyA' || code === 'ArrowLeft') use(f, 0, code)
          if (code === 'KeyD' || code === 'ArrowRight') use(f, 1, code)
        }
      } else if (code === 'Space' || code === 'KeyE') use(f, 0, code)
    },
    draw(f) {
      const { ctx: c, time, w, h } = f,
        d = f.event.data,
        i = f.me < 0 ? (f.follow ?? 0) : f.me,
        a = d.crew[i]
      const { box, disk, label } = brush(c),
        small = h < 395,
        now = Math.max(0, time)
      const value = batch(d, i, now, intox(f.s.world!.people[i]), f.event.edges?.[i] ?? 0)
      const { kind, recipe, level, aim, tolerance, parts } = value
      const finished = a.n >= orders,
        wait = now < a.next,
        feedback = wait && a.part === 0 && a.n > 0
      if ((!started || putDown) && !f.interrupted) {
        // Paused local rooms ignore all input. Reissue the idempotent
        // cancellation on resume or after a raid rebuilds this canvas.
        if ((putDown || a.pour) && held === undefined && f.me >= 0) f.send('cancel')
        started = true
        putDown = false
      }
      if (a.last > last) {
        last = a.last
        if (time > 0 && time - last < 500) f.sound(a.result > 0 ? 'good' : 'bad')
        held = drag = undefined
      }
      const width = Math.min(516, w - 20),
        left = (w - width) / 2,
        mid = w / 2
      const score = Math.round((100 * a.hits) / orders),
        missed = a.n - a.hits
      const top = refreshHeader(f, k, i, left, width, a.hits, orders, missed, score)
      const head = small ? 39 : Math.min(66, Math.max(53, h * 0.095))
      const n = Math.min(orders, a.n + (feedback ? 0 : 1))
      const number = 'Order ' + n + ' / ' + orders
      const desc =
        kind === 'pour'
          ? a.part
            ? 'Add milk'
            : parts > 1
              ? 'Pour espresso'
              : 'Pour coffee'
          : kind === 'stir'
            ? 'Swirl ' + stir[recipe].toLowerCase() + '  ' + (a.part - 1) + ' / ' + (parts - 2)
            : kind === 'lift'
              ? 'Lift at golden brown'
              : kind === 'season'
                ? 'Add ' + seasoning[recipe].toLowerCase() + (parts > 3 ? '  ' + a.part + ' / 2' : '')
                : kind === 'toss'
                  ? 'Toss to coat'
                  : kind === 'scoop'
                    ? 'Scoop ' + (a.part + 1) + ' / ' + parts
                    : 'Box the ' + pastry[recipe].toLowerCase()
      const title = feedback
        ? a.result === 2
          ? 'Spot on!'
          : a.result
            ? 'Served!'
            : a.issue
        : finished
          ? 'Shift complete'
          : desc
      const note =
        feedback || finished
          ? a.hits === orders
            ? 'Flawless!'
            : score >= 60
              ? 'Cleared · ' + a.perfect + ' precise'
              : a.n - a.hits > 3
                ? 'Need 6 served for a clear'
                : 6 - a.hits + ' more to clear'
          : kind === 'pack'
            ? (value.reverse ? '←  ' : '→  ') +
              d.boxes[a.n]
                .map((id, j) => ((value.reverse ? j > value.slot : j < value.slot) ? '✓' : pastry[id]))
                .join('   ')
            : kind === 'stir'
              ? 'Swipe or tap ' + stir[recipe].toLowerCase()
              : kind === 'toss'
                ? 'Swipe up or tap Toss'
                : kind === 'season'
                  ? 'Choose the shaker'
                  : kind === 'scoop'
                    ? a.n >= 3
                      ? 'Follow the swaying stack'
                      : 'Aim above the cone'
                    : kind === 'lift'
                      ? parts > 1
                        ? 'Lift, then season'
                        : 'Watch the fries change colour'
                      : parts > 2
                        ? 'Espresso  +  milk  +  swirl'
                        : parts > 1
                          ? 'Espresso  +  milk'
                          : 'Leave room for the last drip'
      box(left, top, width, head, 11, blue)
      label(number, left + width * 0.149, top + head * 0.31, small ? 14 : 17, aqua, width * 0.25)
      label(
        title,
        mid,
        top + head * 0.31,
        small ? 18 : 24,
        feedback && !a.result ? coral : cream,
        width * 0.454,
      )
      const seconds = Math.max(0, (value.deadline - now) / 1000)
      const remaining = Math.min(1, (a.until - now) / ticketTime)
      const clock = feedback || finished ? a.hits + ' served' : seconds.toFixed(1) + 's'
      label(
        clock,
        left + width * 0.868,
        top + head * 0.31,
        small ? 14 : 18,
        seconds < 0.36 ? coral : cream,
        width * 0.22,
      )
      label(note, mid, top + head * 0.72, small ? 13 : 16, gold, width * 0.92, true)
      if (!feedback && !finished) {
        box(left + 12, top + head - 4, width - 24, 3, 2, '#48616e')
        box(left + 12, top + head - 4, (width - 24) * remaining, 3, 2, remaining < 0.25 ? coral : aqua)
      }
      const bh = Math.min(74, Math.max(46, h * 0.117)),
        y = h - bh - (small ? 7 : 14)
      const start = y - (small ? 42 : 62),
        length = width - 34,
        x = left + 17,
        yy = start + (small ? 26 : 37)
      scene ??= new CounterScene(k)
      scene.draw(
        f,
        feedback || finished ? a.n - 1 : a.n,
        feedback || finished ? a.finalLevel : level,
        wait ? selected : -1,
        { left: 0, top: top + head, bottom: start, width: w },
      )
      box(left, start, width, y - start - 5, 11, blue)
      const aligned = Math.abs(level - aim) <= tolerance
      if (finished || feedback || !value.timed || wait) {
        const caption = finished
          ? a.hits === orders
            ? 'All nine served!'
            : 'Orders in · ' + score + ' rating'
          : feedback
            ? 'Next order in ' + Math.max(0, (a.next - now) / 1000).toFixed(1) + 's'
            : wait
              ? kind === 'pour'
                ? 'Switching to milk…'
                : kind === 'scoop'
                  ? 'Stacking…'
                  : kind === 'toss'
                    ? 'Basket ready…'
                    : 'Next step…'
              : kind === 'season'
                ? 'Season with ' + seasoning[recipe]
                : kind === 'stir'
                  ? recipe
                    ? '→  Swirl right'
                    : '←  Swirl left'
                  : kind === 'toss'
                    ? '↑  Toss the basket'
                    : 'Pick the matching pastry'
        label(caption, mid, (start + y - 5) / 2, small ? 17 : 21, cream, width - 24)
      } else if (kind === 'scoop') {
        // The ghost scoop travels over the actual top of the pile. The
        // lower semicircle is the full catch width, not a second timer.
        const r = small ? 6 : 10,
          cx = x + aim * length,
          sx = x + level * length
        const bottom = start + (small ? 30 : 47)
        box(cx - length * tolerance, bottom, length * tolerance * 2, 5, 3, aqua)
        for (const side of [-1, 1]) box(cx + length * tolerance * side - 2, bottom - 6, 4, 10, 2, aqua)
        disk(sx, bottom - r, r, aligned ? aqua : cream)
        label(
          aligned ? 'Drop!' : level < aim ? 'Left of stack' : 'Right of stack',
          mid,
          start + (small ? 8 : 12),
          small ? 13 : 17,
          aligned ? aqua : cream,
          width * 0.4,
        )
      } else if (kind === 'pack') {
        const move = (v: number) => x + length * (value.reverse ? 1 - v : v)
        const center = move(aim),
          pos = move(level),
          r = small ? 7 : 10
        const reach = tolerance * length
        box(center - reach, yy - r, reach * 2, r * 2, 4, aligned ? aqua : '#418478')
        box(center - reach + 4, yy - r + 3, reach * 2 - 8, 2 * r - 5, 3, '#102d38')
        for (let j = 0; j < 11; j++) disk(x + (length * j) / 10, yy, 1.8, '#b0d6c8')
        disk(pos, yy, r, gold)
        if (recipe === 0) disk(pos, yy, r * 0.4, blue)
        else if (recipe === 1) box(pos - r * 0.25, yy - r * 0.7, r * 0.5, r * 1.4, 2, cream)
        else disk(pos, yy, r * 0.59, coral)
        label(
          aligned ? 'Pack now!' : value.reverse ? '←  Wait for the box' : 'Wait for the box  →',
          mid,
          start + (small ? 8 : 12),
          small ? 13 : 17,
          aligned ? aqua : cream,
          width * 0.8,
        )
      } else {
        const hint =
          kind === 'pour'
            ? aligned
              ? 'Release now!'
              : 'Release between the marks'
            : aligned
              ? 'Lift now!'
              : 'Lift between the marks'
        label(hint, mid, start + (small ? 9 : 13), small ? 14 : 17, aligned ? aqua : cream, width * 0.82)
        const bar = small ? 9 : 13
        box(x, yy - bar / 2, length, bar, 4, '#546a72')
        if (kind === 'lift') {
          const g = c.createLinearGradient(x, 0, x + length, 0)
          g.addColorStop(0, '#fff7d7')
          g.addColorStop(0.69, '#f3a522')
          g.addColorStop(1, '#924132')
          c.fillStyle = g
          c.fillRect(x, yy - bar / 2, length, bar)
        } else box(x, yy - bar / 2, length * Math.min(1, level), bar, 4, a.part ? cream : '#d18e4a')
        box(x + (aim - tolerance) * length, yy - bar * 0.78, length * tolerance * 2, bar * 1.56, 4, aqua)
        box(
          x + (aim - tolerance * 0.52) * length,
          yy - bar * 0.5,
          length * tolerance * 1.04,
          bar,
          3,
          '#16665c',
        )
        for (const dir of [-1, 1])
          box(x + (aim + tolerance * dir) * length - 1.5, yy - bar * 0.93, 3, bar * 1.86, 1, cream)
        const pointer = x + Math.min(1, level) * length
        disk(pointer, yy, bar * 0.92, blue)
        disk(pointer, yy, bar * 0.61, cream)
      }
      buttons = []
      const choices =
        kind === 'pack'
          ? pastry
          : kind === 'season'
            ? seasoning
            : kind === 'stir'
              ? ['←  Left', 'Right  →']
              : [
                  kind === 'pour'
                    ? held !== undefined || a.pour
                      ? 'Release to stop'
                      : a.part
                        ? 'Hold for milk'
                        : 'Hold to pour'
                    : kind === 'lift'
                      ? 'Lift basket'
                      : kind === 'toss'
                        ? 'Toss'
                        : 'Drop scoop',
                ]
      const bw = (width - (choices.length - 1) * 8) / choices.length
      for (const [j, title] of choices.entries()) {
        const bx = left + (bw + 8) * j
        const key = f.touch
          ? ''
          : kind === 'stir'
            ? gameKeys.label(j ? 'KeyD' : 'KeyA') + '  '
            : choices.length > 1
              ? j + 1 + '  '
              : gameKeys.prompt('SPACE   ')
        const color =
          wait || finished
            ? '#bcb8ab'
            : held !== undefined || (aligned && value.timed && choices.length === 1)
              ? aqua
              : gold
        box(bx, y + 4, bw, bh - 2, 12, '#644426')
        box(bx, y, bw, bh - 3, 12, color)
        label(key + title, bx + bw / 2, y + bh * 0.48, small ? 17 : 22, '#172838', bw - 12, true)
        if (!wait && !finished) buttons.push({ index: j, x: bx, y, w: bw, h: bh })
      }
    },
    dispose() {
      scene?.dispose()
    },
  }
}
