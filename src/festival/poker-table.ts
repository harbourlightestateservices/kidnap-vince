import * as T from 'three'
import { batch, box, softMask } from '../art'
import { hand, ranks, visibleHand, type PokerState } from '../../shared/festival/poker'
import type { ViewFrame } from './view'

export { visibleHand }
export type Frame = ViewFrame<PokerState>
export type Layout = ReturnType<typeof tableLayout>

const plural = 'twos threes fours fives sixes sevens eights nines tens jacks queens kings aces'.split(' ')
const displayRank = (value: number) => (value === 10 ? '10' : ranks[value - 2])
export function shownHand(hole: number[], board: number[]) {
  if (hole.length !== 2) return ''
  const { label, category, primary, secondary } = hand([...hole, ...board])
  const rank = plural[primary - 2]
  const high = primary < 11 ? String(primary) : ['Jack', 'Queen', 'King', 'Ace'][primary - 11]
  if (category === 0) return high + ' high'
  if (category === 1) return 'Pair of ' + rank
  if (category === 2 || category === 6)
    return label + ' · ' + displayRank(primary) + '/' + displayRank(secondary)
  if (category === 3) return 'Three ' + rank
  if (category === 4 || category === 5) return high + '-high ' + label.toLowerCase()
  if (category === 7) return 'Four ' + rank
  if (category === 8 && primary < 14) return label + ' · ' + displayRank(primary)
  return label
}

export function chairOrder(d: PokerState, viewer: number, follow = -1) {
  const target = d.seats[follow]
  const hero =
    viewer >= 0
      ? viewer
      : target && (target.dealt || target.outAt >= 0)
        ? follow
        : Math.max(0, d.seats.findIndex((q) => q.dealt))
  const rivals: number[] = []
  for (let step = 1; step < d.seats.length; step++) {
    const i = (hero + step) % d.seats.length,
      q = d.seats[i]
    if (q.dealt || q.outAt >= 0) rivals.push(i)
  }
  return { hero, rivals }
}

export interface Reading {
  holding: boolean
  lift: number
  cards: number[]
}

// Reuse the tournament evaluator. Community cards come first so a board
// that already makes the best hand never asks you to use a private card.
export function bestFive(d: PokerState, viewer: number) {
  const own = visibleHand(d, viewer, viewer)
  if (viewer < 0 || own.length !== 2 || d.board.length < 3) return []
  const all = [...d.board, ...own],
    required = hand(all)
  for (let mask = 31; mask < 1 << all.length; mask++) {
    const cards = all.filter((_, i) => mask & (1 << i))
    if (cards.length !== 5 || hand(cards).value !== required.value) continue
    const wheel =
      (required.category === 4 || required.category === 8) &&
      cards.some((id) => id % 13 === 0) &&
      cards.some((id) => id % 13 === 12)
    const score = (id: number) => {
      const rank = id % 13
      return 13 * cards.filter((other) => other % 13 === rank).length + (wheel && rank === 12 ? -1 : rank)
    }
    return cards.sort((a, b) => score(b) - score(a))
  }
  return []
}

export function tableLayout(w: number, h: number, watching = false) {
  const short = h < 435,
    portrait = w < 620 && !short
  const bh = short ? 44 : portrait ? 53 : 54
  // The raise slider replaces the hint. The table and the player's fingers
  // stay in the same place while placing or cancelling a bet.
  // Reserve two rows for watching, cheering and taking over an NPC.
  // A landscape phone puts its gallery below the cards without a third hint.
  const H = Math.max(90, h - bh - (short ? 57 : 62) - (watching && !short ? 65 : 0))
  const mid = w / 2,
    aspect = w / H
  const wide = aspect > 2.1 && h < 530
  const board = {
    x: mid,
    y: H * (wide ? 0.68 : 0.608),
    size: Math.min(w * 0.149, Math.max(38, H * (wide ? 0.222 : 0.153)), 139),
  }
  const own = {
    x: wide ? w * 0.156 : mid,
    y: H * (wide ? 0.83 : 0.888),
    size: Math.min(w * (wide ? 0.09 : 0.197), Math.max(40, H * (wide ? 0.257 : 0.203)), 172),
  }
  const actionW = Math.min(816, w - (short ? 22 : 18))
  const chipsY = board.y - board.size * 0.792 - (wide ? 6 : 12)
  // The low phone lens puts the pot directly in front of the middle
  // player's cards. Keep the actual chips on the felt and lift their sign.
  const potY = short ? 14 : chipsY
  return { w, h, H, bh, short, portrait, mid, wide, board, own, actionW, potY, chipsY }
}

