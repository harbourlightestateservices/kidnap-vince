import * as T from 'three'
import { group, ball, box, tube, line, batch } from './art'
import { partnerLook } from '../shared/phone'
import { photoX } from '../shared/ceremony'

const silk = 0xfff5e4,
  lace = 0xfffdf4,
  warm = 0xe7b872,
  ink = 0x402f34,
  petal = 0xf09379,
  leaf = 0x456e55
function rose(a: T.Group, x: number, y: number, z: number, c: number, s: number) {
  ball(a, warm, x, y, z + s * 0.28, s * 0.53)
  for (let i = 0; i < 5; i++) {
    const t = i * 1.257
    ball(a, c, x + Math.sin(t) * s * 0.64, y + Math.cos(t) * s * 0.64, z, s * 0.54, s * 0.59, s * 0.42)
  }
}

// Sarah shares her phone-visit palette. Independent head and bouquet pivots
// keep the gaze and the stems in place during the lean towards Vince.
export function bridalPortrait(parent: T.Group) {
  const { skin, hair } = partnerLook(5)
  const root = group(parent)
  root.name = 'Sarah'
  const a = group(root)
  const skirt = new T.LatheGeometry(
    [
      [0.006, 0.018],
      [0.385, 0.018],
      [0.381, 0.056],
      [0.296, 0.451],
      [0.192, 0.766],
      [0.19, 0.892],
      [0.15, 1.047],
      [0.18, 1.233],
      [0.164, 1.312],
      [0.068, 1.32],
    ].map(([r, y]) => new T.Vector2(r, y)),
    48,
  )
  const pos = skirt.getAttribute('position')
  // Radial folds trail behind the hem. A closed front leaves room for the
  // neighbouring tuxedos, including seven-person photographs.
  for (let j = 0; j < pos.count; j++) {
    const x = pos.getX(j),
      y = pos.getY(j),
      z = pos.getZ(j)
    const curl = 1 + 0.041 * Math.cos(16 * Math.atan2(x, z)) * Math.max(0, 1 - y)
    pos.setXYZ(j, 0.91 * x * curl, y, z * curl - 0.104 * Math.max(0, 1 - y * 1.65))
  }
  skirt.computeVertexNormals()
  const fabric = new T.MeshStandardMaterial({ color: silk })
  a.add(new T.Mesh(skirt, fabric))
  tube(a, 0xe8c694, 0, 1.025, 0, 0.158, 0.045)
  ball(a, skin, 0, 1.323, 0, 0.202, 0.093, 0.126)
  tube(a, skin, 0, 1.406, 0, 0.076, 0.166)
  for (const d of [-1, 1]) {
    ball(a, lace, d * 0.087, 1.268, 0.051, 0.113, 0.087, 0.123).rotation.z = -d * 0.26
    ball(a, lace, d * 0.19, 1.315, 0, 0.093, 0.079, 0.093)
    line(a, skin, [d * 0.203, 1.29, 0], [d * 0.22, 1.012, 0.126], 0.052)
    line(a, skin, [d * 0.22, 1.012, 0.126], [d * 0.042, 0.976, 0.317], 0.047)
    ball(a, skin, d * 0.218, 1.012, 0.126, 0.052)
    ball(a, skin, d * 0.044, 0.98, 0.317, 0.043, 0.06, 0.039).rotation.z = d * -0.23
    for (let j = 0; j < 4; j++) {
      const y = 0.951 + j * 0.019 + (d > 0 ? 0.012 : -0.012)
      line(a, skin, [d * 0.056, y, 0.347], [d * 0.005, y + 0.004, 0.358], 0.011)
    }
    ball(a, skin, d * 0.036, 1.025, 0.335, 0.027, 0.016, 0.018)
    if (d > 0) ball(a, warm, 0.035, 0.982, 0.364, 0.007, 0.011, 0.007)
    for (let j = 1; j <= 6; j++) ball(a, lace, d * 0.02 * j, 1.332 + j * 0.009, 0.129 - 0.0011 * j * j, 0.013)
  }
  batch(a)
  skirt.dispose()
  fabric.dispose()
  const head = group(root, 0, 1.46, 0)
  head.scale.set(0.635, 0.694, 0.706)
  const crown = group(head)
  ball(crown, lace, 0, -0.265, -0.265, 0.27, 0.65, 0.085)
  ball(crown, skin, 0, 0.139, 0.01, 0.176, 0.213, 0.164)
  ball(crown, hair, 0, 0.158, -0.071, 0.203, 0.239, 0.163)
  ball(crown, hair, 0, 0.2, -0.2, 0.127, 0.133, 0.123)
  ball(crown, hair, -0.071, 0.298, 0.069, 0.151, 0.08, 0.104).rotation.z = 0.33
  ball(crown, hair, 0.117, 0.282, 0.043, 0.106, 0.081, 0.124).rotation.z = -0.54
  for (const d of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = d * (0.168 + Math.sin(j * 2.6) * 0.014)
      ball(crown, hair, x, 0.214 - j * 0.091, -0.022, 0.054, 0.097, 0.109)
    }
    ball(crown, lace, d * 0.069, 0.149, 0.16, 0.036, 0.018, 0.013)
    ball(crown, 0x47596a, d * 0.067, 0.149, 0.172, 0.014, 0.016, 0.007)
    ball(crown, ink, d * 0.067, 0.149, 0.178, 0.0085, 0.011, 0.004)
    ball(crown, lace, d * 0.067 + 0.005, 0.155, 0.182, 0.0037)
    line(crown, ink, [d * 0.039, 0.159, 0.169], [d * 0.072, 0.167, 0.163], 0.004)
    line(crown, ink, [d * 0.072, 0.167, 0.163], [d * 0.111, 0.157, 0.153], 0.005)
    ball(crown, 0x935634, d * 0.074, 0.2, 0.15, 0.041, 0.008, 0.011).rotation.z = -d * 0.072
    ball(crown, warm, d * 0.177, 0.061, 0.075, 0.016, 0.026, 0.015)
    ball(crown, 0xf4ae8b, d * 0.098, 0.102, 0.141, 0.03, 0.013, 0.007)
    line(crown, 0x933841, [0, 0.041, 0.16], [d * 0.059, 0.057, 0.145], 0.008)
    line(crown, 0x9c3b44, [0, 0.022, 0.148], [d * 0.059, 0.057, 0.145], 0.007)
    rose(crown, d * 0.163, 0.314, 0.008, d > 0 ? petal : lace, 0.043)
    rose(crown, d * 0.096, 0.363, 0.034, d > 0 ? lace : petal, 0.033)
  }
  ball(crown, lace, 0, 0.034, 0.155, 0.035, 0.009, 0.005)
  ball(crown, skin, 0, 0.124, 0.17, 0.014, 0.043, 0.018)
  ball(crown, skin, 0, 0.093, 0.176, 0.024, 0.018, 0.023)
  batch(crown)
  const flowers = group(root, 0, 0.99, 0.324)
  tube(flowers, leaf, 0, 0.039, 0, 0.029, 0.319)
  tube(flowers, warm, 0, -0.015, 0, 0.035, 0.082)
  for (let j = 0; j < 10; j++) {
    const t = j * 2.39996,
      r = 0.043 * Math.sqrt(j),
      x = Math.sin(t) * r,
      y = Math.cos(t) * r
    if (j > 2) ball(flowers, leaf, 1.2 * x, 0.228 + 1.12 * y, -0.012, 0.031, 0.086, 0.022).rotation.z = -t
    rose(flowers, x, 0.221 + y, 0.086 - 0.006 * j, [0xbb4650, 0xfab27f, lace, petal][j % 4], 0.051)
  }
  batch(flowers)
  const petals = group(parent, 0, 0, 0)
  for (let j = 0; j < 98; j++) {
    const x = Math.sin(j * 4.447) * 2.73
    box(
      petals,
      [0xf6cd6b, 0xe28c7a, 0xffefdc][j % 3],
      x,
      (j * 1.423) % 3.48,
      -0.85 + Math.sin(j * 6.17) * 1.28,
      0.054,
      0.015,
      0.032,
    ).rotation.set(j * 1.7, j, j * 0.47)
  }
  batch(petals)
  return (guests: string[], elapsed: number, reduced: boolean) => {
    const slot = guests.indexOf('Sarah')
    root.visible = slot >= 0
    root.position.set(photoX(guests, slot) + 0.085, 0.006, 0.191)
    const lean = reduced ? 0 : 1 - T.MathUtils.smoothstep(elapsed, 0.5, 2.23)
    const t = reduced ? 0 : elapsed
    root.rotation.y = 0.099 + lean * 0.127
    head.rotation.set(-0.06 + Math.sin(t * 2.25) * 0.015, 0.523 * lean - 0.061, -0.095 - 0.064 * lean)
    flowers.rotation.set(0.268 + 0.045 * Math.cos(t * 1.5), -0.13, 0.088 * Math.sin(t * 1.82))
    const drop = elapsed - 2.41
    petals.visible = !reduced && drop > 0 && drop < 3.88
    petals.position.set(0.18 * Math.sin(drop * 4.1), 3.11 - 1.71 * drop, 0)
    petals.rotation.y = 0.07 * Math.sin(drop * 2.8)
  }
}
