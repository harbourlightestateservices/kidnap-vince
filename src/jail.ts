import { keys as gameKeys } from './bindings'
import { active, names, type RoomState } from '../shared/data'
import { vehicleOf } from '../shared/fleet'
import { clamp, dist, nearVenue, pi, type Point, type World } from '../shared/sim'
import {
  bayDoor,
  beamLength,
  breaker,
  cabinets,
  cellDoor,
  contact,
  exitDoor,
  halfCone,
  hatch,
  intercom,
  jailAction,
  jailTurn,
  patrols,
  trays,
  visitorLine,
  type JailState,
} from '../shared/jail'
export { JailView } from './jail-block'
import { jailHints } from './jail-hints'
import { drawLockupPin, pickupHint } from './jail-road'
import { sound } from './audio'
import './jail.css'

const $ = (id: string) => document.getElementById(id)!
function label(id: string, text: string) {
  const el = $(id)
  if (el.textContent !== text) el.textContent = text
}
function marker(c: CanvasRenderingContext2D, s: RoomState, w: World, i: number) {
  const p = w.people[i],
    car = p.seat < 0 ? p : vehicleOf(w, p.seat),
    gate = jailTurn(w),
    road = w.step === 'road' && !w.incident,
    next = gate.x - car.x,
    locked = w.jailVisited === w.trip,
    count = s.players.filter((a) => a.caught && !a.sentHome && !a.passed).length
  const anchor = road ? 150 + 3.05 * (next - (!w.stop && car.z > -26 ? 5 : 13)) : 260,
    x = clamp(anchor, 51, 249),
    y = road ? clamp(100 + 3.05 * (gate.z - 7 - car.z), 46, 175) : 41
  const color = locked ? '#aab5bb' : count ? '#ffae53' : '#a8ede5'
  c.save()
  c.fillStyle = color
  c.strokeStyle = '#142838'
  c.lineWidth = 3
  c.beginPath()
  c.roundRect(x - 47, y - 38, 94, 32, 7)
  c.fill()
  c.stroke()
  if (road) {
    c.beginPath()
    c.moveTo(x - 8, y - 8)
    c.lineTo(clamp(anchor, 9, 291), y + 7)
    c.lineTo(x + 8, y - 8)
    c.fill()
  }
  c.fillStyle = '#142838'
  c.font = '900 23px "Barlow Condensed",sans-serif'
  c.textAlign = 'center'
  c.fillText(
    (anchor < 5 ? '◀ ' : '') +
      'JAIL' +
      (locked ? ' ×' : count ? ' ' + count : '') +
      (anchor > 295 ? ' ▶' : ''),
    x,
    y - 14,
    84,
  )
  c.restore()
  if (
    road &&
    count &&
    !locked &&
    !nearVenue(w, p) &&
    Math.abs(next) < 31 &&
    dist(car, gate) < (p.seat < 0 ? 10 : 32) &&
    !$('fp').classList.contains('watch')
  ) {
    if (p.seat < 0) {
      label('task', 'Jail entrance')
      // A venue or ride marker can point away from the door while the player is at the jail.
      $('navpoint').hidden = true
    }
    label(
      'goal',
      p.seat < 0
        ? jailAction(w, i, s)
          ? 'One try · anyone spotted gets caught'
          : 'Walk to the jail entrance'
        : Math.abs(next) > 8
          ? 'Jail ' + (next > 0 ? 'ahead' : 'behind') + ' · ' + Math.round(Math.abs(next)) + ' m'
          : Math.abs(car.speed) > 1.5
            ? 'Brake here for a jailbreak'
            : 'One try · anyone spotted gets caught',
    )
    if (!$('use').hidden) $('use').classList.add('available')
  }
}

