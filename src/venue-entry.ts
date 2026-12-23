import * as T from 'three'
import { type ModelKit } from './festival/kit'
import { box, group } from './art'
import { bud } from './venue-furnishings'
import { Daylight } from './sky'
import type { StreetClock } from '../shared/weather'

export type Pane = [number, number, number, number, number, number]
const { smoothstep } = T.MathUtils
const iron = 0x213c4c

// Let the venue's painted panorama read as the same hour as the street.
// At night the windows of the city remain warm while the hills cool down.
const glass = `
  vec2 uv=vMapUv;
  vec3 view=diffuseColor.rgb;
  vec3 dusk=view*mix(vec3(1.),vec3(1.18,.64,.41),roomLight.y);
  float lantern=(1.-smoothstep(.45,.66,uv.y))*smoothstep(.43,.72,view.r)*smoothstep(.22,.55,view.g);
  vec3 night=view*vec3(.077,.123,.294)+vec3(.006,.008,.034)+lantern*vec3(.86,.493,.154);
  night+=smoothstep(.55,.66,uv.y)*smoothstep(.67,.976,view.r)*vec3(.4,.46,.497);
  vec3 scene=mix(dusk,night,roomLight.x);
  if(roomLight.z>.001){
    scene*=mix(vec3(1.),vec3(.55,.72,.855),roomLight.z);
    vec2 p=vec2(uv.x*58.+uv.y*1.85,uv.y*5.);
    p.y+=roomLight.w*(1.8+fract(floor(p.x)*.319))+floor(p.x)*.1528;
    vec2 streak=abs(fract(p)-.5);
    float rain=(1.-smoothstep(.023,.094,streak.x))*(1.-smoothstep(.01,.18,streak.y));
    scene+=vec3(.22,.28,.32)*roomLight.z*rain;
  }
  diffuseColor.rgb=scene;
`

export function windowBank(kit: ModelKit, parent: T.Group, img: T.Texture, panes: Pane[]) {
  const light = { value: new T.Vector4() }
  const mat = kit.keep(new T.MeshBasicMaterial({ map: img }))
  mat.customProgramCacheKey = () => 'guest-glass'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.roomLight = light
    shader.fragmentShader =
      'uniform vec4 roomLight;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{' + glass + '\n}')
  }
  const geometry = kit.keep(new T.PlaneGeometry(1, 1))
  const windows = kit.keep(new T.InstancedMesh(geometry, mat, panes.length))
  const frame = new T.Object3D()
  panes.forEach(([x, y, z, w, h, yaw], i) => {
    frame.position.set(x, y, z)
    frame.rotation.y = yaw
    frame.scale.set(w, h, 1)
    frame.updateMatrix()
    windows.setMatrixAt(i, frame.matrix)
  })
  windows.userData.light = light
  windows.name = 'window-bank'
  parent.add(windows)
}

export function slidingEntry(kit: ModelKit, parent: T.Group, g: T.Group, d: number, accent: number) {
  const door = group(parent, d * 0.767, 0, 5.676)
  door.name = d < 0 ? 'door-left' : 'door-right'
  box(door, iron, 0, 1.446, 0, 1.531, 2.898, 0.123)
  box(door, 0x739da8, 0, 1.638, -0.074, 1.339, 2.184, 0.048)
  box(door, 0xb0d1ce, 0, 2.542, -0.118, 1.326, 0.335, 0.049)
  box(door, iron, 0, 2.318, -0.111, 1.364, 0.092, 0.107)
  box(door, accent, -d * 0.594, 1.207, -0.139, 0.051, 0.583, 0.069)
  box(door, accent, 0, 0.215, -0.086, 1.339, 0.173, 0.056)
  for (const h of [0.953, 1.466]) box(door, iron, -d * 0.594, h, -0.09, 0.108, 0.081, 0.112)
  kit.pack(door)
  box(g, iron, d * 1.557, 1.455, 6.055, 0.108, 2.91, 0.491)
  box(g, iron, d * 0.78, 0.006, 5.907, 1.559, 0.041, 0.534)
}

