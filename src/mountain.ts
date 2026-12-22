import * as T from 'three'
import { rise, slope, ridgeZ } from '../shared/blocks'

// Street AI and collision are simulated in road coordinates. Terrain is baked
// into static blocks. Apply the grade once to each mobile root for both camera
// passes, then put its exact transform back before the next interpolation.
type Slot = { object: T.Object3D; y: number; rotation: T.Euler; rotated: boolean }
export class Mountain {
  private slots: Slot[] = []
  private count = 0
  private axis = new T.Vector3(1, 0, 0)
  private tilt = new T.Quaternion()
  private push(o: T.Object3D, y: number, a = 0) {
    let slot = this.slots[this.count++]
    if (!slot) {
      slot = { object: o, y: 0, rotated: false, rotation: new T.Euler() }
      this.slots.push(slot)
    }
    slot.object = o
    slot.y = o.position.y
    o.position.y += y
    slot.rotated = !!a
    if (a) {
      slot.rotation.copy(o.rotation)
      o.quaternion.premultiply(this.tilt.setFromAxisAngle(this.axis, a))
    }
  }
  private visit(o: T.Object3D, depth: number) {
    if (
      !o.visible ||
      o instanceof T.Camera ||
      o instanceof T.DirectionalLight ||
      o instanceof T.HemisphereLight
    )
      return
    const z = o.position.z
    if (z < ridgeZ - 15) {
      if (o instanceof T.Mesh && o.material instanceof T.ShaderMaterial) return
      this.push(o, rise(z), o.userData?.onRoad ? -slope(z) : 0)
      return
    }
    if (depth > 0 && o instanceof T.Group && Math.abs(z) < 0.02 && Math.abs(o.position.x) < 0.02) {
      for (const child of o.children) this.visit(child, depth - 1)
    }
  }
  camera(cam: T.PerspectiveCamera, riding: boolean) {
    const z = cam.position.z
    if (z < ridgeZ - 15) {
      const a = -slope(z)
      this.push(cam, rise(z), riding ? a : 0)
      if (!riding && a) {
        const slot = this.slots[this.count - 1]
        slot.rotation.copy(cam.rotation)
        slot.rotated = true
        cam.rotation.x += a * 0.68 * Math.cos(cam.rotation.y)
      }
    }
  }
  raise(scene: T.Scene, districts: T.Group, sun: T.DirectionalLight, car: T.Group, fleet: T.Group[]) {
    car.userData.onRoad = true
    for (const v of fleet) v.userData.onRoad = true
    for (const child of scene.children) {
      if (child !== districts && child !== sun.target) this.visit(child, 3)
    }
    const y = rise(sun.target.position.z)
    if (y) {
      this.push(sun, y)
      this.push(sun.target, y)
    }
  }
  restore() {
    while (this.count > 0) {
      const slot = this.slots[--this.count]
      slot.object.position.y = slot.y
      if (slot.rotated) slot.object.rotation.copy(slot.rotation)
    }
  }
}
