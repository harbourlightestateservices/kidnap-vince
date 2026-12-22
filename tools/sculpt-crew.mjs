// Adapt the existing colour + skin exporter to the five crew head sculpts.
// Supply the original, pre-sculpt GLBs. Stage into a separate directory for review.
import fs from 'node:fs'
import { join, resolve } from 'node:path'
import * as T from 'three'
const input = process.argv[2] || 'private/cast-source'
const output = process.argv[3] || '.tmp/cast'
if (resolve(input) === resolve(output))
  throw Error('Use a separate output directory to preserve the source meshes.')
fs.mkdirSync(output, { recursive: true })
const manifest = JSON.parse(fs.readFileSync('public/cast/manifest.json', 'utf8'))
// Each profile controls both the silhouette and individual features. Heights are mm,
// relative to a plane 127 mm under the character's head pivot. +Z faces the camera.
const profiles = {
  Dominic: {
    skin: 0xd99a76,
    hair: 0x332624,
    beard: 0x32201d,
    iris: 0x74513a,
    wide: 1,
    jaw: 1.08,
    chin: 36,
    nose: 1.04,
    cheek: 7,
    eyes: 32,
    eyeH: 8,
    tilt: 1.5,
    mouth: 29,
    lift: 4,
    gap: 1,
    asym: 4,
  },
  Brody: {
    skin: 0xe5a486,
    hair: 0x47312a,
    beard: 0x543326,
    iris: 0x617572,
    wide: 1.07,
    jaw: 1.09,
    chin: 32,
    nose: 0.86,
    cheek: 14,
    eyes: 33,
    eyeH: 7.3,
    tilt: 0.1,
    mouth: 36,
    lift: 9,
    gap: 14,
    asym: 1,
  },
  Cameron: {
    skin: 0xe7ac90,
    hair: 0x583727,
    beard: 0x78472d,
    iris: 0x67919a,
    wide: 1.035,
    jaw: 1.02,
    chin: 37,
    nose: 0.9,
    cheek: 9,
    eyes: 32,
    eyeH: 8.8,
    tilt: -1,
    mouth: 27,
    lift: 5,
    gap: 1.4,
    asym: 0,
  },
  Grant: {
    skin: 0xe7ae8a,
    hair: 0x3c2a21,
    beard: 0x543021,
    iris: 0x4f90ac,
    wide: 0.94,
    jaw: 0.98,
    chin: 30,
    nose: 1.11,
    cheek: 7,
    eyes: 31,
    eyeH: 8.6,
    tilt: 1.2,
    mouth: 28,
    lift: 3,
    gap: 6.2,
    asym: -3,
  },
  Vince: {
    skin: 0xdf9879,
    hair: 0x593d2b,
    beard: 0x603e2b,
    iris: 0x634331,
    wide: 0.99,
    jaw: 0.96,
    chin: 37,
    nose: 1.02,
    cheek: 11,
    eyes: 32,
    eyeH: 10.4,
    tilt: 1.2,
    mouth: 34,
    lift: 8,
    gap: 22,
    asym: 2,
  },
}
for (const [name, p] of Object.entries(profiles)) sculpt(name, p)
fs.writeFileSync(join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
function sculpt(name, p) {
  const dom = name === 'Dominic',
    brody = name === 'Brody',
    cam = name === 'Cameron',
    grant = name === 'Grant',
    vince = name === 'Vince'
  const source = fs.readFileSync(join(input, name + '.glb')),
    size = source.readUInt32LE(12),
    json = JSON.parse(source.subarray(20, 20 + size)),
    buf = source.subarray(28 + size)
  if (
    json.asset.extras?.crewSculpt ||
    json.bufferViews.length !== 7 ||
    ![5126, 5126, 5121, 5121, 5121, 5123, 5126].every(
      (v, i) => json.accessors[i].componentType === v && json.accessors[i].bufferView === i,
    )
  )
    throw Error('Expected an original cast export for ' + name)
  json.asset.extras = { ...json.asset.extras, crewSculpt: 1 }
  const [P, N, C, J, W, I, B] = json.bufferViews.map(
    (v, i) =>
      new [Float32Array, Float32Array, Uint8Array, Uint8Array, Uint8Array, Uint16Array, Float32Array][i](
        buf.buffer,
        buf.byteOffset + (v.byteOffset || 0),
        v.byteLength / [4, 4, 1, 1, 1, 2, 4][i],
      ),
  )

  // Rest coordinates in mm relative to the base of the neck. Retain the original skin below the jaw.
  const { sin, cos, PI, exp, abs, pow, max, min, sqrt } = Math,
    V = (...v) => new T.Vector3(...v)
  let seed = 27 + name.charCodeAt(0)
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    col = (v) => new T.Color(v)
  const vs = [],
    ns = [],
    cs = [],
    js = [],
    ws = [],
    ids = [],
    kept = new Map()
  const { joints } = json.skins[0]
  if (json.nodes[joints[6]].name !== 'head' || json.nodes[joints[4]].name !== 'neck.01')
    throw Error('Unexpected rig or export layout: ' + name)
  const base = -B[6 * 16 + 13] - 0.127
  // Cut inside the new jaw. Preserve the original collar and weighted neck.
  function keep(i) {
    const y = (P[3 * i + 1] - base) * 1000,
      z = P[3 * i + 2] * 1000,
      x = abs(P[3 * i] * 1000)
    if (y > 67) return false
    if (y < -16) return true
    const shirt =
      C[4 * i + 2] > C[4 * i] ||
      C[4 * i + 1] > C[4 * i] * 0.68 ||
      (brody && C[i * 4 + 1] < C[i * 4] * 0.16 && C[i * 4] > 25)
    if (shirt && y < (brody || vince ? 65 : 30) && z < 82) return true
    if (z > 76 && y > 0 && x < 76) return false
    if (y > 14 && x < 65 && z > 0 && C[4 * i] < 55) return false
    return y < 60 || (z < -60 && x > 52)
  }
  for (let k = 0; k < I.length; k += 3) {
    let tri = I.slice(k, k + 3)
    if (!tri.every(keep)) continue
    for (const i of tri) {
      if (!kept.has(i)) {
        kept.set(i, vs.length / 3)
        for (let [arr, f, n] of [
          [vs, P, 3],
          [ns, N, 3],
          [cs, C, 4],
          [js, J, 4],
          [ws, W, 4],
        ])
          arr.push(...f.slice(i * n, i * n + n))
      }
      ids.push(kept.get(i))
    }
  }
  function append(g, c) {
    let a = g.attributes.position,
      offset = vs.length / 3
    if (!g.attributes.normal) g.computeVertexNormals()
    let n = g.attributes.normal
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        y = a.getY(i),
        z = a.getZ(i),
        cc = typeof c === 'function' ? c(x, y, z, i) : col(c)
      vs.push(x / 1000, base + y / 1000, z / 1000)
      const normal = V().fromBufferAttribute(n, i)
      if (normal.lengthSq() < 1e-8) normal.set(x, y - 160, z - 12).normalize()
      ns.push(...normal.toArray())
      cs.push(...cc.toArray().map((t) => Math.round(min(1, t) * 255)), 255)
      js.push(6, 0, 0, 0)
      ws.push(255, 0, 0, 0)
    }
    // Polar grids share a centre. Skip the collapsed triangles there and at tapered ends.
    const point = (i) => V().fromBufferAttribute(a, g.index.getX(i))
    for (let i = 0; i < g.index.count; i += 3) {
      const root = point(i)
      if (
        point(i + 1)
          .sub(root)
          .cross(point(i + 2).sub(root))
          .lengthSq() < 1e-12
      )
        continue
      ids.push(offset + g.index.getX(i), offset + g.index.getX(i + 1), offset + g.index.getX(i + 2))
    }
  }
  function grid(n, m, fn, c, back = false) {
    let coords = [],
      idx = []
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        coords.push(...fn(i / n, j / m))
        let a = j * (n + 1) + i
        if (i * j)
          idx.push(
            ...(back
              ? [a, a - 1, a - n - 2, a, a - n - 2, a - n - 1]
              : [a - n - 2, a - 1, a, a - n - 2, a, a - n - 1]),
          )
      }
    // normal du cross dv
    let g = new T.BufferGeometry()
      .setAttribute('position', new T.Float32BufferAttribute(coords, 3))
      .setIndex(idx)
    append(g, c)
  }
  function oval(c, x, y, z, w, h, d, tilt = 0, rot = 0, n = 12) {
    let g = new T.SphereGeometry(1, n, Math.round(n * 0.7))
      .scale(w, h, d)
      .rotateZ(tilt)
      .rotateY(rot)
      .translate(x, y, z)
    append(g, c)
  }
  function lock(c, path, r, depth = 1, steps = 9, sides = 7, axis = [0, 0, 1]) {
    let curve = new T.CatmullRomCurve3(path.map(([x, y, z]) => V(x, y, z)))
    const rings = Array.from({ length: steps + 1 }, (_, i) => {
      let t = i / steps,
        p = curve.getPoint(t),
        d = curve.getTangent(t),
        a = d
          .clone()
          .cross(V(...axis))
          .normalize(),
        b = d.clone().cross(a)
      let w = typeof r === 'function' ? r(t) : r
      return [p, a.multiplyScalar(w), b.multiplyScalar(w * depth)]
    })
    grid(
      sides,
      steps,
      (s, t) => {
        let [p, a, b] = rings[Math.round(t * steps)]
        return p
          .clone()
          .addScaledVector(a, cos(s * PI * 2))
          .addScaledVector(b, sin(s * PI * 2))
          .toArray()
      },
      c,
    )
  }
  function value(rows, y, j) {
    let k = rows.findIndex((q) => q[0] >= y)
    if (k < 0) return rows.at(-1)[j]
    if (!k) return rows[0][j]
    let a = rows[k - 1],
      b = rows[k],
      t = (y - a[0]) / (b[0] - a[0]),
      d = rows[k - 2] || a,
      e = rows[k + 1] || b
    return (
      0.5 *
      (2 * a[j] +
        (-d[j] + b[j]) * t +
        (2 * d[j] - 5 * a[j] + 4 * b[j] - e[j]) * t * t +
        (-d[j] + 3 * a[j] - 3 * b[j] + e[j]) * t * t * t)
    )
  }

  // Continuously lofted jaw, cheeks and cranium. Recess the orbits and model the bridge
  // in the same surface, so both hold up at the extreme side angles in the lobby.
  const { skin, hair, beard, chin } = p
  const bell = (x, a, w) => exp(-((x - a) ** 2) / (w * w)),
    clamp = (x) => min(1, max(0, x))
  const dome = cam ? 274 : 284
  const rows = [
    [chin, 1, 76, 73],
    [chin + 3, 24, 98, 41],
    [chin + 12, 41, 107, 0],
    [chin + 23, 53, 109, -33],
    [74, 61, 106, -56],
    [90, 67, 114, -72],
    [101, 70, 119, -78],
    [118, 74, 120, -83],
    [139, 78, 117, -87],
    [159, 79, 114, -90],
    [174, 78, 111, -90],
    [191, 79, 116, -89],
    [212, 79, 112, -87],
    [240, cam ? 70 : 73, cam ? 93 : 101, cam ? -72 : -78],
    [dome - 18, 56, 73, -53],
    [dome - 8, 39, 55, -34],
    [dome - 2, 20, 34, -14],
    [dome, 0.15, 10.2, 9.8],
  ].map(([y, w, f, b]) => [y, w * p.wide * (1 + (p.jaw - 1) * clamp((146 - y) / 61)), f, b])
  const width = (y) => value(rows, y, 1)
  function depth(x, y, ct = sqrt(max(0, 1 - (x / width(y)) ** 2))) {
    const f = value(rows, y, 2),
      b = value(rows, y, 3),
      z = (b + f) / 2 + (f - b) * ct * 0.5
    if (ct <= 0) return z
    const a = abs(x),
      noseWidth = brody || cam ? 18 : 15
    return (
      z +
      ct *
        (p.cheek * bell(a, 44, 22) * bell(y, 139, 22) -
          5 * bell(a, p.eyes, 19) * bell(y, 170, 12) +
          5 * bell(a, 31, 26) * bell(y, 190, 11) +
          11 * bell(x, 0, 13) * bell(y, 160, 28) +
          25 * p.nose * bell(x, 0, noseWidth) * bell(y, 134, 12) +
          6 * bell(a, 15, 9) * bell(y, 129, 8) -
          3 * bell(a, p.mouth + 6, 6) * bell(y, 105, 12) +
          5 * bell(a, 24, 18) * bell(y, 76, 24) -
          2.2 * bell(a, p.mouth + 9 - 0.38 * (y - 103), 4.75) * bell(y, 111, 14))
    )
  }
  // Fill the junction behind the original shirt, with a gradual change from neck to head weights.
  const neckStart = vs.length / 3
  // Unify the original scan's uneven skin colour at the transition into the collar.
  // Only blend skin vertices, leaving the shirt and its trim alone.
  const neckColor = col(skin).multiplyScalar(0.89)
  for (let i = 0; i < neckStart; i++) {
    const y = (vs[3 * i + 1] - base) * 1000
    const [r, g, b] = cs.slice(4 * i, 4 * i + 3)
    if (y < -25 || r < 33 || g < r * 0.27 || g > r * 0.68 || b > g) continue
    const blend = clamp((y + 25) / 26)
    const normal = V(...ns.slice(3 * i, 3 * i + 3))
      .lerp(V(vs[i * 3], 0, vs[i * 3 + 2]).normalize(), blend)
      .normalize()
    ns.splice(i * 3, 3, ...normal.toArray())
    cs.splice(
      i * 4,
      3,
      ...neckColor.toArray().map((t, j) => Math.round(cs[4 * i + j] * (1 - blend) + blend * t * 255)),
    )
  }
  grid(
    26,
    7,
    (u, v) => {
      const a = 2 * PI * u,
        long = dom || brody
      return [
        sin(a) * ((brody ? 56 : dom ? 54 : grant ? 49 : 52) - v * 3),
        v * 115 - 9,
        (long ? -3 : -1) +
          v * 7 +
          cos(a) * ((long ? 64 : 58) - v * 4) +
          (dom ? 12 * bell(v, 0.45, 0.26) * max(0, cos(a)) : 0),
      ]
    },
    neckColor,
  )
  for (let i = neckStart; i < vs.length / 3; i++) {
    const w = Math.round(255 * clamp(((vs[3 * i + 1] - base) * 1000 - 22) / 73))
    js[4 * i + 1] = 4
    ws[4 * i] = w
    ws[4 * i + 1] = 255 - w
  }
  function faceColor(x, y, z) {
    const a = abs(x),
      s = col(skin)
    if (z < 0) return s.multiplyScalar(0.97)
    s.lerp(
      col(0xdc7665),
      0.39 * bell(y, 144, 17) * bell(a, 48, 22) + 0.32 * bell(y, 132, 11) * bell(a, 0, 17),
    ).lerp(
      col(0x934d40),
      0.37 * bell(y, 176, 16) * bell(a, 35, 25) + 0.23 * bell(y, 105, 12) * bell(a, p.mouth + 3, 6),
    )
    s.multiplyScalar(0.98 + 0.034 * rand() + 0.054 * bell(x, 0, 33) * bell(y, 220, 25))
    s.lerp(
      col(0x893f32),
      0.14 * bell(y, 158, 2.4) * bell(a, 34, 11) + 0.1 * bell(y, 214 + 0.001 * x * x, 1.6) * bell(x, 0, 44),
    )
    const top =
      (cam ? 76 : brody ? 71 : dom ? 60 : grant ? 66 : 53) +
      pow(a / width(y), 3) * (dom ? 59 : vince ? 48 : 84)
    const edge = clamp((top - y) / 15) * clamp((z + 4) / 20)
    return s.lerp(col(beard), edge * (vince ? 0.33 : dom ? 0.76 : 0.95))
  }
  const span = p.mouth
  function lip(x, bottom) {
    const u = x / span,
      t = clamp(1 - u * u)
    return 96 + p.lift * (1 - t) + p.asym * max(-1, min(1, u)) - (bottom ? p.gap * t ** 0.77 : 0)
  }
  for (let half of [0, 1])
    grid(
      72,
      half ? 46 : 22,
      (s, t) => {
        // Concentrate columns around the eyes, lips and nose.
        const a = (s - 0.5) * PI * 2 - 0.284 * sin((s - 0.5) * PI * 2),
          c = cos(a),
          edge = c < 0 ? 96 + p.lift : lip(sin(a) * width(100), !half),
          y = half ? edge + (dome - edge) * t : chin + (edge - chin) * t,
          x = width(y) * sin(a)
        return [x, y, depth(x, y, c)]
      },
      faceColor,
    )
  for (const side of [-1, 1]) {
    const rim = width(146)
    oval(skin, rim * side, 138, 6, 13, 28, 14, -side * 0.23, side * 0.5, 18)
    oval(0xb9715e, (rim + 4) * side, 140, 12, 8, 19, 10, -side * 0.21)
    lock(
      skin,
      [
        [-2, 151, 17],
        [4, 160, 15],
        [10, 155, 10],
        [10, 136, 10],
        [5, 122, 14],
        [0, 125, 17],
      ].map(([x, ...q]) => [(rim + x) * side, ...q]),
      3.5,
    )
    const tip = depth(15, 129)
    oval(col(skin).lerp(col(0xbf5749), 0.24), 15 * side, 129, tip - 2, 9, 7.8, 8.4)
    oval(0x703e37, 12.2 * side, 125.2, tip + 3.4, 5.2, 2, 2.6, side * 0.16)
  }
  // Lips follow the sculpted opening; dark interior rolls inward from the lip edge.
  grid(
    28,
    8,
    (u, v) => {
      const x = (u - 0.5) * 2.14 * span,
        y = lip(x, true) - 2 + v * (lip(x, false) - lip(x, true) + 4)
      return [x, y, depth(x, y) - 0.4 - 9 * sin(v * PI) * max(0, 1 - (x / span) ** 2)]
    },
    0x481b24,
  )
  for (const bottom of [false, true]) {
    let path = Array.from({ length: 23 }, (_, i) => {
      const x = (i / 11 - 1) * (span + 0.7),
        y = lip(x, bottom) + (bottom ? -2.6 : 2.1)
      return [x, y, depth(x, y) + 1.5]
    })
    lock(
      bottom ? 0xc27468 : 0x9e5148,
      path,
      (t) => 0.8 + pow(sin(PI * t), 0.58) * (bottom ? 3.95 : 3.1),
      1,
      30,
      8,
    )
  }
  if (p.gap > 3) {
    const count = grant ? 3 : 4
    for (let side of [-1, 1]) {
      let edge = 0
      for (let i = 0; i < count; i++) {
        const w = span * [0.266, 0.22, 0.182, 0.123][i],
          x = edge + w / 2,
          h = min(10 - i * 0.9, p.gap * 0.67) * (1 - 0.44 * (x / span) ** 2)
        const y = lip(side * x, false) - h * 0.31
        let geom = new T.SphereGeometry(1, 10, 8),
          pos = geom.attributes.position
        for (let j = 0; j < pos.count; j++) {
          const point = V().fromBufferAttribute(pos, j)
          pos.setXYZ(j, ...point.toArray().map((a) => Math.sign(a) * pow(abs(a), 0.45)))
        }
        geom
          .scale(w * 0.51, h * 0.58, 2.65)
          .rotateZ(((side * p.lift * 2 * x) / span + p.asym) / span)
          .rotateY(side * x * 0.016)
          .translate(side * x, y, depth(x, y) - 1.8)
        geom.computeVertexNormals()
        append(geom, 0xfff4e2)
        edge += w - 0.16
      }
    }
    if (vince) oval(0xbc4a53, 0, 77, 107, 18, 6, 8)
  }

  // Each eye sits in a curved, almond-shaped opening. Clip the iris at both lids.
  function line(c, fn, r, steps = 14, sides = 6, axis = [0, 0, 1]) {
    const path = Array.from({ length: steps + 1 }, (_, i) => fn(i / steps))
    lock(c, path, r, 1, steps, sides, axis)
  }
  for (const s of [-1, 1]) {
    const eyeHalf = brody ? 16.6 : dom ? 17.5 : cam ? 17 : 18,
      eyeY = dom ? 168 : 170
    const upper = p.eyeH + (dom ? s * 1.1 : grant ? -s * 1.4 : 0),
      lower = brody ? 4.8 : cam ? 6 : 5.4
    const lids = (u, v) => eyeY + u * p.tilt + sqrt(max(0, 1 - u * u)) * (v * (upper + lower) - lower)
    const atEye = (u, y) => [
      s * (p.eyes + u * eyeHalf),
      y,
      depth(p.eyes + u * eyeHalf, y) + 1.35 + 6.75 * (1 - u * u) - 0.052 * (y - eyeY) ** 2,
    ]
    grid(
      20,
      8,
      (t, v) => {
        const u = 2 * t - 1
        return atEye(u, lids(u, v))
      },
      0xfff7ee,
      s < 0,
    )
    for (const [c, r, extra, x0, y0] of [
      [0x291d21, 7.6, 0.27, 0, 0],
      [p.iris, 6.7, 0.49, 0, 0],
      [0x171421, 4.7, 0.72, 0, 0],
      [0xffffff, 1.89, 1.06, -2, 3.4],
      [0xffedbf, 0.75, 1.06, 2, -1.8],
    ]) {
      grid(
        r > 4 ? 20 : 10,
        r > 4 ? 4 : 2,
        (u, v) => {
          const dx = -(vince ? 1.5 : 1) + s * (x0 + r * v * cos(2 * PI * u)),
            f = dx / eyeHalf
          const y = max(lids(f, 0) + 0.08, min(lids(f, 1) - 0.08, eyeY + 1.6 + y0 + r * v * sin(2 * PI * u)))
          const [x, , z] = atEye(f, y)
          return [x, y, z + extra]
        },
        c,
        true,
      )
    }
    const lid = (v, h, z) => (t) => {
      const u = 2 * t - 1
      const point = atEye(u, lids(u, v))
      point[1] += h
      point[2] += z
      return point
    }
    line(col(skin).lerp(col(0xa55a48), 0.34), lid(0, -0.68, -0.1), (t) => 0.6 + 1.45 * sin(PI * t), 20)
    line(col(skin).lerp(col(0x984734), 0.27), lid(1, 2.15, -1.2), (t) => 0.6 + 2.5 * sin(PI * t), 20)
    line(0x5b352d, lid(1, 0.3, 0.38), (t) => 0.6 + 1.17 * sin(PI * t), 20)
    const shapes = dom
      ? [186, 188, 192, 194, 191]
      : brody
        ? [192, 195, 197, 195, 191]
        : cam
          ? [197, 199, 199, 197, 193]
          : grant
            ? [191, 194, 196, 195, 190]
            : [193, 198, 199, 195, 190]
    const brow = shapes.map((y, i) => {
      const x = p.eyes - 19 + i * 10.7
      y += (dom ? s * 3 : grant ? -s * 4 : vince ? s * 1.4 : 0) * (1 - 0.16 * i)
      return [s * x, y, depth(x, y) + 1.35]
    })
    lock(
      hair,
      brow,
      (t) => 0.5 + (dom || grant ? 6.4 : 5.4) * (0.62 + 0.38 * sin(PI * t)) * (1 - t) ** 0.53,
      0.7,
      16,
    )
    for (let i = 0; i < 3; i++)
      lock(
        col(hair).multiplyScalar(0.7 + i * 0.25),
        brow.map(([x, y, z], j) => [x - (j ? 0 : 1.9 * s), y + (i - 1) * 2.4 - (j === 4 ? 1.7 : 0), z + 1.9]),
        (t) => 1.42 * (1 - t * t),
        0.78,
        10,
        5,
      )
  }
  // Cameron's heavy black rectangular frames and the narrow metal temple pins.
  if (cam) {
    const black = 0x1f1c23
    for (let side of [-1, 1]) {
      function frame(a) {
        const squircle = (x) => Math.sign(x) * pow(abs(x), 0.49)
        const rr = squircle(sin(a)),
          x = side * (37.7 + squircle(cos(a)) * (29.5 + 1.45 * rr))
        return [x, 169 + 19.6 * rr, 128 - 0.0036 * x * x + rr * 0.5]
      }
      line(
        black,
        (t) => frame(PI * 2 * t),
        (t) => 2.15 + 0.7 * sin(t * PI * 2),
        42,
        8,
      )
      line(black, (t) => frame(0.03 + 3.08 * t), 2.46, 19, 7)
      lock(
        black,
        [
          [side * 65, 180, 113],
          [side * 74, 180, 110],
          [side * 81, 178, 81],
          [side * 84, 173, 26],
          [side * 84, 163, 3],
          [side * 82, 159, -2],
        ],
        (t) => 3.5 - t * 1.5,
        0.68,
        17,
        7,
        [1, 0, 0],
      )
      oval(0xaca7a0, side * 70, 181, 114, 1.8, 1, 1.2, 0, 0, 9)
    }
    lock(
      black,
      [
        [-10, 181, 128],
        [-5, 183, 129],
        [0, 183.4, 129],
        [5, 183, 129],
        [10, 181, 128],
      ],
      2.5,
    )
  }

  // The beard follows the jaw around to the ears, then flares into separate sculpted tips.
  const full = brody || cam
  const beardEdge = (u, v) => {
    const a = abs(u),
      sign = Math.sign(u)
    const start = cam ? 77 : brody ? 69 : grant ? 66 : dom ? 59 : 49
    const y0 = start + pow(a, 2.1) * (full ? 70 : grant ? 70 : dom ? 53 : 39) - 7 * bell(a, 0.22, 0.15)
    const endY =
      (brody ? 11 : cam ? 2 : grant ? 29 : dom ? 23 : 42) +
      (brody ? 74 : cam ? 74 : grant ? 57 : dom ? 51 : 30) * a ** (cam ? 1.36 : brody ? 2.42 : 1.8)
    const y = y0 * (1 - v) + endY * v
    const angle = u * (dom ? 1.46 : vince ? 1.25 : 1.48)
    const x0 = width(y0) * sin(angle),
      z0 = depth(x0, y0, cos(angle))
    const x1 = (brody ? 81 : cam ? 56 : grant ? 59 : dom ? 61 : 50) * sin(angle),
      z1 = (cam || brody ? 113 : dom ? 106 : grant ? 104 : 95) * cos(angle) + a * 8
    const puff = sin(PI * v)
    const x = x0 * (1 - v) + x1 * v + (full ? 10 : 5) * sin(angle) * puff
    const z = z0 * (1 - v) + z1 * v + (full ? 14 : dom ? 9 : 6) * cos(angle) * puff
    if (v < 0.78 && abs(x) < width(y)) return [x, y, max(z, depth(x, y) + 1.1)]
    return [x, y, z]
  }
  const shade = (u, offset = 0) => {
    const gray = brody ? bell(u, 0.106, 0.105) : 0
    return col(beard)
      .multiplyScalar(1 + offset)
      .lerp(col(0xb8aaa0), 0.94 * gray)
  }
  if (!vince) {
    const edge = full ? 1 : grant ? 0.98 : 0.94
    grid(
      40,
      8,
      (s, v) => beardEdge((2 * s - 1) * edge, v),
      (x, y, z, i) => shade(((i % 41) / 20 - 1) * edge, -0.15),
      true,
    )
    // Round the underside back into the chin.
    grid(
      40,
      4,
      (s, t) => {
        const u = (s * 2 - 1) * edge
        const [x, y, z] = beardEdge(u, 1)
        return [x * (1 - 0.22 * t), y + 32 * t - 4.2 * sin(t * PI), z * (1 - 0.5 * t)]
      },
      col(beard).multiplyScalar(0.72),
      true,
    )
    const spread = full ? 20 : 17
    for (let j = -spread; j <= spread; j++) {
      const u = (j / spread) * edge,
        dy = (rand() - 0.69) * (full ? 20 : 10),
        dx = (rand() - 0.5) * 5
      const points = Array.from({ length: 6 }, (_, i) => {
        const v = i / 5,
          [x, y, z] = beardEdge(u, v)
        return [
          x + u * (1.2 + rand()) + dx * v,
          y + dy * v + (i === 0 ? rand() * 7 - 2 : 0),
          z + 2 - 3 * v * v,
        ]
      })
      const color = shade(u, (rand() - 0.4) * 0.55)
      lock(color, points, (t) => (1.65 + 4.75 * sin(t * PI) ** 0.76) * (1 - t ** 6) + 0.08, 0.86, 9, 6)
      if (full || grant) {
        const strand = points.map(([x, y, z], i) => [x + u * 3 + 1, y + (i === 5 ? -2 : 0), z + 3.3])
        lock(shade(u, rand() * 0.86), strand, (t) => 1.3 * (1 - t ** 2), 1, 6, 4)
      }
    }
  }
  // Sparse stubble around cheek and jaw borders.
  for (const s of [-1, 1]) {
    for (let j = 0; j < (vince ? 139 : dom ? 61 : 32); j++) {
      const u = rand(),
        y = chin + 10 + rand() * (vince ? 35 : 52) + 24 * u
      const x = (vince ? 8 : dom ? 28 : 42) + u * (vince ? 54 : 31)
      if (x > width(y) - 4 || (y > 80 && x < 40)) continue
      const path = [0, 2.6, 5.9].map((d) => [s * (x - 0.39 * d), y - d, depth(x - 0.39 * d, y - d) + 0.48])
      lock(col(beard).lerp(col(skin), 0.12 + rand() * 0.25), path, (t) => 0.5 * (1 - t) + 0.03, 1, 2, 3)
    }
    const bushy = brody || vince
    const spread = span + (brody ? 5 : cam ? 4 : grant ? 5 : dom ? 3 : 4)
    const shape = [
      [-0.014, 112],
      [0.24, 113],
      [0.51, 111],
      [0.81, 108],
      [1, dom ? 95 : grant ? 96 : 104],
      [1.1, dom ? 83 : grant ? 86 : 101],
    ]
    function whiskers(bias) {
      return shape.map(([f, y], i) => {
        const x = s * (spread * f + (i === 0 ? 0 : bias * 0.15))
        y += bias + abs(f) * p.asym
        return [x, y, depth(x, y) + 3 + max(0, 3.8 - bias * bias * 0.12)]
      })
    }
    lock(
      beard,
      whiskers(0),
      (t) => (bushy ? 8.15 : 6.7) * (0.8 + 0.25 * sin(t * PI)) * (1 - t ** 5) + 0.14,
      0.92,
      18,
      8,
    )
    for (let j = 0; j < 9; j++) {
      const b = (j - 4) * (bushy ? 1.6 : 1.33)
      lock(
        col(beard).multiplyScalar(0.69 + rand() * 0.86),
        whiskers(b).map(([x, y, z], i) => [
          x + (i ? s * (rand() * 2) : 0),
          y + rand() * 1.15,
          z + 5.6 - abs(b) * 0.41,
        ]),
        (t) => 1.43 * (1 - t ** 3) + 0.06,
        1,
        11,
        5,
      )
    }
  }
  for (let j = 0; j < 10; j++) {
    const x = (j - 4.5) * 1.68,
      y = lip(x, true) - 10
    lock(
      col(beard).multiplyScalar(0.71 + rand() * 0.75),
      [0, 5, 12].map((d) => [x * (1 - d / 21), y - d, depth(x * (1 - d / 21), y - d) + 1.6]),
      (t) => 1.4 * (1 - t ** 2),
      1,
      5,
      4,
    )
  }

  // Short tapered locks and faded sides. The hairline is continuous under the cap.
  function scalp(a, y, thick) {
    const m = width(y),
      f = cos(a)
    return [(m + thick) * sin(a), y, depth(m * sin(a), y, f) + thick * f]
  }
  function hairline(a) {
    const f = cos(a),
      b = sin(a)
    if (f < 0) return 169 + f * (dom ? 65 : 75)
    return 168 + 74 * clamp(f * 1.27) ** 0.78 - 6 * bell(f, 0.4, 0.14) + 4 * b + 2 * cos(a * 10)
  }
  if (!cam) {
    grid(
      54,
      15,
      (s, t) => {
        const a = (s - 0.5) * 2 * PI,
          h = hairline(a),
          y = h + ((dom ? dome - 0.01 : 252) - h) * t
        return scalp(a, y, (dom ? 3.8 : 2.6) * clamp(t * 4 + 0.16) * (1 - t ** 16))
      },
      (x, y, z, i) => col(hair).lerp(col(skin), clamp(1 - Math.floor(i / 55) / 3) * (dom ? 0.58 : 0.28)),
    )
    for (const s of [-1, 1]) {
      for (let k = 0; k < 20; k++) {
        const a = s * (1.08 + (2.04 * k) / 19)
        const path = Array.from({ length: 5 }, (_, i) => {
          const q = a + s * (0.125 - i * 0.041),
            lo = hairline(q)
          return scalp(q, lo + (214 - lo) * (1 - i / 4) + rand() * 4, 3 + sin(i * 0.71) * 1.5)
        })
        lock(
          col(hair).multiplyScalar(0.76 + rand() * 0.69),
          path,
          (t) => 5.7 * (1 - t * t) + 0.14,
          0.5,
          7,
          5,
          [sin(a), 0, cos(a)],
        )
      }
      const w = width(169)
      lock(
        hair,
        [
          [w - 5, 205, 42],
          [w - 4, 182, 45],
          [w - 5, 164, 46],
          [w - 7, 151, 48],
        ].map(([x, y, z]) => [s * x, y, z]),
        (t) => 8 * (1 - t ** 3) + 0.1,
        0.54,
        8,
        6,
        [s, 0, 0],
      )
    }
  }
  if (dom) {
    // Short textured crop, with a small rising wave at the front.
    for (let j = -7; j <= 7; j++) {
      const x = j * 8.55,
        a = x / 66,
        y = 243 - 13 * abs(a) + rand() * 3,
        z = depth(x, y),
        h = 289 - 25 * a * a + rand() * 4
      const path = [
        [x, y, z - 6],
        [x - 2, y + 10, z + 3],
        [x + 6, h - 13, z - 10],
        [x + 8, h - 3, 39],
        [x + 3, h, 3],
        [x + 6, h - 17, -31],
        [x, h - 38, -59 + a * a * 25],
      ]
      lock(
        col(hair).multiplyScalar(0.8 + 0.5 * rand()),
        path,
        (t) => 10 * (0.66 + 0.49 * sin(PI * t)) * (1 - t ** 5),
        0.86,
        14,
        7,
        [1, 0, 0],
      )
      for (let i = 0; i < 3; i++) {
        const off = rand() * 9 - 5
        lock(
          col(hair).multiplyScalar(0.7 + rand()),
          [
            [x + off, y + 4, z - 3],
            [x + off - 3, y + 16, z + 7],
            [x + off - 7, h - 10, z + 2],
            [x + off - 16, h + rand() * 8, z - 4],
          ],
          (t) => 3.5 * (1 - t ** 2) + 0.06,
          0.85,
          7,
          5,
          [1, 0, 0],
        )
      }
    }
    for (let s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const angle = s * (1.05 + i * 0.23)
        const path = [0, 1, 2, 3, 4].map((j) =>
          scalp(
            angle + s * (j - 0.75) * 0.09,
            max(hairline(angle + s * (j - 0.75) * 0.09) + 1, 195 + 17 * j + rand() * 7),
            3.2 + rand() * 2.4,
          ),
        )
        lock(
          col(hair).multiplyScalar(0.78 + rand() * 0.68),
          path,
          (t) => (0.55 + 0.45 * sin(t * PI)) * 6.7 * (1 - t ** 3),
          0.61,
          8,
          5,
          [sin(angle), 0, cos(angle)],
        )
      }
  }

  // Six stitched panels, an actual opening and strap at the back, and a curved bill.
  // Rotate the complete cap as one for Brody so the adjuster is at his forehead.
  if (grant || vince || brody) {
    const fwd = brody ? -1 : 1
    const fabric = brody ? 0x222333 : grant ? 0x20263a : 0xc49d69
    const thread = brody ? 0x414051 : grant ? 0x44516a : 0x916d4b
    const crown = brody ? 293 : grant ? 301 : 296
    const capX = 84 * p.wide + 4,
      capZ = 111,
      middle = 12
    function panel(a, t, offset = 0, slot = true) {
      // dome radius as a function of height. Flatten the front two panels.
      const c = cos(a),
        src = sin(a),
        rim = 194 + c * (brody ? -4 : 9),
        baseShape = slot && c < 0 ? sqrt(max(0, 1 - (src / 0.546) ** 2)) * 35 : 0
      const v = t + ((1 - t) * baseShape) / (crown - rim)
      const r = pow(max(0, 1 - v ** 2.55), 0.52)
      return [
        src * (capX * r + offset),
        rim + (crown - rim) * v + offset * v,
        (capZ * r + offset) * c * fwd + middle,
      ]
    }
    grid(
      72,
      14,
      (u, v) => panel((u - 0.5) * 2 * PI, v),
      (x, y, z, i) => {
        const a = ((i % 73) / 72 - 0.5) * 2 * PI
        return col(fabric).multiplyScalar(1 + 0.042 * cos(6 * a) + 0.04 * rand())
      },
    )
    line(thread, (t) => panel((t - 0.5) * PI * 2, 0.006, 0.37), 1.45, 96, 5)
    for (let j = 0; j < 6; j++) {
      const a = ((j + 0.5) * PI) / 3
      line(col(thread).lerp(col(fabric), 0.32), (t) => panel(a, 0.99 * t, 0.32), 0.78, 17, 5, [
        cos(a),
        0,
        -sin(a) * fwd,
      ])
      const eye = panel((j * PI) / 3, 0.71, 0.4)
      oval(thread, ...eye, 3.0, 2.7, 3.0, 0, 0, 9)
      oval(col(fabric).multiplyScalar(0.42), ...panel((j * PI) / 3, 0.71, 1.35), 1.95, 1.72, 1.95, 0, 0, 8)
    }
    oval(fabric, 0, crown + 0.5, middle, 6, 3.7, 6)
    // strap
    const strap = col(fabric).multiplyScalar(0.72)
    grid(32, 4, (u, v) => panel(PI + (u - 0.5) * 1.35, 0.013 + v * 0.15, 1.25, false), strap)
    for (let j = -3; j <= 3; j++) {
      const a = PI + 0.099 * j
      oval(j === -3 ? thread : 0x151620, ...panel(a, 0.085, 1.66, false), 2.1, 2.1, 1.2, 0, 0, 8)
    }
    for (let j = 0; j < 2; j++)
      line(thread, (t) => panel(PI + (t - 0.5) * 1.3, 0.02 + j * 0.143, 1.56, false), 0.67, 16, 4)
    const bill = (u, v, offset = 0) => {
      const x = u * (capX * 0.89 - 3 * v),
        q = x / capX
      const z0 = capZ * sqrt(1 - q * q) - 9,
        reach = (grant ? 181 : 174) - u * u * 54 - 28 * abs(u) ** 8
      return [
        x,
        (brody ? 194 : 207) +
          offset -
          (brody ? 3 : 6) * u * u -
          (brody ? 11 : 7) * u * u * v -
          7 * v +
          5 * v * v,
        middle + fwd * (z0 + v * (reach - z0)),
      ]
    }
    for (const underside of [false, true])
      grid(
        32,
        6,
        (u, v) => bill(2 * u - 1, v, underside ? -4 : 0),
        col(fabric).multiplyScalar(underside ? 0.55 : 1.08),
        underside === fwd < 0,
      )
    grid(32, 1, (u, v) => bill(2 * u - 1, 1, -4 * v), col(fabric).multiplyScalar(0.75), fwd < 0)
    for (const side of [-1, 1]) grid(8, 2, (u, v) => bill(side, u, -4 * v), fabric, side * fwd > 0)
    line(thread, (t) => bill(2 * t - 1, 0.92, 0.03), 0.65, 40, 5, [0, 1, 0])
    // Original coastal badges. Vince wears a tiny sunset patch, Grant a white sail.
    if (!brody) {
      const badge = (x, y, raise = 0) => {
        const v = clamp((y - 203) / (crown - 203)),
          r = pow(1 - v ** 2.55, 0.52)
        return [x, y, middle + capZ * sqrt(max(0, r * r - (x / capX) ** 2)) + raise]
      }
      const flag = (a, b, c, color, h) =>
        grid(
          8,
          3,
          (u, v) => badge(...a.map((k, i) => k * (1 - v) + (b[i] * (1 - u) + c[i] * u) * v), h),
          color,
        )
      if (vince) {
        grid(16, 4, (u, v) => badge((u - 0.5) * 65, 214 + v * 28, 1.1), 0x493527)
        grid(16, 4, (u, v) => badge((u - 0.5) * 61, 216 + v * 24, 1.6), 0x263342)
        grid(
          20,
          5,
          (u, v) => badge(12 + 7 * v * cos(2 * PI * u), 229 + 7 * v * sin(2 * PI * u), 2.5),
          0xeeb65f,
          true,
        )
        flag([-27, 219], [-11, 236], [6, 219], 0xe3d2b1, 2.7)
        flag([-7, 219], [3, 232], [20, 219], 0xaeb6b1, 2.9)
      } else {
        flag([-2, 254], [-23, 225], [-2, 225], 0xefede7, 1.5)
        flag([2, 247], [2, 225], [19, 225], 0xb1d8eb, 1.6)
        lock(
          0xf2f6f9,
          [
            [-25, 221],
            [-15, 219],
            [0, 219],
            [17, 220],
            [24, 222],
          ].map(([x, y]) => badge(x, y, 2)),
          2.18,
        )
      }
    }
  }

  const indexType = vs.length / 3 > 65535 ? Uint32Array : Uint16Array,
    parts = [
      new Float32Array(vs),
      new Float32Array(ns),
      new Uint8Array(cs),
      new Uint8Array(js),
      new Uint8Array(ws),
      new indexType(ids),
      B,
    ]
  let offset = 0,
    bytes = []
  for (let [i, a] of parts.entries()) {
    let v = json.bufferViews[i],
      acc = json.accessors[i]
    v.byteOffset = offset
    v.byteLength = a.byteLength
    acc.count = a.length / [3, 3, 4, 4, 4, 1, 16][i]
    if (i === 5) acc.componentType = indexType === Uint32Array ? 5125 : 5123
    if (i === 0) {
      let bb = new T.Box3().setFromBufferAttribute(new T.BufferAttribute(a, 3))
      acc.min = bb.min.toArray()
      acc.max = bb.max.toArray()
    }
    bytes.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength))
    offset += a.byteLength
    if (offset % 4) {
      bytes.push(Buffer.alloc(4 - (offset % 4)))
      offset += 4 - (offset % 4)
    }
  }
  json.buffers[0].byteLength = offset
  const header = Buffer.from(JSON.stringify(json)),
    padding = Buffer.alloc((4 - (header.length % 4)) % 4, 32),
    l = padding.length + header.length
  const words = (...n) => Buffer.from(new Uint32Array(n).buffer)
  let out = Buffer.concat([
    words(0x46546c67, 2, 28 + l + offset, l, 0x4e4f534a),
    header,
    padding,
    words(offset, 0x004e4942),
    ...bytes,
  ])
  fs.writeFileSync(join(output, name + '.glb'), out)
  const entry = manifest.find((q) => q.id === name)
  entry.height = json.accessors[0].max[1]
  entry.triangles = ids.length / 3
  console.log(name, entry.height, entry.triangles, out.length)
}
