import * as T from 'three'
import { stopX, type World, type Driver } from '../shared/sim'

// Reuse one pair of practical lights for the active block. Adjacent blocks keep
// their baked pools and contact shadows without adding lights to the shader.
// A camera-centred backdrop closes the streamed street at the horizon. The
// silhouette stays in world space while the van turns, with no parallax seam.
function headlands(scene: T.Scene) {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { dusk: { value: 0 } },
    vertexShader: `varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 ray; uniform float dusk;
    void main(){
      vec3 v=normalize(ray);
      float h=v.y, a=atan(v.z,v.x);
      float ridge=.055+.027*sin(a*8.)+.014*sin(21.*a+.3)+.004*sin(65.*a)+.002*sin(183.*a);
      vec3 horizon=mix(vec3(.71,.8,.82),vec3(.98,.54,.35),dusk);
      vec3 sky=mix(horizon,mix(vec3(.23,.55,.81),vec3(.31,.27,.46),dusk),smoothstep(0.,.65,h));
      vec3 land=mix(vec3(.25,.4,.43),vec3(.25,.21,.29),dusk);
      sky=mix(sky,mix(horizon,land,.57),1.-smoothstep(ridge-.001,ridge+.001,h));
      ridge=.022+.018*sin(9.*a+1.)+.007*sin(48.*a)+.002*sin(253.*a);
      sky=mix(sky,land,1.-smoothstep(ridge-.001,ridge+.001,h));
      sky=mix(sky,mix(vec3(.13,.33,.41),vec3(.285,.24,.28),dusk),1.-smoothstep(-.021,-.018,h));
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`,
  })
  const shell = new T.Mesh(new T.SphereGeometry(155, 44, 18), material)
  shell.renderOrder = -100
  shell.frustumCulled = false
  scene.add(shell)
  return shell
}
function lightingRig(scene: T.Scene) {
  const sun = scene.children.find((o) => o instanceof T.DirectionalLight) as T.DirectionalLight
  const sky = scene.children.find((o) => o instanceof T.HemisphereLight) as T.HemisphereLight
  const key = new T.PointLight(0xffd1a1, 0, 9, 2)
  const bounce = new T.PointLight(0xb6e6ff, 0, 10, 2)
  scene.add(key, bounce)
  return {
    sun,
    sky,
    key,
    bounce,
    shell: headlands(scene),
    color: new T.Color(),
    lastStop: -1,
    blanket: undefined as T.Object3D | undefined,
    steam: undefined as T.Object3D | undefined,
  }
}
const rigs = new WeakMap<T.Scene, ReturnType<typeof lightingRig>>()
export function updateLighting(scene: T.Scene, w: World, p: Driver, low: boolean, time: number) {
  let rig = rigs.get(scene)
  if (!rig) {
    rig = lightingRig(scene)
    rigs.set(scene, rig)
  }
  const { sun, sky, key, bounce, color } = rig
  const k = w.stop,
    origin = stopX(w.trip),
    home = k === 9,
    club = k === 2,
    kart = p.x > 14.4 && p.x < 81
  const room = kart || (p.x > 81 && Math.abs(origin - p.x) < (club ? 18.5 : 10.4) && k !== 6)
  const interior = room ? T.MathUtils.smoothstep(p.z, -26.4, -21.5) : 0
  const mix = (a: number, b: number) => T.MathUtils.lerp(a, b, interior)
  const sunset = home
  rig.shell.position.set(p.x, 1.6, p.z)
  rig.shell.material.uniforms.dusk.value = sunset ? 1 : 0
  if (scene.background instanceof T.Color) scene.background.setHex(sunset ? 0xf2af8d : 0xacd7ec)
  if (scene.fog) scene.fog.color.setHex(sunset ? 0xf1b493 : 0xd1e1e3)
  sun.intensity = mix(sunset ? 1.55 : 2.4, home ? 0.38 : club ? 0.57 : kart ? 1.15 : 0.91)
  sky.intensity = mix(sunset ? 1.31 : 1.78, home ? 1.07 : club ? 1.46 : kart ? 2 : 1.81)
  sun.color
    .setHex(sunset ? 0xffa469 : 0xffebd0)
    .lerp(color.setHex(home ? 0xadd8ff : club ? 0x96defd : 0xffebd6), interior)
  sky.color
    .setHex(0xe5f4ff)
    .lerp(color.setHex(home ? 0xc3d7ff : club ? 0xc9cbff : kart ? 0xf1fbff : 0xfff1db), interior)
  sky.groundColor.setHex(0xd9c8b5).lerp(color.setHex(home ? 0xddaea1 : club ? 0xac9cca : 0xc9bdba), interior)
  bounce.visible = !low
  key.intensity = bounce.intensity = 0
  if (interior > 0) {
    if (home) {
      key.position.set(origin - 2.51, 1.78, -8.88)
      key.color.setHex(0xffaf61)
      key.intensity = interior * 10
      bounce.position.set(origin + 2.51, 1.78, -8.88)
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