function radar(
  c: CanvasRenderingContext2D,
  s: RoomState,
  w: World,
  j: JailState,
  i: number,
  yaw: number,
  { target, route }: ReturnType<typeof jailHints>,
) {
  const p = w.people[i]
  c.save()
  c.clearRect(0, 0, 300, 200)
  c.translate(150, 100)
  c.scale(13.5, 13.5)
  c.translate(-16, 141)
  c.fillStyle = '#142d3e'
  c.fillRect(6, -148, 20, 14)
  c.fillStyle = '#2d675f'
  c.fillRect(6,visitorLine,20,-134-visitorLine)
  c.beginPath()
  c.rect(6, -148, 20, 14)
  c.clip()
  c.lineWidth = 0.16
  c.strokeStyle = '#7c9cae'
  c.strokeRect(6, -148, 20, 14)
  c.fillStyle = '#28475f'
  c.fillRect(20, -148, 6, 3.5)
  c.strokeRect(20, -148, 6, 3.5)
  if (j.opened) {
    c.fillStyle = '#28475f'
    c.fillRect(22, -145, 2, 1)
  }
  c.fillStyle = '#58738a'
  for (const q of cabinets) c.fillRect(q.x - q.w / 2, q.z - q.d / 2, q.w, q.d)
  const dot = (pt: Point, color: string, r: number) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(pt.x, pt.z, r, 0, 2 * pi)
    c.fill()
  }
  c.setLineDash([0.35, 0.25])
  c.strokeStyle = '#f69a7799'
  for (const route of patrols) {
    c.beginPath()
    for (const q of route) c.lineTo(q.x, q.z)
    c.closePath()
    c.stroke()
  }
  c.setLineDash([])
  for (const g of j.guards) {
    c.fillStyle = j.radioUntil ? '#ffb64e81' : '#ff553d9b'
    c.beginPath()
    c.moveTo(g.x, g.z)
    for (let n = 0; n <= 32; n++) {
      const a = g.yaw + halfCone * (n / 16 - 1),
        d = beamLength(g, a)
      c.lineTo(g.x + Math.sin(a) * d, g.z - Math.cos(a) * d)
    }
    c.fill()
    dot(g, '#f15f5166', contact)
    dot(g, '#ff6c58', 0.43)
    dot({ x: g.x + 0.33 * Math.sin(g.yaw), z: g.z - 0.33 * Math.cos(g.yaw) }, '#ffeddb', 0.17)
  }
  c.beginPath()
  c.moveTo(p.x, p.z)
  for (const q of route) c.lineTo(q.x, q.z)
  c.setLineDash([0.52, 0.28])
  c.lineWidth = 0.185
  c.strokeStyle = '#ffd972'
  c.stroke()
  c.setLineDash([])
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const symbol = (point: Point, mark: string, color: string) => {
    const q = { x: clamp(point.x, 6.95, 25.07), z: clamp(point.z, -147.13, -134.9) }
    const current = point === target
    dot(q, current ? '#fff6d9' : '#091923', current ? 0.882 : 0.757)
    dot(q, current ? '#ffce53' : color, current ? 0.71 : 0.615)
    c.font = '900 1.05px "Barlow Condensed",sans-serif'
    c.fillStyle = '#122132'
    c.fillText(mark, q.x, q.z + 0.01, 1.13)
  }
  symbol(intercom, '!', '#ffab69')
  symbol(hatch, j.cap === undefined ? '◎' : '!', '#ff99b5')
  if (j.call === 'bell' && j.radioUntil) for (const tray of trays) dot(tray, '#ff99b5', 0.35)
  if (!j.darkUntil) symbol(breaker, 'ϟ', '#a5dcff')
  symbol(cellDoor, 'C', j.opened ? '#64edcb' : '#9cb7ca')
  symbol(exitDoor, '↑', '#84e8c6')
  if (j.pickup !== undefined) symbol(bayDoor, 'P', '#84e8c6')
  if (j.carrier < 0) symbol(j.key, 'K', '#ffcd60')
  w.people.forEach((q, k) => {
    if (k === i || (!active(s.players[k]) && !j.prisoners.includes(k))) return
    if (j.members && !j.members.includes(k) && !j.prisoners.includes(k) && k !== j.radioBot) return
    const col =
      j.exposure[k] > 0
        ? '#ff7050'
        : j.prisoners.includes(k)
          ? '#87caff'
          : k === j.carrier
            ? '#ffdc51'
            : '#fff8e5'
    dot(q, k === j.cap ? '#ff99b5' : '#102538', k === j.cap ? 0.58 : 0.434)
    dot(q, col, 0.342)
  })
  c.translate(p.x, p.z)
  c.rotate(yaw)
  c.fillStyle = '#61ffdb'
  c.lineWidth = 0.16
  c.strokeStyle = '#0f2638'
  c.beginPath()
  c.moveTo(0, -0.99)
  c.lineTo(0.646, 0.684)
  c.lineTo(0, 0.36)
  c.lineTo(-0.646, 0.684)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
}

// Captives keep spectator controls. The room validates both calls.
function captiveControl(fp: HTMLElement, knock?: () => void, name = '') {
  let button = $('jailKnock') as HTMLButtonElement | null
  if (!knock) {
    button?.remove()
    return
  }
  if (!button) {
    button = document.createElement('button')
    button.id = 'jailKnock'
    fp.append(button)
  }
  button.setAttribute('aria-keyshortcuts', gameKeys.label('KeyE'))
  button.onclick = knock
  label('jailKnock', (fp.classList.contains('touch') ? '' : gameKeys.label('KeyE') + '  ·  ') + name)
}

