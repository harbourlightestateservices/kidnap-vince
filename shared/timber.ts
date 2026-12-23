// Board coordinates use positive x towards the thrower's left, y upwards.
// Pins are anchored to the moving board. Their angular clock is the same
// paused round time used for the blade and target, never a rendering clock.
export const pinPatterns = 3
export const pinRadius = 0.154
export const pinValue = 13
export const laneRadius = 1.05
export const deckHeight = 0.18
export const releaseHeight = 1.68

export function pinPosition(tries: number, seconds: number, pattern?: number) {
  if (pattern === undefined || tries % 3 !== 2 || tries >= 9) return
  const side = pattern === 1 ? -1 : 1
  if (tries === 2) return { x: side * 0.593, y: pattern === 2 ? -0.266 : 0.194 }
  if (tries === 5) {
    const swing = 1.32 * Math.sin(1.61 * seconds + pattern * 2.07)
    return { x: side * 0.645 * Math.sin(swing), y: 0.57 * Math.cos(swing) }
  }
  const orbit = side * (1.97 * seconds + pattern * 2.08)
  return { x: 0.655 * Math.cos(orbit), y: 0.515 * Math.sin(orbit) }
}

// Solve the first physical contact, even on a shot too low or wide for
// the backstop. The release can move with the thrower's last step.
export function firstContact(x: number, range: number, vx: number, vy: number, vz: number) {
  const deck = (vy + Math.sqrt(vy ** 2 + 19.6 * (releaseHeight - deckHeight))) / 9.8
  const overhead = vy ** 2 - 19.6 * (5.06 - releaseHeight)
  const ceiling = vy > 0 && overhead >= 0 ? (vy - Math.sqrt(overhead)) / 9.8 : Infinity
  const divider = vx ? (laneRadius - Math.sign(vx) * x) / Math.abs(vx) : Infinity
  const board = vz > 0 ? range / vz : Infinity
  const flight = Math.max(0.001, Math.min(1.15, board, deck, divider, ceiling))
  return { flight, forward: flight === board }
}

export function arcHeight(height: number, flight: number, fraction: number) {
  return releaseHeight + (height - releaseHeight) * fraction + 4.9 * flight ** 2 * fraction * (1 - fraction)
}
