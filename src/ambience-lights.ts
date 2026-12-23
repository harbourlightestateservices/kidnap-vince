import * as T from 'three'
import { spans, roadZ } from '../shared/road'
import { crossDistance } from '../shared/blocks'
import { vehicleOf } from '../shared/fleet'
import type { Driver, World } from '../shared/sim'
import type { Daylight } from './sky'

const { sin, cos, PI } = Math
const { smoothstep } = T.MathUtils
const fixtures = new WeakMap<T.Scene, Set<T.Vector3>>()
const seasons = new WeakMap<T.Scene, number>()
const measured = new WeakMap<T.InstancedMesh, { season: number; parts: { i: number; palette: number[] }[] }>()
const paint = new T.Color(),
  pose = new T.Matrix4()

// Districts store their material source colours in the instance buffer.
// Preserve each summer tint so a rematch can reverse every seasonal change.
const palettes = [
  [0x315e4f, 0x784134, 0x375765, 0x4b8767],
  [0x4b8869, 0xbd5b34, 0x9eb8ba, 0x79b470],
  [0x81a459, 0xf1aa39, 0xe0e9eb, 0xc1d97b],
  [0x994c3b, 0x913d32, 0x58767c, 0xdb8790],
  [0xe59743, 0xe88d2c, 0xf4f7fa, 0xffc2c2],
  [0x7e9b71, 0x9d8b52, 0xdce8e9, 0x91b778],
  [0x62895c, 0x9a743e, 0xc4d6dc, 0x6e9e66],
  [0xbfb5a0, 0xbfb5a0, 0xc9d2d5, 0xbfb5a0],
]
const byColor = new Map(palettes.map((p) => [p[0], p]))
export function styleBlock(scene: T.Scene, object: T.Object3D) {
  if (!(object instanceof T.InstancedMesh) || !object.instanceColor) return
  const lamps = fixtures.get(scene)
  if (!lamps) return
  const season = seasons.get(scene) ?? 0
  let block = measured.get(object)
  if (!block) {
    block = { season: 0, parts: [] }
    measured.set(object, block)
    const bulbs: T.Vector3[] = []
    for (let i = 0; i < object.count; i++) {
      object.getColorAt(i, paint)
      const color = paint.getHex()
      if (color === 0xfff2c9) {
        object.getMatrixAt(i, pose)
        const p = new T.Vector3().setFromMatrixPosition(pose).applyMatrix4(object.matrixWorld)
        bulbs.push(p)
        lamps.add(p)
      }
      const palette = byColor.get(color)
      if (palette) block.parts.push({ i, palette })
    }
    // The streaming cache can evict this block many times in a long drive.
    // Its glows must leave too, or revisiting the block stacks duplicate bulbs.
    if (bulbs.length) {
      const release = () => {
        for (const p of bulbs) lamps.delete(p)
        object.removeEventListener('dispose', release)
        measured.delete(object)
      }
      object.addEventListener('dispose', release)
    }
  }
  if (block.season !== season) {
    block.season = season
    for (const { i, palette } of block.parts)
      object.setColorAt(i, paint.setHex(palette[season] ?? palette[0]))
    if (block.parts.length) object.instanceColor.needsUpdate = true
  }
}

