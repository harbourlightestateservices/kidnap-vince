import * as T from 'three'
import { names } from '../shared/data'
import { decodeStyle } from '../shared/style'
import { skinColors } from './stylist-colors'
import { sculpts } from './stylist-mesh'

export function handColor(index: number, style = '') {
  return skinColors[decodeStyle(style).skin] || sculpts[names[index]]?.skin || 0xc48760
}

// World equipment uses the prop's own orientation (upright cup, aimed laser,
// swung rod). Translate its handle, rather than its centre, into the palm.
const offset = new T.Vector3()
const palm = new T.Vector3(-0.022, -0.072, 0.033)
const rim = new T.Vector3(0, 0.164, 0.023)
const handle = new T.Vector3(0.049, -0.025, 0)
const horizontal = new T.Vector3(1, 0, 0)
// Loose loot is enlarged for visibility on the road. Once picked up,
// restore hand-sized food and drinks before solving hand-to-mouth contact.
const canScale = 0.512
export function carriedScale(id: number) {
  if (id === 30 || id === 32) return canScale
  if (id === 31) return 0.412
  if (id === 35) return 0.377
  if (id === 0 || id === 33 || id === 34) return 0.532
  return 0.79
}
export const sipAngle = (stroke: number) => -1.39 * stroke

// Work backwards from the drinking edge to the grip, then to the wrist.
// The can turns independently of the forearm throughout the sip.
export function sipWrist(lips: T.Vector3, orientation: T.Quaternion, stroke: number) {
  return lips
    .sub(offset.copy(palm).applyQuaternion(orientation))
    .sub(offset.subVectors(rim, handle).multiplyScalar(canScale).applyAxisAngle(horizontal, sipAngle(stroke)))
}
// Local bite point and wrist turn for each shape from prop(). Tilt the
// long end toward the mouth and leave room under the chin for the fingers.
const banana = { edge: new T.Vector3(-0.153, 0.182, -0.013), pitch: -0.73, yaw: -0.44, roll: 0.12 }
const cap = { edge: new T.Vector3(0, 0.201, 0), pitch: -1.16, yaw: 0, roll: 0.1 }
const bar = { edge: new T.Vector3(-0.17, 0, 0), pitch: -0.2, yaw: -0.88, roll: -0.5 }
const capsule = { edge: new T.Vector3(0.14, 0.141, 0), pitch: -0.984, yaw: 0, roll: 1.07 }
const bite = (id: number) => id === 0 ? banana : id === 31 ? cap : id === 35 ? capsule : bar
const turn = new T.Quaternion()
const angles = new T.Euler()
export function biteTurn(id: number, stroke: number) {
  const { pitch, yaw, roll } = bite(id)
  return turn.setFromEuler(angles.set(pitch * stroke, yaw * stroke, roll * stroke, 'YXZ'))
}
export function biteWrist(lips: T.Vector3, orientation: T.Quaternion, id: number, stroke: number) {
  return lips
    .sub(offset.copy(palm).applyQuaternion(orientation))
    .sub(offset.subVectors(bite(id).edge, handle).multiplyScalar(carriedScale(id)).applyQuaternion(biteTurn(id, stroke)))
}

export function inHand(item: T.Group, hand: T.Object3D, x = 0, y = 0, z = 0) {
  const grip = hand.localToWorld(item.position.copy(palm))
  item.parent?.worldToLocal(grip)
  offset.set(x, y, z).multiply(item.scale).applyQuaternion(item.quaternion)
  item.position.sub(offset)
}

export function activityGrip(item: T.Group, hand: T.Object3D, id: number) {
  switch (id) {
    case 2:
      return inHand(item, hand, 0, -0.041)
    case 3:
      return inHand(item, hand, 0.023, -0.067)
    case 4:
      return inHand(item, hand, 0, -0.192)
    case 5:
      return inHand(item, hand, 0.019, -0.061)
    case 6:
      return inHand(item, hand, 0, -0.037)
    case 7:
      return inHand(item, hand, 0.049, -0.035)
    default:
      return inHand(item, hand, 0.041)
  }
}

const pocketItems = new Set([0, 1, 3, 8, 14, 24, 28, 30, 31, 32, 33, 34, 35])
const shortHandle = new T.Vector3(0, -0.14, 0)
const signpost = new T.Vector3(0, -0.319, 0)
export function partyHandle(id: number): Readonly<T.Vector3> {
  if (pocketItems.has(id)) return handle
  return id === 7 || id === 9 || id === 10 ? shortHandle : signpost
}
export function partyGrip(item: T.Group, hand: T.Object3D, id: number) {
  const at = partyHandle(id)
  inHand(item, hand, at.x, at.y)
}
