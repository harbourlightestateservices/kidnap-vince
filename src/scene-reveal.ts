import type { RoomState } from '../shared/data'
import { visiting } from '../shared/visits'

type Place = number | 'street' | 'home' | 'podium' | 'transport' | 'ride'

// Apply a short fade to the 3D image only, after the new scene has drawn.
// Never delay play, dim the controls, or take a screenshot of the old scene.
export class SceneReveal {
  private last?: Place
  private animation?: Animation
  private started = -Infinity

  reset() {
    this.animation?.cancel()
    this.animation = undefined
    this.last = undefined
  }

  drawn(canvas: HTMLCanvasElement, s: RoomState | null | undefined, i: number, ts: number, reduced: boolean) {
    const w = s?.world
    const p = w?.people[i]
    if (
      s?.phase !== 'WORLD' ||
      !w ||
      !p ||
      reduced ||
      w.raid ||
      w.incident ||
      p.ring ||
      w.chase ||
      p.phone?.state === 'call' ||
      p.buzz?.blackout
    ) {
      if (this.last !== undefined) this.reset()
      return
    }
    const room = visiting(w, i)
    const scene: Place = room
      ? room.ride
        ? 'transport'
        : room.place
      : w.step === 'places'
        ? 'podium'
        : w.step === 'house'
          ? 'home'
          : w.step === 'grid' || w.step === 'race' || w.step === 'activity' || p.inside
            ? w.stop
            : p.seat >= 0
              ? 'ride'
              : 'street'
    if (scene === this.last) return
    const previous = this.last
    this.last = scene
    if (previous === undefined || ts - this.started < 600) return
    this.started = ts
    this.animation = canvas.animate?.([{ opacity: 0.74 }, { opacity: 1 }], {
      duration: 180,
      easing: 'ease-out',
    })
  }
}
