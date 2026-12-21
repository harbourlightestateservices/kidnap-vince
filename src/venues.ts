import * as T from 'three'
import {
  group,
  box,
  ball,
  tube,
  line,
  ring,
  ink,
  snow,
  rust,
  gold,
  teal,
  pink,
  shade,
  bull,
  batch,
} from './art'
import { propIcons } from '../shared/data'
const sky = 0x74bddb
type Obj = T.Object3D
const sides = [-1, 1]
export function venue(g: T.Group, fx: T.Group, i: number) {
  const a = group(g)
  if (i === 4) {
    tube(a, teal, 0, 0.086, 0, 2.85, 0.17)
    ring(a, gold, 0, 0.207, 0, 2.632, 0.134).rotation.x = 1.57
    tube(a, ink, 0, 0.344, 0, 0.13, 0.468)
    bull(fx)
    for (let d of sides) {
      box(a, 0x854225, d * 2.7, 1.59, -1.98, 0.246, 3.32, 0.29)
      for (let j = 0; j < 7; j++)
        box(a, j % 2 ? rust : 0x884726, d * 2.7, 1.15 + j * 0.191, -2, 2.61, 0.18, 0.08)
    }
  } else if (i === 0) {
    box(a, 0x91552e, 0.49, 0.87, -0.279, 0.17, 1.77, 0.16)
    for (let k = 0; k < 5; k++)
      tube(
        a,
        [0x865535, snow, teal, snow, rust][k],
        0.49,
        1.38,
        -0.131 + k * 0.026,
        0.747 - k * 0.143,
        0.137,
      ).rotation.x = Math.PI / 2
    for (let d of sides) {
      box(a, 0x7b4930, d * 2.7, 0.611, -1, 1.583, 1.19, 0.682, 1)
      box(a, gold, d * 2.7, 1.25, -1, 1.63, 0.135, 0.695)
    }
    const ret = group(fx, 0, 1.38, 0.126)
    ring(ret, gold, 0, 0, 0, 0.142, 0.021)
    for (const d of sides) {
      box(ret, ink, d * 0.168, 0, 0, 0.118, 0.024, 0.026)
      box(ret, ink, 0, d * 0.168, 0, 0.024, 0.118, 0.026)
    }
  } else if (i === 1) {
    box(a, 0x182349, 0, 1.645, -2.01, 18, 5, 0.262)
    box(a, 0x252d56, 0, -0.004, 0.31, 18, 0.032, 5)
    for (let j = -10; j < 11; j++) {
      line(a, 0x486495, [j * 0.55, 0, -2], [j * 0.87, 0, 3], 0.013)
      box(a, 0x445987, j * 0.784, 1.314, -1.82, 0.072, 3.652, 0.06).rotation.z = 0.415
    }
    for (let d of sides)
      for (let j = 0; j < 3; j++) {
        const x = d * (1.773 + j * 0.867),
          h = 1.11 + (j % 2)
        box(a, 0x332d69, x, h / 2, -0.63, 0.694, h, 0.77, 1)
        box(a, d < 0 ? pink : 0x31f4dc, x, h - 0.25, -0.238, 0.68, 0.084, 0.054)
      }
    for (let j = 0; j < 3; j++) {
      const x = -0.61 + j * 0.633
      tube(a, ink, x, 2.02, -0.533, 0.255, 0.184).rotation.x = 1.57
      ring(a, [pink, gold, teal][j], x, 2.02, -0.405, 0.219, 0.031)
    }
    ball(fx, 0x71fff4, 0, 2.02, -0.364, 0.149, 0.149, 0.05)
    line(fx, pink, [0, 2, -0.378], [0, 0.72, 0.217], 0.017)
  } else if (i === 2) {
    box(a, 0x268daf, 0.93, 0.012, 0.23, 2.45, 0.052, 3.475)
    box(a, snow, -0.326, 0.046, 0.308, 0.041, 0.08, 3.451)
    for (let k = 0; k < 11; k++)
      box(a, 0x9ae1f7, 0.022 + ((k * 0.643) % 1.714), 0.046, -1.221 + k * 0.279, 0.306, 0.017, 0.046)
    line(a, 0x76472b, [-0.44, 1.04, 0.09], [0.576, 2.16, 0.036], 0.026)
    line(a, snow, [0.576, 2.16, 0.036], [0.64, 0.074, 0.283], 0.006)
    ball(fx, rust, 0.64, 0.297, 0.286, 0.123, 0.22, 0.09)
    ball(fx, gold, 0.64, 0.411, 0.287, 0.129, 0.064, 0.096)
    ball(fx, teal, 1.133, 0.153, 0.944, 0.289, 0.17, 0.095)
    ball(fx, teal, 1.427, 0.147, 0.94, 0.112, 0.179, 0.075)
    ball(fx, snow, 1.006, 0.2, 1.04, 0.047)
    ball(fx, ink, 1, 0.203, 1.081, 0.022)
  } else {
    box(a, 0x535b6b, 0, 0, -0.78, 5.5, 0.077, 10)
    for (let k = -4; k <= 7; k++) {
      for (let d of sides) {
        box(a, k % 2 ? rust : snow, d * 2.01, 0.141, k * 0.751, 0.272, 0.286, 0.755)
        box(a, snow, d * 0.57, 0.045, k * 0.751, 0.027, 0.025, 0.39)
      }
    }
    for (let d of sides) box(a, ink, d * 1.803, 1.265, -1.425, 0.129, 2.52, 0.133)
    for (let k = 0; k < 16; k++)
      for (let j = 0; j < 2; j++)
        box(a, (k + j) % 2 ? ink : snow, -1.7 + k * 0.226, 2.48 - j * 0.228, -1.41, 0.227, 0.23, 0.227)
    box(fx, rust, 0, 0.38, 0, 1.163, 0.339, 1.441, 1)
    box(fx, gold, 0, 0.373, 0.731, 0.758, 0.212, 0.066, 1)
    for (let d of sides)
      for (let k of sides) tube(fx, ink, d * 0.574, 0.284, k * 0.46, 0.275, 0.234).rotation.z = 1.571
    ring(fx, ink, 0, 0.784, 0.396, 0.234, 0.034).rotation.x = -0.6
  }
  batch(a)
}
export function vehicle(g: Obj, i: number) {
  const a = group(g),
    base = [snow, rust, teal, 0x82a3de, gold, ink, 0x72b687, pink, 0x8d4b30, snow][i]
  const length = [3.82, 3.79, 4.28, 3.7, 4.53, 5.227, 3.36, 4.071, 4.123, 3.96][i],
    L = length / 2
  const wheel = (x: number, z: number, r = 0.325) => {
    tube(a, ink, x, r, z, r, 0.193).rotation.x = 1.571
    ball(a, snow, x, r, z + 0.088, r * 0.49, r * 0.49, 0.035)
    ball(a, teal, x, r, z + 0.119, r * 0.228, r * 0.228, 0.032)
  }
  if (i === 2 || i === 7) {
    for (let j = -1; j <= 1; j++) {
      const x = j * 1.412
      for (let d of sides) {
        wheel(x + d * 0.453, 0.24, 0.24)
        line(a, teal, [x + d * 0.46, 0.244, 0.24], [x, 0.61, 0.24], 0.049)
      }
      line(a, rust, [x - 0.483, 0.244, 0.24], [x + 0.448, 0.244, 0.24], 0.042)
      line(a, ink, [x + 0.457, 0.235, 0.24], [x + 0.353, 1.04, 0.24], 0.031)
      box(a, ink, x + 0.348, 1.03, 0.231, 0.096, 0.055, 0.486)
      if (i === 2) {
        box(a, base, x, 0.47, 0.222, 0.985, 0.431, 0.311, 1)
        ball(a, gold, x + 0.461, 0.912, 0.264, 0.109)
      } else if (j !== 1) line(a, pink, [x, 0.59, 0.237], [x + 1.41, 0.59, 0.237], 0.056)
      box(a, ink, x - 0.1, 0.723, 0.231, 0.409, 0.123, 0.235, 1)
    }
    return
  }
  box(a, base, 0, 0.584, 0, length, 0.634, 1.43, 1)
  box(a, i === 5 ? gold : teal, 0, 0.641, 0, length + 0.011, 0.139, 1.449)
  for (let d of sides) {
    for (let k of sides) wheel(d * (L - 0.59), k * 0.704)
    ball(a, gold, L, 0.723, d * 0.487, 0.054, 0.104, 0.132)
    box(a, rust, -L, 0.642, 0.519 * d, 0.079, 0.216, 0.177)
  }
  const truck = i === 1,
    open = i === 6 || i === 8,
    bus = i === 4
  if (i === 0 || i === 9) {
    box(a, base, -0.593, 1.281, 0, length - 1.24, 0.934, 1.421, 1)
    for (let k = 0; k < 3; k++)
      box(a, [teal, rust, gold][k], -0.665 + k * 0.406, 1.325, 0.719, 0.25, 0.114, 0.04).rotation.z = 0.65
  }
  if (!open) {
    const w = truck || i === 0 || i === 9 ? 1.19 : bus ? length - 0.19 : length - 1.12
    const x = truck || i === 0 || i === 9 ? L - 0.812 : bus ? 0 : -0.046
    box(a, base, x, 1.25, 0, w, 0.836, 1.367, 1)
    box(a, sky, x + w * 0.5, 1.303, 0, 0.04, 0.566, 1.244)
    const n = bus ? 6 : i === 5 ? 5 : w > 1.7 ? 3 : 1
    for (let j = 0; j < n; j++)
      box(a, ink, x - w / 2 + ((j + 0.5) * w) / n, 1.302, 0.69, w / n - 0.114, 0.549, 0.059, 1)
  } else {
    for (let d of sides) for (let k of sides) tube(a, ink, d * (L - 0.174), 1.245, k * 0.602, 0.037, 1.124)
    for (let j = 0; j < 10; j++)
      box(a, j % 2 ? base : snow, -0.9 * L + (j * length) / 10, 1.811, 0, length / 10, 0.104, 1.394)
  }
  if (i === 9) {
    tube(a, 0xe39848, -0.713, 2.002, 0, 0.062, 0.689, 5)
    ball(a, pink, -0.713, 2.386, 0, 0.347)
    ball(a, rust, -0.713, 2.737, 0, 0.091)
  }
  if (i === 8)
    for (let j = -2; j <= 2; j++) {
      tube(a, gold, j * 0.553, 1.03, 0.612, 0.075, 0.291)
      ball(a, snow, j * 0.553, 1.184, 0.612, 0.085)
    }
  if (i === 1) box(a, ink, -0.713, 0.911, 0, 1.971, 0.044, 1.16)
}
const prints = new Map<string, T.MeshBasicMaterial>()
export function decal(g: Obj, word: string, x: number, y: number, z: number, w: number, h: number) {
  let m = prints.get(word)
  if (!m) {
    const cv = document.createElement('canvas')
    cv.width = word.length < 7 ? 192 : 768
    cv.height = 192
    const c = cv.getContext('2d')!
    c.fillStyle = '#fff5cd'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = word.length < 7 ? '130px "Segoe UI Emoji",sans-serif' : 'bold 78px Arial'
    c.fillText(word, cv.width / 2, 102, cv.width * 0.973)
    const tex = new T.CanvasTexture(cv)
    tex.colorSpace = T.SRGBColorSpace
    m = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    prints.set(word, m)
  }
  const q = new T.Mesh(plane, m)
  q.position.set(x, y, z)
  q.scale.set(w, h, 1)
  g.add(q)
  return q
}
const plane = new T.PlaneGeometry(1, 1)
export function prop(g: Obj, i: number) {
  const colors = [gold, rust, teal, pink]
  if (i === 30 || i === 32) {
    tube(g, i === 30 ? 0xd47a1e : 0x278fb7, 0, 0, 0, 0.093, 0.3)
    for (const y of [-0.15, 0.15]) tube(g, 0xe0dfd1, 0, y, 0, 0.097, 0.016)
    tube(g, i === 30 ? 0xffdb77 : 0xb4ebfa, 0, 0, 0, 0.094, 0.16)
    ring(g, ink, 0, 0.164, 0.023, 0.027, 0.006).rotation.x = 1.57
    for (let j = 0; j < 5; j++)
      ball(
        g,
        i === 30 ? rust : teal,
        0.088 * Math.sin(j * 1.26),
        0,
        0.088 * Math.cos(j * 1.26),
        0.032,
        0.045,
        0.032,
      )
  } else if (i === 31) {
    tube(g, 0xfae4b6, 0, -0.04, 0, 0.08, 0.21, 0.65)
    ball(g, 0xe73e3c, 0, 0.079, 0, 0.18, 0.119, 0.18)
    for (let j = 0; j < 7; j++)
      ball(g, snow, 0.134 * Math.sin(j * 0.898), 0.144, 0.134 * Math.cos(j * 0.898), 0.029)
    ball(g, snow, 0, 0.192, 0, 0.037, 0.015, 0.037)
  } else if (i === 35) {
    const pill = group(g)
    pill.rotation.z = -.78
    for (const d of sides) {
      const color = d < 0 ? snow : 0xe83656
      tube(pill, color, 0, d * .052, 0, .095, .104)
      ball(pill, color, 0, d * .104, 0, .095)
    }
    tube(pill, ink, 0, 0, 0, .097, .009)
  } else if (i === 33 || i === 34) {
    box(g, i === 33 ? teal : rust, 0, 0, 0, 0.34, 0.11, 0.094, 1)
    for (const x of [-0.14, 0, 0.14]) box(g, snow, x, 0, 0, 0.034, 0.116, 0.098)
  } else if (i === 0) {
    for (let k = -3; k <= 3; k++) ball(g, gold, k * 0.051, k * k * 0.014, 0, 0.064)
  } else if (i === 1 || i === 14) {
    ball(g, gold, 0, 0, 0, 0.148, 0.141, 0.097)
    ball(g, gold, 0.082, 0.181, 0, 0.108)
    ball(g, rust, 0.141, 0.166, 0.091, 0.085, 0.041, 0.043)
    ball(g, ink, 0.092, 0.221, 0.081, 0.026)
    if (i === 1) ball(g, rust, 0.094, 0.278, 0, 0.057)
  } else if (i === 3) {
    ring(g, pink, 0, 0, 0, 0.173, 0.056).rotation.x = 1.18
    line(g, pink, [0.165, 0, 0], [0.166, 0.306, 0], 0.038)
    ball(g, pink, 0.185, 0.31, 0, 0.079)
    ball(g, ink, 0.244, 0.299, 0.026, 0.041)
  } else if (i === 24 || i === 8) {
    ball(g, i === 24 ? gold : sky, 0, 0, 0, 0.207)
    for (let j = -1; j < 2; j++) ring(g, i === 24 ? rust : snow, 0, 0, 0, 0.208, 0.017).rotation.y = j
  } else if (i === 7) {
    ring(g, teal, 0, 0.116, 0, 0.122, 0.021)
    tube(g, gold, 0, -0.12, 0, 0.028, 0.222)
  } else if (i === 10 || i === 9) {
    tube(g, pink, 0, 0.043, 0, 0.054, 0.576)
    if (i === 9) ball(g, ink, 0, 0.339, 0, 0.094)
  } else if (i === 28) {
    tube(g, 0x54665a, 0, 0, 0, .113, .32)
    for (const y of [-.15,.15]) tube(g,ink,0,y,0,.12,.026)
    tube(g,snow,0,.04,0,.114,.089)
    tube(g,gold,0,-.035,0,.115,.026)
    box(g,ink,0,.19,0,.105,.066,.085)
    box(g,0x9dafaf,.065,.23,0,.196,.02,.054)
    box(g,0x9dafaf,.15,.133,0,.022,.207,.05).rotation.z=.13
    ring(g,gold,-.084,.176,0,.051,.009)
  } else {
    box(g, colors[i % 4], 0, 0, 0, 0.443, 0.458, 0.062, 1)
    decal(g, propIcons[i], 0, 0, 0.038, 0.453, 0.445)
    line(g, snow, [0, -0.193, 0], [0, -0.432, 0], 0.021)
  }
}
