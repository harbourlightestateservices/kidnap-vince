import { overlapsRide } from './fleet.ts'
import { footObstacle } from './footing.ts'
import { insideCover } from './raid.ts'
import { canWalk, type Driver, type Point, type World } from './sim.ts'

export function clearStep(w: World, p: Driver, q: Point, vault = false) {
  return (
    canWalk(q, w.van, w, !p.inside && p.z < -23.52, vault) &&
    !insideCover(w, q) &&
    (!(w.step === 'hunt' || w.step === 'road' || w.raid?.pursuit?.kind === 'road') ||
      !w.fleet?.some((v, k) => k > 0 && overlapsRide(w, v, q)))
  )
}

// The HUD and server agree about where a vault is possible. The server
// recalculates the entire path on takeoff and rechecks the landing in flight.
export function vaultPath(w: World, p: Driver, yaw: number) {
  const dx = Math.sin(yaw),
    dz = -Math.cos(yaw)
  const at = (d: number) => ({ x: p.x + dx * d, z: p.z + dz * d })
  if (footObstacle(at(0.36)) !== 'low' && footObstacle(at(0.7)) !== 'low') return
  // A bench is 3.12 m long including clearance. Reserve room for
  // the approach and a boot length on solid ground beyond the far edge.
  let edge: number | undefined
  for (let step = 1; step <= 43; step++) {
    const q = at(step * 0.1)
    if (!clearStep(w, p, q, true)) return
    if (footObstacle(q) === 'low') edge = step
    else if (edge !== undefined && step - edge >= 3)
      return { start: { x: p.x, z: p.z }, end: q, wide: step > 27 }
    else if (edge === undefined && step >= 7) return
  }
}
