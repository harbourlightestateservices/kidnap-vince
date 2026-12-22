import { Daylight, daylightProgress, skyDome } from './sky'
import { skyline } from './sky-maps'
import { harbourSea } from './ocean'
import { StreetLights, styleBlock } from './ambience-lights'
import { weather } from './ambience-weather'
import { homeAddress } from '../shared/bedrooms'
import * as T from 'three'
import { stopX, type World, type Driver } from '../shared/sim'

// The streamed district blocks share one material. Only the designated
// bulbs and warm windows emit light, without introducing extra draws.
const evening = { value: 0 }
export function districtLights(paint: T.MeshStandardMaterial) {
  paint.onBeforeRender = (_, scene, _camera, _geometry, mesh) => styleBlock(scene, mesh)
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.evening = evening
    shader.vertexShader =
      'varying vec2 litWindows;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `#include <color_vertex>
       litWindows = vec2(0.);
       #ifdef USE_INSTANCING_COLOR
         litWindows.x = 1. - step(.0001, distance(instanceColor, vec3(${new T.Color(0xfff2c9)
           .toArray()
           .map((n) => n.toFixed(6))
           .join(',')})));
         litWindows.y = 1. - step(.0001, distance(instanceColor, vec3(${new T.Color(0xe2af71)
           .toArray()
           .map((n) => n.toFixed(6))
           .join(',')})));
       #endif`,
      )
    shader.fragmentShader =
      'uniform float evening; varying vec2 litWindows;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
       totalEmissiveRadiance += evening * (litWindows.x * vec3(1.,.73,.38) + litWindows.y * vec3(.61,.283,.097));`,
      )
  }
}

// Reuse one pair of practical lights for the active block. Adjacent blocks keep
// their baked pools and contact shadows without adding lights to the shader.
function lightingRig(scene: T.Scene, low: boolean) {
  const sun = scene.children.find((o) => o instanceof T.DirectionalLight) as T.DirectionalLight
  const sky = scene.children.find((o) => o instanceof T.HemisphereLight) as T.HemisphereLight
  const key = new T.PointLight(0xffd1a1, 0, 9, 2)
  const bounce = new T.PointLight(0xb6e6ff, 0, 10, 2)
  scene.add(key, bounce)
  const light = new Daylight()
  const terrain = skyline(low)
  return {
    sun,
    sky,
    key,
    bounce,
    light,
    dome: skyDome(scene, light, low, terrain),
    ocean: harbourSea(scene, light, terrain),
    lights: new StreetLights(scene),
    weather: weather(scene, light),
    direction: new T.Vector3(),
    color: new T.Color(),
    lastStop: -1,
    blanket: undefined as T.Object3D | undefined,
    steam: undefined as T.Object3D | undefined,
  }
}
const rigs = new WeakMap<T.Scene, ReturnType<typeof lightingRig>>()
export function updateLighting(
  scene: T.Scene,
  w: World,
  p: Driver,
  low: boolean,
  time: number,
  camera: T.Camera,
  season: number,
) {
  let rig = rigs.get(scene)
  if (!rig) {
    rig = lightingRig(scene, low)
    rigs.set(scene, rig)
  }
  const { sun, sky, key, bounce, color, light, direction } = rig
  const k = w.stop,
    origin = stopX(w.trip),
    home = k === 9,
    address = homeAddress(w, w.people.indexOf(p)),
    club = k === 2,
    kart = p.x > 14.4 && p.x < 81
  const room = kart || (p.x > 81 && Math.abs(origin - p.x) < (club ? 18.5 : 10.4) && k !== 6)
  const interior = address
    ? T.MathUtils.smoothstep(p.z - address.z, -28.8, -26.4)
    : room
      ? T.MathUtils.smoothstep(p.z, -26.4, -21.5)
      : 0
  const mix = (a: number, b: number) => T.MathUtils.lerp(a, b, interior)
  light.update(daylightProgress(w), season, time)
  rig.dome(camera, season, time)
  const outdoors = !!w.city && interior < 0.12 && !w.jail && !p.inside && w.raid?.pursuit?.kind !== 'sea'
  rig.ocean(camera, season, time, interior < 0.99, outdoors, low)
  rig.weather(season, time, low, outdoors && !w.raid?.hiding?.[w.people.indexOf(p)]?.inside)
  evening.value = light.lamps
  if (scene.background instanceof T.Color) scene.background.copy(light.horizon)
  if (scene.fog) scene.fog.color.copy(light.haze)
  direction.copy(light.sun).lerp(light.moon, light.night)
  // Keep a minimum downward angle as the disc meets the water so the
  // player remains inside the existing small directional shadow frustum.
  sun.position.set(
    p.x + mix(direction.x * 34, -21),
    mix(Math.max(17, direction.y * 53), 36),
    p.z + mix(direction.z * 34, -17),
  )
  sun.intensity = mix(light.sunPower, home ? 0.38 : club ? 0.57 : kart ? 1.15 : 0.91)
  sky.intensity = mix(light.skyPower, home ? 1.07 : club ? 1.46 : kart ? 2 : 1.81)
  sun.color.copy(light.key).lerp(color.setHex(home ? 0xadd8ff : club ? 0x96defd : 0xffebd6), interior)
  sky.color
    .copy(light.sky)
    .lerp(color.setHex(home ? 0xc3d7ff : club ? 0xc9cbff : kart ? 0xf1fbff : 0xfff1db), interior)
  sky.groundColor
    .copy(light.ground)
    .lerp(color.setHex(home ? 0xddaea1 : club ? 0xac9cca : 0xc9bdba), interior)
  bounce.visible = !low
  key.intensity = bounce.intensity = 0
  rig.lights.update(w, p, camera, light, time, low, 1 - interior, key, bounce, season)
  if (interior > 0) {
    if (home) {
      const x = address?.x ?? origin,
        z = address?.z ?? 0
      const hall = address && p.z < z - 17.7
      if (hall) key.position.set(x + address.arch, 2.85, z - 23.16)
      else key.position.set(x - 2.51, 1.78, z - 8.88)
      key.color.setHex(0xffaf61)
      key.intensity = interior * (hall ? 19 : 10)
      if (hall) bounce.position.set(x + address.door, 2.54, z - 18.78)
      else bounce.position.set(x + 2.51, 1.78, z - 8.88)
      bounce.color.setHex(0xffc682)
      bounce.intensity = interior * 7.5
    } else if (club) {
      key.position.set(origin - 3, 3.3, -14)
      key.color.setHex(0x29caff)
      key.intensity = interior * 27
      bounce.position.set(origin + 3.6, 3.1, -10.5)
      bounce.color.setHex(0xff478c)
      bounce.intensity = interior * 24
    } else {
      const hall = k === 8
      key.position.set(
        kart ? 45 : origin,
        kart ? 6.6 : hall ? 4.55 : 3.45,
        k === 4 ? -10.3 : hall ? -12.3 : -16.9,
      )
      key.color.setHex(kart ? 0xe0f4ff : k === 5 ? 0xffe7de : 0xffce95)
      key.intensity = interior * (kart ? 55 : hall ? 36 : 14)
      bounce.position.set(kart ? 68 : origin - 4.3, kart ? 6.6 : 3.6, kart ? 14 : -19.5)
      bounce.color.setHex(0xbfe4ff)
      bounce.intensity = interior * (kart ? 47 : 16)
    }
  }
  if (k !== rig.lastStop) {
    rig.lastStop = k
    rig.blanket = rig.steam = undefined
  }
  if (home) {
    rig.blanket ??= scene.getObjectByName('nursery-quilt')
    if (rig.blanket) {
      const stir = w.people.some((q) => q.tag.includes('stirring'))
      rig.blanket.scale.y = 1 + (stir ? 0.14 : 0.027) * Math.sin(time * (stir ? 0.018 : 0.003))
      rig.blanket.rotation.z = stir ? 0.064 * Math.sin(time * 0.014) : 0
    }
  }
  if (k === 1) {
    rig.steam ??= scene.getObjectByName('espresso-steam')
    rig.steam?.children.forEach((v, i) => {
      const t = (time / 1760 + i * 0.37) % 1
      v.position.y = 0.4 * t
      v.position.x = 0.045 * Math.sin(7 * t + i)
      v.scale.setScalar(0.85 + 0.42 * t)
      if (v instanceof T.Sprite) v.material.opacity = 0.4 * Math.sin(Math.PI * t)
    })
  }
}
