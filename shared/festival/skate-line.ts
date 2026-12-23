import { clamp } from './sports-rules'

// d is distance in metres along the direction of travel. Zero is the lip.
export type Feature = 'stairs' | 'ledge' | 'rail' | 'hip' | 'pipe' | 'gap' | 'launch'
export interface Spot {
  marker: number
  kind: Feature
  name: string
  x: number
  z: number
  yaw: number
  height: number
}
const right = -Math.PI / 2,
  back = -Math.PI
export const spots: readonly Spot[] = [
  { marker: 1, kind: 'stairs', name: 'Seven stair', x: -28, z: 29, yaw: 0, height: 1.19 },
  { marker: 2, kind: 'ledge', name: 'Picnic box', x: -28, z: 6, yaw: 0, height: 0.61 },
  { marker: 3, kind: 'rail', name: 'Flat bar', x: -28, z: -17, yaw: 0, height: 0.6 },
  { marker: 6, kind: 'hip', name: 'Pyramid hip', x: -28, z: -40, yaw: 0, height: 1.22 },
  { marker: 7, kind: 'launch', name: 'Harbour kicker', x: -14, z: -56, yaw: right, height: 0.97 },
  { marker: 11, kind: 'stairs', name: 'Double set', x: 0, z: -37, yaw: back, height: 1.44 },
  { marker: 4, kind: 'pipe', name: 'Halfpipe', x: 0, z: -6, yaw: back, height: 2.66 },
  { marker: 8, kind: 'ledge', name: 'Hubba ledge', x: 0, z: 24, yaw: back, height: 0.83 },
  { marker: 9, kind: 'rail', name: 'Long grind', x: 14, z: 42, yaw: right, height: 0.72 },
  { marker: 5, kind: 'gap', name: 'Dock gap', x: 28, z: 28, yaw: 0, height: 1.2 },
  { marker: 10, kind: 'pipe', name: 'Vert final', x: 28, z: -10, yaw: 0, height: 3.47 },
]
const { PI, cos, max } = Math
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v))
// Coordinates shared with the hard surfaces in the park mesh. Rounding
// the last part of the lip avoids the vertical tangent of a perfect circle.
export function terrain(q: Spot, d: number) {
  const h = q.height
  if (q.kind === 'pipe') {
    if (d < -11) return h * smooth((d + 15.5) / 4.5)
    if (d < -10) return h
    if (d < 0) {
      const a = clamp(max(-d - 6.15, d + 3.85) / 3.85)
      return h * (1 - cos(PI * a * 0.5))
    }
    return h * (1 - smooth((d - 0.72) / 7.68))
  }
  if (q.kind === 'stairs' || q.kind === 'gap') {
    if (d < 0) return h * smooth((d + (q.kind === 'gap' ? 5.6 : 9)) / (q.kind === 'gap' ? 4.5 : 5.3))
    return q.kind === 'stairs'
      ? h * (1 - clamp(d / (q.height > 1.3 ? 4.72 : 3.36)))
      : h * (1 - smooth((d - 3.1) / 4.9))
  }
  if (q.kind === 'ledge' || q.kind === 'rail') return h
  if (d <= 0) return h * clamp(1 + d / 5.2)
  return q.kind === 'hip' ? h * (1 - clamp((d - 1.65) / 5.2)) : h * (1 - clamp(d / 2.3))
}
