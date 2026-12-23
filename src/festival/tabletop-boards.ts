import * as T from 'three'
import { box, ball, group, line, ring, shade, tube } from '../art'
import {
  choices,
  drop,
  gain,
  type Stack,
  type Lane,
  type Pairs,
  type Tabletop,
} from '../../shared/festival/tabletop-rules'
import { pi, tau, ink, white, gold, mix, ease } from './sports-art'
import { brass, darkWood, wood, type BoardView, type Table } from './tabletop-room'
import { cover, lidPaint, sample, tint, stamp, catchTile } from './tabletop-print'
import { cove } from './tabletop-cove'

export function shelf(table: Table): BoardView {
  const boxes = lidPaint.map((t, i) => {
    const root = group(table.deck),
      boxArt = group(root)
    box(boxArt, t, 0, 0.129, 0, 2.27, 0.245, 2.952)
    box(boxArt, white, 0, 0.226, 0, 2.277, 0.029, 2.958)
    box(boxArt, t, 0, 0.293, 0, 2.31, 0.122, 3.002)
    for (const s of [-1, 1]) box(boxArt, brass, s * 0.972, 0.291, 1.505, 0.063, 0.111, 0.014)
    table.kit.pack(boxArt)
    table.print(root, 2.304, 2.995, 0.356, (c) => cover(c, i), 600)
    table.shadow(root, 2.29, 2.972)
    return root
  })
  const columns = (w: number, h: number) => (w / h >= 1.53 ? 4 : 2)
  return {
    size: ({ w, h }) => (columns(w, h) === 4 ? { w: 10.32, h: 3.32 } : { w: 5.19, h: 6.53 }),
    update(f, focus) {
      const { votes } = f.event.data,
        cols = columns(f.w, f.h)
      return boxes.map((o, i) => {
        const x = ((i % cols) - (cols - 1) * 0.5) * 2.527
        const z = cols === 4 ? 0 : (Math.floor(i / 2) - 0.5) * 3.217
        const raised = votes[f.me] === i || focus === i
        const wobble = f.reduced ? 0 : Math.sin(0.003 * f.time + i) * 0.017
        const intro = f.reduced ? 1 : ease(f.time, -4300 + i * 130, -3060 + i * 130)
        o.position.set(x, raised ? 0.168 + wobble * 0.62 : 0, z - (1 - intro) * 0.591)
        o.rotation.y = (i % 2 ? -0.024 : 0.029) + (raised ? wobble : 0)
        o.rotation.x = raised ? -0.04 : 0
        const spot = table.spot(i, x, z, 2.415, 3.125, 0.36 + o.position.y)
        o.updateMatrix()
        spot.corners = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([sx, sz]) => {
          const p = new T.Vector3(sx * 1.158, 0.356, sz * 1.508).applyMatrix4(o.matrix)
          return table.point(p.x, p.z, p.y)
        })
        return spot
      })
    },
  }
}

function socket(table: Table, i: number) {
  const root = group(table.deck),
    g = group(root)
  tube(g, ink, 0, 0.052, 0, 0.401, 0.133)
  tube(g, tint(i), 0, 0.122, 0, 0.399, 0.108)
  ring(g, ink, 0, 0.169, 0, 0.312, 0.019).rotation.x = pi / 2
  tube(g, tint(i), 0, 0.177, 0, 0.254, 0.024)
  table.kit.pack(g)
  table.seal(root, i, 0.244, 0.198)
  return root
}

