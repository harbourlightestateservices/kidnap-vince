import * as T from 'three'
import { decodeStyle } from '../../shared/style'
import { group } from '../art'
import { skinColors, swatches } from '../stylist-colors'
import type { ModelKit } from './kit'
import { ease, forearm, hand, mix, pi } from './sports-art'
import { watchedSeat } from './tabletop-guide'
import { tint } from './tabletop-print'
import type { Bounds, Frame, Point } from './tabletop-room'

function limb(kit: ModelKit, scene: T.Scene, f: Frame, i: number, side: number) {
  const style = decodeStyle(f.s.players[i]?.style)
  const skin = i === 6 ? 0xbd7550 : skinColors[style.skin] || 0xd48b61
  const cloth = i === 6 ? 0xb43b36 : swatches.shirt[style.shirt] || tint(i)
  const root = group(scene)
  const palm = hand(root, side, skin)
  const arm = forearm(root, skin, cloth)
  root.traverse((obj) => {
    if (obj instanceof T.Mesh && obj.userData.sportsMesh) {
      kit.keep(obj.geometry)
      kit.keep(obj.material)
    }
  })
  return { root, side, palm, arm, rest: new T.Vector3(), elbow: new T.Vector3() }
}

type Limb = ReturnType<typeof limb>

// A piece supplies its live position in deck space. Hands follow that point
// in world space even when the vertical rack tilts the entire board.
export class TableHands {
  private seat: number
  private near: Limb[]
  private far = new Map<number, Limb>()
  private aim = new T.Vector3()
  private finger = new T.Vector3()
  private lastAt = -1
  private side = 1

  constructor(
    private kit: ModelKit,
    private scene: T.Scene,
    f: Frame,
  ) {
    this.seat = Math.max(0, watchedSeat(f))
    this.near = [-1, 1].map((side) => limb(kit, scene, f, this.seat, side))
  }

  rest(f: Frame, camera: T.PerspectiveCamera, area: Bounds, corner: Point) {
    for (const other of this.far.values()) other.root.visible = false
    // Park the wrists just outside the lower board corners. The playable
    // rectangle leaves room for the player rail in a landscape orientation.
    const span = Math.min(area.w * 0.46, corner.x - area.x + f.h * 0.1)
    const y = Math.min(area.y + area.h / 2 + 9, corner.y + f.h * 0.132)
    // On a tall phone the table can extend past the end of a sleeve.
    // Project the near screen edge onto the wrist plane to keep both
    // elbows outside the shot as the camera moves back.
    const edge = this.aim.set(0, -1.17, 0.5).unproject(camera).sub(camera.position)
    const nearZ = camera.position.z + edge.z * ((0.225 - camera.position.y) / edge.y)
    for (const { side, palm, arm, rest, elbow } of this.near) {
      rest
        .set((2 * (area.x + side * span)) / f.w - 1, 1 - (2 * y) / f.h, 0.5)
        .unproject(camera)
        .sub(camera.position)
      rest.multiplyScalar((0.225 - camera.position.y) / rest.y).add(camera.position)
      const scale = T.MathUtils.clamp(rest.distanceTo(camera.position) * 0.43, 2.8, 4.9)
      const board = f.event.data.board
      if (board && board.kind !== 'Star Stack') {
        // Account for the inward thumb and the turn of the wrist.
        if (rest.z >= 3.1 + scale * 0.18) rest.x *= 0.82
        else rest.x = side * Math.max(Math.abs(rest.x), 2.93 + scale * 0.135)
      }
      palm.scale.setScalar(scale)
      palm.position.copy(rest)
      palm.rotation.set(-1.52, side * 0.18, 0, 'YXZ')
      elbow.set(rest.x + side * 0.44, rest.y, Math.max(nearZ, rest.z + 1.72))
      arm(elbow, rest, scale)
    }
  }

  play(f: Frame, deck: T.Group, x: number, y: number, z: number) {
    const { last, board, house } = f.event.data
    if (!board || !last || last.move < 0 || f.reduced) return
    const age = f.time - last.at
    const sail = board.kind === 'Pearl Cove'
    const tile = board.kind === 'Match Catch'
    const finish = sail ? 540 : tile ? 280 : 380
    if (age < 0 || age >= finish) return
    const reach = ease(age, -15, 85) * (1 - ease(age, sail ? 302 : tile ? 108 : 148, finish))
    const aim = this.aim.set(x, y, z).applyMatrix4(deck.matrixWorld)
    if (last.at !== this.lastAt) {
      this.lastAt = last.at
      this.side = aim.x < 0 ? -1 : 1
    }
    const mine = last.i === this.seat && last.i !== house
    let active: Limb
    if (mine) {
      active = this.near[this.side < 0 ? 0 : 1]
    } else {
      // Build only the playing arm of a rival, and only once for each chair.
      const id = last.i === house ? 6 : last.i
      active = this.far.get(id) ?? limb(this.kit, this.scene, f, id, 1)
      this.far.set(id, active)
      active.root.visible = true
      active.palm.scale.setScalar(3.8)
      if (board.kind === 'Star Stack') active.rest.set(aim.x - 0.87, aim.y + 1.6, aim.z - 2)
      else active.rest.set(aim.x * 0.59 - 0.64, 0.53, -6.6)
      active.elbow.set(active.rest.x - 0.42, active.rest.y + 0.42, active.rest.z - 1)
    }
    const { palm, arm, rest, elbow, side } = active
    const yaw = mine
      ? mix(side * 0.18, Math.atan2(rest.x - aim.x, rest.z - aim.z), reach)
      : pi + Math.atan2(aim.x - rest.x, aim.z - rest.z)
    palm.rotation.set(mix(-1.52, -1.91, reach), yaw, 0, 'YXZ')
    // Place the fingertip, rather than the wrist, on the physical piece.
    this.finger
      .set(-side * 0.014, 0.169, -0.011)
      .multiplyScalar(palm.scale.x)
      .applyQuaternion(palm.quaternion)
    palm.position.copy(rest).lerp(aim.sub(this.finger), reach)
    palm.position.y += Math.sin(pi * reach) * 0.49
    elbow.y += 0.45 * reach
    arm(elbow, palm.position, palm.scale.x)
  }
}
