import type * as T from 'three'
import type { Actor } from './actors'
import { enterMs, hideFrame, inFront, type Hide } from '../shared/hiding'
import { angle, canWalk, clamp, pavement, pi, toward, type Driver, type World } from '../shared/sim'
import { insideCover } from '../shared/raid'

function ease(v: number) {
  const x = clamp(v, 0, 1)
  return x * x * (3 - 2 * x)
}

// Play the approach on the same walkable path the server used to accept the action.
// The body steps through the doors or vaults the rim, then tucks out of view.
export function enterShelter(a: Actor, g: T.Group, h: Hide, p: Driver, now: number) {
  const { depth, open, approach, leaving } = hideFrame(h, now)
  const closet = h.spot.kind === 'Closet'
  const vault = closet ? 0 : Math.sin(pi * depth)
  const phase = approach * (h.path.length - 1),
    n = Math.min(h.path.length - 2, Math.floor(phase))
  const from = h.path[n],
    to = h.path[n + 1]
  const x = from.x + (to.x - from.x) * (phase - n),
    z = from.z + (to.z - from.z) * (phase - n)
  const floor = pavement(h.spot) ? 0.145 : 0.015
  const step = Math.sin(depth * pi * 2)
  const turn = ease((depth - 0.41) / 0.54)
  const reach = open * (1 - turn)
  const tuck = closet ? 0.32 * turn : Math.min(1, turn + vault * 1.04)
  const rise = closet ? 0.13 * depth + 0.055 * Math.abs(step) : vault * 1.61 + depth * 0.2
  const travel = closet ? depth : ease((depth - 0.18) / 0.63)
  g.position.set(x + (p.x - x) * travel, floor + rise, z + (p.z - z) * travel)
  const inwards = h.spot.facing || 0
  const direction = leaving ? inwards + pi : inwards + turn * pi
  g.rotation.set(0, -direction, 0, 'YXZ')
  g.visible = depth < 0.99 || open > 0.04
  if (!g.visible || !a.j.head) return
  const b = a.j
  a.model.position.y = -tuck * 0.67
  b.chest.rotation.x = 0.32 * reach + 0.59 * tuck
  b.head.rotation.x = -0.16 * reach - 0.36 * tuck
  b.head.rotation.y = 0.37 * Math.sin(turn * pi)
  const walk = approach < 1 ? Math.sin(approach * pi * 2) : step
  for (const d of [-1, 1]) {
    const side = d < 0 ? 'R' : 'L'
    const knee = Math.max(vault * 0.82, d * walk)
    b['thigh' + side].rotation.x = -1.45 * tuck - 0.6 * d * walk - 0.41 * knee
    b['shin' + side].rotation.x = 2.09 * tuck + 0.68 * knee
    b['upper_arm' + side].rotation.set(
      -1.04 * reach - 0.26 * tuck + 0.22 * d * walk,
      0,
      d * (0.055 + 0.63 * reach),
    )
    b['forearm' + side].rotation.x = -0.13 - 0.37 * reach - 1.18 * tuck
  }
}

// Frame the outside of the hiding place. Keep the camera on the room side of
// walls and leave enough space beside the character to see an approaching patrol.
export function hideCamera(
  cam: T.PerspectiveCamera,
  w: World,
  h: Hide,
  p: Driver,
  now: number,
  yaw: number,
  pitch: number,
  reduced: boolean,
) {
  const closet = h.spot.kind === 'Closet'
  const portrait = cam.aspect < 0.84
  const leave = h.opened ?? h.exit
  const pan = reduced
    ? leave === undefined ? 1 : 0
    : ease((now - h.start - enterMs * 0.71) / 1420) *
      (leave === undefined ? 1 : 1 - ease((now - leave) / 590))
  const facing = h.inside ? h.spot.facing || 0 : toward(h.spot, p)
  const side = closet ? (Math.sign(facing) || 1) * (h.spot.z > -12 ? -1 : 1) : h.spot.x > 0 && h.spot.x < 9 ? -1 : 1
  const center = h.inside ? h.spot : p
  const aim = angle(yaw - h.yaw)
  const base = facing + side * (0.4 + 0.64 * pan)
  const distance = (portrait ? 4.56 : 4.22) + pan * 1.63
  let best = 0,
    azimuth = base
  for (const a of [base, facing + 0.5 * side, facing, facing - 0.55 * side]) {
    let length = 0
    // Start just beyond the diagonal of the shelter's padded footprint.
    for (let d = h.inside ? 1.64 : 0.35; d < distance; d += 0.23) {
      const q = { x: center.x + Math.sin(a) * d, z: center.z - Math.cos(a) * d }
      if (!canWalk(q, w.van, w) || insideCover(w, q)) break
      length = d
    }
    if (length > best) {
      best = length
      azimuth = a
    }
    if (best > distance * 0.66) break
  }
  const d = Math.max(1.25, best)
  const up = clamp(pitch + 0.12, -0.48, 0.54)
  const y = (closet ? 2.03 : 2.27) + pan * 0.21 - up
  cam.fov = portrait ? 78 : 61
  cam.updateProjectionMatrix()
  cam.position.set(center.x + Math.sin(azimuth) * d, y, center.z - Math.cos(azimuth) * d)
  const focus = h.inside ? inFront(h.spot, 0.58 + 0.58 * pan) : center
  const height = h.inside && !closet ? 1.47 : portrait ? 1.24 : 1.06
  cam.lookAt(focus.x, height + up * 0.6, focus.z)
  // Look around from this position without orbiting through walls.
  cam.rotation.reorder('YXZ')
  cam.rotation.y -= aim * pan
}
