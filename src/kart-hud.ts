import './kart-hud.css'
import { bendAt, kartColors, kartLap, kartTime, lastSector, padLeft, wrongWay } from '../shared/karts'
import { bankDepth, courseAt, halfStrip, raceWidth } from '../shared/circuit-course'
import {
  gates,
  grid,
  laps,
  loop,
  rank,
  roadPoint,
  track,
  type Driver,
  type Point,
  type World,
} from '../shared/sim'
import { sound } from './audio'
import { kartAudio } from './kart-audio'
import { keys } from './bindings'

const $ = (id: string) => document.getElementById(id)!
function label(id: string, value: string) {
  const el = $(id)
  if (el.textContent !== value) el.textContent = value
}

export function kartGoal(w: World, p: Driver, now: number) {
  const elapsed = now - w.trackStart,
    splits = p.circuit?.split ?? []
  const previous = splits.reduce((total, ms) => total + ms, 0)
  const lapMs = Math.max(0, elapsed - previous)
  const left = Math.max(0, Math.ceil((w.limit - now) / 1000))
  if (p.finish)
    return (
      kartTime(p.finish) +
      '  ·  ' +
      w.people.filter((q) => q.kart >= 0 && !q.finish).length +
      ' still racing'
    )
  return (
    (lapMs / 1000).toFixed(1) +
    ' s  ·  ' +
    (left <= 30 || !splits.length
      ? left + ' s left'
      : 'Best ' + (Math.min(...splits) / 1000).toFixed(2) + ' s')
  )
}

export function kartHUD(w: World, p: Driver, now: number, touch: boolean) {
  const grid = p.kart >= 0 && w.step === 'grid'
  const racing = p.kart >= 0 && w.step === 'race'
  const start = w.step === 'grid' && w.trackStart > 0
  const green = w.step === 'race' && now - w.since < 930
  const lamp = $('lights'),
    hud = $('lap'),
    fp = $('fp')
  if (!lamp.hasAttribute('role')) lamp.setAttribute('role', 'status')
  fp.classList.toggle('kartGrid', grid)
  fp.classList.toggle('kartRun', racing)
  fp.classList.toggle('kartPlaces', w.step === 'places' && !w.stop)
  lamp.hidden = !start && !green
  if (start || green) {
    const sec = Math.max(1, Math.min(3, Math.ceil((w.trackStart - now) / 1000)))
    const count = green ? 'GO!' : String(sec)
    lamp.dataset.signal = green ? 'green' : sec > 1 ? 'red' : 'amber'
    if (!green && $('startCount').textContent !== count) sound('hit')
    label('startCount', count)
  }
  hud.hidden = !racing
  if (!racing) return
  if (!hud.firstElementChild) {
    hud.innerHTML =
      '<div><b id="lapNumber"></b><small id="lapGate"></small></div>' +
      '<div class="sector">' +
      '<i></i>'.repeat(gates) +
      '</div>' +
      '<strong id="kartCue"></strong>'
    hud.setAttribute('role', 'group')
    hud.setAttribute('aria-label', 'Race progress')
    $('kartCue').setAttribute('role', 'status')
  }
  const s = p.circuit
  const elapsed = now - w.trackStart
  kartAudio(p, elapsed)
  const gate = p.finish ? gates : Math.max(0, p.gate) % gates
  const split = s?.split.at(-1) ?? 0
  const sector = s && lastSector(s)
  const lastLapAt = s?.split.reduce((a, b) => a + b, 0) ?? 0
  const q = roadPoint(p),
    bend = bendAt(q.t),
    boost = padLeft(p, elapsed)
  const layout = courseAt(w)
  const road = raceWidth(layout, q.t)
  const stuck = Math.abs(p.speed) < 1.4 && (q.r > road.high - 0.3 || q.r < road.low + 0.3)
  const clear = touch ? 'Tap Reset' : keys.label('KeyR') + ' to reset'
  let stage = 'cruise',
    fraction = 0
  let cue = bend.inTurn ? 'Hold right + gas' : bend.to < 10 ? 'Right bend ahead' : 'Aim for blue pads'
  const gold = layout.strips.find((pad) => pad.gold && pad.t > q.t && pad.t - q.t < 15)
  const bank = layout.banks.find((b) => b.t > q.t && b.t - q.t < 12)
  if (bank) cue = bank.side > 0 ? 'Keep left · rail' : 'Keep right · rail'
  if (gold) cue = Math.abs(gold.r - q.r) < 0.55 ? 'Gold · hold line'
    : gold.r < q.r ? 'Gold boost ▶' : '◀ Gold boost'
  if (p.finish) {
    stage = 'line'
    cue = 'Best lap · ' + ((s?.split.length ? Math.min(...s.split) : p.finish) / 1000).toFixed(2) + ' s'
  } else if (s?.reset !== undefined && elapsed - s.reset < 950) {
    cue = 'Back on track'
  } else if (wrongWay(p) || stuck) {
    cue = (stuck ? 'Stuck' : 'Wrong way') + ' · ' + clear
    stage = 'warning'
  } else if (split && elapsed - lastLapAt < 1800) {
    stage = 'line'
    cue =
      (kartLap(p) === laps ? 'Final lap' : 'Lap ' + s!.split.length) +
      ' · ' +
      (split / 1000).toFixed(2) +
      ' s'
  } else if (s && s.charge >= 1) {
    stage = 'ready'
    cue = 'Boost on exit'
    fraction = 1
  } else if (s && s.charge > 0.03) {
    stage = 'drifting'
    cue = 'Charging drift'
    fraction = s.charge
  } else if (boost > 0) {
    stage = 'turbo'
    cue = s?.source === 'gold' ? 'Gold boost' : s?.source === 'pass' ? 'Slingshot!'
      : s?.source === 'drift' ? 'Drift boost' : 'Pad boost'
    fraction = boost
  } else if (p.gate >= gates * laps - 1) {
    stage = 'line'
    cue = 'Finish straight'
  } else if (s?.tow && s.tow.until > elapsed) {
    stage = 'draft'
    cue = 'Pull out for boost'
    fraction = 1
  } else if (s && (s.draft ?? 0) > 0.22) {
    stage = 'draft'
    cue = bend.to < 6 ? 'Pass · turn right' : 'Slipstream'
    fraction = s.draft!
  }
  if (hud.dataset.stage !== stage && hud.dataset.owner === String(p.kart) && stage === 'line') sound('banner')
  hud.dataset.stage = stage
  hud.dataset.owner = String(p.kart)
  label('lapNumber', p.finish ? 'P' + rank(w, p) : 'Lap ' + kartLap(p) + ' / ' + laps)
  let clock = p.finish ? 'Finished' : 'Gate ' + gate + ' / ' + gates
  let pace = ''
  if (sector && !p.finish && elapsed - sector.at < 1550) {
    const d = sector.delta
    const sign = !d ? '' : d < 0 ? '−' : '+'
    const ms = Math.abs(d ?? sector.time)
    clock = 'S' + sector.number + '  ' + sign + (ms < 100 ? ms + ' ms' : (ms / 1000).toFixed(2) + ' s')
    if (d) pace = d < 0 ? 'faster' : 'slower'
  }
  if (hud.dataset.pace !== pace) hud.dataset.pace = pace
  label('lapGate', clock)
  label('kartCue', cue)
  if (hud.dataset.gate !== String(gate)) {
    hud.dataset.gate = String(gate)
    hud.querySelectorAll('.sector i').forEach((bar, i) => {
      bar.className = i < gate ? 'done' : i === gate ? 'next' : ''
    })
  }
  hud.style.setProperty('--charge', Math.round(fraction * 100) + '%')
}