// A single dynamic batch carries roadside bulbs, light on the asphalt,
// navigation lights and vehicle beams. The stamp fades to zero at its rim.
class Glow {
  private stamp = new T.Object3D()
  private color = new T.Color()
  private opacity: T.InstancedBufferAttribute
  private layer: T.InstancedMesh
  private n = 0
  private camera!: T.Camera
  constructor(scene: T.Scene) {
    const size = 240
    const geometry = new T.PlaneGeometry(2, 2)
    this.opacity = new T.InstancedBufferAttribute(new Float32Array(size), 1)
    this.opacity.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('glow', this.opacity)
    this.layer = new T.InstancedMesh(
      geometry,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `
        attribute float glow;
        varying vec4 tint;
        varying vec2 p;
        void main(){
          p=position.xy;
          tint=vec4(instanceColor,glow);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
        fragmentShader: `
        varying vec4 tint;
        varying vec2 p;
        void main(){
          float w=max(0.,1.-dot(p,p));
          gl_FragColor=vec4(tint.rgb,tint.a*w*w*w);
          #include <colorspace_fragment>
        }`,
      }),
      size,
    )
    // Three only defines instanceColor in shaders if a colour buffer is
    // present at compile time. The lobby precompiles even unlit street lamps.
    this.layer.instanceColor = new T.InstancedBufferAttribute(new Float32Array(size * 3), 3)
    this.layer.instanceColor.setUsage(T.DynamicDrawUsage)
    this.layer.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.layer.frustumCulled = false
    this.layer.visible = false
    scene.add(this.layer)
  }
  begin(camera: T.Camera) {
    this.camera = camera
    this.n = 0
  }
  private put(color: number, x: number, y: number, z: number, w: number, h: number, alpha: number) {
    if (this.n >= this.opacity.count || alpha < 0.004) return
    this.stamp.position.set(x, y, z)
    this.stamp.scale.set(w, h, 1)
    this.stamp.updateMatrix()
    this.layer.setMatrixAt(this.n, this.stamp.matrix)
    this.layer.setColorAt(this.n, this.color.setHex(color))
    this.opacity.setX(this.n++, alpha)
  }
  halo(color: number, x: number, y: number, z: number, w: number, h: number, alpha: number) {
    this.stamp.quaternion.copy(this.camera.quaternion)
    this.put(color, x, y, z, w, h, alpha)
  }
  pool(color: number, x: number, z: number, w: number, h: number, yaw: number, alpha: number) {
    this.stamp.rotation.set(-PI / 2, -yaw, 0, 'YXZ')
    this.put(color, x, 0.039, z, w, h, alpha)
  }
  end() {
    this.layer.visible = this.n > 0
    if (!this.n) return
    this.layer.count = this.n
    this.layer.instanceMatrix.needsUpdate = true
    this.layer.instanceColor!.needsUpdate = true
    this.opacity.needsUpdate = true
  }
}

function lighthouse(scene: T.Scene) {
  const beam = new T.Mesh(
    new T.CylinderGeometry(3.44, 0.396, 49, 12, 1, true).translate(0, 24.5, 0).rotateX(PI / 2),
    new T.ShaderMaterial({
      uniforms: { power: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying float lengthwise;
        void main(){
          lengthwise=position.z/49.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform float power;
        varying float lengthwise;
        void main(){
          float falloff=1.-lengthwise;
          gl_FragColor=vec4(1.,.866,.586,power*.26*falloff*falloff);
          #include <colorspace_fragment>
        }`,
    }),
  )
  beam.visible = false
  scene.add(beam)
  return beam
}
const lamp = 0xffc56b,
  bulb = 0xffebb5,
  red = 0xff503c,
  white = 0xfff3da
