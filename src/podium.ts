import type { PerspectiveCamera } from 'three'
import { names, type RoomState } from '../shared/data'
import { kartTime, photoFinish } from '../shared/karts'
import { place } from '../shared/city'

// Never sort the score a second time. Secondary scores have different
// meanings in each event, and the server has already settled any ties.
export const podiumPlaces = (s: RoomState) => s.order.slice(0, 3).map((id) => names.indexOf(id))
const safe = (v: string) => v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
function result(s: RoomState, i: number) {
  const w = s.world!,
    a = s.players[i],
    p = w.people[i]
  const detail = w.festival?.results?.find((r) => r.i === i)?.detail
  if (detail) return safe(detail)
  switch (w.stop) {
    case 8:
      return (a.score / 10).toFixed(1) + ' s · ' + Math.abs(a.secondary).toFixed(2) + ' lean error'
    case 6:
      return a.score + ' kg · ' + a.secondary + ' fish'
    case 4:
      return a.score + ' pts · ' + Math.abs(a.secondary).toFixed(2) + ' m off'
    case 2:
      return a.score + ' pts · ' + p.tries + ' shots'
    default:
      return p.finish ? kartTime(p.finish) : 'Gate ' + Math.max(0, p.gate)
  }
}
// Preserve the referee's exact order. A difference of a few millimetres
// can decide first pick even when the rounded score rows look identical.
function winningMargin(s: RoomState) {
  const w = s.world!
  if (s.order.length < 2 || (w.stop !== 0 && w.stop !== 2 && w.stop !== 4)) return ''
  const a = names.indexOf(s.order[0]), b = names.indexOf(s.order[1])
  if (!w.stop) return photoFinish(w.people[a], w.people[b])
  if (s.players[a].score !== s.players[b].score) return ''
  const gap = s.players[a].secondary - s.players[b].secondary
  if (gap > 0 && w.stop === 2) return 'Fewer shots win'
  if (gap > 0) {
    if (gap < 0.001) return 'Under 1 mm closer'
    return gap < 0.1 ? Math.round(gap * 1000) + ' mm closer' : Math.round(gap * 100) + ' cm closer'
  }
  if (w.stop === 4 && w.people[a].tries !== w.people[b].tries) return 'More throws completed'
  return 'Draw for first pick'
}
export function resultsMarkup(s: RoomState, me: string) {
  const w = s.world!,
    c = w.city
  const title = c ? place(w.stop).game : w.sign
  const count = winningMargin(s) || (c ? 'Event ' + c.done.length + ' / ' + c.target : 'Event results')
  const rows = s.order
    .map((id, j) => {
      const i = names.indexOf(id),
        pay = c?.payday?.[i]
      return (
        '<div' +
        (id === me ? ' aria-current="true"' : '') +
        '><span><i>' +
        (j + 1) +
        '</i>' +
        id +
        '</span><b>' +
        result(s, i) +
        '</b><em>' +
        (pay ? '+$' + pay : '') +
        '</em></div>'
      )
    })
    .join('')
  const next = s.order.length ? s.order[0] + ' picks first' : 'No finishers'
  return (
    '<small>' + count + '</small><h2>' + safe(title) + '</h2>' + rows + '<footer>' + next + '<s></s></footer>'
  )
}
export function updateScores(el: HTMLElement, s: RoomState, me: string, now: number) {
  const w = s.world!
  if (w.step !== 'places' || s.phase !== 'WORLD') {
    if (el.childElementCount) {
      el.replaceChildren()
      delete el.dataset.score
    }
    return
  }
  const key = [s.epoch, w.stop, w.since, me, ...s.order].join('/')
  if (el.dataset.score !== key) {
    el.innerHTML = resultsMarkup(s, me)
    el.setAttribute('aria-live', 'polite')
    el.dataset.score = key
  }
  el.style.setProperty(
    '--to-prizes',
    String(Math.max(0, Math.min(1, (w.limit - now) / Math.max(1, w.limit - w.since)))),
  )
}
export type ResultsArea = { edge: number; bottom: boolean }
// Frame the three medalists in the actual space beside the scoreboard.
// A single camera offset preserves verticals and avoids a stretched crop.
export function podiumCamera(
  cam: PerspectiveCamera,
  w: number,
  h: number,
  area: ResultsArea,
  age: number,
  count: number,
  reduced: boolean,
) {
  const width = area.bottom ? w : area.edge,
    height = area.bottom ? area.edge : h
  const boxW = Math.max(1, width),
    boxH = Math.max(1, height)
  const t = reduced ? 1 : Math.min(1, Math.max(0, age / 1.17))
  const reveal = t * t * (3 - 2 * t)
  const x = count === 2 ? -0.63 : 0
  const shot = reduced ? 0 : 0.18 * Math.sin(Math.min(4.7, age) * 1.3)
  const full = Math.max((3.66 * h) / boxH, ((count <= 1 ? 2.56 : count === 2 ? 3.52 : 4.6) * h) / boxW)
  const tight = Math.max((2.32 * h) / boxH, (1.98 * h) / boxW)
  const frame = tight + (full - tight) * reveal
  const y = 2.02 - 0.53 * reveal
  const d = 6.78 + reveal * 0.4
  cam.position.set(x * reveal + shot, 1.92 - 0.46 * reveal, d)
  cam.fov = (Math.atan2(frame / 2, d) * 360) / Math.PI
  cam.lookAt(x * reveal, y, 0)
  cam.setViewOffset(w, h, (w - boxW) * 0.5, (h - boxH) * 0.5, w, h)
  cam.updateMatrixWorld()
}