const course = Array.from({ length: 128 }, (_, i) => track((loop * i) / 128))
const ink = (i: number) => '#' + kartColors[i].toString(16).padStart(6, '0')
export function kartChart(c: CanvasRenderingContext2D, w: World, p: Driver, aim: Point) {
  c.scale(4.2, 4.2)
  c.translate(-47, -1.5)
  const dot = (q: Point, color: string, radius: number) => {
    c.beginPath()
    c.arc(q.x, q.z, radius, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  c.beginPath()
  for (const q of course) c.lineTo(q.x, q.z)
  c.closePath()
  c.strokeStyle = '#c7e2e9'
  c.lineWidth = 8.4
  c.stroke()
  c.strokeStyle = '#415b71'
  c.lineWidth = 7.48
  c.stroke()
  c.fillStyle = '#f8f6dd'
  for (let i = 0; i < 8; i++) c.fillRect(43.4 + (i % 2) * 0.8, -19.8 + 0.95 * i, 0.8, 0.95)
  const layout = courseAt(w)
  c.strokeStyle = '#ff9d4f'
  c.lineWidth = 1.15
  for (const bank of layout.banks) {
    c.beginPath()
    for (let j = 0; j <= 12; j++) {
      const t = bank.t + bank.half * (j / 6 - 1)
      const q = track(t, 11 - bank.side * (4.1 - bankDepth(bank, t)))
      c.lineTo(q.x, q.z)
    }
    c.stroke()
  }
  for (const pad of layout.strips) {
    const q = track(pad.t, pad.r)
    c.save()
    c.translate(q.x, q.z)
    c.rotate(q.yaw)
    c.fillStyle = pad.gold ? '#ffbd20' : '#2af4ff'
    const r = halfStrip(pad) + 0.18
    c.fillRect(-r, -1.25, 2 * r, 2.5)
    c.restore()
  }
  if (w.step === 'grid')
    for (let i = 0; i < 6; i++) {
      const point = grid(i)
      dot(point, ink(i), 0.91)
    }
  if (w.step === 'race' && !p.finish && p.kart >= 0) {
    const t = ((p.gate + 1) * loop) / gates
    const q = track(t)
    c.save()
    c.translate(q.x, q.z)
    c.rotate(q.yaw)
    c.fillStyle = '#ffd04b'
    c.fillRect(-4.6, -0.48, 9.2, 0.96)
    c.restore()
    c.fillStyle = '#fff4dc'
    c.font = '900 6px "Barlow Condensed", sans-serif'
    c.textAlign = 'center'
    c.fillText('P' + rank(w, p) + ' / ' + w.people.filter((q) => q.kart >= 0).length, 47, 3.5)
  } else if (p.kart < 0) dot(aim, '#ffd04b', 1.5)
  for (const q of w.people) {
    if (q === p || q.finish || q.kart < 0) continue
    dot(q, '#071621', 1.68)
    dot(q, ink(q.kart), 1.28)
  }
}
