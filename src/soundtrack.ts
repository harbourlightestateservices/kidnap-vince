import {
  boardGames,
  gym,
  court,
  surf,
  wake,
  ski,
  snowboard,
  skate,
  wingsuit,
  toboggan,
  paraglide,
  peak,
  forest,
} from '../shared/city'
import type { RoomState } from '../shared/data'
import { weatherFront } from '../shared/weather'
import type { Timbre } from './instruments'

export const tempos = {
  toast: 102,
  drive: 112,
  coast: 94,
  lounge: 84,
  rush: 126,
  lift: 105,
  escape: 138,
  hush: 72,
}
export type Style = keyof typeof tempos
export type Setting = 'quiet' | 'street' | 'summit' | 'sea' | 'inside' | 'crowd' | 'air' | 'garden'
export interface Mix {
  style: Style
  setting: Setting
  duck: boolean
  pressure: boolean
  rain: number
  foot: false | 'boot' | 'shoe' | 'sand'
  muffled: boolean
  x: number
  z: number
  yaw: number
  hidden: boolean
}
const mountain = [ski, snowboard, toboggan, paraglide, wingsuit, peak]
const sports = [court, gym, skate]
const soaring = [paraglide, wingsuit]
export function mixScene(s: RoomState | null, i: number, clock = 0): Mix {
  const w = s?.phase === 'WORLD' ? s.world : undefined
  const m: Mix = {
    style: 'toast',
    setting: 'quiet',
    duck: false,
    pressure: false,
    rain: 0,
    foot: false,
    muffled: false,
    x: 0,
    z: 0,
    yaw: 0,
    hidden: false,
  }
  if (s?.phase === 'PAINTBALL' && s.paint) {
    const game = s.paint
    const p = game.players.find(a => a.seat === i)
    if (game.finish) return m
    if (clock < game.intro) {
      const age = clock - game.start
      m.style = age < 15400 ? 'hush' : age < 24000 ? 'escape' : age < 36800 ? 'hush' : 'drive'
      m.muffled = age < 15400 || (age >= 24000 && age < 42500)
      m.setting = m.muffled ? 'inside' : 'street'
      return m
    }
    m.style = clock < game.go ? 'coast' : 'rush'
    m.pressure = game.end - clock <= 60000
    m.setting = 'sea'
    if (p) {
      m.x = p.x
      m.z = p.z
      m.yaw = p.yaw
      if (p.hp && Math.abs(p.vy) < 0.5 && !p.move) m.foot = 'shoe'
    }
    return m
  }
  if (!s || !w) return m
  const p = w.people[i] ?? w.people[0]
  if (!p) return m
  const visit = w.step === 'road' && !w.raid && !w.incident && !w.jail ? w.city?.guests?.[i] : undefined
  const who = visit ?? p,
    place = visit?.place
  m.x = who.x
  m.z = who.z
  m.yaw = who.yaw
  m.duck = !!(p.phone?.talk || p.phone?.state === 'call' || p.ring)
  m.pressure = s.sus >= 76
  m.hidden = !!w.raid?.hidden[i]
  const aboard = !visit && p.seat >= 0 && !w.raid?.pursuit
  m.muffled = aboard || m.hidden
  if (w.raid || w.jail || w.incident) {
    m.style = w.jail || m.hidden ? 'hush' : 'escape'
    m.setting = w.raid?.pursuit?.kind === 'sea' ? 'sea' : w.jail || p.inside ? 'inside' : 'street'
    if (!w.raid?.pursuit && !aboard && !m.hidden) m.foot = 'shoe'
    return m
  }
  if (w.step === 'house') {
    m.style = 'hush'
    m.foot = 'shoe'
    return m
  }
  if (w.step === 'morning' || w.step === 'prizes' || w.step === 'places') return m
  if (place !== undefined || w.step === 'grid' || w.step === 'activity' || w.step === 'race') {
    const n = place ?? w.stop
    const inSession =
      !!visit?.session && !!w.city?.sessions?.some((s) => s.id === visit.session && s.stage === 'playing')
    const playing = place === undefined || inSession
    if (!playing) m.foot = 'shoe'
    if (n === 6 || n === wake || n === surf) {
      m.style = 'coast'
      m.setting = 'sea'
    } else if (n === 14 || mountain.includes(n)) {
      m.style = 'lift'
      m.setting = n === 14 || (soaring.includes(n) && playing) ? 'air' : 'summit'
    } else if (n === 13 || n === forest) {
      m.style = 'coast'
      m.setting = 'garden'
    } else if (n === 10 || n === boardGames || n === 11) {
      m.style = 'lounge'
      m.setting = 'inside'
    } else if ([0, 2, 8, 12, 15, ...sports].includes(n)) {
      m.style = 'rush'
      m.setting = n === 2 ? 'inside' : 'crowd'
    } else {
      m.style = n === 4 ? 'toast' : 'lounge'
      m.setting = 'inside'
    }
    return m
  }
  m.style = aboard ? 'drive' : 'coast'
  m.setting = m.z < -535 ? 'summit' : m.z > -85 ? 'sea' : 'street'
  if (m.setting === 'summit') m.style = 'lift'
  if (!aboard && p.kart < 0) m.foot = s.season === 2 ? 'sand' : 'boot'
  if (s.season === 3 && w.city) {
    const x = w.city.done.length / w.city.target
    m.rain = w.city.clock ? weatherFront(w.city.clock) : Math.max(0, Math.min(1, (x - 0.124) / 0.165, (0.5 - x) / 0.124))
  }
  return m
}

