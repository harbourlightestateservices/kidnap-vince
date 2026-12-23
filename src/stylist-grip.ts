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
export function inHand(item: T.Group, hand: T.Object3D, x = 0, y = 0, z = 0) {
  const grip = hand.localToWorld(item.position.set(-0.022, -0.072, 0.033))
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

export function partyGrip(item: T.Group, hand: T.Object3D, id: number) {
  if ([0, 1, 3, 8, 14, 24, 28, 30, 31, 32, 33, 34, 35].includes(id)) inHand(item, hand, 0.049, -0.025)
  else if (id === 7 || id === 9 || id === 10) inHand(item, hand, 0, -0.14)
  else inHand(item, hand, 0, -0.319)
}
