import { bullPush, bullShift } from './activities.ts'
import { clamp, type World } from './sim.ts'

// Every mat runs the same motor program. Derive it from the saved night and
// round so the announcer, pistons, bot riders and server all see the same kick.
type Ring = Pick<World, 'voiceSeed' | 'round'>
export const program = (w: Ring) => (((w.voiceSeed ?? 0) + (w.round ?? 0)) >>> 0) % 3
export const programs = ['Crosswind', 'Double kick', 'Rip tide']

const beats = [6.4, 10.4, 14.1, 17.9, 21.4, 24.6, 27.4, 30.9, 34.05, 37.5,
  40.7, 43.25, 45.7, 48.4, 50.85, 53.35, 55.9, 58.45]
const sequences = [
  // Lean towards the horns (+) or sit back (-). The lateral jolt can
  // repeat on either rein even when the fore/aft direction switches.
  [1, -1, 1, -1, -1, 1, 1, -1],
  [1, 1, -1, -1, 1, -1, -1, 1],
  [1, -1, -1, 1, -1, 1, -1, 1],
]
const turns = [1, -1, -1, 1, -1, 1, 1, -1]
const tracks = sequences.map((sequence, k) =>
  beats.map((at, i) => {
    const heat = Math.floor(at / 20)
    const due = at + (i === 0 ? 0 : k === 1 ? (i % 2 ? -0.22 : 0.22) : k === 2 ? 0.29 * turns[i % 8] : 0)
    const twin = (k === 1 && i > 1 && i % 2 === 0) || (heat === 2 && i % 3 === 0)
    return { id: i + 1, due, heat, lean: sequence[i % 8], side: turns[(i + k) % 8], twin,
      warning: 1.48 - heat * 0.21 }
  }),
)

export function nextBuck(w: Ring, seconds: number, since = 0) {
  for (const b of tracks[program(w)]) {
    if (b.due + 0.82 < seconds || b.due < since + 1.21) continue
    if (b.due - seconds <= b.warning) return b
    break
  }
}

const wave = (t: number) => t > 0 && t < 1 ? Math.sin(Math.PI * t) ** 2 : 0

export function rodeo(w: Ring, seconds: number, since = 0) {
  const b = nextBuck(w, seconds, since)
  const age = b ? seconds - b.due : 0
  const load = b ? wave((age + 0.86) / 0.98) : 0
  const hit = b ? wave((age + 0.04) / 0.38) : 0
  const second = b?.twin ? wave((age - 0.32) / 0.39) : 0
  const level = b?.heat ?? 0, side = b?.side ?? 0, lean = b?.lean ?? 0
  const thrust = hit + 0.78 * second
  const swing = side * ((0.64 + 0.16 * level) * (hit - 0.86 * second) - load * 0.24)
  const base = bullPush(seconds, since)
  const shift = seconds < 7.2 ? bullShift(seconds, since)
    : lean * clamp(0.71 * load + 0.9 * thrust + (b ? 0.44 * wave((age + 1.06) / 1.88) : 0), 0, 1)
  return {
    buck: b, shift, force: base + swing,
    lift: (0.118 + 0.022 * level) * thrust - 0.069 * load,
    pitch: lean * (-0.103 * load + 0.229 * thrust),
    twist: side * (0.161 * load - 0.218 * thrust),
  }
}
