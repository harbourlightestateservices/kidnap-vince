import { names } from '../shared/data'
import { atWheel, vehicleIndex } from '../shared/fleet'
import { blockHalfWidth, type Roadblock } from '../shared/getaway'
import { enterMs } from '../shared/hiding'
import { lureRange } from '../shared/propRules'
import { distractTarget, lightWarning, searchBeam, type RaidState } from '../shared/raid'
import { angle, dist, pi, toward, type Body, type Point, type World } from '../shared/sim'
import { keys } from './bindings'

type Cue = { heading?: string; note: string; state?: 'seen' | 'search' | 'hidden' }
const clock = (ms: number) => Math.max(1, Math.ceil(ms / 1000)) + 's'

function barrier(v: Body, b: Roadblock, now: number): Cue | undefined {
  if (b.hit !== undefined || b.until <= now || Math.cos(v.yaw - b.yaw) < 0.32) return
  const x = v.x - b.x,
    z = v.z - b.z
  const distance = z * Math.cos(b.yaw) - x * Math.sin(b.yaw)
  const side = x * Math.cos(b.yaw) + z * Math.sin(b.yaw)
  if (distance < -1 || distance > 85 || Math.abs(side) > 12) return
  const clear = side < -blockHalfWidth - 1.23
  return {
    heading: 'Roadblock',
    note: (clear ? 'Keep left' : '◀ Left lane open') + ' · ' + Math.max(1, Math.round(distance)) + ' m',
    state: 'search',
  }
}

// Prioritise the one choice that can change the next second of play.
// The original HUD still owns the action button, warning and escape clocks.
export function raidCue(w: World, i: number, now: number, yaw: number, touch: boolean): Cue | undefined {
  const r = w.raid,
    p = w.people[i]
  if (!r || !p || w.zone !== 2 || r.escaped?.[i] || p.ring) return
  const chase = r.pursuit,
    hide = r.hiding?.[i],
    clue = r.clues?.[i]
  const k = p.seat >= 0 ? vehicleIndex(w, p.seat) : -1
  const road = chase?.roads?.[k]
  if (road?.hide) return
  if ((road?.impactUntil ?? 0) > now)
    return {
      heading: 'Gate hit',
      note: 'SWAT heard the impact',
      state: 'seen',
    }
  if (road && w.fleet) {
    for (const b of chase?.blocks ?? []) {
      const cue = barrier(w.fleet[k], b, now)
      if (cue && (r.lit?.[i] === undefined || dist(b, p) < 28)) return cue
    }
  }
  if (r.lit?.[i] !== undefined)
    return {
      heading: 'Searchlight',
      note:
        chase?.kind === 'sea'
          ? 'Turn across the beam'
          : road
            ? atWheel(w, p.seat)
              ? 'Steer out of the beam'
              : 'Duck below the beam'
            : touch
              ? 'Tap Crouch to duck'
              : keys.label('KeyC') + ' · Crouch to duck',
      state: now - r.lit[i] < lightWarning ? 'search' : 'seen',
    }
  if (road?.backup !== undefined)
    return {
      heading: 'Backup alerted',
      note: 'Second van spotted you · break sight',
      state: 'seen',
    }
  if (road?.obscuredAt !== undefined && !road.lost)
    return {
      heading: 'Breaking sight',
      note: 'Keep the corner between you',
      state: 'search',
    }
  if (chase && (chase.kind === 'sea' || p.seat >= 0)) return
  if (hide?.inside && (hide.opened !== undefined || hide.exit !== undefined)) return
  if (hide?.officer !== undefined) {
    const approach = r.officers[hide.officer]
    const d = Math.ceil(dist(approach, hide.entry))
    const signal = hide.signal ?? clue?.kind
    const cause = signal === 'phone' ? 'Phone heard' : signal === 'noise' ? 'Noise heard' : 'Seen entering'
    const decoy = lureRange(p.held) > 0 || p.held === 28
    const response =
      now < hide.start + enterMs
        ? 'Door check'
        : decoy
          ? touch
            ? 'Use item'
            : keys.label('KeyG') + ' · Use item'
          : 'Exit now'
    return { note: cause + ' · ' + d + ' m · ' + response, state: 'seen' }
  }
  const help = distractTarget(w, i)
  if (help >= 0) return { heading: 'Help ' + names[help], note: 'Make noise · widen the target' }
  const ally = w.people.findIndex((q) => q.ring?.kind === 'swat' && q.ring.helper === i)
  if (ally >= 0 && !hide?.inside) return { note: 'Helping ' + names[ally] + ' · move away' }
  const diverted = w.effects?.find((e) => e.owner === i && e.end > now && lureRange(e.id) > 0)
  if (diverted && r.hidden[i] && r.officers.some((o) => o.task === 'decoy'))
    return {
      heading: 'Patrol diverted',
      note: 'Decoy · ' + clock(diverted.end - now),
      state: 'hidden',
    }
  if (hide?.inside) return
  const spotted = clue?.kind === 'sight' && !r.hidden[i]
  if (spotted && !p.stance && !hide && r.officers.some((o) => o.task === 'flank' && dist(o, p) < 7))
    return { note: 'They’re flanking · break sight' }
  if (!r.hidden[i]) return
  if (clue && clue.until > now) {
    if (clue.kind === 'phone') return { heading: 'Phone heard', note: 'Move quietly away', state: 'search' }
    if (clue.kind === 'noise')
      return { heading: 'They heard you', note: 'Crouch to move quietly', state: 'search' }
    if (clue.kind === 'print')
      return { heading: 'Tracks found', note: 'Stay low · leave the trail', state: 'search' }
    if (clue.kind === 'sight')
      return {
        heading: 'Lost sight',
        note: 'Checking last sighting · ' + clock(clue.until - now),
        state: 'search',
      }
  }
  if (r.tracks?.[i] && r.tracks[i].until > now && !p.stance) return { note: 'Crouch to stop leaving prints' }
  for (const [j, q] of w.people.entries()) {
    if (q.ring?.kind !== 'swat' || q.ring.helpers || q.seat >= 0 || dist(p, q) > 13) continue
    const a = angle(toward(p, q) - yaw)
    return {
      note:
        (a < -0.45 ? '◀ ' : a > 0.45 ? '▶ ' : '▲ ') +
        names[j] +
        ' in cuffs · ' +
        Math.ceil(dist(p, q)) +
        ' m',
    }
  }
}

