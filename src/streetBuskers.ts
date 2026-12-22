import { StreetPerson, part } from './street-people'
import { ball, box, group, line, ring, shade, tube } from './art'
import type { Group } from 'three'
import { pi } from '../shared/sim'

const cream = 0xffefce,
  ink = 0x1b2130,
  gold = 0xedac4c,
  red = 0xce4443

function backpack(g: Group, bag: number) {
  box(g, bag, 0, 0.23, -0.217, 0.39, 0.491, 0.21)
  box(g, ink, 0, 0.092, -0.327, 0.282, 0.178, 0.069)
  for (const d of [-1, 1]) {
    line(g, bag, [0.142 * d, 0.485, -0.21], [0.15 * d, 0.527, 0.043], 0.039)
    line(g, bag, [0.15 * d, 0.527, 0.043], [0.141 * d, 0.102, 0.14], 0.032)
    box(g, gold, 0.143 * d, 0.213, 0.13, 0.065, 0.043, 0.052)
  }
  const roll = tube(g, 0x739484, 0, 0.498, -0.227, 0.085, 0.516)
  roll.rotation.z = pi / 2
  for (const d of [-1, 1]) tube(g, ink, d * 0.145, 0.498, -0.227, 0.088, 0.039).rotation.z = pi / 2
}
function weather(m: StreetPerson) {
  part(m.torso, 'nell radio', (g) => {
    backpack(g, 0x52687f)
    // Small portable recorder with a round microphone windscreen.
    line(g, ink, [-0.119, 0.365, 0.298], [-0.068, 0.582, 0.186], 0.024)
    ball(g, 0xda4a40, -0.066, 0.572, 0.191, 0.047, 0.051, 0.046)
    box(g, cream, -0.087, 0.505, 0.219, 0.089, 0.059, 0.067)
    ball(g, 0xdb542d, -0.087, 0.505, 0.256, 0.018, 0.018, 0.003)
    box(g, 0x1c5474, 0.268, 0.061, -0.065, 0.158, 0.167, 0.153)
    for (let k = 0; k < 7; k++)
      line(g, 0xc8c6b0, [0.209, 0.013 + k * 0.012, 0.02], [0.29, 0.013 + k * 0.012, 0.02], 0.003)
  })
  part(m.head, 'nell phones', (g) => {
    ring(g, ink, 0, 0.029, 0, 0.132, 0.012)
    for (const d of [-1, 1]) {
      ball(g, 0x263240, 0.131 * d, -0.005, 0.006, 0.035, 0.071, 0.058)
      ball(g, gold, 0.155 * d, -0.005, 0.006, 0.017, 0.057, 0.047)
    }
  })
}
function guitar(m: StreetPerson) {
  part(m.head, 'jules knit cap', (g) => {
    ball(g, 0x215867, 0, 0.099, -0.02, 0.123, 0.091, 0.13)
    tube(g, 0x328779, 0, 0.087, 0, 0.123, 0.05)
    box(g, 0xf8d578, -0.037, 0.087, 0.117, 0.046, 0.032, 0.011)
  })
  part(m.torso, 'jules strings', (g) => {
    line(g, 0x4a2b20, [-0.186, 0.453, -0.071], [-0.248, 0.16, 0.259], 0.024)
    line(g, 0x4a2b20, [0.158, 0.506, 0.045], [0.028, 0.207, 0.26], 0.024)
    const c = group(g, -0.112, 0.21, 0.241)
    c.rotation.z = 0.266
    for (const [x, r] of [
      [-0.095, 0.164],
      [0.063, 0.124],
    ]) {
      ball(c, 0x833c20, x, 0, 0, r * 1.06, r, 0.068)
      ball(c, cream, x, 0, 0.009, r * 1.032, r * 0.96, 0.064)
      ball(c, 0xf7a844, x, 0, 0.022, r, r * 0.913, 0.054)
    }
    box(c, 0x864225, 0.345, 0, -0.004, 0.542, 0.059, 0.051)
    box(c, 0x3c2620, 0.347, 0, 0.035, 0.536, 0.074, 0.045)
    tube(c, ink, 0.018, 0, 0.072, 0.063, 0.012).rotation.x = pi / 2
    ring(c, 0xfde5a2, 0.018, 0, 0.078, 0.061, 0.006)
    box(c, ink, -0.143, 0, 0.072, 0.039, 0.109, 0.021)
    box(c, 0x9a4726, 0.609, 0, 0.024, 0.138, 0.096, 0.051)
    for (let x = 0.112; x < 0.525; x += (x + 0.1) * 0.128) box(c, cream, x, 0, 0.06, 0.004, 0.067, 0.006)
    for (let k = 0; k < 6; k++) {
      const y = (k - 2.5) * 0.0098,
        d = k < 3 ? -1 : 1
      line(c, 0xffedd2, [-0.144, y, 0.085], [0.558, y, 0.064], 0.0014)
      ball(c, gold, 0.57 + (k % 3) * 0.036, d * 0.054, 0.038, 0.011, 0.021, 0.01)
    }
  })
  part(m.root, 'jules case', (g) => {
    const c = group(g, -0.03, 0.067, 0.743)
    c.rotation.y = 0.17
    for (const [x, r] of [
      [-0.24, 0.185],
      [-0.047, 0.154],
    ]) {
      tube(c, ink, x, 0, 0, r, 0.074)
      tube(c, 0x773243, x, 0.025, 0, r * 0.924, 0.037)
    }
    box(c, ink, 0.25, 0, 0, 0.713, 0.081, 0.164)
    box(c, 0x773243, 0.251, 0.035, 0, 0.698, 0.028, 0.132)
    for (let j = 0; j < 8; j++)
      tube(
        c,
        j % 3 === 0 ? cream : gold,
        -0.138 + 0.156 * Math.sin(j * 4),
        0.05,
        0.068 * Math.cos(j * 7),
        0.019,
        0.007,
      )
    box(c, 0x6cba86, 0.176, 0.056, 0.01, 0.131, 0.009, 0.063).rotation.y = 0.263
  })
}
function mime(m: StreetPerson) {
  part(m.torso, 'lou stripes', (g) => {
    for (let i = 0; i < 9; i++)
      ball(g, i % 2 ? cream : ink, 0, 0.099 + 0.041 * i, 0, 0.232 - i * 0.001, 0.055, 0.188)
    for (const d of [-1, 1]) line(g, red, [0.142 * d, 0.486, 0.087], [0.113 * d, 0.05, 0.171], 0.019)
    ball(g, red, 0, 0.509, 0.013, 0.189, 0.044, 0.181)
  })
  part(m.head, 'lou beret', (g) => {
    ball(g, ink, 0, 0.13, 0.007, 0.157, 0.058, 0.139).rotation.z = -0.193
    ball(g, red, -0.032, 0.195, -0.025, 0.015)
    for (const d of [-1, 1]) ball(g, red, 0.059 * d, -0.028, 0.089, 0.02, 0.015, 0.01)
  })
  for (const hand of m.hands)
    part(hand, 'lou glove', (g) => {
      ball(g, cream, 0, 0, 0.006, 0.064, 0.082, 0.052)
      for (let k = 0; k < 4; k++)
        ball(g, cream, (k - 1.5) * 0.026, 0.057, 0.009, 0.016, 0.061 - (k % 3 === 0 ? 0.013 : 0), 0.017)
    })
}
function dog(m: StreetPerson) {
  const pup = group(m.root, -0.728, 0.005, 0.29)
  shade(pup, 0, 0.08, 0.32, 0.411, 0.011)
  const coat = 0xd08337
  const front = group(pup, 0, 0.295, 0.176)
  const tail = group(pup, 0, 0.342, -0.259)
  const paw = group(pup, 0.087, 0.206, 0.188)
  part(m.torso, 'mo lead', (g) => {
    for (const d of [-1, 1]) {
      line(g, 0xec9733, [0.124 * d, 0.458, 0.095], [0.14 * d, 0.116, 0.141], 0.048)
      box(g, cream, 0.14 * d, 0.231, 0.196, 0.105, 0.045, 0.019)
    }
    line(g, 0xede0b6, [-0.35, 0, 0.204], [-0.504, -0.475, 0.17], 0.008)
    line(g, 0xede0b6, [-0.504, -0.475, 0.17], [-0.723, -0.598, 0.411], 0.008)
  })
  part(pup, 'biscuit body', (g) => {
    ball(g, coat, 0, 0.26, -0.012, 0.146, 0.148, 0.306)
    ball(g, cream, 0, 0.239, 0.133, 0.133, 0.137, 0.149)
    for (const d of [-1, 1]) {
      for (const z of [-0.163, 0.188]) {
        if (d === 1 && z > 0) continue
        ball(g, coat, 0.087 * d, 0.156, z, 0.061, 0.147, 0.07)
        ball(g, cream, 0.087 * d, 0.045, z + 0.022, 0.062, 0.047, 0.078)
      }
    }
    tube(g, 0x29968f, 0, 0.371, 0.183, 0.138, 0.049)
    ball(g, gold, 0, 0.343, 0.323, 0.038, 0.038, 0.014)
  })
  part(paw, 'biscuit right paw', (g) => {
    ball(g, coat, 0, -0.052, 0, 0.061, 0.144, 0.07)
    ball(g, cream, 0, -0.163, 0.022, 0.062, 0.047, 0.078)
  })
  part(tail, 'biscuit tail', (g) => {
    line(g, coat, [0, 0, 0], [0, 0.132, -0.12], 0.047)
    ball(g, cream, 0, 0.15, -0.138, 0.046, 0.066, 0.047)
  })
  part(front, 'biscuit face', (g) => {
    ball(g, coat, 0, 0.174, 0.033, 0.14, 0.146, 0.132)
    ball(g, cream, 0, 0.137, 0.136, 0.091, 0.077, 0.091)
    ball(g, ink, 0, 0.173, 0.222, 0.042, 0.032, 0.023)
    ball(g, 0xb2444d, 0, 0.07, 0.182, 0.034, 0.037, 0.016)
    for (const d of [-1, 1]) {
      ball(g, 0x643013, d * 0.128, 0.143, 0.032, 0.054, 0.126, 0.072).rotation.z = 0.24 * d
      ball(g, ink, d * 0.063, 0.207, 0.148, 0.021, 0.022, 0.014)
      ball(g, cream, d * 0.066, 0.215, 0.161, 0.006)
    }
  })
  return (t: number, command: number) => {
    tail.rotation.y = 1.08 * Math.sin(t * 2.25)
    front.rotation.y = 0.29 * Math.sin(t * 0.44)
    front.rotation.x =
      command === 2 ? -0.29 + 0.25 * Math.sin(t * 2) : command === 0 ? -0.21 : 0.089 * Math.cos(t * 0.59)
    front.rotation.z = 0.139 * Math.sin(t * 0.2)
    paw.rotation.x = command === 1 ? -1.97 + 0.15 * Math.sin(t * 1.53) : 0
  }
}
function sailor(m: StreetPerson) {
  part(m.torso, 'duncan coat', (g) => {
    backpack(g, 0x254552)
    ball(g, red, 0, 0.491, 0, 0.187, 0.069, 0.174)
    box(g, red, -0.056, 0.354, 0.175, 0.108, 0.214, 0.034)
    tube(g, 0x246076, -0.232, 0.253, 0.352, 0.059, 0.112, 1.14)
    tube(g, 0x562f1f, -0.232, 0.31, 0.352, 0.058, 0.009)
    ring(g, cream, -0.232, 0.312, 0.352, 0.063, 0.005).rotation.x = pi / 2
  })
  part(m.root, 'duncan trunk', (g) => {
    box(g, 0x805332, 0.523, 0.223, 0, 0.487, 0.446, 0.349)
    for (const x of [0.361, 0.686]) box(g, 0x593225, x, 0.223, 0, 0.049, 0.46, 0.374)
    for (const x of [0.406, 0.621]) box(g, gold, x, 0.319, 0.178, 0.052, 0.066, 0.029)
    ring(g, red, 0.523, 0.24, 0.202, 0.149, 0.039)
    for (let d = 0; d < 4; d++)
      box(
        g,
        cream,
        0.523 + 0.146 * Math.cos((d * pi) / 2),
        0.24 + 0.146 * Math.sin((d * pi) / 2),
        0.204,
        0.089,
        0.065,
        0.079,
      ).rotation.z = (d * pi) / 2
  })
}
export function dressArtist(m: StreetPerson, id: number) {
  m.root.name = ['Nell', 'Jules', 'Lou', 'Mo and Biscuit', 'Duncan'][id - 8]
  if (id === 11) return dog(m)
  if (id === 8) weather(m)
  if (id === 9) guitar(m)
  if (id === 10) mime(m)
  if (id === 12) sailor(m)
  return undefined
}
