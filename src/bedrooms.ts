import {sleeperLabel} from '../shared/phone'
import { bedroomTarget, bedroomAction, chores, crib, quietMargin } from '../shared/bedrooms'
import { dist, stopX, type World } from '../shared/sim'
import './bedrooms.css'

const byId = (id: string) => document.getElementById(id)!
export function bedroomHeading(w: World, i: number, time: number, touch: boolean) {
  const r = w.bedrooms?.[i],
    p = w.people[i]
  if (!p.inside || !r)
    return { head: 'Enter your bedroom', tip: 'Wake either sleeper and SWAT arrives · ' + time + 's' }
  const task = r.tasks[r.done],
    risk = Math.max(r.wife, r.baby)
  const head =
    risk >= 74
      ? (r.wife > r.baby ? sleeperLabel(i) : 'Baby') + ' stirring!'
      : task
        ? chores[task.kind].title
        : 'Slip into bed'
  const near = dist(p, bedroomTarget(w, i)) < (task ? 1.5 : 2)
  const hint =
    risk >= 74
      ? 'Stop moving'
      : r.warning ||
        (near
          ? p.speed > 0.08
            ? 'Stand still'
            : touch
              ? 'Aim at gold'
              : 'Q to aim'
          : touch
            ? 'Hold Tiptoe'
            : 'Hold Space')
  return { head, tip: r.done + '/' + r.tasks.length + ' · ' + time + 's · ' + hint }
}

export function bedroomHUD(w: World, i: number, touch: boolean, yaw: number) {
  const fp = byId('fp'),
    r = w.bedrooms?.[i],
    p = w.people[i]
  const inside = w.step === 'house' && p.inside && !!r
  fp.classList.toggle('bedroom', inside)
  if (!inside || !r) return
  let panel = byId('sleepers')
  if (!panel) {
    panel = document.createElement('section')
    panel.id = 'sleepers'
    panel.innerHTML =
      '<strong>WAKE RISK</strong>' +
      [sleeperLabel(i), 'Baby'].map((k) => '<div><span>' + k + '</span><i><b></b></i><output></output></div>').join('')
    const action = document.createElement('div')
    action.id = 'quietTask'
    action.innerHTML = '<div><b></b><i></i></div><span></span>'
    fp.append(panel, action)
  }
  panel.querySelectorAll('div').forEach((row, j) => {
    if(!j) row.querySelector('span')!.textContent=sleeperLabel(i)
    const value = j ? r.baby : r.wife
    row.classList.toggle('stirring', value >= 74)
    row.querySelector('b')!.style.width = value + '%'
    row.querySelector('output')!.textContent = Math.floor(value) + '%'
  })
  const task = r.tasks[r.done],
    timing = byId('quietTask')
  timing.hidden = !task || !bedroomAction(w, i)
  if (!timing.hidden) {
    const mode = chores[task.kind].mode
    const band = timing.querySelector('b')!
    band.style.left = (mode === 'hold' ? 0 : task.mark - quietMargin) * 100 + '%'
    band.style.width = (mode === 'hold' ? r.charge : quietMargin * 2) * 100 + '%'
    timing.querySelector('i')!.style.left = 100 * r.charge + '%'
    const key = touch ? '' : ' E'
    timing.querySelector('span')!.textContent =
      mode === 'hold'
        ? 'Hold' + key + ' until full'
        : mode === 'release'
          ? 'Hold' + key + ' · release in green'
          : 'Tap' + key + ' in green'
  }
  const c = (byId('map') as HTMLCanvasElement).getContext('2d')!
  c.clearRect(0, 0, 300, 200)
  c.save()
  c.translate(150, 100)
  c.scale(-14, -14)
  const x = stopX(w.trip)
  c.translate(-x, 17.32)
  c.lineWidth = 0.15
  c.strokeStyle = '#8da1b3'
  c.strokeRect(x - 5.6, -23.35, 11.2, 12.3)
  const cot = crib(r, x)
  c.fillStyle = '#779cb6'
  c.fillRect(cot.x - 0.83, cot.z - 0.48, 1.66, 0.96)
  c.fillRect(x - 1.9, -11.6, 3.8, 0.84)
  c.fillStyle = '#ff8066'
  for (const h of r.hazards) {
    const width = h.kind === 'board' ? 1.64 : 0.8
    c.fillRect(h.x - width / 2, h.z - 0.25, width, 0.5)
  }
  const q = bedroomTarget(w, i)
  c.fillStyle = '#ffdb4f'
  c.beginPath()
  c.arc(q.x, q.z, 0.48, 0, Math.PI * 2)
  c.fill()
  c.translate(p.x, p.z)
  c.rotate(yaw)
  c.fillStyle = '#75fce0'
  c.beginPath()
  c.moveTo(0, -0.83)
  c.lineTo(0.47, 0.52)
  c.lineTo(-0.47, 0.52)
  c.closePath()
  c.fill()
  c.restore()
}