export function mapSignals(
  ctx: CanvasRenderingContext2D,
  w: World,
  r: RaidState,
  i: number,
  now: number,
  scale: number,
) {
  const p = w.people[i],
    walking = !r.pursuit || (r.pursuit.kind === 'road' && p.seat < 0)
  ctx.save()
  const ring = (a: Point, radius: number, color: string, width = 2.7) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width / scale
    ctx.beginPath()
    ctx.arc(a.x, a.z, radius, 0, pi * 2)
    ctx.stroke()
  }
  for (const b of r.pursuit?.blocks ?? []) {
    if (b.hit !== undefined || b.until <= now || dist(b, p) > 90) continue
    ctx.save()
    ctx.translate(b.x, b.z)
    ctx.rotate(b.yaw)
    ctx.fillStyle = '#160d12'
    ctx.fillRect(-blockHalfWidth - 0.65, -1.7, blockHalfWidth * 2 + 1.3, 3.4)
    ctx.fillStyle = '#ff7355'
    ctx.fillRect(-blockHalfWidth, -1.15, blockHalfWidth * 2, 2.3)
    ctx.lineWidth = 2.6 / scale
    ctx.strokeStyle = '#88ffe3'
    ctx.beginPath()
    ctx.moveTo(-6.1, 3.8)
    ctx.lineTo(-6.1, -3.8)
    ctx.moveTo(-8.25, -1.46)
    ctx.lineTo(-6.1, -3.8)
    ctx.lineTo(-3.95, -1.46)
    ctx.stroke()
    ctx.restore()
  }
  const units = r.mode === 'helicopter' ? 1 : (r.pursuit?.police.length ?? 0)
  for (let k = 0; k < units; ++k) {
    const beam = searchBeam(w, r, now, k)
    if (!beam || dist(beam.aim, p) > 185 / scale + beam.radius) continue
    const aim = beam.aim
    ctx.beginPath()
    ctx.moveTo(beam.x, beam.z)
    ctx.lineTo(aim.x, aim.z)
    ctx.lineWidth = 2.3 / scale
    ctx.strokeStyle = '#ffdd808e'
    ctx.stroke()
    ring(aim, beam.radius, '#ffe297')
    ctx.fillStyle = '#ffcf5f4d'
    ctx.fill()
  }
  if (!walking) {
    const road = r.pursuit?.roads?.[vehicleIndex(w, p.seat)]
    if (road?.lost && road.last) ring(road.last, 3.15, '#ffc864')
    if (road?.backup !== undefined && r.pursuit) ring(r.pursuit.police[road.backup], 3.8, '#ffb246')
    ctx.restore()
    return
  }
  for (const e of w.effects ?? []) if (e.end > now && lureRange(e.id) > 0) ring(e, 0.86, '#e7afff')
  for (const [j, q] of w.people.entries())
    if (i !== j && q.ring?.kind === 'swat' && q.seat < 0) {
      ring(q, 0.99, '#ffd479', 3.5)
      ring(q, 0.65, '#ff835c', 2)
    }
  const trail = r.tracks?.[i]
  if (trail && trail.until > now) {
    ctx.save()
    ctx.translate(trail.x, trail.z)
    ctx.rotate(trail.yaw)
    ctx.fillStyle = '#ffca65'
    for (const d of [-1, 1]) {
      ctx.beginPath()
      ctx.ellipse(d * 0.32, -d * 0.46, 0.21, 0.41, d * 0.1, 0, pi * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  const clue = r.clues?.[i]
  if (clue && clue.until > now) {
    ctx.setLineDash([0.54, 0.46])
    ring(clue, 1.68, '#ffce71')
    ctx.setLineDash([])
    if (clue.kind === 'sight') {
      ctx.beginPath()
      for (const d of [-0.64, 0.64]) {
        ctx.moveTo(clue.x - 0.64, clue.z - d)
        ctx.lineTo(clue.x + 0.64, clue.z + d)
      }
      ctx.stroke()
    } else ring(clue, 1, '#ffce71')
  }
  ctx.restore()
}
