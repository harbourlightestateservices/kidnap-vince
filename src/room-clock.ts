/**
 * Interpolate room time between snapshots. A busy phone may decode an old
 * packet while the escape pointer is already in its next sweep. An older
 * estimate can slow the clock by 2% until it aligns, never reverse it.
 * Pauses, restores and speed changes take effect immediately.
 */
export class RoomClock {
  private samples: number[] = []
  private stamp = 0
  private time = 0
  private ahead = 0
  private speed = 0
  private last = -1
  constructor(private local: boolean) {}

  ping(ms: number) {
    if (this.local || !Number.isFinite(ms) || ms < 0 || ms > 500) return
    // The fastest recent echo best approximates the underlying route.
    // A renderer stall or a suspended tab can distort an individual ping.
    this.samples.push(ms)
    if (this.samples.length > 5) this.samples.shift()
  }

  read(at: number) {
    const elapsed = Math.max(0, at - this.stamp) * this.speed
    return this.time + elapsed - Math.min(this.ahead, elapsed * 0.02)
  }

  freeze(at: number) {
    this.sync(this.read(at), 0, at)
    this.samples.length = 0
  }

  sync(now: number, speed: number, received: number) {
    const delay = this.samples.length ? Math.min(...this.samples) * 0.5 : 0
    const target = now + delay * speed
    // A solo simulation intentionally caps its step on slow frames.
    const running = !this.local && speed > 0 && this.speed === speed && now >= this.last
    this.ahead = running ? Math.max(0, this.read(received) - target) : 0
    this.time = target + this.ahead
    this.last = now
    this.speed = speed
    this.stamp = received
  }
}
