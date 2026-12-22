import * as T from 'three'
import { batch, box, group, line, tube } from './art'
import { stopX } from '../shared/road'
import type { Daylight } from './sky'

const { sin, cos, PI, round, abs, hypot } = Math
const { smoothstep } = T.MathUtils
const white = 0xfff4d7,
  red = 0xdf513b,
  blue = 0x144d6d,
  navy = 0x123446,
  glass = 0x184055
type XYZ = [number, number, number]

function fabric(points: number[], a: XYZ, b: XYZ, c: XYZ, d: XYZ) {
  points.push(...a, ...b, ...c, ...a, ...c, ...d)
  points.push(...c, ...b, ...a, ...d, ...c, ...a)
}
function panels(g: T.Group, color: number, vertices: number[]) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.computeVertexNormals()
  g.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ color })))
}
function hull(g: T.Group, scale: number, color: number) {
  // Bow, waterline, gunwale and transom share the same five stations.
  const ends = [
    [-0.98, 0.695],
    [-0.782, 0.958],
    [0.421, 1],
    [0.748, 0.799],
    [1, 0.018],
  ]
  const rails = [
    [-0.231, 0.751, navy],
    [0.133, 0.853, color],
    [0.751, 1, white],
    [0.921, 1, color],
  ]
  function point(id: number, rail: number, d: number): XYZ {
    const [x, width] = ends[id],
      [y, size] = rails[rail]
    return [x * (scale + y * 0.36), y + (id === 4 ? 0.218 : 0), d * width * size * scale * 0.391]
  }
  for (let r = 0; r < 3; r++) {
    const triangles: number[] = []
    for (const d of [-1, 1]) {
      for (let i = 0; i < ends.length - 1; i++) {
        fabric(triangles, point(i, r, d), point(i + 1, r, d), point(i + 1, r + 1, d), point(i, r + 1, d))
      }
    }
    fabric(triangles, point(0, r, -1), point(0, r, 1), point(0, r + 1, 1), point(0, r + 1, -1))
    panels(g, rails[r][2], triangles)
  }
  box(g, white, -0.075 * scale, 0.925, 0, 1.568 * scale, 0.078, 0.659 * scale)
}
function ferry() {
  const g = new T.Group()
  hull(g, 6.27, blue)
  box(g, white, -0.443, 1.648, 0, 9.76, 1.411, 3.738)
  box(g, red, -0.411, 2.413, 0, 10.328, 0.191, 4.137)
  box(g, white, 1.462, 3.136, 0, 4.371, 1.392, 3.462)
  box(g, glass, 1.542, 3.312, 0, 4.429, 0.586, 3.571)
  box(g, blue, 1.536, 3.924, 0, 4.652, 0.168, 3.686)
  for (const d of [-1, 1]) {
    for (let i = 0; i < 10; i++) box(g, glass, i * 0.967 - 4.479, 1.773, d * 1.875, 0.74, 0.697, 0.095)
    for (let i = 0; i < 5; i++) box(g, white, 0.92 * i - 0.231, 3.338, d * 1.804, 0.094, 0.603, 0.078)
    for (let i = 0; i < 3; i++) box(g, 0xfb8d2f, -1.47 - 0.988 * i, 2.811, d * 1.661, 0.785, 0.546, 0.69)
    box(g, red, -2.742, 3.452, d * 1.156, 0.823, 1.991, 0.771).rotation.z = 0.146
    box(g, navy, -2.921, 4.377, d * 1.156, 0.856, 0.467, 0.789).rotation.z = 0.146
    line(g, white, [-5.2, 3.031, d * 1.82], [-0.756, 3.031, d * 1.82], 0.046)
  }
  tube(g, white, 0.745, 4.994, 0, 0.07, 2.461)
  box(g, red, 0.236, 5.838, 0, 1.053, 0.679, 0.079)
  box(g, white, 1.081, 4.543, 0, 0.947, 0.148, 0.168)
  batch(g)
  return g
}
function yacht() {
  const g = new T.Group()
  hull(g, 3.752, red)
  tube(g, white, 0.615, 5.036, 0, 0.062, 8.669)
  box(g, blue, -0.557, 1.176, 0, 2.91, 0.452, 1.821)
  box(g, white, -0.601, 1.477, 0, 2.541, 0.152, 1.532)
  line(g, white, [0.628, 9.136, 0], [3.673, 1.146, 0], 0.031)
  line(g, white, [0.599, 1.991, 0], [-3.54, 1.692, 0.251], 0.039)
  for (const d of [-1, 1]) {
    const width = d < 0 ? 4.007 : 2.767,
      foot = d < 0 ? 2.093 : 1.461
    function cloth(u: number, v: number): XYZ {
      const l = (1 - v) * u
      return [
        0.614 + d * (0.094 + l * width),
        foot + (9.027 - foot) * v - l * 0.162,
        (0.674 * sin(u * PI) + u * 0.232) * (1 - v),
      ]
    }
    for (let j = 0; j < 9; j++) {
      const vertices: number[] = []
      for (let k = 0; k < 5; k++) {
        fabric(
          vertices,
          cloth(k / 5, j / 9),
          cloth((k + 1) / 5, j / 9),
          cloth((k + 1) / 5, (j + 1) / 9),
          cloth(k / 5, (j + 1) / 9),
        )
      }
      panels(g, j === 6 || (d === 1 && j < 3) ? red : j === 1 && d < 0 ? blue : white, vertices)
    }
  }
  batch(g)
  return g
}