export function stack(table: Table, b: Stack): BoardView {
  table.backdrop()
  table.base(6.23, 5.94, (c) => {
    const sky = c.createLinearGradient(0, 0, 615, 720)
    sky.addColorStop(0, '#433776')
    sky.addColorStop(0.7, '#252954')
    sky.addColorStop(1, '#1a2143')
    c.fillStyle = sky
    c.fillRect(0, 0, 768, 768)
    for (let i = 0; i < 580; i++) {
      c.beginPath()
      c.arc(sample(i) * 768, sample(i + 540) * 768, 1 + sample(i + 981) * 2, 0, tau)
      c.fillStyle = '#d2caff89'
      c.fill()
    }
  })
  const stand = group(table.scene),
    frame = group(table.deck)
  for (const s of [-1, 1]) {
    const x = s * 2.965
    box(stand, darkWood, x, 0.098, 0.41, 0.496, 0.196, 2.47, 1)
    box(stand, brass, x, 0.199, 0.41, 0.402, 0.047, 2.379, 1)
    line(stand, wood, [x, 0.12, -0.521], [x, 2, 0.302], 0.086)
    line(stand, brass, [x, 0.17, 1.39], [x, 1.33, 0.876], 0.075)
  }
  table.kit.pack(stand)
  const x = (k: number) => 0.94 * ((k % 6) - 2.5),
    z = (k: number) => 0.93 * (Math.floor(k / 6) - 2) + 0.433
  const sockets = b.slots.map((_, k) => {
    tube(frame, 0x121734, x(k), 0.25, z(k), 0.432, 0.036)
    ring(frame, 0x776199, x(k), 0.269, z(k), 0.421, 0.018).rotation.x = pi * 0.5
    return { token: undefined as T.Group | undefined }
  })
  table.kit.pack(frame)
  const rims = Array.from({ length: 6 }, () => table.kit.hoop(table.deck, 0.426, 0.287, 0.039, gold))
  const flashes = Array.from({ length: 17 }, () =>
    table.kit.hoop(table.deck, 0.45, 0.472, 0.047, 0xffea9c, 0.9),
  )
  return {
    size: () => ({ w: 6.71, h: 6.31, tilt: 1.021 }),
    update(f, focus) {
      const d = f.event.data,
        board = d.board as Stack,
        last = d.last
      const age = last ? f.time - last.at : 9900
      const positions = choices(d)
      sockets.forEach((slot, k) => {
        const owner = board.slots[k]
        if (owner === -1) return
        const o = (slot.token ??= socket(table, owner))
        const phase = last?.cells[0] === k && !f.reduced ? ease(age, 85, 412) : 1
        const bounce = Math.sin(Math.max(0, age - 320) * 0.029) * 0.093 * (1 - ease(age, 320, 671))
        o.position.set(
          x(k),
          0.29 + (1 - phase) * 0.238,
          mix(-2.59, z(k), phase) - (last?.cells[0] === k && !f.reduced ? bounce : 0),
        )
        o.rotation.y = (1 - phase) * pi * 0.72
        if (last?.cells[0] === k) table.touch(x(k), 0.56, -2.59)
      })
      rims.forEach((rim, col) => {
        const k = drop(board, col)
        rim.visible = d.turn === f.me && positions.includes(col)
        if (k >= 0) rim.position.set(x(k), 0.284, z(k))
        rim.material.color.setHex(col === focus ? 0xfffae8 : gold)
      })
      const preview =
        focus >= 0 && positions.includes(focus) && d.turn === f.me ? gain(board, focus, f.me) : undefined
      flashes.forEach((flash, j) => {
        const k = (preview ?? last)?.cells[j]
        flash.visible = k !== undefined && (preview ? true : !!last?.points && age > 330 && age < 1060)
        if (k !== undefined) flash.position.set(x(k), 0.492, z(k))
        flash.material.opacity = preview ? 0.92 : 1 - ease(age, 611, 1060)
      })
      return positions.map((k) => table.spot(k, x(k), 0, 0.94, 5.58, 0.322))
    },
  }
}

