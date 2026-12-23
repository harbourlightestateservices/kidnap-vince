import type { PerspectiveCamera } from 'three'

// The street rigs use the same scale factors for their eyes and their stance.
export const walkerScale = [1, 0.94, 1.034, 0.956, 0.984, 0.993, 0.92, 1.02]
const clip = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const smooth = (t: number) => t * t * (3 - 2 * t)
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// Read only a few milliseconds of already decoded voice. This does not open
// a microphone or require another audio node per passer-by.
export function speechLevel(samples: Float32Array, rate: number, seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0 || seconds * rate >= samples.length) return 0
  const mid = Math.floor(seconds * rate)
  const first = Math.max(0, mid - Math.floor(rate * 0.02))
  const end = Math.min(mid + Math.floor(rate * 0.036), samples.length)
  let energy = 0,
    count = 0
  for (let i = first; i < end; i += 11) {
    energy += samples[i] * samples[i]
    count++
  }
  return clip((Math.sqrt(energy / Math.max(1, count)) - 0.003) * 8.5, 0, 1)
}

export function expression(id: number, ms: number, speech: number) {
  // Quick close, more leisurely open. A second harmonic makes the pauses
  // irregular but deterministic across peers and skipped animation frames.
  const period = 3350 + (Math.abs(id * 419) % 1580)
  const t = ms + (Math.abs(859.73 * id) % period) + Math.sin(ms * 0.0013 + id) * 116
  const phase = ((t % period) + period) % period
  const blink = phase < 49 ? smooth(phase / 49) : smooth(clip((194 - phase) / 145, 0, 1))
  const mouth = clip(speech, 0, 1)
  return {
    blink,
    mouth,
    shape: 0.91 + 0.16 * Math.sin(ms * 0.019 + id),
    nod: mouth * 0.053 + 0.014 * Math.sin(ms * 0.005 + id),
  }
}

export type FrameSubject = {
  id: number
  x: number
  z: number
  eye: number
  story: boolean
  artist: boolean
  openedMs?: number
  // Fraction of the screen above or to the left of the response menu.
  edge: number
  bottom: boolean
}

export class DialogueCamera {
  private subject?: number
  private focus = 0
  private originalNear?: number
  private near = 0
  private yaw = 0
  private pitch = 0
  private fov = 0
  private backup = 0
  private alongX = 0
  private alongZ = 0
  follow(cam: PerspectiveCamera, q: FrameSubject | undefined, dt: number, reduced: boolean) {
    const first = q && this.subject !== q.id
    if (q) {
      const dx = q.x - cam.position.x,
        dz = q.z - cam.position.z
      const range = Math.hypot(dx, dz)
      const azimuth = range > 0.02 ? Math.atan2(dx, -dz) : -cam.rotation.y
      const back = Math.max(0, 0.93 - range)
      const d = Math.max(0.93, range)
      const edge = clip(q.edge, 0.25, 0.93)
      const x = q.bottom ? 0.5 : edge * 0.5
      const y = q.bottom ? edge * 0.53 : 0.32
      const span = q.artist
        ? q.bottom
          ? 2.2 / edge
          : 2.65
        : q.bottom
          ? Math.max((q.story ? 0.61 : 0.755) / edge, (q.story ? 0.72 : 0.81) / cam.aspect)
          : Math.max(q.story ? 1.17 : 1.53, 0.8 / (cam.aspect * edge))
      const fov = clip((Math.atan2(span / 2, d) * 360) / Math.PI, 18, 115)
      const tan = Math.tan((fov * Math.PI) / 360)
      const u = (2 * x - 1) * cam.aspect * tan,
        v = (1 - 2 * y) * tan
      const altitude = Math.atan2(q.eye - cam.position.y, d)
      const pitch =
        Math.asin(clip((Math.sin(altitude) * Math.hypot(u, v, 1)) / Math.hypot(v, 1), -0.98, 0.98)) -
        Math.atan(v)
      const yaw = Math.atan2(u, Math.cos(pitch) - v * Math.sin(pitch)) - azimuth
      const damp = first || reduced ? 1 : 1 - Math.exp(-dt / 88)
      // A lamp post or another local can stand between the two heads.
      // Move the near plane just short of the speaker, allowing for the
      // off-axis framing of the face beside or above the reply sheet.
      this.originalNear ??= cam.near
      const depth = Math.hypot(d, q.eye - cam.position.y) / Math.hypot(u, v, 1)
      const clearance = q.artist ? 0.71 : 0.43
      this.near += (Math.max(this.originalNear, depth - clearance) - this.near) * damp
      this.yaw += turn(yaw - this.yaw) * damp
      this.pitch += (pitch - this.pitch) * damp
      this.fov += (fov - this.fov) * damp
      this.backup += (back - this.backup) * damp
      this.alongX = Math.sin(azimuth)
      this.alongZ = -Math.cos(azimuth)
      this.subject = q.id
    }
    // A cold GPU or a suspended browser can skip several frames after the
    // sheet opens. Catch up to the visible UI despite the simulation dt cap.
    const time = q ? Math.max(this.focus * 365 + dt, q.openedMs ?? 0) / 365 : this.focus - dt / 252
    this.focus = reduced ? Number(!!q) : clip(time, 0, 1)
    if (!this.focus) {
      this.subject = undefined
      if (this.originalNear !== undefined) {
        cam.near = this.originalNear
        this.originalNear = undefined
        cam.updateProjectionMatrix()
      }
      return
    }
    const f = smooth(this.focus)
    cam.position.x -= f * this.backup * this.alongX
    cam.position.z -= f * this.backup * this.alongZ
    if (this.originalNear !== undefined) cam.near = this.originalNear + (this.near - this.originalNear) * f
    cam.fov += (this.fov - cam.fov) * f
    cam.rotation.y += turn(this.yaw - cam.rotation.y) * f
    cam.rotation.x += (this.pitch - cam.rotation.x) * f
    cam.updateProjectionMatrix()
  }
}
