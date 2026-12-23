import type { Controls } from './drive'
import type { World } from '../shared/sim'
import { photoFrame } from '../shared/album'
import './field-camera.css'

// Only the game canvas is captured. The server receives an ordinary control
// with the player's heading and venue ID, never an image.
const film = new Map<number, { author: number; src: string }>()
let seed: number | undefined
export function resetFilm() {
  seed = undefined
  film.clear()
}
export function negative(w: World, id: number) {
  if (seed !== w.voiceSeed) return
  const picture = film.get(id)
  if (picture && w.city?.album?.[id] === picture.author) return picture.src
}
function take(c: Controls) {
  const w = c.state?.world
  if (!w || !c.active()) return
  const f = photoFrame(w, c.me, c.yaw, c.pitch)
  if (!f?.ready) return
  const world = document.getElementById('world') as HTMLCanvasElement | null
  if (seed !== w.voiceSeed) resetFilm()
  seed = w.voiceSeed
  try {
    if (world && world.width && world.height) {
      const scale = Math.min(1, 960 / Math.max(world.width, world.height))
      const photo = document.createElement('canvas')
      photo.width = Math.max(1, Math.round(scale * world.width))
      photo.height = Math.max(1, Math.round(scale * world.height))
      const ctx = photo.getContext('2d')
      if (ctx) {
        ctx.drawImage(world, 0, 0, photo.width, photo.height)
        const src = photo.toDataURL('image/jpeg', 0.87)
        if (src.startsWith('data:image/jpeg')) film.set(f.id, { author: c.me, src })
      }
    }
  } catch {
    // A browser that blocks canvas exports must still allow the job.
  }
  c.act('snap:' + f.id)
}
export function photoHud(c: Controls, enabled: boolean) {
  const w = c.state?.world
  let viewer = document.getElementById('streetCamera')
  const f =
    enabled && w?.city?.photoPins?.[c.me] !== undefined && c.active() && photoFrame(w!, c.me, c.yaw, c.pitch)
  if (!f || f.distance > 32 || document.querySelector('#cell:not([hidden]),#contents:not([hidden])')) {
    if (viewer) viewer.hidden = true
    return
  }
  if (w!.people[c.me].seat >= 0 || f.distance > 22) {
    if (viewer) viewer.hidden = true
    return f
  }
  if (!viewer) {
    viewer = document.createElement('div')
    viewer.id = 'streetCamera'
    viewer.innerHTML =
      '<i aria-hidden="true"></i><button type="button" aria-keyshortcuts="N" id="shutter"><kbd>N</kbd><span></span></button>'
    document.getElementById('fp')!.append(viewer)
    viewer.querySelector('button')!.onclick = () => take(c)
  }
  viewer.hidden = false
  viewer.classList.toggle('framed', f.ready)
  const button = viewer.querySelector('button')!
  button.disabled = !f.ready
  const label = button.querySelector('span')!
  const message = f.hint || 'Take photo'
  if (label.textContent !== message) label.textContent = message
  return f
}