// The hull bobs and pitches below a moving mast. Repetitions are further
// apart than the whole visible channel and only the closest one is rendered.
function passage(scene: T.Scene, g: T.Group, offset: number, speed: number, z: number) {
  const wake = new T.Vector3(-9999, 0, 0)
  scene.add(g)
  const dir = Math.sign(speed)
  return {
    wake,
    update(camera: T.Vector3, t: number, enabled: boolean) {
      const dx = offset + speed * t
      const x = dx + 322 * round((camera.x - dx) / 322)
      const depth = z + 1.32 * sin(0.117 * t + x * 0.038)
      const d = hypot(x - camera.x, depth - camera.z)
      // Leave clear water for the charter boat, fishing lines and sea pursuit.
      const channel = abs(x - stopX(6))
      g.visible = enabled && d < 138 && channel > 152 && x > 84
      if (!g.visible) {
        wake.x = -9999
        return
      }
      const scale = (1 - smoothstep(d, 103, 138)) * smoothstep(channel, 152, 187) * smoothstep(x, 84, 106)
      const u = 0.978 * t + z
      g.position.set(x, -0.654 + 0.053 * sin(u * 1.61), depth)
      g.rotation.set(0.049 * sin(u * 1.943), dir < 0 ? PI : 0, 0.022 * cos(u * 1.677), 'YXZ')
      g.scale.setScalar(scale)
      wake.set(x, depth, dir * scale)
    },
  }
}

