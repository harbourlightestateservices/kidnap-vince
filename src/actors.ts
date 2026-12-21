import { dress, costume, extras } from './wardrobe'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { group, ball, box, ring, line, tube, gold, snow, rust, teal, pink, ink } from './art'
import { wear, names, colors } from '../shared/data'
let sash: T.Mesh | undefined
const loader = new GLTFLoader()
const palette = [gold, teal, pink, rust, 0x84b4ed, 0xac71ed]
export function ornament(g: T.Object3D, id: number) {
  const c = palette[id % 6]
  if (id >= 12) return extras(g, id, c)
  switch (id) {
    case 0:
      ball(g, 0xfdd460, 0, 0.072, 0, 0.147, 0.1, 0.152)
      for (let i = -3; i <= 3; i++)
        ball(g, gold, Math.sin(i * 0.63) * 0.128, -0.038, -Math.cos(i * 0.63) * 0.133, 0.049, 0.181, 0.055)
      break
    case 1:
      ring(g, pink, 0, 0, 0, 0.325, 0.084).rotation.x = 1.57
      line(g, pink, [0.196, 0, 0.26], [0.238, 0.256, 0.281], 0.05)
      ball(g, pink, 0.235, 0.265, 0.307, 0.078)
      ball(g, ink, 0.235, 0.248, 0.39, 0.037, 0.032, 0.06)
      break
    case 2:
      for (let d of [-1, 1]) ring(g, gold, d * 0.077, 0, 0.018, 0.067, 0.014)
      box(g, c, 0, 0.012, 0.016, 0.024, 0.015, 0.016)
      break
    case 3:
      ball(g, 0x98542a, 0, 0.024, 0, 0.253, 0.028, 0.201)
      tube(g, 0xd99242, 0, 0.076, 0, 0.128, 0.152, 0.8)
      tube(g, ink, 0, 0.066, 0, 0.126, 0.037, 0.97)
      break
    case 4:
      box(g, 0xffb412, 0, 0, 0.037, 0.18, 0.216, 0.105, 1)
      box(g, 0xffb412, 0, 0.174, 0.038, 0.079, 0.263, 0.104, 1)
      box(g, ink, 0, 0, 0.094, 0.04, 0.115, 0.01)
      break
    case 5:
      for (let i = 0; i < 20; i++)
        ball(
          g,
          i % 2 ? pink : 0xd42860,
          0.171 * Math.cos(i * 0.314),
          -0.037,
          0.171 * Math.sin(i * 0.314),
          0.066,
        )
      for (let i = 0; i < 7; i++) ball(g, pink, 0.108, -i * 0.05, 0.184, 0.061)
      break
    case 6:
      line(g, pink, [0.031, -0.04, 0.016], [0.16, 0.065, 0.076], 0.01)
      line(g, snow, [0.16, 0.065, 0.076], [0.226, 0.048, 0.09], 0.011)
      break
    case 7:
      ring(g, gold, 0, 0.038, 0, 0.134, 0.016).rotation.x = 1.57
      for (let i = -2; i <= 2; i++)
        tube(g, gold, i * 0.046, 0.092, 0.108, 0.032, 0.088 + (2 - Math.abs(i)) * 0.024, 0.06)
      break
    case 8:
      box(g, gold, 0, 0, 0.211, 0.26, 0.152, 0.066, 1)
      ball(g, rust, 0, 0, 0.252, 0.043)
      break
    case 9: {
      const a = group(g, 0, -0.061, 0.378)
      a.rotation.z = -0.972
      box(a, rust, 0, 0, 0, 0.708, 0.087, 0.022, 1)
      if (!sash) {
        const cv = document.createElement('canvas')
        cv.width = 1024
        cv.height = 128
        const ctx = cv.getContext('2d')!
        ctx.fillStyle = '#fffbe1'
        ctx.font = 'bold 55px Arial'
        ctx.textAlign = 'center'
        ctx.fillText('DEFINITELY NOT WITH THESE GUYS', 512, 85, 974)
        const map = new T.CanvasTexture(cv)
        map.colorSpace = T.SRGBColorSpace
        sash = new T.Mesh(
          new T.PlaneGeometry(0.69, 0.088),
          new T.MeshBasicMaterial({ map, transparent: true }),
        )
        sash.position.z = 0.015
      }
      a.add(sash.clone())
      break
    }
    case 10:
      ball(g, rust, 0, 0, 0, 0.123, 0.234, 0.086)
      for (let d of [-1, 1]) {
        ball(g, rust, d * 0.159, 0.139, 0, 0.09, 0.131, 0.065)
        ball(g, ink, d * 0.05, 0.163, 0.069, 0.026)
      }
      break
    default:
      for (const d of [-1, 1]) ball(g, c, 0.069 * d, 0, 0.169, 0.072, 0.049, 0.034)
      ball(g, gold, 0, 0, 0.179, 0.035)
  }
}
export class Actor {
  root: T.Group
  model: T.Object3D = new T.Group()
  j: Record<string, T.Object3D> = {}
  extras: T.Group[] = []
  look = ''
  height = 1.84
  missing = false
  constructor(
    scene: T.Scene,
    public name: string,
  ) {
    this.root = group(scene)
    this.root.visible = false
  }
  async load() {
    try {
      const gl = await loader.loadAsync('/cast/' + this.name + '.glb')
      this.model = gl.scene
      gl.scene.traverse((o) => {
        if ((o as T.Bone).isBone) this.j[o.name.replaceAll('.', '')] = o
        if (o instanceof T.SkinnedMesh) {
          o.frustumCulled = false
          this.height = o.geometry.boundingBox?.max.y || 1.84
        }
      })
      if (
        ![
          'head',
          'chest',
          'upper_armL',
          'upper_armR',
          'thighL',
          'thighR',
          'shinL',
          'shinR',
          'forearmL',
          'forearmR',
        ].every((b) => this.j[b])
      )
        throw Error('Unsupported skeleton')
    } catch (e) {
      console.warn('Temporary stand-in for ' + this.name, e)
      this.missing = true
      this.model = new T.Group()
      this.j = {}
      ball(this.model, 0xc39374, 0, 1.64, 0, 0.15, 0.186, 0.15)
      box(
        this.model,
        parseInt(colors[names.indexOf(this.name)].slice(1), 16),
        0,
        1.112,
        0,
        0.495,
        0.72,
        0.321,
        1,
      )
      for (let d of [-1, 1]) tube(this.model, ink, d * 0.116, 0.452, 0, 0.105, 0.842)
    }
    this.root.add(this.model)
  }
  fit(gear: number[], outfit = -1) {
    const key = outfit + '-' + gear.join(',')
    if (key === this.look || !this.j.head) return
    this.look = key
    this.extras.forEach((a) => a.removeFromParent())
    this.extras = []
    const add = (bone: string, x: number, y: number, z: number) => {
      const a = group(this.j[bone] || this.j.head, x, y, z)
      this.extras.push(a)
      return a
    }
    dress(this.model, outfit, this.height)
    if (outfit !== -1)
      costume(add('chest', 0, 0, this.name === 'Brody' ? 0.055 : 0), add('head', 0, 0, 0), outfit)
    const used: Record<string, number> = {}
    for (const id of gear) {
      const slot = wear[id].slot,
        n = used[slot] || 0
      used[slot] = n + 1
      const cap = ['Vince', 'Brody', 'Grant'].includes(this.name)
      if (slot === 'feet') {
        for (let d of ['L', 'R']) ornament(add('foot' + d, 0, -0.018, 0.065), id)
        continue
      }
      let g =
        slot === 'head'
          ? add('head', 0, (cap ? 0.158 : 0.126) + n * 0.138, -0.012)
          : slot === 'face'
            ? add('head', n % 2 ? 0.13 : 0, 0.033 - n * 0.071, 0.154 + n * 0.035)
            : slot === 'hands'
              ? add(n % 2 ? 'handR' : 'handL', 0, -0.119 - n * 0.026, 0.066)
              : slot === 'waist'
                ? add('pelvis', 0, 0.047 + n * 0.13, 0.036)
                : slot === 'back'
                  ? add(
                      'chest',
                      n * 0.083,
                      0,
                      -0.163 + (id === 9 || id === 14 || id === 25 ? 0.036 + n * 0.029 : -n * 0.056),
                    )
                  : add('neck01', 0, -0.001 + n * 0.074, 0.009)
      if (this.name === 'Brody' && slot === 'waist') g.scale.setScalar(1.19)
      if (slot === 'face' && n > 0) {
        g.removeFromParent()
        g = add(
          'chest',
          0.125 * (n % 2 ? 1 : -1),
          0.068 - (n - 1) * 0.078,
          this.name === 'Brody' ? 0.222 : 0.181,
        )
      }
      if (id === 0) {
        g.scale.set(0.88, 0.76, 0.85)
        g.position.y += 0.046
      }
      if (id === 2) g.scale.setScalar(0.77)
      if (id === 5) {
        g.scale.set(0.91, 0.78, 0.96)
        g.position.y -= 0.06
      }
      ornament(g, id)
      g.userData.id = id
    }
  }
  detained(time: number, cuff: number, walk: number) {
    this.animate(time, 'idle')
    const b = this.j
    if (!b.head) return
    b.head.rotation.x = 0.16 + 0.18 * cuff
    b.chest.rotation.x = 0.09 * cuff
    const up = T.MathUtils.smoothstep(time, 0, 0.65) * (1 - cuff)
    for (const [side, d] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const arm = b['upper_arm' + side],
        fore = b['forearm' + side],
        hand = b['hand' + side]
      const el = new T.Vector3(
        d * (0.078 + 0.195 * up - 0.074 * cuff),
        -0.235 + 0.315 * up,
        -0.018 - 0.157 * cuff,
      )
      arm.quaternion.setFromUnitVectors(fore.position.clone().normalize(), el.normalize())
      const wr = new T.Vector3(
        d * (0.033 - 0.097 * up - 0.19 * cuff),
        -0.215 + 0.456 * up + 0.087 * cuff,
        0.084 - 0.109 * cuff,
      )
      wr.applyQuaternion(arm.quaternion.clone().invert())
      fore.quaternion.setFromUnitVectors(hand.position.clone().normalize(), wr.normalize())
      const move = walk > 0 ? d * Math.sin((time - 2.82) * 6.4) : 0
      b['thigh' + side].rotation.x = move * 0.37
      b['shin' + side].rotation.x = Math.max(0, -move * 0.55)
    }
  }
  animate(t: number, mode: string, dir = 0, pace = 0) {
    const b = this.j
    if (!b.head) return
    for (const a of this.extras)
      if (a.userData.id != null) {
        a.rotation.z = 0.059 * Math.sin(3 * t + a.userData.id)
        a.rotation.x = 0.024 * Math.sin(4.2 * t)
      }
    const q = Math.sin(t * 2 + names.indexOf(this.name)),
      jog = mode === 'jog',
      striding = jog || (mode === 'tag' && pace > 0.1),
      running = striding && pace > 4.15,
      stride = striding ? Math.sin(t * (running ? 11 : 8)) * (running ? 1.2 : 1) : 0,
      sit = mode === 'sit' || mode === 'bull',
      up = mode === 'cheer',
      wave = mode === 'wave',
      caught = mode === 'caught'
    b.head.rotation.set(
      mode === 'blush' ? 0.36 : q * 0.034,
      q * 0.134,
      caught ? 0.31 : Math.sin(t * 1.8) * 0.027,
    )
    b.chest.rotation.set(
      sit ? 0.155 : running ? 0.16 : 0,
      0,
      mode === 'bull' ? dir * 0.42 + q * 0.128 : q * 0.015,
    )
    this.model.position.y = sit
      ? -0.384
      : jog
        ? Math.abs(stride) * 0.047
        : up
          ? 0.074 * Math.abs(Math.sin(t * 6))
          : 0
    for (const [d, x] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const swing = stride * x
      const arm = b['upper_arm' + d],
        fore = b['forearm' + d],
        leg = b['thigh' + d],
        shin = b['shin' + d]
      arm.rotation.set(
        -0.031 - swing * 0.65 - (sit ? 0.79 : 0),
        0,
        x * (up ? 1.58 + q * 0.21 : wave && x < 0 ? 0.79 : caught ? 1.55 : 0.052 + 0.024 * q),
      )
      fore.rotation.set(
        running ? -1.24 : jog ? -0.91 : sit ? -0.525 : wave && x < 0 ? -0.416 : -0.063,
        0,
        x * (wave && x < 0 ? 1.98 + 0.25 * Math.sin(t * 5) : up ? 0.43 : 0.035),
      )
      leg.rotation.set(sit ? -1.37 : swing * 0.61, 0, sit ? 0.38 * x : 0)
      shin.rotation.set(sit ? 1.25 : Math.max(0, -swing * 0.82), 0, 0)
      if (mode === 'sleep') arm.rotation.x = -1.4
      if (['fish', 'throw', 'tag', 'phone'].includes(mode) && x === 1) {
        arm.rotation.x = mode === 'throw' ? -1.3 - q * 0.85 : mode === 'tag' ? -1.29 : -0.555
        fore.rotation.x = mode === 'phone' ? -1.57 : mode === 'fish' ? -0.835 + q * 0.235 : -0.26
      }
    }
  }
}
