import * as T from 'three'
import { decodeStyle } from '../../shared/style'
import { group } from '../art'
import { Hand } from '../first-person-hands'
import { handColor } from '../stylist-grip'
import { handInk } from '../stylist-ink'
import type { ModelKit } from './kit'

const scale = 2.02

// The counter props are enlarged for readability. Solve the shared street
// hand backwards from the tool handle, leaving the elbow behind the lens.
export class CounterHands {
  private skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
  private ink = handInk(this.skin)
  private left: Hand
  private right: Hand
  private subject = -1
  private style = ''
  private anchor = new T.Vector3()
  private offset = new T.Vector3()
  private angles = new T.Euler()
  private depth = 1.8
  constructor(root: T.Group, kit: ModelKit) {
    const hands = group(root)
    hands.scale.setScalar(scale)
    kit.keep(this.skin)
    this.left = new Hand(hands, this.skin, -1)
    this.right = new Hand(hands, this.skin, 1)
  }
  reset(i: number, style: string, depth: number, time: number) {
    if (i !== this.subject || style !== this.style) {
      this.subject = i
      this.style = style
      this.skin.color.setHex(handColor(i, style))
      const look = decodeStyle(style)
      this.ink(look)
      this.left.fit(look)
      this.right.fit(look)
    }
    this.depth = depth + 0.25
    for (const d of [-1, 1])
      this.grip(d, d * 0.484, 0.124 + 0.008 * Math.sin(2 * time + d), 0.316, -0.28 * d, 0.22, 0.07, d * 0.23)
  }
  grip(
    d: number,
    x: number,
    y: number,
    z: number,
    roll = -d * 1.27,
    curl = 0.69,
    pitch = 0.03,
    yaw = d * 0.1,
  ) {
    const palm = d < 0 ? this.left : this.right
    const offset = this.offset
      .set(0, -0.026 - 0.012 * curl, -0.065 + 0.031 * curl)
      .applyEuler(this.angles.set(pitch, yaw, roll, 'YXZ'))
    this.anchor.set(d * 0.91, -0.39, this.depth).multiplyScalar(1 / scale)
    palm.show(
      x / scale - offset.x,
      y / scale - offset.y,
      z / scale - offset.z,
      pitch,
      yaw,
      roll,
      curl,
      false,
      this.anchor,
    )
  }
}
