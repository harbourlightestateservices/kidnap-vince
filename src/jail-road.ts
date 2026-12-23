import { names, type RoomState } from '../shared/data'
import { atWheel, vehicleOf } from '../shared/fleet'
import { jailTurn, pickupBay, pickupDriver, rescueUnderway } from '../shared/jail'
import { clamp, dist } from '../shared/sim'

/** Match the city chart's forward offset. The atlas contains the precinct
 * under every filter, and the small chart keeps a bearing even off-screen. */
export function lockupPin(s: RoomState, i: number) {
  const w = s.world!,
    p = w.people[i],
    gate = jailTurn(w)
  const car = p.seat < 0 ? p : vehicleOf(w, p.seat)
  const zoom = p.seat < 0 ? 3.9 : 2.43
  const dx = (gate.x - car.x - (p.seat < 0 ? 0 : Math.sin(car.yaw) * 14)) * zoom
  const dz = (gate.z - 8.2 - car.z + (p.seat < 0 ? 0 : Math.cos(car.yaw) * 11)) * zoom
  const edge = Math.max(1, Math.abs(dx) / 101, Math.abs(dz) / 62)
  const x = 150 + dx / edge,
    y = 100 + dz / edge
  const locked = w.jailVisited === w.city?.outing
  const count = s.players.filter((a) => a.caught && !a.sentHome && !a.passed).length
  const text = 'JAIL' + (locked ? ' ×' : count ? ' ' + count : '')
  const color = locked ? '#afbcc6' : count ? '#ffba53' : '#b3ede8'
  return { x, y, dx, dz, edge, text, color, zoom }
}

export function drawLockupPin(c: CanvasRenderingContext2D, s: RoomState, i: number) {
  const w = s.world!
  if (!w.city || w.step !== 'road' || w.raid || w.incident || w.city.guests?.[i]) return
  const { x, y, dx, dz, edge, text, color, zoom } = lockupPin(s, i)
  c.save()
  // Keep the caption above the map launcher and away from the car arrow.
  const labelY = clamp(edge > 1 ? y : y - 30, 21, 140)
  const direction = Math.atan2(dz, dx)
  const tipX = edge > 1 ? x + 45 * Math.cos(direction) : x
  const tipY = edge > 1 ? y + 23 * Math.sin(direction) : y
  c.strokeStyle = '#0b2132'
  c.lineWidth = 3
  c.fillStyle = color
  c.beginPath()
  c.moveTo(x - (tipY - labelY) * 0.26, labelY + (tipX - x) * 0.26)
  c.lineTo(tipX, tipY)
  c.lineTo(x + (tipY - labelY) * 0.26, labelY - (tipX - x) * 0.26)
  c.fill()
  c.stroke()
  c.beginPath()
  c.roundRect(x - 36, labelY - 14, 72, 28, 6)
  c.fill()
  c.stroke()
  c.fillStyle = '#102435'
  c.font = '900 21px "Barlow Condensed",sans-serif'
  c.textAlign = 'center'
  c.fillText(text, x, labelY + 7, 64)
  if (rescueUnderway(w)) {
    const bx = 150 + dx + pickupBay.x * zoom,
      by = 100 + dz + (pickupBay.z + 8.2) * zoom
    c.fillStyle = '#6df1cc'
    c.lineWidth = 2
    c.fillRect(bx - 9, by - 6, 18, 12)
    c.strokeRect(bx - 9, by - 6, 18, 12)
  }
  c.restore()
}

export function pickupHint(s: RoomState, i: number) {
  const w = s.world!,
    p = w.people[i]
  if (
    !w.city ||
    w.step !== 'road' ||
    w.raid ||
    w.incident ||
    !atWheel(w, p.seat) ||
    !rescueUnderway(w) ||
    w.city.guests?.[i] ||
    p.ring ||
    p.phone?.talk
  )
    return
  const driver = pickupDriver(w, s)
  if (driver === i) return { task: 'Pickup ready', goal: 'Stay stopped to keep the east exit open' }
  const gate = jailTurn(w)
  const bay = { x: gate.x + pickupBay.x, z: gate.z + pickupBay.z }
  const car = vehicleOf(w, p.seat)
  if (dist(car, bay) > 32) return
  if (driver !== undefined) return { task: 'Crew inside', goal: names[driver] + ' is waiting at the bay' }
  return { task: 'Crew inside', goal: 'Stop in the teal bay · ' + Math.ceil(dist(car, bay)) + ' m' }
}