export type Hit = { sound: Timbre; pitch: number; length: number; level: number; pan: number; offset: number }
// Each chart contains the bass note and a close upper voicing. The guitar,
// mallets and electric piano pass the same little four-note figure back and forth.
const chords = [
  [38, 53, 60, 64, 69], // Dm9
  [43, 53, 59, 62, 69], // G9
  [36, 52, 59, 62, 67], // Cmaj9
  [41, 52, 57, 60, 67], // Fmaj9
  [34, 53, 57, 60, 62], // Bbmaj9
  [33, 52, 55, 61, 64], // A7
  [40, 55, 59, 62, 67], // Em7
  [33, 55, 60, 64, 71], // Am9
  [31, 50, 57, 60, 65], // G9sus
  [38, 55, 60, 65, 69], // Dm11
]
const charts: Record<Style, number[]> = {
  toast: [0, 1, 2, 7, 0, 1, 3, 5],
  drive: [0, 0, 1, 8, 3, 6, 0, 5],
  lounge: [3, 6, 7, 0, 4, 8, 2, 2],
  coast: [2, 3, 6, 7, 0, 8, 3, 1],
  rush: [7, 7, 3, 1, 0, 0, 8, 5],
  lift: [3, 2, 8, 7, 3, 6, 9, 8],
  escape: [0, 0, 4, 0, 0, 4, 9, 5],
  hush: [9, 3, 7, 7, 4, 4, 6, 5],
}
const rhythm: Record<Style, number[]> = {
  toast: [0, 6, 10, 15],
  drive: [0, 3, 7, 10, 14],
  coast: [0, 7, 10],
  lounge: [0, 6, 11],
  rush: [0, 4, 7, 10, 12, 15],
  lift: [0, 8, 14],
  escape: [0, 2, 4, 7, 8, 10, 12, 14],
  hush: [0],
}
export function scoreStep(style: Style, bar: number, n: number, pressure: boolean): Hit[] {
  const notes: Hit[] = []
  const chord = chords[charts[style][bar % 8]],
    bass = chord[0]
  const p = (sound: Timbre, pitch: number, length: number, level: number, pan = 0, offset = 0) =>
    notes.push({ sound, pitch, length, level, pan, offset })
  const mellow = style === 'lounge' || style === 'coast',
    urgent = style === 'rush' || style === 'escape'
  const landscape = style === 'lift',
    chase = style === 'escape'
  const beat = 60 / tempos[style]
  const variant = Math.floor(bar / 8) % 4
  if (style === 'hush') {
    if (n === 0) p('pad', bass + 12, 2.85, 0.22, -0.15)
    if (n === (bar % 2 ? 11 : 6)) p('felt', chord[2 + (bar % 3)], 0.74, 0.28, 0.3)
    if (n === 15 && bar % 4 === 3) p('mute', chord[1] + 12, 0.22, 0.12, -0.42)
    if (pressure && n % 8 === 0) p('kick', 54, 0.26, 0.24)
    return notes
  }
  // Backbeat, with a snare pickup at the end of each eight-bar section.
  if (urgent ? n % 4 === 0 : n === 0 || n === 10 || (!mellow && !landscape && n === 7))
    p('kick', mellow ? 58 : 60, 0.34, mellow ? 0.51 : 0.86)
  if (n === 4 || n === 12) {
    p(mellow ? 'brush' : chase ? 'snare' : 'clap', mellow ? 55 : 59, 0.27, mellow ? 0.5 : 0.6, 0.035)
    if (urgent) p('snare', 60, 0.3, 0.41, -0.14, 0.009)
  }
  if (n % 4 === 2 || (!landscape && n % 2 === 0 && !mellow) || ((pressure || urgent) && n === 15)) {
    p(
      n === 14 && bar % 2 ? 'brush' : 'hat',
      n === 6 ? 59 : 62,
      0.145,
      (n % 4 === 2 ? 0.32 : 0.16) * (mellow ? 0.76 : 1),
      n < 8 ? 0.36 : -0.28,
    )
  }
  if (bar % 8 === 7 && (n === 11 || n === 14 || n === 15))
    p('snare', 58 + (n % 3), 0.18, 0.12 + (n - 10) * 0.049, 0.17)
  if (rhythm[style].includes(n)) {
    const fifth = chase ? n === 7 : n === 7 || (n === 10 && bar % 2 === 1)
    p(
      'bass',
      bass + (n === 15 ? 12 : fifth ? 7 : 0),
      beat * (n === 0 ? 1.27 : urgent ? 0.42 : 0.7),
      chase ? 0.69 : 0.59,
    )
  }
  if (chase) {
    if (n % 4 === 1) p('mute', chord[n === 13 ? 4 : 2], 0.16, 0.38, n === 1 ? -0.48 : 0.38)
    if (n === 0 || n === 8) p('pad', chord[n === 0 ? 1 : 2], 1.27, 0.21, 0.07)
    if (bar % 4 === 3 && n % 2 === 0) p('steel', chord[1 + ((n / 2) % 4)] + 12, 0.2, 0.17, 0.2)
    return notes
  }
  if (landscape && n === 0) {
    p('pad', chord[1], 2.52, 0.32, -0.45)
    p('pad', chord[3], 2.6, 0.26, 0.45)
  }
  if (
    n === (mellow ? 0 : 2) ||
    n === (landscape ? 11 : mellow ? 10 : 8) ||
    (!mellow && !landscape && n === 14)
  ) {
    const held = mellow ? beat * 1.61 : landscape ? beat * 0.63 : n === 2 ? beat * 0.85 : beat * 0.39
    for (let j = 1; j <= 3; j++)
      p(
        urgent ? 'mute' : mellow && variant === 1 ? 'felt' : 'keys',
        chord[j],
        held,
        0.195,
        (j - 2) * 0.38,
        j * 0.009,
      )
  }
  const melody = landscape ? [0, 3, 6, 10, 12, 15] : bar % 2 ? [1, 6, 9, 12, 14] : [3, 7, 10, 15]
  const slot = melody.indexOf(n)
  // Leave space for diegetic cues and for the answer to each phrase.
  if (slot >= 0 && (landscape || (variant !== 2 && ((bar + 1) % 4 !== 0 || slot < 2)))) {
    const degrees = bar % 2 ? [3, 2, 4, 3, 1, 2] : [2, 3, 1, 2, 4, 3]
    const pitch = chord[degrees[(slot + variant) % 6]] + (landscape || bar % 2 === 0 ? 12 : 0)
    p(
      style === 'coast' || landscape ? 'steel' : urgent ? 'mute' : bar % 2 ? 'keys' : 'felt',
      pitch,
      0.29 + ((slot + 1) % 3) * 0.09,
      landscape ? 0.25 : 0.27,
      bar % 2 ? -0.27 : 0.29,
      0.018,
    )
  }
  return notes
}
