import type * as T from 'three'
import { box, group, tube, ball } from './art'
import { plate } from './town'
import { bud, trailingPlant } from './venue-furnishings'
import { stops } from '../shared/sim'

const { PI, cos, sin } = Math
const iron = 0x203544,
  ivory = 0xffedca,
  glow = 0xffe8a1,
  gold = 0xe9ac52,
  cherry = 0xcc4936,
  walnut = 0x7c442e
const sea = 0x326d87,
  mint = 0x4ca596,
  peach = 0xe48186,
  cyan = 0x3be3ff,
  pink = 0xff36a5
const sides = [-1, 1]
const colors = [
  '#15394c',
  '#165040',
  '#251f4f',
  '#9a322d',
  '#7f3929',
  '#8d3958',
  '#19536d',
  '#613726',
  '#652d24',
]

function cup(g: T.Group) {
  tube(g, ivory, 0, -0.135, 0, 1.092, 1.48, 1.192)
  tube(g, mint, 0, -0.163, 0, 1.291, 0.927, 1.069)
  tube(g, ivory, 0, 0.643, 0, 1.434, 0.174)
  tube(g, walnut, 0, 0.712, 0, 1.32, 0.133)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    box(g, ivory, 1.311 + 0.556 * cos(a), -0.112 + 0.556 * sin(a), 0, 0.173, 0.306, 0.226).rotation.z = a
  }
  tube(g, gold, 0, -0.981, 0, 1.697, 0.186, 1.14)
  for (const j of [-1, 0, 1]) {
    for (let i = 0; i < 5; i++) {
      const n = i * 0.8 + j * 0.52
      box(g, glow, 0.495 * j + 0.122 * sin(n), 0.978 + i * 0.235, 0, 0.089, 0.286, 0.134).rotation.z =
        -0.381 * cos(n)
    }
  }
}

function crossedAxes(g: T.Group) {
  for (const d of sides) {
    const axe = group(g, 0, 0, d * 0.183)
    axe.rotation.z = d * 0.922
    box(axe, gold, 0, 0, 0, 0.225, 4.062, 0.213)
    box(axe, walnut, 0, -1.477, 0, 0.257, 1.058, 0.272)
    box(axe, iron, 0.404 * d, 1.637, 0, 1.368, 0.661, 0.281)
    box(axe, ivory, 0.989 * d, 1.647, 0, 0.369, 0.986, 0.307)
    box(axe, cherry, 0.704 * d, 1.647, 0, 0.304, 0.812, 0.313)
  }
}

