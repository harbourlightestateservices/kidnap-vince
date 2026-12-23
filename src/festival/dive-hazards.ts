import * as T from 'three'
import { ball, box, group, line, ring, tube } from '../art'
import { courseDistance, safeInside, tau, type Wave, type Zone } from '../../shared/festival/dive-course'
import {
  bake,
  cloud,
  cream,
  glass,
  gold,
  ink,
  mint,
  navy,
  orange,
  own,
  red,
  release,
  sea,
  steel,
  white,
} from './dive-art'

const { sin, cos, PI, min, max } = Math
const { smoothstep, lerp } = T.MathUtils
function racers(g: T.Group, w: Zone) {
  const span = w.half + 0.55 * w.radius
  const plane = group(g)
  plane.scale.z = w.radius
  box(plane, red, 0, 0.07, -0.14, 2 * span, 0.216, 1.114, 1)
  box(plane, cream, 0, 0.063, -0.638, 2 * span, 0.244, 0.151, 1)
  ball(plane, cream, 0, 0.112, 0, 0.416, 0.411, 0.988)
  ball(plane, gold, 0, 0.159, -0.822, 0.268, 0.251, 0.176)
  ball(plane, glass, 0, 0.437, 0.019, 0.29, 0.209, 0.389)
  box(plane, red, 0, 0.214, 0.596, 0.106, 0.186, 0.566, 1)
  box(plane, red, 0, 0.123, 0.72, min(span * 0.52, 1.763), 0.156, 0.436, 1)
  box(plane, navy, 0, 0.339, 0.793, 0.138, 0.497, 0.338, 1)
  box(plane, cream, 0, 0.56, 0.773, 0.145, 0.072, 0.342)
  for (const d of [-1, 1]) {
    for (let j = 0; j < 2; j++)
      box(plane, cream, d * (0.765 - 0.129 * j) * span, 0.08, -0.157, span * 0.057, 0.226, 1.135)
    const x = d * span * 0.375
    ball(plane, navy, x, 0.128, -0.363, 0.256, 0.264, 0.563)
    ball(plane, orange, x, 0.131, -0.903, 0.153, 0.143, 0.081)
    ball(plane, d === 1 ? mint : red, d * span, 0.097, -0.151, 0.086)
  }
  bake(plane)
  return [-1, 1].map(d => {
    const propeller = group(plane, d * span * 0.375, 0.131, -0.955)
    for (let j = 0; j < 3; j++) {
      const blade = group(propeller)
      blade.rotation.z = (j * tau) / 3
      box(blade, ink, 0, 0.316, 0, 0.112, 0.493, 0.052).rotation.y = d * 0.28
      box(blade, gold, 0, 0.56, 0, 0.109, 0.092, 0.057)
    }
    ball(propeller, cream, 0, 0, -0.019, 0.117)
    propeller.rotation.z = d * 0.41
    return bake(propeller)
  })
}
function balloon(g: T.Group, w: Zone, i: number) {
  const hull = group(g, 0, 0.198, 0)
  hull.scale.setScalar(w.radius * 0.803)
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12
    const c = j % 2 ? cream : [red, sea, gold, navy][i % 4]
    ball(hull, c, cos(a) * 0.459, 0, sin(a) * 0.459, 0.554, 1.11, 0.271).rotation.y = -a
  }
  ball(hull, gold, 0, 0.877, 0, 0.354, 0.134, 0.354)
  ball(hull, ink, 0, 0.996, 0, 0.091)
  tube(hull, navy, 0, -1.018, 0, 0.238, 0.147)
  for (const side of [-1, 1]) line(hull, ink, [side * 0.177, -1.04, 0], [side * 0.127, -1.39, 0], 0.018)
  box(hull, 0xb75b2e, 0, -1.449, 0, 0.407, 0.343, 0.413, 1)
  bake(hull)
}
function present(g: T.Group, w: Zone, i: number) {
  const gift = group(g)
  gift.scale.setScalar(w.radius * 0.862)
  const c = [red, sea, navy, 0xe86c91, orange][i % 5]
  box(gift, c, 0, 0, 0, 1.414, 1.129, 1.413, 1)
  box(gift, c, 0, 0.473, 0, 1.501, 0.271, 1.514, 1)
  for (let j = 0; j < 2; j++) {
    const sash = group(gift)
    sash.rotation.y = (j * PI) / 2
    box(sash, gold, 0, 0, 0, 0.207, 1.239, 1.521)
  }
  for (const sign of [-1, 1]) {
    const loop = ring(gift, cream, sign * 0.21, 0.701, 0, 0.225, 0.054)
    loop.rotation.x = 1.223
    loop.scale.y = 0.641
    loop.rotation.z = sign * 0.281
  }
  ball(gift, gold, 0, 0.701, 0, 0.117)
  bake(gift)
}
function gulls(g: T.Group, w: Zone) {
  const count = Math.max(3, Math.ceil(w.half / 1.153))
  for (let i = 0; i < count; i++) {
    const x = ((2 * i) / (count - 1) - 1) * w.half
    const bird = group(g, x, 0, Math.sin(i * 7.314) * 0.398)
    ball(bird, white, 0, 0, 0, 0.224, 0.262, 0.514)
    ball(bird, white, 0, 0.062, -0.376, 0.231)
    ball(bird, gold, 0, 0.005, -0.522, 0.14, 0.078, 0.211)
    for (const d of [-1, 1]) {
      ball(bird, ink, d * 0.125, 0.193, -0.475, 0.036)
      const wing = group(bird)
      wing.rotation.z = d * (0.242 + 0.234 * sin(i * 12.913))
      ball(wing, cream, d * 0.502, 0, 0, 0.51, 0.104, 0.241).rotation.y = d * 0.231
      ball(wing, navy, d * 0.931, 0, 0.139, 0.242, 0.073, 0.141).rotation.y = -d * 0.626
    }
    bake(bird)
  }
}
function cloudGate(g: T.Group, w: Zone, final: boolean) {
  const roll = group(g)
  if (!final) {
    for (let i = 0; i < 13; i++) {
      const a = (tau * i) / 13
      const d = w.radius + 1.931
      cloud(
        roll,
        d * cos(a),
        -0.55,
        d * sin(a),
        1.551 + 0.423 * sin(i * 131.482),
        i % 2 ? 0x505a89 : 0x43547e,
      )
      if (i % 3 === 0) {
        const bolt = group(roll, d * cos(a), 1.539, d * sin(a))
        bolt.rotation.y = a
        line(bolt, gold, [-0.651, 0.11, 0.318], [0.026, 0, 0.056], 0.091)
        line(bolt, gold, [0.023, 0, 0.056], [-0.128, 0, -0.215], 0.09)
        line(bolt, gold, [-0.155, 0, -0.211], [0.664, 0, -0.374], 0.091)
      }
    }
  }
  const hoop = ring(roll, final ? gold : mint, 0, 0, 0, 1, 0.063)
  hoop.scale.setScalar(w.radius)
  hoop.rotation.x = PI / 2
  for (let j = 0; j < 16; j++) {
    const a = (j * tau) / 16,
      x = w.radius * cos(a),
      z = w.radius * sin(a)
    ball(roll, j % 2 ? white : final ? orange : sea, x, 0.013, z, 0.178, 0.178, 0.176)
  }
  bake(roll)
}
// A luminous perimeter rides with the actual crossing, independent of the
// banking plane or swinging balloon. Its capsule is the server's hit area.
function lane(parent: T.Group, w: Zone, safe: boolean) {
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { radius: { value: w.radius }, halfSpan: { value: w.half }, safe: { value: safe ? 1 : 0 } },
    vertexShader: `
     varying vec2 point;
     void main(){
       point=position.xy;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
    fragmentShader: `
     varying vec2 point;
     uniform float radius,halfSpan,safe;
     void main(){
       vec2 delta=vec2(max(0.,abs(point.x)-halfSpan),point.y);
       float d=length(delta)-radius;
       float rim=abs(d);
       float aa=min(.075,fwidth(d));
       float edge=1.-smoothstep(.021,.067+aa,rim);
       float border=1.-smoothstep(.078,.119+aa,rim);
       float lit=step(0.,sin(10.2*point.x+7.7*point.y));
       vec3 accent=mix(vec3(1.,.057,.018),vec3(.057,1.,.621),safe);
       vec3 color=mix(accent,vec3(.054,.044,.071),border*.883);
       color=mix(color,accent+.256*lit,edge);
       float power=max(border,.089*(1.-step(0.,d)));
       gl_FragColor=vec4(color,power*smoothstep(0.,.411,gl_FragCoord.w>0.?1./gl_FragCoord.w:0.));
       #include <colorspace_fragment>
     }`,
  })
  const shape = own(
    new T.Mesh(new T.PlaneGeometry(2 * (w.half + w.radius + 0.26), 2 * (w.radius + 0.26)), mat),
  )
  shape.rotation.set(-PI / 2, -w.angle, 0, 'YXZ')
  shape.position.set(w.x, 0.044, w.z)
  parent.add(shape)
}

export class Obstacle {
  readonly root: T.Group
  private items: T.Group[] = []
  private propellers: T.Group[] = []
  private at: number
  constructor(
    scene: T.Object3D,
    readonly wave: Wave,
  ) {
    this.root = group(scene)
    this.at = courseDistance(wave.at)
    wave.zones.forEach((w, i) => {
      lane(this.root, w, safeInside(wave.kind))
      const g = group(this.root, w.x, 0, w.z)
      g.rotation.y = -w.angle
      // The balloon hangs vertically under gravity. Bank the wings about
      // their span so even a steep viewing angle shows the cockpit and tail.
      if (wave.kind === 'balloon') g.rotation.x = -1.042
      else if (wave.kind === 'gulls' || wave.kind === 'plane') {
        g.rotation.order = 'YXZ'
        g.rotation.x = wave.kind === 'gulls' ? -0.631 : -0.526
      }
      switch (wave.kind) {
        case 'plane':
          this.propellers.push(...racers(g, w))
          break
        case 'balloon':
          balloon(g, w, i + wave.index)
          break
        case 'gulls':
          gulls(g, w)
          break
        case 'parcel':
          present(g, w, i + wave.index)
          break
        default:
          cloudGate(g, w, wave.kind === 'eye')
      }
      this.items.push(g)
    })
  }
  move(t: number, reduced: boolean) {
    const left = this.wave.at - t
    const approach = smoothstep(left, 0, this.wave.at - this.wave.open)
    this.root.position.y = (courseDistance(t) - this.at) * 0.184
    const pass = 1 - smoothstep(-left, 27, 310)
    if (!reduced) {
      for (const [i, rotor] of this.propellers.entries())
        rotor.rotation.z = (i % 2 ? -1 : 1) * t * 0.0153 + i * 0.462
    }
    for (const [i, g] of this.items.entries()) {
      const w = this.wave.zones[i]
      const drift = reduced ? 0 : sin(i * 1.241 + t * 0.00078) * approach
      g.position.x = w.x + drift * 0.191
      g.position.z = w.z + drift * 0.137
      g.scale.setScalar(pass)
      if (reduced) continue
      if (this.wave.kind === 'parcel') {
        g.rotation.x = -0.498 + 0.133 * cos(0.0025 * t + i)
        g.rotation.z = 0.131 * sin(0.0029 * t + i)
        g.rotation.y = -w.angle + 0.491 * sin(0.0026 * t + 2 * i)
      } else if (this.wave.kind === 'gulls') {
        g.children.forEach((b, n) => {
          b.position.y = 0.174 * sin(0.011 * t + n)
          b.rotation.z = 0.265 * cos(0.009 * t + n * 1.71)
        })
      } else if (this.wave.kind === 'plane') {
        g.rotation.z = 0.102 * sin(t * 0.003 + i)
        g.position.x += approach * 0.392 * sin(w.angle)
        g.position.z -= approach * 0.392 * cos(w.angle)
      } else g.rotation.y = -w.angle + t * 0.000432
    }
  }
  dispose() {
    release(this.root)
  }
}

function fabric(color: number) {
  const geo = new T.BufferGeometry()
  const xyz: number[] = [],
    rgb: number[] = [],
    faces: number[] = []
  const tint = new T.Color()
  const resolution = 28,
    across = 9
  for (let cell = -4; cell <= 4; cell++) {
    const c = Math.abs(cell) === 4 || cell === 0 ? color : Math.abs(cell) % 2 ? cream : sea
    const offset = xyz.length / 3
    for (let i = 0; i <= across; i++) {
      const u = i / across
      const x = (cell + u - 0.5) * 0.546,
        fold = Math.pow(sin(PI * u), 0.65)
      const rise = -0.177 * x * x
      for (let j = 0; j < resolution; j++) {
        const a = (j * tau) / resolution
        const lead = cos(a),
          bulge = sin(a)
        const y = rise + bulge * (0.267 + 0.174 * fold) + 0.281 * lead + 0.112
        const z = 1.236 * lead * (1 + 0.03 * fold) + 0.077 * x * x
        xyz.push(x, y, z)
        tint.setHex(lead > 0.909 && bulge < 0 ? navy : c)
        tint.multiplyScalar(0.815 + 0.185 * fold).toArray(rgb, rgb.length)
        if (i < across) {
          const left = offset + i * resolution + j,
            next = offset + i * resolution + ((j + 1) % resolution)
          faces.push(left, left + resolution, next, next, left + resolution, next + resolution)
        }
      }
    }
    if (Math.abs(cell) === 4) {
      const start = offset + (cell < 0 ? 0 : across * resolution)
      for (let i = 2; i < resolution; i++) faces.push(start, start + i - 1, start + i)
    }
  }
  geo.setIndex(faces)
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  return own(
    new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.68 })),
  )
}

// A wing canopy with nine inflated cells, a deployed pilot and suspension
// lines that follow the harness and each cell while the fabric spreads.
export function canopy(scene: T.Object3D, color: number) {
  const root = group(scene),
    wing = group(root),
    pilot = group(root)
  const anchor = new T.Vector3()
  const end = new T.Vector3()
  const yAxis = new T.Vector3(0, 1, 0)
  const delta = new T.Vector3()
  const cords: { part: T.Mesh; side: number; tip: T.Vector3 }[] = []
  wing.add(fabric(color))
  for (let i = 0; i <= 4; i++)
    for (const side of [-1, 1]) {
      const x = side * (i + 0.5) * 0.546,
        y = -0.177 * x * x
      for (const d of [-1, 1])
        cords.push({
          part: tube(root, ink, 0, 0, 0, 0.0076, 1),
          side,
          tip: new T.Vector3(x, y - 0.116 + d * 0.159, 0.077 * x * x + d * 0.793),
        })
    }
  ball(pilot, cream, 0, 0, 0, 0.304, 0.141, 0.303)
  tube(pilot, red, 0, -0.104, 0, 0.191, 0.182, 1.26)
  bake(pilot)
  const sling = tube(root, steel, 0, 0, 0, 0.014, 1)
  const join = (part: T.Mesh, a: T.Vector3, b: T.Vector3) => {
    delta.subVectors(a, b)
    part.scale.y = delta.length()
    part.position.copy(a).lerp(b, 0.5)
    part.quaternion.setFromUnitVectors(yAxis, delta.normalize())
  }
  return {
    root,
    show(base: T.Vector3, t: number, reduced: boolean, grips: T.Vector3[]) {
      root.position.copy(base)
      const lifted = smoothstep(t, 0, 524),
        opening = smoothstep(t, 374, 1060),
        catchAir = smoothstep(t, 935, 1578)
      const wind = reduced ? 0 : sin(t * 0.00446)
      const spring = 0.174 * sin(PI * catchAir)
      const span = 0.103 + 0.897 * opening + spring
      wing.visible = t > 292
      wing.scale.set(span, 0.15 + 0.85 * opening, span)
      wing.position.set(
        0.236 * wind,
        lerp(0.349, 3.847, lifted) - 0.28 * catchAir - 0.41 * spring,
        -0.41 * (1 - catchAir),
      )
      wing.rotation.z = -0.047 * wind
      wing.updateMatrix()
      const inflate = smoothstep(t, 0, 170) * (1 - smoothstep(t, 600, 1090))
      pilot.scale.setScalar(max(0.001, inflate))
      pilot.position.copy(wing.position).add(end.set(0, 0.42 * inflate, 0))
      pilot.visible = sling.visible = inflate > 0.05
      anchor.set(0, 0.154, -0.17)
      join(sling, anchor, pilot.position)
      for (const c of cords) {
        c.part.visible = wing.visible
        anchor.copy(grips[c.side === 1 ? 1 : 0]).sub(base)
        end.copy(c.tip).applyMatrix4(wing.matrix)
        join(c.part, anchor, end)
      }
    },
  }
}
export function speedStreaks(scene: T.Object3D) {
  const count = 92,
    points = new Float32Array(count * 6)
  const geom = new T.BufferGeometry()
  const coords = new T.BufferAttribute(points, 3).setUsage(T.DynamicDrawUsage)
  geom.setAttribute('position', coords)
  const material = new T.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.371,
    depthWrite: false,
  })
  const stream = new T.LineSegments(geom, material)
  stream.frustumCulled = false
  scene.add(stream)
  return {
    update(fall: number, amount: number, crossX = 0, crossZ = 0) {
      stream.visible = amount > 0.003
      if (!stream.visible) return
      material.opacity = 0.41 * amount
      for (let i = 0; i < count; i++) {
        const a = i * 2.39996,
          r = 3.17 + 9.975 * (0.5 + 0.5 * sin(i * 9.731))
        const y = ((fall * 0.737 + i * 4.325) % 51) - 39
        const stride = 0.853 + 0.38 * cos(i * 9)
        const slide = (y + 23) * 0.091
        points[i * 6] = cos(a) * r + crossX * slide
        points[i * 6 + 3] = points[i * 6] + crossX * stride * 0.091
        points[i * 6 + 1] = y
        points[i * 6 + 4] = y + stride
        points[i * 6 + 2] = sin(a) * r + crossZ * slide
        points[i * 6 + 5] = points[i * 6 + 2] + crossZ * stride * 0.091
      }
      coords.needsUpdate = true
    },
    dispose() {
      stream.removeFromParent()
      geom.dispose()
      material.dispose()
    },
  }
}