type Brush = CanvasRenderingContext2D
type Paint = string | CanvasGradient
const tau = 2 * Math.PI
const { clamp, lerp } = T.MathUtils
export function rect(
  c: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: Paint,
  stroke?: string,
  lw = 1,
) {
  c.beginPath()
  c.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, r))
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = lw
    c.stroke()
  }
}
export function circle(c: Brush, x: number, y: number, r: number, color: Paint, edge?: string, lw = 1) {
  c.beginPath()
  c.arc(x, y, Math.max(0, r), 0, tau)
  c.fillStyle = color
  c.fill()
  if (edge) {
    c.lineWidth = lw
    c.strokeStyle = edge
    c.stroke()
  }
}
export function text(
  c: Brush,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
  max = 2000,
  sans = false,
) {
  c.fillStyle = color
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font =
    '900 ' +
    Math.max(8, Math.round(size)) +
    'px "' +
    (sans ? 'Nunito Sans' : 'Barlow Condensed') +
    '",sans-serif'
  c.fillText(s, x, y, max)
}

export function gradient(c: Brush, y: number, height: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + height)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}

// The casino stamp also appears on the crown of every chip and card back.
export function lobster(c: Brush, x: number, y: number, size: number, tint: string) {
  c.save()
  c.translate(x, y)
  c.scale(size / 52, size / 52)
  c.lineCap = 'round'
  c.strokeStyle = c.fillStyle = tint
  c.lineWidth = 2.7
  for (const sign of [-1, 1]) {
    c.save()
    c.scale(sign, 1)
    c.beginPath()
    c.moveTo(4, -4)
    c.quadraticCurveTo(15, -1, 15, -13)
    c.moveTo(3, -9)
    c.quadraticCurveTo(11, -21, 3, -26)
    for (let k = 0; k < 3; k++) {
      c.moveTo(4, k * 5)
      c.quadraticCurveTo(13, k * 6 - 2, 15, k * 6 + 3)
    }
    c.stroke()
    c.beginPath()
    c.moveTo(14, -9)
    c.bezierCurveTo(5, -15, 15, -24, 18, -25)
    c.lineTo(18, -17)
    c.lineTo(24, -23)
    c.bezierCurveTo(28, -12, 22, -5, 14, -9)
    c.fill()
    c.beginPath()
    c.ellipse(4, 20, 4.5, 8, -0.84, 0, tau)
    c.fill()
    circle(c, 3.8, -11.5, 2.5, tint)
    c.restore()
  }
  c.beginPath()
  c.ellipse(0, -2, 6.8, 8.2, 0, 0, tau)
  c.fill()
  for (let k = 0; k < 3; k++) rect(c, -5 + k, 7 + k * 3.8, 10 - k * 2, 2.8, 1.2, tint)
  c.restore()
}