if (typeof document !== 'undefined')
  document.addEventListener('keydown', (e) => {
    if (
      gameKeys.action(e.code) !== 'KeyE' ||
      e.repeat ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      $('overlay')?.textContent ||
      (e.target as Element)?.closest?.('input,textarea,select,[contenteditable]')
    )
      return
    const button = document.querySelector<HTMLButtonElement>('#fp.jail.watch #jailKnock')
    if (!button) return
    e.preventDefault()
    button.click()
  })

function exposure(fp: HTMLElement, j: JailState) {
  let meter = $('jailExposure')
  if (!meter) {
    meter = document.createElement('div')
    meter.id = 'jailExposure'
    meter.setAttribute('role', 'meter')
    meter.setAttribute('aria-label', 'Crew exposure')
    meter.setAttribute('aria-valuemin', '0')
    meter.setAttribute('aria-valuemax', '100')
    meter.innerHTML = '<span id="jailRisk"></span><i></i>'
    $('journey').append(meter)
  }
  const risk = Math.max(...j.exposure)
  const name = names[j.exposure.indexOf(risk)]
  const v = risk < 100 ? Math.min(99, Math.ceil(risk)) : 100
  meter.setAttribute('aria-valuenow', String(v))
  meter.style.setProperty('--seen', v + '%')
  label('jailRisk', v ? name + ' · ' + v + '%' : 'Undetected')
  fp.classList.toggle('exposed', v > 0)
  return v
}

// One short, preference-aware cue per change. Initial and rejoined snapshots
// are silent. None of these cues is required to identify the next action.
let previous: ReturnType<typeof cueState> | undefined
function cueState(j: JailState, risk: number) {
  return {
    started: j.started,
    cap: j.cap,
    page: !!j.radioUntil,
    key: j.carrier,
    opened: j.opened,
    low: !!j.duckUntil,
    dim: !!j.darkUntil,
    danger: risk > 45,
  }
}
function cues(j: JailState, risk: number) {
  const last = previous
  const state = (previous = cueState(j, risk))
  if (!last || last.started !== state.started) return
  if (state.danger && !last.danger) sound('tagged')
  else if (state.opened && !last.opened) sound('door')
  else if (state.page && !last.page)
    sound(j.call === 'bell' ? 'squeak' : j.call === 'pipes' ? 'clatter' : 'watch')
  else if (state.cap !== undefined && last.cap !== state.cap) sound('squeak')
  else if (state.key >= 0 && last.key !== state.key) sound('watch')
  else if ((state.low && !last.low) || (state.dim && !last.dim)) sound('hit')
}

export function jailHUD(
  s: RoomState,
  i: number,
  now: number,
  yaw: number,
  use: string,
  me = i,
  knock?: () => void,
) {
  const w = s.world!,
    j = w.jail,
    fp = $('fp')
  fp.classList.toggle('jail', !!j)
  const c = ($('map') as HTMLCanvasElement).getContext('2d')!
  if (!j) {
    previous = undefined
    fp.classList.remove('exposed', 'lockdown', 'courier')
    captiveControl(fp)
    if (!w.city) marker(c, s, w, i)
    else {
      drawLockupPin(c, s, i)
      const assist = !fp.classList.contains('watch') ? pickupHint(s, i) : undefined
      if (use === 'jailEnter') {
        label('task', 'Jail entrance')
        label('goal', assist?.goal ?? 'One try · anyone spotted gets caught')
        $('navpoint').hidden = true
        $('use').classList.add('available')
      } else if (assist && (!use || use === 'guide')) {
        label('task', assist.task)
        label('goal', assist.goal)
        if (assist.task === 'Pickup ready') $('navpoint').hidden = true
      }
    }
    return
  }
  const watch = fp.classList.contains('watch'),
    touch = fp.classList.contains('touch')
  const hints = jailHints(s, i, now, yaw, me, watch, touch)
  radar(c, s, w, j, i, yaw, hints)
  captiveControl(fp, hints.call ? knock : undefined, hints.call)
  const risk = exposure(fp, j)
  cues(j, risk)
  fp.classList.toggle('lockdown', j.deadline - now < 10000)
  fp.classList.toggle('courier', j.cap === i)
  label('where', hints.where)
  label('task', hints.task)
  label('goal', hints.goal)
  label('jailHint', hints.hint)
  label('gauge', hints.stance)
  label('navpoint', hints.marker)
  $('navpoint').hidden = watch || !!use || hints.waiting
  label(
    'guide',
    watch
      ? ''
      : gameKeys.prompt(
          'WASD  Move    Shift  Sprint    Q  Aim    E  Use    C  Crouch    Contact or 100% = caught',
        ),
  )
  if (risk > 0) label('notice', 'Break sight! Hide behind a locker')
  else if (now >= w.until) label('notice', '')
  else if (w.message) label('notice', w.message)
  $('use').classList.toggle('available', !$('use').hidden)
}