export class StreetLights {
  private lamps = new Set<T.Vector3>()
  private beacons: T.Vector3[] = []
  private marks: Glow
  private beam: ReturnType<typeof lighthouse>
  private mirrors: T.MeshBasicMaterial[] = []
  private checkMirror = 0
  private cool = new T.Color(0x7082a6)
  private tint = new T.Color()
  constructor(private scene: T.Scene) {
    this.marks = new Glow(scene)
    this.beam = lighthouse(scene)
    fixtures.set(scene, this.lamps)
    // The shore road's fixed fixtures are already part of one baked mesh.
    spans.forEach(({ start, end }, i) => {
      for (let x = start + 8; x < end - 6; x += 21) {
        if (crossDistance(x) < 9) continue
        this.lamps.add(new T.Vector3(x, 5.68, roadZ(x) - 5.15))
      }
      if (i % 3 === 1) {
        const x = 0.5 * (start + end) + 27
        this.beacons.push(new T.Vector3(x, 14.69, roadZ(x) + 21))
      }
    })
  }
  private beacon(cam: T.Vector3, t: number, power: number, low: boolean) {
    for (const p of this.beacons) {
      const d = p.distanceTo(cam)
      if (d > 128 || d < 0.001) continue
      const u = power * (1 - smoothstep(d, 72, 128))
      const a = t * 0.000747 + p.x * 0.71,
        dirX = sin(a),
        dirZ = cos(a)
      const aligned = (dirX * (cam.x - p.x) + dirZ * (cam.z - p.z)) / d
      const flare = smoothstep(aligned, 0.86, 1)
      const x = p.x + ((cam.x - p.x) * 1.41) / d,
        y = p.y + ((cam.y - p.y) * 1.41) / d,
        z = p.z + ((cam.z - p.z) * 1.41) / d
      this.marks.halo(bulb, x, y, z, 1.91, 1.41, u * (0.82 + flare * 0.18))
      this.marks.halo(lamp, x, y, z, 6, 5, u * (0.24 + 0.311 * flare))
      if (!low) {
        this.beam.position.copy(p)
        this.beam.rotation.y = a
        this.beam.material.uniforms.power.value = u
        this.beam.visible = true
      }
      return
    }
  }
  private street(cam: T.Vector3, power: number, low: boolean, light: T.PointLight) {
    let near = 13,
      source: T.Vector3 | undefined
    for (const p of this.lamps) {
      if (Math.abs(cam.x - p.x) > 99) continue
      const d = p.distanceTo(cam)
      const range = low ? 56 : 99
      if (d > range || d < 0.001) continue
      if (d < near) {
        source = p
        near = d
      }
      const strength = power * (1 - smoothstep(d, range * 0.665, range))
      const x = p.x + ((cam.x - p.x) * 0.42) / d,
        z = p.z + ((cam.z - p.z) * 0.42) / d
      const y = p.y - 0.086
      this.marks.halo(bulb, x, y, z, 0.596, 0.282, 0.799 * strength)
      this.marks.halo(lamp, x, y, z, 1.85, 1.37, 0.248 * strength)
      this.marks.pool(lamp, p.x, p.z, 8.28, 6.176, 0, 0.187 * strength)
    }
    if (source && light.visible) {
      light.color.setHex(lamp)
      light.position.copy(source)
      light.position.y -= 1.12
      light.intensity = power * 18 * (1 - smoothstep(near, 7.5, 13))
    }
  }
  private traffic(cam: T.Vector3, w: World, power: number, low: boolean) {
    if (!w.traffic?.length) return
    for (const g of this.scene.children) {
      if (!g.visible || g.userData.id === undefined) continue
      const d = g.position.distanceTo(cam)
      if (d > (low ? 34 : 73) || !w.traffic.some((q) => q.id === g.userData.id)) continue
      // Use the rendered model transform so the lights stay on the bumpers
      // between snapshots, including through a hard turn.
      const { x, z } = g.position
      const yaw = -g.rotation.y,
        c = cos(yaw),
        s = sin(yaw)
      const front = (cam.x - x) * s - (cam.z - z) * c >= 0
      const end = front ? 2.185 : -2.185
      const color = front ? white : red
      const strength = power * (1 - smoothstep(d, 26, 73))
      for (const side of [-0.66, 0.66]) {
        const xx = x + c * side + s * end,
          zz = z + s * side - c * end
        this.marks.halo(color, xx, 0.873, zz, 0.426, 0.234, 0.912 * strength)
        this.marks.halo(color, xx, 0.873, zz, 1.2, 0.87, 0.304 * strength)
      }
      if (!low) this.marks.pool(color, x + 5.47 * s, z - 5.47 * c, 3.5, 5.77, yaw, 0.185 * strength)
    }
  }
  update(
    w: World,
    p: Driver,
    camera: T.Camera,
    light: Daylight,
    time: number,
    low: boolean,
    outside: number,
    key: T.PointLight,
    bounce: T.PointLight,
    season: number,
  ) {
    seasons.set(this.scene, season)
    const cam = camera.position
    const power = light.lamps * outside
    this.marks.begin(camera)
    this.beam.visible = false
    if (!this.mirrors.length && p.seat >= 0 && !w.ride && this.checkMirror-- <= 0) {
      this.checkMirror = 30
      this.scene.traverse((o) => {
        if (o.name === 'rearview' && o instanceof T.Mesh) this.mirrors.push(o.material)
      })
    }
    if (this.mirrors.length) {
      this.tint.setHex(0xffffff).lerp(this.cool, light.night)
      for (const m of this.mirrors) m.color.copy(this.tint)
    }
    if (power > 0.005) {
      this.beacon(cam, time, power, low)
      this.street(cam, power, low, p.seat < 0 ? key : bounce)
      this.traffic(cam, w, power, low)
      if (p.seat >= 0) {
        const car = vehicleOf(w, p.seat),
          s = sin(car.yaw),
          c = cos(car.yaw)
        key.color.setHex(white)
        key.position.set(car.x + 7.87 * s, 2.17, car.z - 7.87 * c)
        key.intensity = 14 * power
        for (const d of [-1, 1]) {
          this.marks.pool(
            white,
            car.x + 9.02 * s + 1.25 * d * c,
            car.z - 9.02 * c + 1.25 * d * s,
            3.71,
            9.068,
            car.yaw + d * 0.098,
            0.166 * power,
          )
        }
      }
    }
    this.marks.end()
  }
}