// Camera and physical table share one projection, including on tall phones.
// The optical centre is shifted down so the player's hands don't cost headroom.
export class TableLens {
  camera = new T.PerspectiveCamera(42, 1, 0.018, 25)
  focal = 1
  centre = 1
  pitch = 0
  radius = 1
  compact = 0
  layout!: Layout
  project = new T.Vector3()
  fit(l: Layout) {
    this.layout = l
    const { w, h, H } = l,
      camera = this.camera
    const mobile = (this.compact = clamp((1.31 - w / H) / 0.67, 0, 1))
    const f = (this.focal = Math.min(w * (0.638 + mobile * 0.154), H * 1.32))
    const a = (this.pitch = 0.251 + mobile * 0.312)
    this.centre = H * (0.202 + mobile * 0.003) + f * Math.tan(a)
    camera.aspect = w / h
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan((0.5 * h) / f))
    camera.position.set(0, 0.524 + mobile * 0.185, 1.42)
    camera.rotation.x = -a
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[9] = (this.centre * 2) / h - 1
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
    const side = 1.12,
      z = camera.position.z + 1.16 * Math.cos(side)
    this.radius =
      (0.389 * w * (z * Math.cos(a) + (camera.position.y - 0.53) * Math.sin(a))) / (f * Math.sin(side))
  }
  screen(x: number, y: number, z: number) {
    const v = this.project.set(x, y, z).project(this.camera)
    return { x: (1 + v.x) * this.layout.mid, y: (1 - v.y) * this.layout.h * 0.5 }
  }
  // Shoot a ray through the HUD location and find its meeting point with
  // the felt. The optional offset is measured in pixels above the surface.
  felt(x: number, y: number, offset = 0) {
    const f = this.focal,
      s = Math.sin(this.pitch),
      c = Math.cos(this.pitch)
    const q = (y - this.centre) / f
    const unit = this.camera.position.y / (f * (s + q * c) + offset)
    return {
      x: (x - this.layout.mid) * unit,
      y: offset * unit,
      z: this.camera.position.z + (q * s - c) * f * unit,
      unit,
    }
  }
  tableSize() {
    const l = this.layout
    const extra = Math.max(0, (this.felt(l.mid, l.H * 1.29).z - 0.9) * 0.5)
    return { x: this.radius - 0.212, z: 0.916 + extra }
  }
  chair(count: number, k: number) {
    const angle =
      count === 1
        ? 0
        : count === 2
          ? [-0.6, 0.6][k]
          : count === 3
            ? [-1, 0, 1][k]
            : count === 4
              ? [-1.12, -0.408, 0.408, 1.12][k]
              : (k - 2) * 0.56
    const x = this.radius * Math.sin(angle),
      z = -1.16 * Math.cos(angle)
    const yaw = -Math.atan2(x, 0.62 - z) * 0.96
    return { x, z, yaw }
  }
}
export type Place = ReturnType<TableLens['chair']>

// All private GPU allocations are released on a raid or leaving the venue.
// Actor geometry, game materials and the shared shadow stamp stay borrowed.
export class Kit {
  private allocations = new Set<{ dispose: () => void }>()
  keep<A extends { dispose: () => void }>(item: A) {
    this.allocations.add(item)
    return item
  }
  pack(group: T.Group) {
    batch(group)
    const mesh = group.children[0] as T.Mesh<T.BufferGeometry, T.Material>
    if (mesh) {
      this.keep(mesh.geometry)
      this.keep(mesh.material)
    }
    return group
  }
  paint(w: number, h: number, draw: (c: Brush) => void) {
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    draw(cv.getContext('2d')!)
    const map = this.keep(new T.CanvasTexture(cv))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }
  release(a: T.Texture) {
    this.allocations.delete(a)
    a.dispose()
  }
  dispose() {
    for (const a of this.allocations) a.dispose()
    this.allocations.clear()
  }
}