function house(table: Table, i: number) {
  const root = group(table.deck),
    house = group(root)
  box(house, ink, 0, 0.022, 0, 0.846, 0.064, 0.824, 1)
  box(house, tint(i), 0, 0.243, 0.018, 0.715, 0.419, 0.633, 1)
  for (const s of [-1, 1]) {
    box(house, white, s * 0.232, 0.246, 0.349, 0.148, 0.183, 0.022)
    box(house, ink, s * 0.232, 0.246, 0.366, 0.125, 0.152, 0.029)
    box(house, gold, s * 0.232, 0.246, 0.385, 0.091, 0.105, 0.018)
    box(house, 0x263553, s * 0.209, 0.493, 0, 0.499, 0.093, 0.755, 1).rotation.z = -s * 0.403
  }
  box(house, white, 0, 0.173, 0.357, 0.151, 0.265, 0.043)
  box(house, wood, 0, 0.17, 0.38, 0.114, 0.226, 0.016)
  box(house, 0xa64b3e, -0.224, 0.581, -0.197, 0.107, 0.287, 0.118)
  box(house, white, -0.224, 0.71, -0.197, 0.135, 0.064, 0.131)
  tube(house, tint(i), 0, 0.619, 0, 0.207, 0.036)
  table.kit.pack(house)
  table.seal(root, i, 0.181, 0.641)
  return root
}

export function lane(table: Table, b: Lane): BoardView {
  const n = b.size,
    unit = 4.88 / n
  table.base(5.84, 5.84, (c) => {
    const field = c.createLinearGradient(0, 0, 730, 768)
    field.addColorStop(0, '#1a615d')
    field.addColorStop(1, '#10414d')
    c.fillStyle = field
    c.fillRect(0, 0, 768, 768)
    for (let j = 0; j < 2600; j++) {
      c.fillStyle = j % 2 ? '#f7ffdd29' : '#17314d40'
      c.fillRect(sample(j) * 768, sample(383 + j) * 768, 1 + sample(29 + j) * 3, 2)
    }
  })
  const board = group(table.deck)
  const spaces = b.lots.map((_, k) => {
    const x = ((k % n) - (n - 1) * 0.5) * unit,
      z = (Math.floor(k / n) - (n - 1) * 0.5) * unit
    box(board, 0x528865, x, 0.252, z, 0.794 * unit, 0.057, 0.794 * unit, 1)
    box(board, 0x76a867, x, 0.287, z, 0.744 * unit, 0.041, 0.744 * unit, 1)
    for (const s of [-1, 1]) {
      const tree = group(board, x + s * 0.242 * unit, 0.306, z - (0.19 + 0.061 * sample(k + s)) * unit)
      const scale = 0.8 + 0.35 * sample(k * 9 + s)
      tree.scale.setScalar(scale)
      tube(tree, wood, 0, 0.071, 0, 0.032, 0.145)
      ball(tree, 0x28644a, 0, 0.141, 0, 0.127, 0.142, 0.124)
      ball(tree, 0x67ae69, 0, 0.193, 0, 0.089, 0.098, 0.091)
      const garden = group(board, x + s * 0.239 * unit, 0.309, z + 0.284 * unit)
      box(garden, 0x51864b, 0, 0, 0, 0.166 * unit, 0.024, 0.084, 1)
      for (let p = -1; p <= 1; p++)
        ball(garden, [0xffbd3e, 0xff9275, white][(k + p + 1) % 3], p * 0.067, 0.021, 0.009 * p, 0.023)
    }
    for (let j = 0; j < 3; j++) {
      const step = group(board, x, 0.315, z + unit * (0.184 + j * 0.071))
      box(step, 0xc1bf87, 0, 0, 0, 0.127 * unit, 0.019, 0.053 * unit, 1)
    }
    return { x, z, building: undefined as T.Group | undefined }
  })
  for (let r = 0; r <= n; r++)
    for (let col = 0; col <= n; col++) {
      const x = (col - n * 0.5) * unit,
        z = (r - n * 0.5) * unit
      tube(board, darkWood, x, 0.274, z, 0.164, 0.091)
      tube(board, brass, x, 0.351, z, 0.129, 0.102, 0.7)
      ball(board, 0xffe796, x, 0.417, z, 0.084)
    }
  const rowCount = n * (n + 1)
  const streets = b.edges.map((_, k) => {
    const vert = k >= rowCount
    const x = unit * (vert ? ((k - rowCount) % (n + 1)) - n * 0.5 : (k % n) - (n - 1) * 0.5)
    const z =
      unit * (vert ? Math.floor((k - rowCount) / (n + 1)) - (n - 1) * 0.5 : Math.floor(k / n) - n * 0.5)
    const path = group(board, x, 0.25, z)
    path.rotation.y = vert ? pi * 0.5 : 0
    box(path, 0x13283c, 0, 0, 0, unit - 0.19, 0.036, 0.232, 1)
    for (const j of [-1, 0, 1]) box(path, gold, j * 0.2 * unit, 0.024, 0, 0.13 * unit, 0.026, 0.054, 1)
    return { x, z, vert, piece: undefined as T.Group | undefined }
  })
  table.kit.pack(board)
  return {
    size: () => ({ w: 5.95, h: 5.98 }),
    update(f) {
      const d = f.event.data,
        board = d.board as Lane,
        last = d.last
      const age = f.reduced || !last ? 10000 : f.time - last.at
      streets.forEach((edge, k) => {
        const i = board.edges[k]
        if (i === -1) return
        if (!edge.piece) {
          const g = group(table.deck, edge.x, 0.294, edge.z)
          g.rotation.y = edge.vert ? pi * 0.5 : 0
          box(g, darkWood, 0, 0, 0, unit - 0.14, 0.087, 0.271, 1)
          box(g, tint(i), 0, 0.051, 0, unit - 0.169, 0.079, 0.236, 1)
          edge.piece = table.kit.pack(g)
        }
        edge.piece.scale.x = last?.move === k ? ease(age, 0, 199) : 1
        if (last?.move === k) {
          const shift = 0.22 * unit * ease(age, 102, 203)
          table.touch(edge.x + (edge.vert ? 0 : shift), 0.39, edge.z + (edge.vert ? shift : 0))
        }
      })
      spaces.forEach((lot, k) => {
        const i = board.lots[k]
        if (i === -1) return
        const home = (lot.building ??= house(table, i))
        const progress = last?.cells.includes(k) ? ease(age, 121, 559) : 1
        home.position.set(lot.x, 0.307, lot.z + 0.037)
        home.scale.setScalar(Math.min(1, unit * 0.731) * (progress + Math.sin(pi * progress) * 0.221))
      })
      return choices(d).map((k) => {
        const { x, z, vert } = streets[k]
        return table.spot(k, x, z, unit * (vert ? 0.59 : 0.77), unit * (vert ? 0.77 : 0.59), 0.307)
      })
    },
  }
}