function signIcon(g: T.Group, k: number) {
  if (k === 1) return cup(g)
  if (k === 4) return crossedAxes(g)
  if (k === 2) {
    for (let i = 0; i < 16; i++) {
      const t = (i * PI) / 8
      box(g, i < 8 ? cyan : pink, 1.283 * sin(t), 1.283 * cos(t), 0, 0.519, 0.151, 0.19).rotation.z = -t
    }
    for (let j = -1; j <= 1; j++) {
      const ray = group(g, 0, j * 0.391, -0.313)
      ray.rotation.z = 0.231
      box(ray, j % 2 ? pink : cyan, 0, 0, 0, j === 0 ? 5.68 : 4.46, 0.117, 0.22)
    }
  } else if (k === 3) {
    ball(g, gold, 0, 0, 0, 2.054, 0.896, 0.453)
    ball(g, ivory, 0, -0.318, -0.119, 1.867, 0.581, 0.413)
    for (const d of sides) {
      bud(g, cherry, 2.157, d * 0.481, 0, 0.775, 0.397, 0.266).rotation.z = d * 0.772
      bud(g, cherry, 0.258, 0.808 * d, 0, 0.694, 0.395, 0.236).rotation.z = d * 0.376
    }
    bud(g, iron, -1.23, 0.115, -0.362, 0.206, 0.218, 0.108)
    for (const s of sides) box(g, cherry, 0.543 * s, 0, -0.46, 0.162, 0.977, 0.091).rotation.z = -0.379
  } else if (k === 5) {
    tube(g, gold, 0, -0.536, 0, 0.132, 2.178, 6.55)
    tube(g, ivory, 0, 0.463, 0, 0.936, 0.207)
    for (let j = -1; j <= 1; j++)
      ball(g, [mint, peach, ivory][j + 1], 0.621 * j, 1.11 + 0.552 * (1 - Math.abs(j)), 0, 0.627, 0.62, 0.651)
    ball(g, cherry, 0.171, 2.23, 0, 0.226)
  } else if (k === 7) {
    ball(g, 0xce7a3c, 0, -0.063, 0, 2.076, 1.068, 0.798)
    for (let j = -2; j <= 2; j++)
      bud(g, ivory, 0.586 * j, 0.272, -0.668 + 0.061 * j * j, 0.148, 0.522, 0.167).rotation.z = -0.389
    box(g, walnut, 0, -0.978, 0, 4.12, 0.177, 1.668)
  } else if (k === 8) {
    bud(g, walnut, 0, -0.201, 0, 1.107, 1.243, 0.713)
    bud(g, 0xc38151, 0, -0.789, -0.54, 0.895, 0.479, 0.52)
    for (const d of sides) {
      bud(g, iron, 0.321 * d, -0.768, -0.94, 0.097, 0.12, 0.12)
      bud(g, ivory, 0.409 * d, 0.046, -0.625, 0.142, 0.164, 0.09)
      bud(g, iron, 0.409 * d, 0.046, -0.687, 0.083, 0.104, 0.079)
      const horn = group(g, d * 0.72, 0.243, 0)
      for (let j = 0; j < 5; j++) {
        const t = j * 0.323
        const x = d * sin(t) * 1.571
        const y = (1 - cos(t)) * 1.413
        tube(horn, j === 1 ? cherry : ivory, x, y, 0, 0.303 - 0.059 * j, 0.621, 0.842).rotation.z =
          d * (t - PI / 2)
      }
    }
  }
}

function frontDisplay(g: T.Group, k: number, d: number) {
  // Keep the full central doorway open. Displays sit on the outside sill
  // of each recessed bay and are visible while approaching from the side.
  for (let i = 0; i < 4; i++) {
    const x = d * (4.282 + 1.53 * i)
    const sill = group(g, x, 1.052, -25.123)
    box(sill, iron, 0, 0, 0, 1.369, 0.098, 0.381)
    box(sill, glow, 0, 1.349, 0, 1.34, 0.071, 0.123)
    if (k === 1) {
      const color = [mint, ivory, walnut, peach][i]
      tube(sill, color, 0, 0.321, 0, 0.201, 0.537, 1.29)
      tube(sill, iron, 0, 0.582, 0, 0.288, 0.073)
      tube(sill, gold, 0, 0.277, 0, 0.238, 0.163, 1.051)
    } else if (k === 3) {
      box(sill, cherry, 0, 0.255, 0, 0.483, 0.418, 0.377)
      for (let j = -2; j <= 2; j++)
        box(
          sill,
          j % 2 ? gold : ivory,
          0.081 * j,
          0.568,
          0,
          0.069,
          0.413 + 0.101 * sin(j * i),
          0.076,
        ).rotation.z = -j * 0.094
    } else if (k === 5) {
      tube(sill, gold, 0, 0.319, 0, 0.039, 0.544, 5.611)
      bud(sill, [mint, peach, ivory, walnut][i], 0, 0.693, 0, 0.279, 0.243, 0.279)
    } else if (k === 7) {
      for (let j = 0; j < 3; j++)
        bud(
          sill,
          j === 2 ? ivory : gold,
          0.507 * cos(j * 2.626) * 0.76,
          j === 2 ? 0.377 : 0.174,
          0,
          0.267,
          0.165,
          0.239,
        )
    } else if (k === 4) {
      tube(sill, ivory, 0, 0.579, 0, 0.459, 0.157).rotation.x = PI / 2
      tube(sill, sea, 0, 0.579, -0.095, 0.291, 0.063).rotation.x = PI / 2
      tube(sill, cherry, 0, 0.579, -0.143, 0.158, 0.072).rotation.x = PI / 2
    } else if (k === 2) {
      for (const e of sides)
        box(sill, d === 1 ? pink : cyan, 0, 0.707 + e * 0.211, 0, 0.129, 0.624, 0.106).rotation.z =
          e * d * 0.77
    } else {
      box(sill, cherry, 0, 0.539, 0, 0.746, 0.959, 0.095)
      for (let n = 0; n < 5; n++) {
        const t = n * PI * 0.4
        box(sill, gold, 0.132 * sin(t), 0.553 + 0.132 * cos(t), -0.069, 0.083, 0.303, 0.049).rotation.z = -t
      }
    }
  }
}

