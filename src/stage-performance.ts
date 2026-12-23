interface Device {
  width: number
  height: number
  cores?: number
  touch?: boolean
  memory?: number
  saveData?: boolean
}

export function deviceBudget(d: Device) {
  const mobile = d.touch && Math.min(d.width,d.height) <= 680
  const tight = (d.memory ?? 8) <= 2 || (!!d.touch && (d.cores || 8) <= 4 && (d.memory ?? 4) <= 4)
  return {
    low: !!mobile || !!d.saveData || tight || d.width <= 680,
    msaa: !tight,
    loads: tight || d.saveData ? 2 : 3,
  }
}

export function graphicsDefaults() {
  const nav = globalThis.navigator as (Navigator & {
    deviceMemory?: number
    connection?: { saveData?: boolean }
  }) | undefined
  return deviceBudget({
    width: globalThis.innerWidth || 1280,
    height: globalThis.innerHeight || 720,
    touch: !!nav?.maxTouchPoints,
    cores: nav?.hardwareConcurrency,
    memory: nav?.deviceMemory,
    saveData: nav?.connection?.saveData,
  })
}

// Keep the 3D back buffer bounded independently of HTML, touch coordinates and
// the event HUD. A large Retina/4K monitor shouldn't allocate a 6K MSAA buffer.
export function renderScale(
  width: number,
  height: number,
  density: number,
  low: boolean,
  software: boolean,
  scale: number,
) {
  const area = software ? 450_000 : low ? 980_000 : 2560 * 1440
  const edge = software ? 1536 : low ? 2048 : 3584
  return (
    Math.min(
      density || 1,
      software ? 0.78 : low ? 1 : 1.65,
      Math.sqrt(area / (width * height)),
      edge / Math.max(width, height),
    ) * scale
  )
}

// First reduce fill cost, then hold a stable 30 Hz without another resize.
// The final step is reserved for devices that are still missing that target.
const scales = [1, 0.86, 0.73, 0.73, 0.6]
const windowMs = 1800

/** A presentation clock only. Never advances simulation, controls or network time. */
export class FrameBudget {
  private level = 0
  private scene = ''
  private limited = false
  private dial = false
  private next = 0
  private previous = -1
  private fastDisplay = false
  private warm = 0
  private start = -1
  private frames = 0
  private busy = 0
  private work = 0
  private good = 0
  private poor = 0
  private lastUpgrade = -Infinity
  private retry = 0

  get scale() {
    return scales[this.level]
  }
  get economy() {
    return this.level >= 2
  }
  get target() {
    if (this.dial) return 15
    return !this.scene || this.limited || this.level >= 3 ? 30 : 60
  }

  pause() {
    this.previous = -1
    this.fastDisplay = false
  }
  private settle(ts: number) {
    this.start = -1
    this.warm = ts + 850
    this.poor = this.good = 0
    this.next = ts
  }

  due(ts: number, scene: string, limited: boolean, dial = false) {
    if (this.dial !== dial) {
      this.dial = dial
      this.settle(ts)
    }
    const delta = ts - this.previous
    if (limited !== this.limited) {
      this.limited = limited
      this.level = this.retry = 0
      this.lastUpgrade = -Infinity
      this.previous = -1
    }
    if (this.previous < 0 || delta > 3000 || scene !== this.scene) {
      // A tab switch or scene load discards missed frames, never banks them.
      this.settle(ts)
      this.scene = scene
    } else if (delta > 350 && this.start >= 0) {
      // One long GC or upload must not count as a window of missed frames.
      // Repeated stalls still contribute, even on software-only rendering.
      this.start += delta - 350
    } else if (delta > 0 && delta < 22) {
      this.fastDisplay = true
    }
    this.previous = ts
    if (ts + 0.8 < this.next) return false
    const period = 1000 / this.target
    // Carry fractional drift on 90/120/144 Hz panels, including small RAF jitter.
    this.next = (ts - this.next >= period - 0.8 ? ts : this.next) + period
    return true
  }

  record(ts: number, cost: number) {
    if (this.dial || !this.scene || ts < this.warm) return
    if (this.start < 0) {
      this.start = ts
      this.frames = this.busy = this.work = 0
      return
    }
    const period = 1000 / this.target
    this.frames++
    this.work += Math.min(period * 2, cost)
    if (cost > period * 0.78) this.busy++
    const elapsed = ts - this.start
    if (elapsed < windowMs) return

    // Delivered frames account for GPU back pressure. CPU time also catches
    // devices meeting the deadline with little headroom for touch or sound.
    const fps = (this.frames * 1000) / elapsed
    const capped = !this.fastDisplay && fps >= 28 && fps < 32 && this.target === 60
    const fraction = fps / (capped ? 30 : this.target)
    const busy = this.busy / this.frames
    this.poor = fraction < 0.82 || busy > 0.3 ? this.poor + 1 : 0
    this.good = fraction > 0.955 && busy < 0.03 && this.work / this.frames < period * 0.58 ? this.good + 1 : 0
    this.start = -1
    if ((fraction < 0.58 || this.poor >= 2) && this.level < scales.length - 1) {
      if (ts - this.lastUpgrade < 7200) this.retry = ts + 45000
      this.level += this.limited && this.level === 2 ? 2 : 1
    } else if (this.good >= 7 && this.level > 0 && ts >= this.retry) {
      this.lastUpgrade = ts
      this.level -= this.limited && this.level === 4 ? 2 : 1
    } else return
    this.settle(ts)
    this.next = ts + 1000 / this.target
  }
}