export function pairs(table: Table, b: Pairs): BoardView {
  const cols = b.faces.length / 4,
    unit = 5.28 / cols,
    w = 0.892 * unit
  const height = 4 * unit + 0.504
  table.base(5.83, height, (c) => {
    const cloth = c.createLinearGradient(0, 0, 744, 700)
    cloth.addColorStop(0, '#145364')
    cloth.addColorStop(1, '#0d283c')
    c.fillStyle = cloth
    c.fillRect(0, 0, 768, 768)
  })
  const back = table.kit.paint(256, 256, (c) => {
    c.fillStyle = '#134e6c'
    c.beginPath()
    c.roundRect(0, 0, 256, 256, 19)
    c.fill()
    c.strokeStyle = '#e2c174'
    c.lineWidth = 5
    c.beginPath()
    c.roundRect(10, 10, 236, 236, 15)
    c.stroke()
    c.save()
    c.translate(128, 128)
    c.rotate(pi / 4)
    c.fillStyle = '#308783'
    c.fillRect(-76, -76, 152, 152)
    c.strokeRect(-69, -69, 138, 138)
    c.restore()
    for (const x of [34, 222]) for (const y of [34, 222]) stamp(c, 0, x, y, 13, '#ffdf87')
    c.beginPath()
    c.arc(128, 128, 51, 0, tau)
    c.fillStyle = '#123958'
    c.fill()
    c.lineWidth = 9
    c.strokeStyle = '#ffedc0'
    c.lineCap = 'round'
    c.beginPath()
    c.arc(128, 107, 8, 0, tau)
    c.moveTo(128, 115)
    c.lineTo(128, 154)
    c.moveTo(113, 122)
    c.lineTo(143, 122)
    c.moveTo(102, 135)
    c.quadraticCurveTo(128, 173, 154, 135)
    c.stroke()
  })
  const pictures = new Map<number, T.Texture>()
  const slots = b.faces.map((_, k) => {
    const x = ((k % cols) - (cols - 1) * 0.5) * unit,
      z = (Math.floor(k / cols) - 1.5) * unit
    const tile = group(table.deck, x, 0.339, z),
      panel = group(tile)
    box(panel, white, 0, 0, 0, w, 0.129, w, 1)
    box(panel, 0xffc263, 0, 0, 0, w + 0.004, 0.034, w + 0.004, 1)
    table.kit.pack(panel)
    table.kit.decal(tile, back, w * 0.468, 0.069)
    shade(table.deck, x, z, w * 0.677, w * 0.66, 0.231)
    const face = table.kit.decal(tile, back, w * 0.467, -0.069)
    face.rotation.x = pi / 2
    return { x, z, tile, face, marker: undefined as T.Group | undefined, up: false, at: -9000 }
  })
  return {
    size: () => ({ w: 5.96, h: height + 0.54 }),
    update(f) {
      const d = f.event.data,
        board = d.board as Pairs,
        last = d.last
      slots.forEach((slot, k) => {
        const face = k === board.first || k === board.second ? board.faces[k] : -1,
          i = board.claimed[k]
        const up = face >= 0
        if (up !== slot.up) {
          slot.at = f.time
          slot.up = up
          if (up) {
            if (!pictures.has(face))
              pictures.set(
                face,
                table.kit.paint(200, 200, (c) => catchTile(c, face)),
              )
            slot.face.material.map = pictures.get(face)!
          }
        }
        const phase = f.reduced ? 1 : ease(f.time - slot.at, 0, 318)
        const v = up ? phase : 1 - phase
        const matched = i >= 0
        const taken =
          matched && last?.cells.includes(k)
            ? f.reduced
              ? Number(f.time - last.at >= 765)
              : ease(f.time - last.at, 602, 911)
            : Number(matched)
        slot.tile.visible = taken < 1
        slot.tile.scale.setScalar(1 - taken)
        slot.tile.rotation.x = -pi * v
        slot.tile.position.y = 0.339 + Math.sin(pi * v) * unit * 0.521 + Math.sin(pi * taken) * 0.261
        if (last?.move === k) table.touch(slot.x, slot.tile.position.y + 0.07, slot.z)
        if (matched && !slot.marker) {
          const marker = group(table.deck, slot.x, 0.263, slot.z)
          tube(marker, tint(i), 0, 0.022, 0, w * 0.208, 0.05)
          table.kit.pack(marker)
          table.seal(marker, i, w * 0.183, 0.051)
          slot.marker = marker
        }
      })
      return choices(d).map((k) => table.spot(k, slots[k].x, slots[k].z, unit, unit, 0.403))
    },
  }
}

export function boardView(table: Table, d: Tabletop): BoardView {
  const b = d.board
  switch (b?.kind) {
    case 'Pearl Cove':
      return cove(table, d, b)
    case 'Star Stack':
      return stack(table, b)
    case 'Lantern Lane':
      return lane(table, b)
    case 'Match Catch':
      return pairs(table, b)
    default:
      return shelf(table)
  }
}
