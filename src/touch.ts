export type PedalZone = { key: string; left: number; right: number }

// Distances are CSS pixels. Keep the centre forgiving without losing fine movement.
export function stickInput(dx: number, dy: number, rail: boolean, gain = 1): [number, number] {
  if (rail) {
    const amount = Math.min(1, (Math.max(0, Math.abs(dx) - 5) * gain) / 46)
    return [amount ? Math.sign(dx) * amount * (0.55 + 0.45 * amount) : 0, 0]
  }
  const r = Math.hypot(dx, dy)
  if (r <= 6) return [0, 0]
  const speed = Math.min(1, (r - 6) / 35)
  // Small cross-axis slips should not send a player sideways through a doorway.
  const x = Math.abs(dx) < r * 0.16 ? 0 : dx,
    y = Math.abs(dy) < r * 0.16 ? 0 : -dy
  const length = Math.hypot(x, y)
  return [x ? (speed * x) / length : 0, y ? (speed * y) / length : 0]
}

export function touchLook(dx: number, dy: number, width: number, precision: boolean): [number, number] {
  const scale = Math.min(1.12, Math.max(0.85, 390 / width))
  const horizontal = Math.abs(dx) > Math.abs(dy) * 3
  const vertical = Math.abs(dy) > Math.abs(dx) * 3
  return [
    dx * (precision ? 0.0045 : 0.0086) * scale * (vertical ? 0.32 : 1),
    -dy * (precision ? 0.0038 : 0.0051) * scale * (horizontal ? 0.28 : 1),
  ]
}

// Let a thumb slide from gas to brake without lifting. Reverse requires a new press.
export function pedalAt(zones: PedalZone[], x: number, current: string) {
  const hit = zones.find((z) => x >= z.left + 2 && x <= z.right - 2)?.key
  if (!hit) return current
  if (hit === 'KeyS' && current !== 'KeyS') return 'Space'
  return hit
}

// In van-local coordinates. Only point straight at the handle once on its side.
export function vanApproach(x: number, z: number): [number, number] {
  if (x <= -1.55 || (x < -1.25 && z > -3.3 && z < 3.3)) {
    return Math.abs(z + 1.01) < 1.62 ? [-1.09, -1.01] : [-1.7, -1]
  }
  if (x > 1.25 && z > -3.74) return [2, -4.2]
  if (z > 3.3 && x <= 1.25) return [-2, 4.2]
  return [-2, -4.2]
}