export function pip(c: Brush, suit: number, x: number, y: number, r: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(r / 50, r / 50)
  c.fillStyle = color
  c.beginPath()
  if (suit === 1) {
    c.moveTo(0, -50)
    c.lineTo(36, 0)
    c.lineTo(0, 50)
    c.lineTo(-36, 0)
  } else if (suit === 2) {
    c.moveTo(0, 47)
    c.bezierCurveTo(-8, 31, -49, 9, -49, -18)
    c.bezierCurveTo(-49, -49, -15, -55, 0, -29)
    c.bezierCurveTo(15, -55, 49, -49, 49, -18)
    c.bezierCurveTo(49, 9, 8, 31, 0, 47)
  } else {
    c.moveTo(0, -14)
    c.quadraticCurveTo(2, 32, 21, 47)
    c.lineTo(-21, 47)
    c.quadraticCurveTo(-2, 32, 0, -14)
    c.fill()
    c.beginPath()
    if (suit === 0) {
      circle(c, 0, -26, 23, color)
      circle(c, -24, 8, 23, color)
      circle(c, 24, 8, 23, color)
      circle(c, 0, -4, 19, color)
    } else {
      c.moveTo(0, -51)
      c.bezierCurveTo(-9, -33, -48, -16, -48, 7)
      c.bezierCurveTo(-48, 38, -11, 38, 0, 13)
      c.bezierCurveTo(11, 38, 48, 38, 48, 7)
      c.bezierCurveTo(48, -16, 9, -33, 0, -51)
    }
  }
  c.fill()
  c.restore()
}

function face(c: Brush, id: number) {
  const slot = id < -1
  const body = slot
    ? gradient(c, 0, 256, '#12574e', '#0d423a')
    : gradient(c, 0, 256, '#fffef9', '#fff9ea', '#efe8d8')
  rect(c, 1, 1, 190, 254, 17, body, slot ? '#b6bd82' : '#d5cfba', 3)
  if (slot) {
    const label = ['', 'FLOP', '', 'TURN', 'RIVER'][-id - 2]
    rect(c, 8, 8, 176, 240, 13, '#0000', '#a4cc9c55', 2)
    lobster(c, 96, label ? 98 : 126, 76, '#afc48999')
    if (label) text(c, label, 96, 185, 36, '#e1d59a', 159)
  } else if (id < 0) {
    rect(c, 7, 7, 178, 242, 13, gradient(c, 0, 256, '#224568', '#182d50', '#233a67'))
    rect(c, 14, 14, 164, 228, 9, '#0000', '#ffcf72', 3)
    c.save()
    c.clip()
    c.beginPath()
    for (let k = -8; k < 22; k++) {
      c.moveTo(k * 20, 0)
      c.lineTo(k * 20 - 256, 256)
      c.moveTo(192 - k * 20, 0)
      c.lineTo(448 - k * 20, 256)
    }
    c.strokeStyle = '#f0b06b68'
    c.lineWidth = 2
    c.stroke()
    c.restore()
    circle(c, 96, 128, 61, '#112b43', '#ffcf67', 4)
    lobster(c, 96, 128, 97, '#ffcf73')
    for (const x of [29, 163]) for (const y of [30, 226]) pip(c, 1, x, y, 11, '#ffcf65')
  } else {
    const suit = Math.floor(id / 13),
      ink = suit === 1 || suit === 2 ? '#c4213d' : '#101e32'
    const rank = ranks[id % 13] === 'T' ? '10' : ranks[id % 13]
    text(c, rank, 96, 69, 137, ink, 128)
    pip(c, suit, 96, 178, 54, ink)
    pip(c, suit, 25, 26, 13, ink)
    pip(c, suit, 167, 230, 13, ink)
  }
}