function gulls(scene: T.Scene, light: Daylight) {
  const vertices: number[] = [],
    paint: number[] = []
  const color = new T.Color()
  function triangle(tint: number, a: XYZ, b: XYZ, c: XYZ) {
    const rgb = color.setHex(tint).toArray()
    vertices.push(...a, ...b, ...c)
    paint.push(...rgb, ...rgb, ...rgb)
  }
  // Body, tail and two jointed wings with dark primary feathers.
  for (const d of [-1, 1]) {
    const back: XYZ = [d * 0.069, 0, -0.093],
      chest: XYZ = [d * 0.052, 0.018, 0.203]
    const tip: XYZ = [0, 0.034, 0.304],
      elbow: XYZ = [d * 0.364, 0.12, 0.056],
      joint: XYZ = [d * 0.399, 0.086, -0.136]
    const edge: XYZ = [d * 0.663, 0.037, -0.061],
      outer: XYZ = [d * 0.605, 0.026, -0.185]
    triangle(0xfff4da, back, chest, [0, -0.059, 0.02])
    triangle(white, back, chest, [0, 0.083, 0.018])
    triangle(white, chest, [0, 0.087, 0.214], tip)
    triangle(0xf8ab25, tip, [0, 0.044, 0.384], chest)
    triangle(0xdcd9cc, back, [d * 0.126, 0.022, -0.261], [0, 0, -0.218])
    triangle(0xdedede, back, chest, elbow)
    triangle(0xece9e4, back, elbow, joint)
    triangle(white, joint, elbow, edge)
    triangle(white, edge, joint, outer)
    triangle(0x20303b, edge, outer, [d * 0.826, -0.032, -0.235])
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(paint, 3))
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, haze: { value: light.haze }, dark: { value: 0 } },
    side: T.DoubleSide,
    vertexColors: true,
    vertexShader: `
      uniform float time, dark;
      uniform vec3 haze;
      varying vec3 tint;
      void main(){
        vec3 p=position;
        float u=time+.873*float(gl_InstanceID);
        float cycle=smoothstep(.16,.94,sin(u*1.233));
        float flap=cycle*.391*sin(15.41*u)+.071*sin(2.14*u);
        float tip=cycle*.089*sin(15.41*u-1.144);
        p.y+=max(0.,abs(p.x)-.11)*flap+smoothstep(.38,.81,abs(p.x))*tip;
        p.x*=1.-.165*cycle*abs(flap);
        vec4 eye=modelViewMatrix*instanceMatrix*vec4(p,1.);
        tint=mix(color*(.618-.55*dark),haze,smoothstep(41.,118.,length(eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main(){
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
      }`,
  })
  const flock = new T.InstancedMesh(geometry, material, 15)
  flock.instanceMatrix.setUsage(T.DynamicDrawUsage)
  flock.frustumCulled = false
  scene.add(flock)
  const pose = new T.Object3D()
  return (cam: T.Vector3, t: number, enabled: boolean, low: boolean) => {
    let n = 0
    const home = Math.floor(cam.x / 150)
    if (enabled)
      for (let lane = home - 1; lane <= home + 1; lane++) {
        if (lane < 0) continue
        for (let j = 0; j < (low ? 3 : 5); j++) {
          const u = 0.195 * t + lane * 1.951 - j * 0.328
          const x = 12 + lane * 150 + (27 - j * 1.863) * sin(u)
          const z = 13 + (13 + j * 0.652) * cos(u)
          const y = 12.3 + j * 1.374 + 2.44 * sin(u + 1.731 * j)
          const d = hypot(x - cam.x, y - cam.y, z - cam.z)
          if (d > 116) continue
          pose.position.set(x, y, z)
          pose.rotation.set(
            -0.056 * cos(u + 1.731 * j),
            Math.atan2(2 * cos(u), -sin(u)),
            0.211 + 0.081 * cos(u * 2.1),
            'YXZ',
          )
          pose.scale.setScalar(1.139 * (1 - smoothstep(d, 82, 116)))
          pose.updateMatrix()
          flock.setMatrixAt(n++, pose.matrix)
        }
      }
    flock.visible = n > 0
    if (!n) return
    flock.count = n
    flock.instanceMatrix.needsUpdate = true
    material.uniforms.time.value = t
    material.uniforms.dark.value = light.night
  }
}

export function harbour(scene: T.Scene, light: Daylight) {
  const tug = passage(scene, ferry(), 129, 3.706, 37)
  const sail = passage(scene, yacht(), 58, -1.516, 51)
  const birds = gulls(scene, light)
  return {
    ferry: tug.wake,
    sail: sail.wake,
    update(cam: T.Vector3, t: number, enabled: boolean, low: boolean) {
      const seen = enabled && cam.z > -94
      tug.update(cam, t, seen)
      sail.update(cam, t, seen)
      birds(cam, t, seen, low)
    },
  }
}
