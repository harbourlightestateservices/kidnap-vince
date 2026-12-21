import { angle, clamp, toward, type World } from '../shared/sim.ts'
import { roadZ, roadBlocks, stopX } from '../shared/road.ts'

const end = stopX(9) + 32

// Both lanes narrow and bend around roadworks. Offset is measured across the
// same centreline as the rendered asphalt and the player's kerb collision.
export function lane(x: number, dir: number) {
  let offset = dir * 2.68
  for (const b of roadBlocks) {
    const dx = Math.abs(x - b.x)
    if (dx < 29) offset += dir * (b.side === dir ? -3.57 : 1.26) * Math.cos((dx * Math.PI) / 58) ** 2
  }
  return roadZ(x) + offset
}

export function traffic(w: World, now: number, dt: number) {
  const driving = w.step === 'road' || w.step === 'hunt' || w.raid?.pursuit?.kind === 'road'
  const fleet = w.fleet || [w.van]
  const cars = (w.traffic ??= [])
  const visible = (x: number, r: number) => fleet.some((v) => Math.abs(v.x - x) < r)
  const keep = driving || w.step === 'meet' || w.step === 'return' || w.step === 'park'
  if (!keep) {
    delete w.traffic
    return
  }
  for (let i = cars.length - 1; i >= 0; i--) {
    const car = cars[i]
    if (!visible(car.x, 142) || car.x < -12 || car.x > end) cars.splice(i, 1)
  }
  // Give each car a stable identity across snapshots. New traffic joins
  // beyond the driver's view, with a clear buffer at the start of a leg.
  for (const dir of [-1, 1]) {
    const seed = dir > 0 ? 19 : 56
    const stride = dir > 0 ? 79 : 73
    const time = now * 0.001 * (dir > 0 ? 7.2 : 8.3)
    for (const v of fleet) {
      const base = Math.round((v.x - seed - dir * time) / stride)
      for (let j = base - 1; j <= base + 1; j++) {
        const x = seed + j * stride + dir * time
        const id = j * 2 + (dir > 0 ? 1 : 0)
        if (
          x < 1 ||
          x > end - 12 ||
          cars.some((a) => a.id === id || (a.dir === dir && Math.abs(a.x - x) < 41))
        )
          continue
        if (fleet.some((a) => Math.abs(a.x - x) < (now - w.since < 1200 ? 16 : 65))) continue
        const z = lane(x, dir)
        cars.push({ id, dir, x, z, yaw: toward({ x, z }, { x: x + dir, z: lane(x + dir, dir) }), speed: 7 })
      }
    }
  }
  for (const a of cars) {
    const d = a.dir
    let speed = (d > 0 ? 7.2 : 8.3) + Math.sin(a.id * 7) * 0.66
    const here = lane(a.x, d)
    let offset = 0
    for (const v of fleet) {
      const dx = (v.x - a.x) * d
      if (dx > 26 || dx < -16 || Math.abs(v.z - roadZ(v.x)) > 6) continue
      const sameWay = Math.sin(v.yaw) * d > 0.55
      const sameLane = Math.abs(v.z - lane(v.x, d)) < 2.3
      if (sameLane && dx > 0 && sameWay) speed = Math.min(speed, Math.max(0, (dx - 6) * 0.85))
      // Make way for faster vehicles. Leave the middle free at merges.
      if (dx < 0 && sameWay && v.speed > 6 && sameLane) speed = Math.max(speed, Math.min(14, v.speed + 1.4))
      if (!sameWay && dx > 0 && sameLane) {
        const verge = roadZ(a.x) + 4.45 * d
        offset = (here - roadZ(a.x)) * d > 2.55 ? verge - here : 0
        speed = Math.min(speed, Math.max(0, (dx - 6) * 0.85))
      }
    }
    for (const b of cars) {
      if (a === b) continue
      const dx = (b.x - a.x) * d
      if (dx < 0 || dx > 30) continue
      if (b.dir === d) speed = Math.min(speed, Math.max(0, (dx - 6) * 0.73))
    }
    if ((a.yieldUntil || 0) > now) speed = 0
    a.speed += clamp(speed - a.speed, -12 * dt, 6 * dt)
    const x = a.x + (d * a.speed * dt) / Math.hypot(1, lane(a.x + 0.5, d) - lane(a.x - 0.5, d))
    const z = lane(x, d) + clamp(a.z - here + clamp(offset - (a.z - here), -3 * dt, 3 * dt), -1.77, 1.77)
    const heading = toward(a, { x: x + d * 1.8, z: lane(x + d * 1.8, d) + offset })
    a.yaw = angle(a.yaw + clamp(angle(heading - a.yaw), -dt * 1.52, dt * 1.52))
    a.x = x
    a.z = z
  }
}
