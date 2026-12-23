import { equipped } from '../shared/gear'
import { loadCrewModel } from './crew-load'
import { clipCrew } from './crew-view'
import { CrewMotion } from './stylist-motion'
import { Celebration } from './stylist-celebration'
import { acting, freeSleeves, expression } from './stylist-mesh'
import { brassKey } from './street-props'
import { dress, costume, extras } from './wardrobe'
import { tailoredLayer } from './wardrobe-layers'
import { decodeStyle } from '../shared/style'
import { accessorize, releaseAccessories } from './stylist-accessories'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { group, ball, box, ring, line, tube, gold, snow, rust, teal, pink, ink, batch } from './art'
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
  private motion = new CrewMotion()
  private celebration?: Celebration
  private phone?: T.Group
  private key?: T.Group
  streetReach = false
  get steps() {
    return this.motion.legs
  }
  private skin?: T.SkinnedMesh
  get surface() {
    return this.skin
  }
  get holdingPhone() {
    return !!this.phone?.visible
  }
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
      const gl = await loadCrewModel(loader, this.name)
      this.model = gl.scene
      gl.scene.traverse((o) => {
        if ((o as T.Bone).isBone) this.j[o.name.replaceAll('.', '')] = o
        if (o instanceof T.SkinnedMesh) {
          this.skin = o
          this.height = o.geometry.boundingBox?.max.y || 1.84
          // A rest-pose box would clip a raised hand or a sprinting foot.
          // This sphere moves with the model, with room for full arm reach
          // and a seated pose, without reskinning vertices for every camera.
          o.boundingSphere = new T.Sphere(new T.Vector3(0, this.height * 0.5, 0), this.height)
          o.frustumCulled = true
          clipCrew(o, this.name)
        }
      })
      if (
        ![
          'head',
          'chest',
          'pelvis',
          'spine01',
          'spine02',
          'clavicleL',
          'clavicleR',
          'handL',
          'handR',
          'footL',
          'footR',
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
      this.skin = undefined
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
  fit(gear: number[], outfit = -1, style = '', formal = false) {
    const key = outfit + '-' + gear.join(',') + '/' + style + (formal ? '/formal' : '')
    if (key === this.look || !this.j.head) return
    this.look = key
    gear = equipped(gear)
    this.extras.forEach((a) => {
      releaseAccessories(a)
      a.removeFromParent()
    })
    this.extras = []
    const add = (bone: string, x: number, y: number, z: number) => {
      const a = group(this.j[bone] || this.j.head, x, y, z)
      this.extras.push(a)
      return a
    }
    const personal = decodeStyle(style)
    // Earned props and the crew vote take the relevant slots for this scene.
    // Keep the player's saved choices untouched when a slot is occupied.
    if ([6, 7, 9].includes(outfit) || gear.some((id) => wear[id].slot === 'head')) personal.hat = 1
    if (outfit === 8 || gear.some((id) => wear[id].slot === 'face')) personal.glasses = 1
    if (gear.some((id) => wear[id].slot === 'hands')) personal.wrist = 0
    if ([1, 5, 9].includes(outfit) || gear.some((id) => wear[id].slot === 'neck')) personal.neck = 0
    if (gear.some((id) => wear[id].slot === 'feet')) personal.footwear = 0
    if (formal) {
      // Only change the local copy for the group photo. Keep the crew's
      // hair, features and original caps, with eyes clear of dark lenses.
      personal.jacket = 4
      personal.jacketColor = this.name === 'Vince' ? 2 : 1
      personal.pants = personal.shoes = 1
      personal.legs = personal.footwear = personal.wrist = personal.neck = 0
      personal.fit = personal.tattoo = personal.trim = 0
      personal.metal = 0
      if (personal.hat > 1) personal.hat = 0
      if (personal.glasses > 2) personal.glasses = 2
      if (personal.ears === 3) personal.ears = 0
    }
    this.motion.footwear = personal.footwear
    this.motion.idleStyle = personal.idle
    this.motion.walkStyle = personal.walk
    const voted = dress(this.model, outfit, this.name, personal)
    accessorize(add, this.name, personal)
    const clothing = this.skin && tailoredLayer(this.skin, this.name, personal, voted, outfit, formal)
    if (clothing) this.extras.push(clothing)
    if ((!formal && outfit === 1) || outfit >= 5)
      costume(add('chest', 0, 0, this.name === 'Brody' ? 0.055 : 0), add('head', 0, 0, 0), outfit)
    const used: Record<string, number> = {}
    for (const id of gear) {
      const slot = wear[id].slot,
        n = used[slot] || 0
      used[slot] = n + 1
      const cap = ['Vince', 'Brody', 'Grant'].includes(this.name)
      if (slot === 'feet') {
        for (const d of ['L', 'R']) {
          const shoe = add('foot' + d, 0, -0.018, 0.065)
          shoe.userData.id = id
          ornament(shoe, id)
        }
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
      if (id === 3) g.position.y -= cap ? 0.046 : 0.023
      if (id === 5) {
        g.scale.set(0.91, 0.78, 0.96)
        g.position.y -= 0.06
      }
      ornament(g, id)
      g.userData.id = id
    }
  }
  get expression() {
    return this.skin && acting(this.skin)
  }
  detained(time: number, cuff: number, walk: number) {
    this.animate(time, walk > 0 ? 'jog' : 'idle', 0, walk > 0 ? 1.05 : 0)
    const b = this.j
    if (!b.head) return
    this.expression?.set(-0.0076, 0.0042, 0.511 * cuff, 0.511 * cuff)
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
    }
  }
  animate(t: number, mode: string, dir = 0, pace = 0, lift = 0) {
    const b = this.j
    if (!b.head) return
    for (const a of this.extras)
      if (a.userData.id != null && wear[a.userData.id].slot !== 'feet') {
        a.rotation.z = 0.059 * Math.sin(3 * t + a.userData.id)
        a.rotation.x = 0.024 * Math.sin(4.2 * t)
      }
    const index = names.indexOf(this.name)
    const reaction =
      index >= 0 && (mode === 'cheer' || mode === 'blush')
        ? (this.celebration ??= new Celebration(this, index))
        : undefined
    this.motion.pose(b, this.model, index, t, mode, dir, pace, lift, reaction)
    this.holdPhone(mode === 'phone')
    if (this.key) this.key.visible = false
    if (this.skin) {
      freeSleeves(this.skin, this.streetReach || (mode !== 'idle' && mode !== 'portrait') || lift > 0)
      expression(this.skin, t, index, mode)
    }
    this.streetReach = false
  }
  /** Apply after the base idle pose. Rank is zero-based, time in seconds. */
  celebrate(seconds: number, rank: number, reduced: boolean) {
    this.cameraPose(seconds, reduced, rank)
  }
  /** The formal lineup can be photographed on its first frame. */
  photo(seconds: number, reduced: boolean, choice = 0) {
    this.cameraPose(seconds, reduced, undefined, choice)
  }
  private cameraPose(seconds: number, reduced: boolean, rank?: number, choice=0) {
    if (!this.j.head || !this.steps) return
    const i = names.indexOf(this.name)
    if (i < 0) return
    this.celebration ??= new Celebration(this, i)
    const look =
      rank === undefined
        ? this.celebration.photo(seconds, reduced, choice)
        : this.celebration.pose(seconds, rank, reduced)
    if (this.skin) {
      // Keep the reach weights on through the next base idle pose so that
      // the same index buffer is not rebuilt twice per camera frame.
      this.streetReach = true
      freeSleeves(this.skin, true)
      expression(this.skin, reduced || rank === undefined || seconds > 3.59 ? 0 : seconds, i, look)
    }
  }
  holdKey() {
    if (!this.key) {
      this.key = brassKey(this.j.handR)
      this.key.position.set(0.024, -0.069, 0.033)
      this.key.rotation.set(1.225, 0.28, -0.16)
    }
    this.key.visible = true
  }
  holdPhone(enabled: boolean, ear = false) {
    if (enabled && !this.phone && this.j.handL) {
      const phone = (this.phone = group(this.j.handL, -0.032, -0.093, 0.047))
      phone.name = 'Crew handset'
      box(phone, 0x0e6973, 0, 0, -0.002, 0.088, 0.161, 0.016, 1)
      box(phone, ink, 0, 0, 0, 0.085, 0.159, 0.015, 1)
      for (const d of [-1, 1]) box(phone, 0xf6b539, d * 0.044, -0.024, -0.002, 0.003, 0.036, 0.008)
      box(phone, 0x71ded6, 0, 0, 0.008, 0.074, 0.137, 0.003, 1)
      box(phone, snow, 0, 0.013, 0.01, 0.049, 0.023, 0.002)
      ball(phone, 0x657f96, 0.025, -0.06, -0.008, 0.009)
      batch(phone)
    }
    const phone = this.phone
    if (!phone) return
    phone.visible = enabled
    if (!enabled) return
    if (ear) {
      phone.position.set(-0.05, -0.089, 0.011)
      phone.rotation.set(2.68, -Math.PI / 2, 0)
    } else {
      phone.position.set(-0.032, -0.093, 0.047)
      phone.rotation.set(0, 0, 0)
    }
  }
}
