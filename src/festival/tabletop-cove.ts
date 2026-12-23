import * as T from 'three'
import { box, ball, group, line, tube } from '../art'
import { choices, type Cove, type Tabletop } from '../../shared/festival/tabletop-rules'
import { pi, tau, ink, white, coral, gold, mix, ease } from './sports-art'
import { brass, darkWood, wood, type BoardView, type Table } from './tabletop-room'
import { sample, tint, faceColor, stamp } from './tabletop-print'

function boat(table: Table, i: number) {
  const base = group(table.deck),
    g = group(base)
  tube(g, ink, 0, 0.043, 0, 0.387, 0.086)
  tube(g, tint(i), 0, 0.104, 0, 0.359, 0.057)
  box(g, ink, 0, 0.18, 0.004, 0.662, 0.117, 0.312, 1)
  box(g, white, 0, 0.241, 0.004, 0.598, 0.061, 0.281, 1)
  box(g, tint(i), 0, 0.261, 0.054, 0.558, 0.034, 0.223, 1)
  line(g, wood, [0, 0.27, 0.066], [0, 0.789, -0.284], 0.022)
  box(g, tint(i), 0.105, 0.764, -0.27, 0.207, 0.087, 0.053, 1)
  table.kit.pack(g)
  // A short raked mast keeps the fabric legible from a seated viewpoint.
  const sail = table.print(base, 0.721, 0.596, 0, (c) => {
    c.fillStyle = whiteHex
    c.beginPath()
    c.moveTo(227, 54)
    c.quadraticCurveTo(157, 268, 8, 409)
    c.lineTo(227, 409)
    c.fill()
    c.fillStyle = faceColor[i]
    c.beginPath()
    c.moveTo(279, 7)
    c.quadraticCurveTo(432, 149, 504, 409)
    c.lineTo(279, 409)
    c.fill()
    stamp(c, i, 354, 301, 63)
  })
  sail.position.set(0, 0.51, -0.035)
  sail.rotation.x = -0.588
  return { base, claws: [] as T.Group[] }
}
const whiteHex = '#fff9e5'

function crab(table: Table) {
  const base = group(table.deck),
    g = group(base)
  tube(g, 0x862d32, 0, 0.047, 0, 0.374, 0.093)
  tube(g, coral, 0, 0.107, 0, 0.347, 0.055)
  ball(g, coral, 0, 0.263, 0.012, 0.302, 0.163, 0.237)
  ball(g, 0xff712e, 0, 0.274, 0.09, 0.238, 0.137, 0.161)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      line(g, coral, [s * 0.126, 0.221, i * 0.078 - 0.11], [s * 0.338, 0.126, i * 0.122 - 0.126], 0.039)
    ball(g, white, s * 0.11, 0.427, 0.125, 0.093)
    ball(g, ink, s * 0.11, 0.465, 0.178, 0.058)
    ball(g, white, s * 0.096, 0.497, 0.217, 0.019)
    line(g, ink, [0, 0.292, 0.257], [s * 0.073, 0.325, 0.259], 0.011)
  }
  table.kit.pack(g)
  const claws = [-1, 1].map((s) => {
    const arm = group(base, s * 0.221, 0.281, 0)
    line(arm, coral, [0, 0, 0], [s * 0.132, 0.123, 0.062], 0.05)
    ball(arm, coral, s * 0.128, 0.148, 0.086, 0.081, 0.129, 0.089)
    ball(arm, coral, s * 0.051, 0.146, 0.053, 0.051, 0.109, 0.047)
    return table.kit.pack(arm)
  })
  return { base, claws }
}

function raft(table: Table, k: number, n: number) {
  const base = group(table.deck)
  box(base, darkWood, 0, 0.054, 0, 0.936, 0.079, 0.894, 1)
  for (const j of [-1, 0, 1]) {
    box(base, [0x9c6241, 0x8f5638, 0xb97b4f][(k + j + 1) % 3], 0, 0.107, 0.28 * j, 0.91, 0.086, 0.267, 1)
    for (const s of [-1, 1]) box(base, darkWood, s * 0.35, 0.149, 0.28 * j, 0.033, 0.019, 0.19)
  }
  for (const s of [-1, 1])
    for (const d of [-1, 1]) tube(base, brass, s * 0.351, 0.151, d * 0.338, 0.023, 0.031)
  table.kit.pack(base)
  const pearls = group(base)
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : n === 2 ? (i ? 0.178 : -0.178) : Math.sin((i * tau) / 3) * 0.213
    const z = n === 3 ? -Math.cos((i * tau) / 3) * 0.208 : 0
    const r = n === 1 ? 0.184 : 0.143
    ball(pearls, 0x4d3439, x, 0.158, z, r * 1.18, 0.028, r * 1.14)
    ball(pearls, 0xffecd1, x, 0.158 + r, z, r)
    ball(pearls, 0xfaffff, x - 0.041, 0.158 + r * 1.748, z + 0.056, 0.043, 0.033, 0.041)
  }
  if (n) table.kit.pack(pearls)
  const halo = group(base)
  for (const s of [-1, 1]) {
    box(halo, gold, 0.429 * s, 0.181, 0, 0.049, 0.045, 0.91)
    box(halo, gold, 0, 0.181, 0.429 * s, 0.909, 0.046, 0.049)
  }
  table.kit.pack(halo)
  return { base, pearls, halo }
}