export class Pack {
  private card
  private materials = new Map<number, T.MeshBasicMaterial>()
  constructor(private kit: Kit) {
    this.card = kit.keep(new T.PlaneGeometry(1, 4 / 3))
  }
  material(id: number, selected = false) {
    const key = selected ? id + 52 : id
    let m = this.materials.get(key)
    if (!m) {
      m = this.kit.keep(
        new T.MeshBasicMaterial({
          map: this.kit.paint(192, 256, (c) => {
            face(c, id)
            if (selected) {
              rect(c, 5, 5, 182, 246, 14, '#ffd15529', '#ffbf27', 10)
              rect(c, 12, 12, 168, 232, 10, '#0000', '#b77726', 2)
            }
          }),
          alphaTest: 0.48,
          side: T.DoubleSide,
        }),
      )
      this.materials.set(key, m)
    }
    return m
  }
  one(parent: T.Object3D, id = -1) {
    const mesh = new T.Mesh(this.card, this.material(id))
    parent.add(mesh)
    return mesh
  }
}

const dyes = ['#dc3b4c', '#1876ab', '#f4b33a', '#672e83', '#168b73', '#f7e9c2']
function stamp(c: Brush, side: number) {
  const hue = dyes[side]
  circle(c, 128, 128, 132, hue)
  for (let j = 0; j < 10; j++) {
    c.save()
    c.translate(128, 128)
    c.rotate((tau * j) / 10)
    rect(c, -14, -139, 28, 44, 1, side === 5 ? '#212c40' : '#ffedd5')
    c.restore()
  }
  circle(c, 128, 128, 92, '#0000', '#ffefcf', 5)
  circle(c, 128, 128, 78, side === 5 ? '#fff4e0' : '#041e3435', '#083c5555', 3)
  if (side === 5) text(c, 'D', 128, 123, 153, '#1f2a3b')
  else lobster(c, 128, 128, 124, '#ffecd2')
  c.fillStyle = hue
  c.fillRect(0, 256, 256, 64)
  for (let j = 0; j < 10; j++) rect(c, j * 25.6 - 6, 257, 9, 62, 0, side === 5 ? '#192841' : '#fff0dc')
  rect(c, 0, 256, 256, 6, 0, '#fff5bd66')
  rect(c, 0, 306, 256, 14, 0, '#07153975')
}

// One instanced batch per colour, even when a big all-in puts hundreds of
// chips in flight. Chip faces, edge stripes and the dealer use one texture.
export class Chips {
  private batches: T.InstancedMesh[] = []
  private shade
  private pose = new T.Object3D()
  constructor(parent: T.Object3D, kit: Kit) {
    const map = kit.paint(256, 320 * dyes.length, (c) => {
      for (let k = 0; k < dyes.length; k++) {
        stamp(c, k)
        c.translate(0, 320)
      }
    })
    const material = kit.keep(new T.MeshStandardMaterial({ map, roughness: 0.72 }))
    for (let k = 0; k < dyes.length; k++) {
      const g = kit.keep(new T.CylinderGeometry(1, 1, 0.315, 24))
      const uv = g.attributes.uv
      for (let i = 0; i < uv.count; i++) {
        const wall = i < 50
        const v = (wall ? 260 : 3) + (1 - uv.getY(i)) * (wall ? 56 : 250)
        uv.setY(i, 1 - (k * 320 + v) / (320 * dyes.length))
      }
      const a = kit.keep(new T.InstancedMesh(g, material, 192))
      a.instanceMatrix.setUsage(T.DynamicDrawUsage)
      a.frustumCulled = false
      this.batches.push(a)
      parent.add(a)
    }
    this.shade = kit.keep(
      new T.InstancedMesh(
        kit.keep(new T.PlaneGeometry(2, 2)),
        kit.keep(
          new T.MeshBasicMaterial({
            color: 0x020e1a,
            map: softMask(),
            transparent: true,
            opacity: 0.74,
            depthWrite: false,
          }),
        ),
        108,
      ),
    )
    this.shade.frustumCulled = false
    parent.add(this.shade)
  }
  begin() {
    this.shade.count = 0
    for (const b of this.batches) b.count = 0
  }
  shadow(x: number, z: number, rx: number, rz = rx) {
    const a = this.pose
    a.position.set(x, 0.002, z)
    a.rotation.set(-Math.PI / 2, 0, 0)
    a.scale.set(rx, rz, 1)
    a.updateMatrix()
    this.shade.setMatrixAt(this.shade.count++, a.matrix)
  }
  pile(x: number, z: number, r: number, count: number, k: number, y = 0, tilt = 0) {
    const batch = this.batches[k],
      a = this.pose
    if (count < 1 || batch.count >= 192) return
    this.shadow(x + r * 0.15, z, r * 1.65)
    a.scale.setScalar(r)
    for (let i = 0; i < count && batch.count < 192; i++) {
      a.position.set(x + Math.sin(i * 1.96) * r * 0.039, y + (i + 0.52) * r * 0.318, z)
      a.rotation.set(tilt, k === 5 ? 0 : x * 7 + i * 0.819, 0)
      a.updateMatrix()
      batch.setMatrixAt(batch.count++, a.matrix)
    }
  }
  finish() {
    this.shade.instanceMatrix.needsUpdate = true
    for (const b of this.batches) b.instanceMatrix.needsUpdate = true
  }
}

