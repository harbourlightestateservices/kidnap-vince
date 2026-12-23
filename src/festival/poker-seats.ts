import * as T from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { ball, box, group, line, tube } from '../art'
import { CrewMotion } from '../stylist-motion'
import { freeSleeves } from '../stylist-mesh'
import { colors } from '../../shared/data'
import { publicRead } from '../../shared/festival/poker-style'
import {
  visibleHand,
  type Frame,
  type Kit,
  type Layout,
  type Pack,
  type Place,
  type Reading,
} from './poker-table'

const { sin, cos, PI } = Math
const { clamp, smoothstep, damp, lerp } = T.MathUtils
const sides = [-1, 1] as const
const ivory = 0xfff1ca,
  gold = 0xc68837,
  dark = 0x141726

// The GLBs have no face joints. Drive the eyelids, eyebrows and smile on a
// private material in bind space, before the existing skinning transform.
// Eye depth excludes Cameron's glasses. Never modify the wardrobe mesh.
function reactions(source: T.Material, uniform: T.Vector4) {
  const m = source.clone()
  m.customProgramCacheKey = () => 'poker-player'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.pokerFace = { value: uniform }
    shader.vertexShader =
      'uniform vec4 pokerFace;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    vec3 p = vec3(abs(position.x), position.y-pokerFace.x, position.z);
    if(p.z>.074 && p.y>-.09 && p.y<.09 && p.x<.077){
      float eyeMask = (1.-smoothstep(.019,.028,abs(p.x-.032))) *
        (1.-smoothstep(.011,.022,abs(p.y-.044))) *
        (1.-smoothstep(.113,.119,p.z));
      transformed.y -= (p.y-.043)*.985*eyeMask*pokerFace.y;
      float brow = (1.-smoothstep(.005,.014,abs(p.y-.068))) *
        (1.-smoothstep(.021,.031,abs(p.x-.034)));
      transformed.y += .007*brow*pokerFace.z;
      float mouth = (1.-smoothstep(.013,.044,abs(p.y+.036))) *
        (1.-smoothstep(.035,.061,p.x));
      transformed.y += (smoothstep(.006,.035,p.x)-.23)*.012*mouth*pokerFace.w;
    }`,
      )
  }
  return m
}

// Reach the chips or both corners of a hand of cards with either arm. The
// elbow bends outwards and down, using each cast member's own bone lengths.
class Arm {
  private shoulder = new T.Vector3()
  private aim = new T.Vector3()
  private bend = new T.Vector3()
  private fore = new T.Vector3()
  private inverse = new T.Quaternion()
  private temp = new T.Quaternion()
  private rest = new T.Vector3()
  constructor(
    private a: T.Object3D,
    private b: T.Object3D,
    private wrist: T.Object3D,
    private side: number,
  ) {}
  place(x: number, y: number, z: number, origin: T.Matrix4, orientation: T.Quaternion) {
    const { a, b, wrist, shoulder, aim, bend, fore, side, rest, inverse, temp } = this
    shoulder.copy(a.position).applyMatrix4(a.parent!.matrixWorld).applyMatrix4(origin)
    aim.set(x, y, z).sub(shoulder)
    const A = b.position.length(),
      B = wrist.position.length()
    const d = clamp(aim.length(), Math.abs(A - B) + 0.001, A + B - 0.001)
    const along = (A * A + d * d - B * B) / (2 * d),
      across = Math.sqrt(Math.max(0, A * A - along * along))
    aim.normalize()
    bend.set(side * 0.71, -1, -0.36)
    bend.addScaledVector(aim, -aim.dot(bend)).normalize().multiplyScalar(across).addScaledVector(aim, along)
    fore.copy(aim).multiplyScalar(d).sub(bend).normalize()
    inverse.copy(a.parent!.getWorldQuaternion(temp)).invert().multiply(orientation)
    a.quaternion.setFromUnitVectors(
      rest.copy(b.position).normalize(),
      bend.normalize().applyQuaternion(inverse),
    )
    fore.applyQuaternion(inverse).applyQuaternion(temp.copy(a.quaternion).invert())
    b.quaternion.setFromUnitVectors(rest.copy(wrist.position).normalize(), fore)
    wrist.rotation.set(0.12, -side * 0.178, side * 0.14)
  }
}

function chair(root: T.Group, kit: Kit) {
  const chair = group(root)
  box(chair, 0x402032, 0, 0.157, -0.276, 0.67, 0.81, 0.15, 1)
  box(chair, gold, 0, 0.159, -0.202, 0.652, 0.797, 0.024, 1)
  box(chair, 0x812c38, 0, 0.145, -0.192, 0.628, 0.782, 0.103, 1)
  box(chair, 0x5d1c2c, 0, -0.331, 0, 0.625, 0.18, 0.54, 1)
  for (let i = -2; i < 3; i++)
    for (let j = -1; j < 3; j++) {
      ball(chair, 0x571e27, 0.109 * i, 0.115 + 0.129 * j, -0.141, 0.013)
    }
  for (const s of sides) {
    line(chair, gold, [s * 0.254, -0.27, 0.042], [s * 0.254, -0.8, 0.042], 0.025)
    for (let i = 0; i < 9; i++) ball(chair, 0xf6cd6f, s * 0.308, 0.467 - i * 0.071, -0.165, 0.009)
  }
  kit.pack(chair)
}

// The house is only seated when a player reaches the casino alone.
function croupier(root: T.Group, kit: Kit) {
  const a = group(root)
  box(a, dark, 0, 0.141, 0, 0.427, 0.501, 0.288, 1)
  box(a, ivory, 0, 0.225, 0.147, 0.142, 0.32, 0.025, 1)
  ball(a, 0xdd4033, 0, 0.519, 0.033, 0.198, 0.21, 0.16)
  for (const s of sides) {
    line(a, 0xe7543a, [s * 0.096, 0.667, 0.035], [s * 0.152, 0.832, 0.15], 0.009)
    ball(a, 0xe7543a, s * 0.152, 0.832, 0.15, 0.019)
    ball(a, ivory, s * 0.074, 0.557, 0.173, 0.053, 0.057, 0.031)
    ball(a, dark, s * 0.069, 0.551, 0.194, 0.027)
    ball(a, ivory, s * 0.072, 0.561, 0.216, 0.008)
    ball(a, dark, s * 0.049, 0.448, 0.188, 0.061, 0.015, 0.024).rotation.z = s * -0.188
    ball(a, 0xdb3734, s * 0.056, 0.325, 0.175, 0.056, 0.038, 0.031).rotation.z = s * -0.38
    line(a, dark, [s * 0.19, 0.274, 0], [s * 0.244, 0.076, 0.278], 0.071)
    line(a, dark, [s * 0.245, 0.076, 0.27], [s * 0.181, 0.147, 0.456], 0.051)
    ball(a, 0xd0352a, s * 0.171, 0.179, 0.466, 0.071, 0.093, 0.051)
    ball(a, 0xd0352a, s * 0.191, 0.244, 0.466, 0.04, 0.112, 0.035).rotation.z = s * -0.175
    ball(a, 0xed5346, s * 0.128, 0.219, 0.451, 0.03, 0.089, 0.032).rotation.z = s * 0.44
  }
  ball(a, gold, 0, 0.328, 0.188, 0.019)
  kit.pack(a)
  return a
}

export class Player {
  readonly root: T.Group
  private motion = new CrewMotion()
  private model: T.Object3D
  private actorsRig: Record<string, T.Object3D> = {}
  private arms: Arm[] = []
  private inverse = new T.Matrix4()
  private pose = new T.Quaternion()
  private skeletons = new Set<T.Skeleton>()
  private sleeves: T.SkinnedMesh[] = []
  private face = new T.Vector4()
  private cards: T.Mesh[]
  private gaze = 0
  private focus = 0
  private last = -1
  constructor(
    scene: T.Scene,
    kit: Kit,
    private pack: Pack,
    f: Frame,
    public i: number,
  ) {
    this.root = group(scene)
    chair(this.root, kit)
    const source = f.actors?.[i]
    if (source?.j.head) {
      const frame = group(this.root)
      this.model = clone(source.model)
      this.model.position.set(0, 0, 0)
      this.model.rotation.set(0, 0, 0)
      this.model.visible = true
      this.model.traverse((o) => {
        if (o instanceof T.Bone) this.actorsRig[o.name.replaceAll('.', '')] = o
        if (o instanceof T.SkinnedMesh) {
          this.skeletons.add(o.skeleton)
          o.frustumCulled = false
          if (o.name === 'Wardrobe') return
          // SkeletonUtils shares the source geometry. Release only the seams
          // changed by this seated pose when returning to the street.
          const weights = o.geometry.getAttribute('skinWeight')
          freeSleeves(o, true)
          if (weights !== o.geometry.getAttribute('skinWeight')) this.sleeves.push(o)
          if (!Array.isArray(o.material)) o.material = kit.keep(reactions(o.material, this.face))
        }
      })
      const b = this.actorsRig
      const restY = ['pelvis', 'spine01', 'spine02', 'chest', 'neck01', 'neck02', 'head'].reduce(
        (sum, key) => sum + b[key].position.y,
        0,
      )
      this.face.x = restY
      frame.position.y = 0.524 + 0.384 - restY + (source.height - 1.85) * 0.35
      frame.add(this.model)
      this.arms = ['R', 'L'].map(
        (s, k) => new Arm(b['upper_arm' + s], b['forearm' + s], b['hand' + s], 2 * k - 1),
      )
    } else this.model = croupier(this.root, kit)
    this.cards = [pack.one(this.root), pack.one(this.root)]
  }
  draw(f: Frame, place: Place, target: Place | undefined) {
    const { i, root, actorsRig: b } = this,
      d = f.event.data,
      q = d.seats[i]
    const now = f.reduced ? 0 : f.time * 0.001
    const dt = clamp(now - this.last, 0, 0.085)
    const age = f.time - q.actedAt,
      show = f.time - d.since
    const move = f.reduced || q.actedAt === d.handAt ? 0 : sin(PI * clamp(age / 610, 0, 1))
    const tap = q.action.toLowerCase().includes('check') ? move : 0
    const push = q.bet && !tap && !q.folded ? move : 0
    const folded = q.folded || !q.dealt,
      out = !q.dealt
    // A familiar habit for each chair. Tempo follows the last voluntary
    // decision. A spectator sees the very same gesture as a seated player.
    const read = publicRead(q)
    const habit = f.reduced || folded || d.turn !== i
      ? 0 : sin(PI * clamp(show / (read.pace === 'Quick' ? 610 : 860), 0, 1))
    const toss = i === 0 ? habit : 0
    const count = i === 1 ? habit * sin(show * 0.018) : 0
    const drum = i === 2 ? habit * sin(show * 0.027) : 0
    const glance = i === 3 ? habit * sin(show * 0.009) : 0
    const nod = i === 4 ? habit * sin(show * 0.014) : 0
    const fan = i === 5 ? habit * sin(show * 0.022) : 0
    const peek =
      folded || f.reduced
        ? 0
        : Math.max(
            sin(PI * clamp((f.time - d.handAt - 230 - i * 41) / 1320, 0, 1)),
            d.turn === i ? sin(PI * clamp(show / 1190, 0, 1)) * 0.86 : 0,
          )
    const win = q.award ? (f.reduced ? 1 : smoothstep(show, 100, 590)) : 0
    const wave = win * (0.84 + 0.16 * cos(now * 8.2 + i))
    const look = Math.atan2((target?.x ?? 0) - place.x, (target?.z ?? 1.42) - place.z) - place.yaw
    const gaze = clamp(look, -0.53, 0.53)
    const focus = d.turn === i ? 1 : 0
    this.gaze = this.last < 0 || f.reduced ? gaze : damp(this.gaze, gaze, 5, dt)
    this.focus = this.last < 0 || f.reduced ? focus : damp(this.focus, focus, 8, dt)
    this.last = now
    const breath = sin(now * 2.6 + i * 1.92)
    root.position.set(place.x, -0.023 * Number(out), place.z)
    root.rotation.y = place.yaw
    if (b.head) {
      this.motion.pose(b, this.model, i, now, 'sit', 0, 0, 0)
      const shrug = folded ? 0.063 : 0
      b.chest.rotation.x =
        0.116 +
        0.044 * sin(i * 2.3) +
        0.116 * this.focus +
        0.104 * read.aggression * this.focus +
        0.158 * push -
        0.096 * win -
        0.14 * Number(folded) +
        0.012 * breath
      b.chest.rotation.y += 0.047 * sin(i * 1.74) + 0.112 * push + this.gaze * 0.16
      b.chest.rotation.z += 0.032 * Math.sin(now * 1.47 + i) + 0.062 * wave
      b.head.rotation.x += -0.072 + peek * 0.366 + 0.191 * tap * move + shrug - 0.122 * win +
        0.19 * nod - 0.24 * toss + 0.076 * count
      b.head.rotation.y += this.gaze * 0.87 * (1 - peek) - 0.095 * sin(i * 1.63) + 0.39 * glance
      b.head.rotation.z += 0.029 * sin(now * 1.47 + i) + 0.091 * wave - 0.07 * move
      const blink = (now + i * 0.676) % (3.36 + 0.173 * i)
      this.face.y = f.reduced ? 0 : Math.max(0, 1 - Math.abs(blink - 0.145) / 0.095)
      this.face.z = wave + 0.45 * peek + 0.345 * move - 0.45 * this.focus + 0.62 * habit
      this.face.w = wave - 0.56 * this.focus - 0.59 * Number(folded) + 0.15 * breath + 0.64 * (toss + nod)
      root.updateWorldMatrix(true, true)
      this.inverse.copy(root.matrixWorld).invert()
      this.pose.copy(root.quaternion)
      this.arms[0].place(
        -0.166 - 0.062 * wave - 0.096 * toss + 0.067 * count,
        0.133 + 0.414 * wave + 0.006 * breath - 0.063 * tap - 0.04 * push + 0.094 * toss + 0.061 * drum,
        0.416 + 0.161 * push - 0.147 * wave - 0.091 * Number(folded),
        this.inverse,
        this.pose,
      )
      this.arms[1].place(
        0.173 + 0.036 * fan,
        0.143 + 0.004 * breath + 0.079 * peek - 0.063 * Number(folded),
        0.404 - 0.069 * peek + 0.103 * move * Number(folded),
        this.inverse,
        this.pose,
      )
    } else {
      this.model.rotation.x = 0.032 * breath + 0.129 * peek + 0.041 * move
      this.model.rotation.z = 0.022 * breath + 0.079 * wave
    }
    const visible = visibleHand(d, i, f.me)
    for (let k = 0; k < 2; k++) {
      const card = this.cards[k],
        s = 2 * k - 1
      const arriving = f.reduced ? 1 : smoothstep(f.time - d.handAt, 36 * i + k * 225, 363 + 36 * i + k * 225)
      const tossing = folded ? (f.reduced ? 1 : smoothstep(age, 0, 465)) : 0
      const opening = visible.length ? (f.reduced ? 1 : smoothstep(show, 0, 295)) : 0
      card.visible = !!(q.dealt && arriving && tossing < 1)
      if (!card.visible) continue
      card.material = this.pack.material(opening < 0.5 ? -1 : visible[k])
      card.position.set(
        0.096 + 0.036 * fan + s * (0.037 + opening * 0.024),
        (0.17 + 0.083 * peek + 0.008 * breath) * arriving * (1 - tossing) + 0.006 + 0.012 * opening,
        0.492 - 0.056 * peek + 0.25 * tossing + 0.301 * (1 - arriving) + k * 0.004,
      )
      card.scale.setScalar(0.111 + 0.009 * opening)
      card.rotation.set(
        0.113 - 1.644 * (1 - arriving) - 1.645 * tossing + peek * 0.275,
        -0.16 + PI * (1 - opening),
        0.082 + s * 0.149 + fan * 0.139,
      )
    }
    return toss
  }
  dispose() {
    for (const o of this.sleeves) freeSleeves(o, false)
    for (const s of this.skeletons) s.dispose()
    this.root.removeFromParent()
  }
}

type Point = [number, number, number]

// Variable-radius finger segments have a soft pad and a separate curved nail.
function digit(g: T.Group, color: number, path: Point[], radii: number[]) {
  for (let k = 0; k < path.length; k++) {
    ball(g, color, ...path[k], radii[k])
    if (!k) continue
    const link = line(g, color, path[k - 1], path[k], radii[k - 1])
    const q = radii[k] / radii[k - 1]
    if (Math.abs(q - 1) > 0.02) {
      const upper = new T.Vector3(...path[k]),
        lower = new T.Vector3(...path[k - 1])
      link.removeFromParent()
      const mid = upper.clone().lerp(lower, 0.5)
      const segment = tube(g, color, mid.x, mid.y, mid.z, radii[k - 1], upper.distanceTo(lower), q)
      segment.quaternion.copy(link.quaternion)
    }
  }
}

function grip(root: T.Group, s: number, kit: Kit, hero: number) {
  const g = group(root)
  g.scale.x = s
  const skin = [0xce825b, 0xbf7048, 0xcd7c56, 0xd89369, 0xd68a5b, 0xc9764d, 0xd44130][hero] || 0xc98356
  const tint = new T.Color(skin).lerp(new T.Color(0xffd6aa), 0.28).getHex()
  const nail = new T.Color(skin).lerp(new T.Color(0xffcbab), 0.67).getHex()
  const sleeve = parseInt((colors[hero] || '#8d2333').slice(1), 16)
  const form = group(g)
  // Palm and four fingers curl around the paper edge, behind the cards.
  const palm = ball(form, skin, 1.055, -0.527, -0.12, 0.432, 0.501, 0.239)
  palm.rotation.z = 0.7
  digit(
    form,
    skin,
    [
      [1.35, -0.77, -0.074],
      [1.125, -0.269, -0.17],
      [0.977, 0.017, -0.184],
      [0.656, 0.152, -0.208],
    ],
    [0.215, 0.18, 0.127, 0.102],
  )
  digit(
    form,
    skin,
    [
      [1.108, -0.268, -0.192],
      [0.886, 0.024, -0.264],
      [0.523, 0.05, -0.249],
    ],
    [0.148, 0.12, 0.098],
  )
  digit(
    form,
    skin,
    [
      [1.16, -0.481, -0.21],
      [0.8, -0.241, -0.288],
      [0.528, -0.186, -0.271],
    ],
    [0.154, 0.107, 0.083],
  )
  digit(
    form,
    skin,
    [
      [1.143, -0.617, -0.146],
      [0.859, -0.456, -0.226],
      [0.662, -0.374, -0.249],
    ],
    [0.136, 0.094, 0.071],
  )
  // Opposable thumb holds the card from the front clear of the central pip.
  digit(
    form,
    skin,
    [
      [1.262, -0.68, 0.032],
      [1.112, -0.498, 0.12],
      [0.933, -0.353, 0.159],
      [0.704, -0.213, 0.145],
    ],
    [0.232, 0.199, 0.157, 0.125],
  )
  ball(form, tint, 0.747, -0.233, 0.174, 0.14, 0.117, 0.112).rotation.z = -0.54
  ball(form, nail, 0.716, -0.205, 0.27, 0.099, 0.073, 0.022).rotation.z = -0.58
  ball(form, 0xffd5b7, 0.676, -0.171, 0.283, 0.047, 0.032, 0.01).rotation.z = -0.57
  for (let j = 0; j < 2; j++)
    ball(form, 0xb06042, 0.89 + j * 0.044, -0.336 - j * 0.026, 0.286, 0.006, 0.053, 0.006).rotation.z = -0.55
  // Rolled cuff, watch strap and metal links.
  const wrist = group(form, 1.288, -0.723, -0.017)
  wrist.rotation.z = 0.867
  tube(wrist, skin, 0, -0.196, 0, 0.291, 0.71, 0.91)
  tube(wrist, sleeve, 0, -0.576, 0, 0.359, 0.62, 1.08)
  tube(wrist, ivory, 0, -0.308, 0, 0.383, 0.123, 0.979)
  tube(wrist, sleeve, 0, -0.214, 0, 0.345, 0.079)
  tube(wrist, dark, 0, -0.111, 0, 0.322, 0.107)
  tube(wrist, gold, 0, -0.065, 0, 0.324, 0.023)
  if (s < 0) {
    ball(wrist, gold, 0, -0.102, 0.302, 0.186, 0.18, 0.061)
    ball(wrist, dark, 0, -0.102, 0.337, 0.154, 0.145, 0.036)
    for (let j = 0; j < 12; j++)
      ball(wrist, ivory, 0.121 * sin(j * 0.524), -0.102 + 0.115 * cos(j * 0.524), 0.362, 0.008)
    line(wrist, ivory, [0, -0.102, 0.381], [-0.051, -0.073, 0.38], 0.009)
    line(wrist, gold, [0, -0.102, 0.381], [0.044, -0.023, 0.38], 0.007)
  }
  kit.pack(form)
  return g
}

export class Hands {
  private stage = new T.Scene()
  private camera = new T.PerspectiveCamera(36, 1, 0.1, 21000)
  private hand = group(this.stage)
  private left: T.Group
  private right: T.Group
  private cards: T.Mesh[]
  constructor(
    kit: Kit,
    private pack: Pack,
    hero: number,
  ) {
    this.left = grip(this.hand, -1, kit, hero)
    this.right = grip(this.hand, 1, kit, hero)
    this.cards = [pack.one(this.hand), pack.one(this.hand)]
    const key = new T.DirectionalLight(0xffebce, 2.105)
    key.position.set(-0.12, 1, 0.78)
    const rim = new T.DirectionalLight(0xffbd7c, 1.56)
    rim.position.set(0.46, 0.67, -1)
    this.stage.add(new T.HemisphereLight(0xfff0e2, 0xb0b5dc, 1.287), key, rim)
  }
  prepare(gl: T.WebGLRenderer) {
    return gl.compileAsync(this.stage, this.camera)
  }
  draw(l: Layout, f: Frame, hero: number, read: Reading) {
    const { gl, me } = f,
      d = f.event.data,
      q = d.seats[hero]
    if (!q?.dealt) return
    const { own, w, h } = l
    const visible = visibleHand(d, hero, me)
    const turn = f.reduced ? 0 : sin(PI * clamp((f.time - d.since) / 900, 0, 1)) * Number(d.turn === hero)
    const time = f.reduced ? 0 : f.time * 0.001
    const age = f.time - q.actedAt
    const action = f.reduced || q.actedAt === d.handAt ? 0 : sin(PI * clamp(age / 622, 0, 1))
    const quiet = q.folded ? (f.reduced ? 1 : smoothstep(age, 0, 475)) : 0
    const cheer = f.reduced || !q.award ? 0 : sin(PI * clamp((f.time - d.since) / 1060, 0, 1))
    const dealing = f.reduced ? 1 : smoothstep(f.time - d.handAt, 0, 520)
    const { camera, hand } = this,
      focal = Math.max(h, w * 0.69)
    camera.aspect = w / h
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan((0.5 * h) / focal))
    camera.position.z = focal
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = 1 - (own.x * 2) / w
    camera.projectionMatrix.elements[9] = (own.y * 2) / h - 1
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    hand.position.set(
      own.size * 0.017 * sin(time * 0.93),
      own.size *
        (0.022 * sin(time * 1.83) +
          0.033 * turn +
          0.068 * read.lift -
          0.146 * quiet +
          0.073 * cheer -
          1.62 * (1 - dealing)),
      0,
    )
    hand.rotation.set(
      -0.061 - 0.26 * quiet,
      -0.028 + 0.039 * cos(time * 1.118),
      0.025 * sin(time * 1.6) + 0.05 * cheer,
    )
    hand.scale.setScalar(own.size * (1 + 0.04 * read.lift))
    this.left.rotation.z = 0.025 + 0.062 * quiet
    this.right.position.set(action * 0.41, action * 0.131 - 0.01, -action * 0.79)
    this.right.rotation.z = -0.08 - 0.11 * action + 0.019 * sin(3 * time)
    for (let k = 0; k < 2; k++) {
      const card = this.cards[k],
        s = k * 2 - 1
      card.material = this.pack.material(visible[k] ?? -1, read.holding && read.cards.includes(visible[k]))
      card.position.set((0.387 + read.lift * 0.047) * s, -0.034 * k, 0.049 * k)
      card.rotation.set(-0.021, -s * 0.07, -s * (0.129 + 0.012 * sin(time * 1.4)) - 0.012)
    }
    const clear = gl.autoClear
    gl.autoClear = false
    gl.clearDepth()
    gl.render(this.stage, camera)
    gl.autoClear = clear
  }
}