export function cove(table: Table, d: Tabletop, b: Cove): BoardView {
  const size = b.size,
    unit = 5.24 / size
  const x = (k: number) => ((k % size) - (size - 1) * 0.5) * unit
  const z = (k: number) => (Math.floor(k / size) - (size - 1) * 0.5) * unit
  table.base(5.78, 5.78, (c) => {
    const grad = c.createLinearGradient(0, 0, 620, 768)
    grad.addColorStop(0, '#119b9e')
    grad.addColorStop(1, '#113967')
    c.fillStyle = grad
    c.fillRect(0, 0, 768, 768)
    for (let j = 0; j < 490; j++) {
      const x = sample(31 + j) * 768,
        y = sample(78 + j) * 768
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo(x + 8, y + 7, x + 16, y)
      c.quadraticCurveTo(x + 24, y + 7, x + 32, y)
      c.strokeStyle = '#91f5de4a'
      c.lineWidth = 2.4
      c.stroke()
    }
  })
  const tiles = b.pearls.map((n, k) => raft(table, k, n))
  const captains = d.order.map((i) => ({ i, ...(i === d.house ? crab(table) : boat(table, i)) }))
  const wave = table.kit.hoop(table.deck, 0.48, 0.245, 0.044, 0x99fff0, 0.8)
  return {
    size: () => ({ w: 5.9, h: d.order.length > 2 ? 6.28 : 5.98 }),
    update(f, focus) {
      const d = f.event.data,
        p = d.board as Cove,
        last = d.last
      const age = last ? f.time - last.at : 10000
      const lift = f.reduced ? 1 : ease(age, 3, 410)
      const moves = choices(d)
      const positions = d.order.map((i) => p.pawns[i])
      for (const [k, { base, pearls, halo }] of tiles.entries()) {
        const leaving = last?.from === k && age < 438 && !f.reduced
        const sink = leaving ? 1 - ease(age, 80, 438) : 1
        const can = moves.includes(k),
          selected = focus === k && can
        const collected = last?.move === k && age < 430
        const pulse = f.reduced ? 0 : Math.sin(0.005 * f.time + k * 0.08)
        base.visible = !!p.pearls[k] || positions.includes(k) || leaving
        base.position.set(x(k), 0.234 + (selected ? 0.062 : 0), z(k))
        base.scale.setScalar(unit * sink)
        halo.visible = can && d.turn === f.me
        halo.position.y = 0.014 + 0.029 * pulse
        halo.scale.y = selected ? 1.28 : 1
        pearls.visible = !!p.pearls[k] || collected
        pearls.position.y = (can ? 0.029 + 0.015 * pulse : 0) + (collected ? 0.28 * lift : 0)
        pearls.scale.setScalar(collected ? 1 - ease(age, 115, 408) : 1)
      }
      wave.visible = !!last && last.from >= 0 && age < 681 && !f.reduced
      if (wave.visible && last) {
        wave.position.set(x(last.from), 0.251, z(last.from))
        wave.scale.setScalar(unit * (0.44 + 0.9 * ease(age, 0, 681)))
        wave.material.opacity = 1 - ease(age, 165, 681)
      }
      for (const { i, base, claws } of captains) {
        const k = p.pawns[i]
        const prev = last?.i === i && last.from >= 0 ? last.from : k
        const hop = prev === k ? 0 : Math.sin(pi * lift)
        base.visible = d.order.includes(i)
        base.scale.setScalar(unit)
        base.position.set(
          mix(x(prev), x(k), lift),
          0.232 + unit * (0.15 + hop * 0.517),
          mix(z(prev), z(k), lift),
        )
        base.rotation.z = f.reduced ? 0 : 0.043 * Math.sin(0.005 * f.time + i) + 0.171 * hop
        if (last?.i === i && last.move === k) {
          table.touch(base.position.x, base.position.y + 0.45 * unit, base.position.z)
        }
        claws.forEach((arm, j) => (arm.rotation.z = f.reduced ? 0 : 0.243 * Math.sin(0.004 * f.time + 2 * j)))
      }
      return moves.map((k) => table.spot(k, x(k), z(k), unit, unit, 0.238 + 0.26 * unit))
    },
  }
}