// A real angled, brass-lipped card rack keeps every face legible across a
// low landscape lens and the steeper sight line on a portrait phone.
export class Community {
  private base = new T.Group()
  private slots: T.Mesh[] = []
  private cards: T.Mesh[] = []
  constructor(
    scene: T.Object3D,
    private deck: Pack,
    kit: Kit,
  ) {
    scene.add(this.base)
    const frame = new T.Group()
    this.base.add(frame)
    const timber = (color: number, y: number, z: number, w: number, h: number, d: number) => {
      box(frame, color, 0, y, z, w, h, d)
    }
    timber(0x4b231d, 0, -0.045, 5.62, 1.454, 0.063)
    timber(0x0c342c, 0, -0.01, 5.56, 1.407, 0.014)
    for (const s of [-1, 1]) timber(0xeaac50, s * 0.703, 0.003, 5.65, 0.046, 0.072)
    timber(0x492320, -0.663, 0.009, 5.62, 0.073, 0.081)
    timber(0xd5964a, -0.639, 0.051, 5.56, 0.012, 0.008)
    kit.pack(frame)
    for (let k = 0; k < 5; k++) {
      const slot = deck.one(this.base, -2 - k)
      slot.position.x = (k - 2) * 1.097
      this.slots.push(slot)
      this.cards.push(deck.one(this.base))
    }
  }
  draw(lens: TableLens, f: Frame, chips: Chips, read: Reading) {
    const { board } = lens.layout,
      d = f.event.data
    const lean = lerp(0.86, 1.23, lens.compact)
    const anchor = lens.felt(board.x, board.y, board.size * 0.735 * Math.cos(lean))
    const size = board.size * anchor.unit
    this.base.position.set(anchor.x, anchor.y + 0.003, anchor.z)
    this.base.rotation.x = -lean
    this.base.scale.setScalar(size)
    chips.shadow(anchor.x, anchor.z, size * 3.67, size * 1.24)
    for (let k = 0; k < 5; k++) {
      const card = this.cards[k]
      card.visible = k < d.board.length
      if (!card.visible) continue
      const turning = k >= d.board.length - (d.board.length === 3 ? 3 : 1)
      const t =
        f.reduced || !turning
          ? 1
          : clamp((f.time - d.boardAt - (d.board.length === 3 ? k * 83 : 0)) / 358, 0, 1)
      const toss = Math.sin(Math.PI * t)
      const selected = t >= 0.5 && read.holding && read.cards.includes(d.board[k])
      card.material = this.deck.material(t < 0.5 ? -1 : d.board[k], selected)
      card.position.set(
        this.slots[k].position.x,
        0.201 * toss + (selected ? 0.062 * read.lift : 0),
        0.011 + 0.521 * toss,
      )
      card.rotation.y = Math.PI * (1 - t)
    }
    return anchor
  }
}
