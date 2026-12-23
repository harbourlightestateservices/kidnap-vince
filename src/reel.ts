import { isEvent, place } from '../shared/city'
import { names, type RoomState } from '../shared/data'

type Topic = 'start' | 'heist' | 'raid' | 'event' | 'podium' | 'job' | 'jail' | 'home' | 'street'
type Shot = { id: string; topic: Topic; title: string; label: string; weight: number }
export type Clip = Shot & { url: string }
export function planShot(s: RoomState, me: string, now: number): Shot | undefined {
  const w = s.world
  if (s.phase !== 'WORLD' || !w?.city || !s.runId || s.practicing || s.lesson) return
  const i = names.indexOf(me)
  if (i < 0) return
  const shot = (topic: Topic, title: string, label: string, weight = 1, key: string | number = ''): Shot => ({
    id: topic + key,
    topic,
    title,
    label,
    weight,
  })
  const elapsed = now - w.since
  if (w.raid) {
    const r = w.raid
    if (now - r.started < 1450) return
    return shot(
      'raid',
      r.pursuit?.kind === 'sea'
        ? 'All hands on deck'
        : r.pursuit
          ? 'In the rear-view mirror'
          : r.mode === 'helicopter'
            ? 'Eyes in the sky'
            : 'Company arrived',
      'SWAT ' +
        (['van', 'boat'].includes(r.mode) ? r.mode : r.mode === 'foot' ? 'on foot' : 'helicopter') +
        ' · Raid ' +
        s.interrupts,
      4,
      r.started,
    )
  }
  if (w.jail && now - w.jail.started > 2150) return shot('jail', 'Visiting hours', 'At the police station', 4)
  if (w.incident) {
    if (['snap', 'recover'].includes(w.incident.phase))
      return shot(
        'street',
        w.incident.phase === 'snap' ? 'Call disconnected' : 'Back on their feet',
        'Roadside incident',
        4,
      )
    return
  }
  if (elapsed < 800) return
  if (w.step === 'hunt') return shot('start', 'The hunt for Vince', 'The night begins', 5)
  if (w.step === 'meet' && w.surprise && now-w.surprise.at<1550)
    return shot('heist', 'Surprise, Vince!', names[w.surprise.lead] + ' caught the groom', 5)
  if (w.step === 'meet' && w.chase?.holder !== undefined && w.chase.holder >= 0)
    return shot('heist', 'Hold on to Vince', 'One very surprised groom', 4)
  if (w.step === 'road' && elapsed > 2300)
    return shot('street', 'Everyone has a plan', 'On the road', 1, 'drive')
  if (w.step === 'house' && elapsed > 3500) return shot('home', 'Not a sound', 'The last few steps', 5)
  const loc = place(w.stop)
  if (!loc) return
  if (w.step === 'places' && names.includes(s.order[0]))
    return shot('podium', loc.game, s.order[0] + ' took first', s.order[0] === me ? 4 : 1, w.stop)
  // No phone panels, holding cards, meeting codes or chat. Only game canvases.
  if (w.stop === 10) return
  if (w.step === 'race' && now - w.trackStart > 3400) return shot('event', loc.game, loc.name, 3, w.stop)
  if (w.step === 'activity' && w.goal && now - w.goal > (w.stop === 6 ? 10500 : 3200)) {
    return shot(isEvent(w.stop) ? 'event' : 'job', loc.game, loc.name, isEvent(w.stop) ? 3 : 2, w.stop)
  }
}

// Drop redundant shots before dropping a whole chapter. Keep the survivors
// in chronological order even when a late highlight replaces an earlier one.
export function trimShots(clips: Clip[], limit: number) {
  if (clips.length <= limit) return
  const count: Partial<Record<Topic, number>> = {}
  for (const c of clips) count[c.topic] = (count[c.topic] ?? 0) + 1
  let low = Infinity,
    at = 0
  for (const [i, c] of clips.entries()) {
    const n = count[c.topic] ?? 1
    const value = c.weight - (n > 1 ? 5 : 0) - (n - 1) * 3
    if (value < low) {
      low = value
      at = i
    }
  }
  return clips.splice(at, 1)[0]
}
export const memories: Clip[] = []
let key = '',
  busy = false,
  next = 0,
  saved = 0
const taken = new Set<string>()
export function clearReel() {
  for (const c of memories) URL.revokeObjectURL(c.url)
  memories.length = 0
  taken.clear()
  key = ''
  busy = false
  next = 0
  saved = 0
}
// The framebuffer is available only until the current render returns.
// Avoid continuous recording, GPU readPixels and full-size copies.
export function photograph(
  s: RoomState,
  me: string,
  now: number,
  ts: number,
  canvas: HTMLCanvasElement,
  light: boolean,
  layer?: HTMLCanvasElement,
) {
  if (busy || ts < next || !s.runId || s.phase !== 'WORLD') return
  if (s.runId !== key) {
    clearReel()
    key = s.runId
  }
  next = ts + 180
  const c = planShot(s, me, now)
  if (!c || taken.has(c.id) || (saved >= (light ? 14 : 26) && c.topic !== 'home')) return
  const width = canvas.width,
    height = canvas.height
  if (width < 4 || height < 4 || document.hidden) return
  try {
    const preview = document.createElement('canvas'),
      scale = Math.min(1, (light ? 384 : 670) / Math.max(width, height))
    preview.width = Math.round(width * scale)
    preview.height = Math.round(height * scale)
    const g = preview.getContext('2d', { alpha: false })
    if (!g) return
    g.fillStyle = '#153650'
    g.fillRect(0, 0, preview.width, preview.height)
    g.drawImage(canvas, 0, 0, preview.width, preview.height)
    if (layer?.width) g.drawImage(layer, 0, 0, preview.width, preview.height)
    busy = true
    next = ts + 1600
    taken.add(c.id)
    saved++
    const run = key
    preview.toBlob(
      (blob) => {
        if (key !== run) return
        busy = false
        if (!blob || typeof URL.createObjectURL !== 'function') return
        memories.push({ ...c, url: URL.createObjectURL(blob) })
        const old = trimShots(memories, light ? 8 : 12)
        if (old) URL.revokeObjectURL(old.url)
      },
      'image/jpeg',
      0.86,
    )
  } catch {
    // A browser may restrict canvas export. Play must continue.
    busy = false
    taken.add(c.id)
  }
}