export function stopFront(g: T.Group, lights: T.Group, k: number) {
  if (k === 9) return
  if (k === 6) {
    for (const d of sides) {
      box(g, walnut, 0, 3.391 + d * 0.467, -24.526, 7.245, 0.181, 0.249)
      box(g, walnut, d * 3.416, 3.389, -24.526, 0.362, 0.945, 0.253)
      box(g, ivory, 0, 3.391 + d * 0.456, -24.672, 7.174, 0.064, 0.108)
      bud(g, glow, 3.611 * d, 4.257, -24.537, 0.232, 0.267, 0.226)
    }
    const m = plate(lights, 'GULL POINT   /   CHARTERS', 0, 3.385, -24.525, 6.511, 0.786, PI, colors[k])
    m.name = 'marquee-' + k
    return
  }
  const accent = k === 2 ? cyan : k === 5 ? mint : gold
  box(g, iron, 0, 4.432, -25.126, 9.376, 1.526, 0.414)
  const label = plate(
    lights,
    stops[k].toUpperCase(),
    0,
    4.429,
    -25.363,
    8.694,
    1.231,
    PI,
    colors[k],
    k === 2 ? '#83f4ff' : '#ffedc9',
  )
  label.name = 'marquee-' + k
  for (const d of sides) {
    box(g, accent, 0, 4.432 + d * 0.662, -25.353, 8.903, 0.072, 0.067)
    box(g, accent, d * 4.422, 4.432, -25.353, 0.081, 1.382, 0.082)
    box(g, iron, d * 2.968, 1.859, -24.993, 0.323, 3.711, 0.523)
    box(g, accent, d * 2.968, 1.847, -25.262, 0.102, 3.383, 0.076)
    box(g, iron, d * 2.968, 0.468, -25.079, 0.482, 0.662, 0.596)
    box(g, accent, d * 2.968, 0.812, -25.071, 0.488, 0.093, 0.609)
    box(g, iron, d * 4.251, 5.337, -24.948, 8.696, 0.216, 0.58)
    box(g, accent, d * 4.251, 5.457, -24.958, 8.696, 0.061, 0.509)
    for (let j = 0; j < 7; j++) {
      bud(
        g,
        k === 2 ? (d === 1 ? pink : cyan) : glow,
        d * (0.24 + j * 0.626),
        5.227,
        -25.342,
        0.116,
        0.117,
        0.104,
      )
    }
    frontDisplay(g, k, d)
    if (k % 2 === 1) {
      tube(g, walnut, d * 8.456, 0.451, -25.779, 0.334, 0.615, 1.269)
      trailingPlant(g, d * 8.456, 1.017, -25.779, walnut, k === 5 ? peach : gold)
    }
    box(g, iron, d * 1.454, 6.076, -24.468, 0.119, 1.433, 0.112)
    for (const s of sides) {
      box(g, iron, d * 1.454, 5.84, -24.468 + s * 0.616, 0.093, 1.429, 0.11).rotation.x = -s * 0.975
    }
  }
  box(g, iron, 0, 6.671, -24.527, 3.293, 0.101, 0.151)
  signIcon(group(g, 0, 6.866, -24.749), k)
}
