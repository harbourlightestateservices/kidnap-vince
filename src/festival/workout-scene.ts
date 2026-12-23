import * as T from 'three'
import { colors } from '../../shared/data'
import { decodeStyle } from '../../shared/style'
import { skinColors, swatches } from '../stylist-colors'
import type { Station, Workout } from '../../shared/festival/workout-rules'
import type { ViewFrame } from './view'
import { loftInterior } from './workout-loft'
import { boxing, bench } from './workout-weights'
import { rowing, wallBalls } from './workout-cardio'

export type GymFrame = ViewFrame<Workout>
export interface Body {
  scene: T.Scene
  cam: T.PerspectiveCamera
  skin: number
  shirt: number
  pants: number
  shoes: number
}

export class Gym implements Body {
  readonly scene = new T.Scene()
  readonly cam = new T.PerspectiveCamera(65, 1, 0.026, 64)
  readonly skin: number
  readonly shirt: number
  readonly pants: number
  readonly shoes: number
  readonly box
  private readonly lift
  private readonly row
  private readonly wall

  constructor(
    f: GymFrame,
    readonly index: number,
  ) {
    const style = decodeStyle(f.s.players[index]?.style)
    this.skin = skinColors[style.skin] || 0xe09a6d
    this.shirt = swatches.shirt[style.shirt] || parseInt(colors[index].slice(1), 16)
    this.pants = swatches.pants[style.pants] || 0x294159
    this.shoes = swatches.shoes[style.shoes] || 0xec5338
    this.scene.background = new T.Color(0x8fc4cc)
    const sun = new T.DirectionalLight(0xffebc7, 2.18)
    sun.position.set(-4, 7, 3)
    const edge = new T.DirectionalLight(0xa6dfff, 1.93)
    edge.position.set(4, 3, -5)
    this.scene.add(sun, edge, new T.HemisphereLight(0xfffbef, 0xd7b8a0, 1.749))
    this.cam.rotation.order = 'YXZ'
    loftInterior(this.scene)
    this.box = boxing(this)
    this.lift = bench(this)
    this.row = rowing(this)
    this.wall = wallBalls(this)
  }
  draw(f: GymFrame, s: Station | undefined, t: number, aim?: { x: number; y: number }) {
    const { cam } = this
    cam.aspect = f.w / f.h
    if (!s) {
      const pan = f.reduced ? 0 : Math.sin(0.000322 * f.time)
      if (cam.aspect < 1.09) {
        cam.position.set(-4.51 + 0.41 * pan, 1.64, 0.191)
        cam.fov = 73
        cam.lookAt(-5.09, 1.04, -1.93)
      } else {
        cam.position.set(0.683 * pan, 2.439, 5.372)
        cam.fov = 53
        cam.lookAt(0, 0.934, -4.87)
      }
    }
    this.box.draw(f, s?.type === 'box' ? s : undefined, t)
    this.lift(f, s?.type === 'bench' ? s : undefined, t)
    this.row(f, s?.type === 'row' ? s : undefined, t)
    this.wall(f, s?.type === 'wall' ? s : undefined, t, aim)
    cam.updateProjectionMatrix()
    f.gl.setViewport(0, 0, f.w, f.h)
    f.gl.render(this.scene, cam)
  }
  dispose() {
    // Only release private batches and paintings. Primitive shapes and the
    // soft contact shadows belong to the shared city renderer.
    this.scene.traverse((m) => {
      if (!(m instanceof T.Mesh) || !m.userData.sportsMesh) return
      m.geometry.dispose()
      m.material.map?.dispose()
      m.material.dispose()
    })
    this.scene.clear()
  }
}