// Step the skyline back from the threshold. The kerb, canopy and
// railings move in parallax when a guest looks out of the open door.
// The forecourt is packed into the room's existing static draw.
export function threshold(g: T.Group, panes: Pane[], accent: number) {
  panes.push([0, 1.848, 11.673, 21.12, 10.065, Math.PI])
  const stone = 0xc4b9a5,
    linen = 0xffeccf
  box(g, 0x535962, 0, -0.144, 9.601, 20, 0.138, 4.22)
  box(g, stone, 0, -0.094, 6.951, 18, 0.174, 2.337)
  box(g, linen, 0, -0.038, 8.113, 18, 0.125, 0.119)
  for (let j = -5; j <= 5; j++) {
    box(g, 0x786c60, j * 1.519, -0.001, 7.062, 0.023, 0.012, 1.979)
    box(g, 0xffcc62, j * 1.912, -0.067, 10.011, 1.17, 0.011, 0.073)
  }
  for (const side of [-1, 1]) {
    box(g, iron, 2.72 * side, 1.533, 6.988, 0.165, 3.112, 2.271)
    box(g, accent, 2.616 * side, 1.476, 8.051, 0.176, 2.953, 0.175)
    box(g, iron, 2.456 * side, 0.354, 7.717, 0.699, 0.718, 0.547)
    for (let i = 0; i < 5; i++)
      bud(
        g,
        i % 2 ? 0x61984a : 0x3e7047,
        side * (2.391 + 0.202 * Math.cos(i * 3.1)),
        0.84 + i * 0.113,
        7.662,
        0.331,
        0.319,
        0.279,
      )
    for (const x of [1.232, 3.451, 5.7]) box(g, iron, x * side, 0.492, 10.872, 0.094, 1.175, 0.097)
  }
  box(g, iron, 0, 3.124, 7.024, 5.793, 0.222, 2.368)
  box(g, linen, 0, 2.993, 7.014, 4.318, 0.051, 0.127)
  box(g, accent, 0, 2.931, 8.123, 5.697, 0.212, 0.187)
  for (const y of [0.464, 0.977]) box(g, iron, 0, y, 10.877, 13.44, 0.066, 0.075)
  box(g, iron, -1.873, 1.985, 8.069, 0.092, 4.071, 0.092)
  box(g, iron, -1.682, 3.894, 8.069, 0.559, 0.099, 0.137)
  box(g, linen, -1.466, 3.795, 8.069, 0.357, 0.112, 0.157)
  box(g, accent, -1.658, 2.779, 8.079, 0.443, 1.186, 0.077)
  box(g, linen, -1.665, 3.113, 8.016, 0.322, 0.115, 0.057)
  box(g, linen, -1.672, 2.565, 8.016, 0.174, 0.162, 0.054).rotation.z = 0.786
}

export class GuestEnvironment {
  private day = new Daylight()
  private left: T.Object3D
  private right: T.Object3D
  private light: T.Vector4
  private bounce = new T.Color()
  constructor(
    root: T.Group,
    private ambient: T.HemisphereLight,
    private sun: T.DirectionalLight,
    private counter: T.PointLight,
  ) {
    this.left = root.getObjectByName('door-left')!
    this.right = root.getObjectByName('door-right')!
    this.light = root.getObjectByName('window-bank')!.userData.light.value
  }
  update(x: number, z: number, progress: number, season: number, ms: number, reduced: boolean, street?: StreetClock) {
    const daylight = this.day
    const clock = reduced ? 0 : ms
    daylight.update(progress, season, clock, street)
    this.light.set(daylight.night, daylight.gold, daylight.rain, clock * 0.001)
    this.ambient.color.setHex(0xfff8f2).lerp(this.bounce.setHex(0xc9d6ff), daylight.night * 0.71)
    this.ambient.intensity = 1.87 - daylight.night * 0.49 - daylight.rain * 0.183
    this.sun.intensity = 2.09 - 0.66 * daylight.lamps - 0.46 * daylight.rain
    this.sun.color.setHex(0xffebd7).lerp(this.bounce.setHex(0xffc489), daylight.gold)
    const atDesk = 1 - smoothstep(Math.hypot(x * 0.44, z + 1.82), 0.516, 3.1)
    this.counter.intensity = 4.82 + daylight.lamps * 3.47 + atDesk * 2.37
    // The threshold and action radius are fixed. Slide the leaves outward,
    // never into the walkable space. No moving doors in reduced motion.
    const opening = reduced ? 1 : 1 - smoothstep(Math.hypot(x, z - 5.72), 0.681, 2.117)
    this.left.position.x = -(0.767 + 1.481 * opening)
    this.right.position.x = -this.left.position.x
  }
}
