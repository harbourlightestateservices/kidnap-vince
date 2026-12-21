import * as T from 'three'
import { voyage } from '../shared/activities'
import { pi, type World } from '../shared/sim'
import { group, box, ball, tube, ring, line } from './art'
import { finish, metal, red, cream, glass, amber } from './town'

export function deckHeight(w: World, now: number, reduced: boolean) {
  const t = (now - w.goal) / 1000
  return 0.63 + (reduced ? 0 : 0.043 * Math.sin(t * 2) + 0.028 * Math.cos(t * 3.35))
}

function ocean(root: T.Group) {
  // The wake and the wave field share a world-space coordinate system. The
  // coast stays put as the launch moves and the foam fades at anchor.
  const surface = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, stern: { value: 0 }, speed: { value: 0 } },
    vertexShader: `
      uniform float time;
      varying vec3 water;
      void main(){
        water = position;
        water.y += .052*sin(position.z*.79 + time*1.7 + .33*position.x)
                 + .029*cos(position.x*1.2 - position.z*.48 + time*1.3);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(water, 1.);
      }`,
    fragmentShader: `
      uniform float time, stern, speed;
      uniform mat4 modelMatrix;
      varying vec3 water;
      void main() {
        vec2 q = water.xz;
        float a = sin(q.y*3.1 + time*1.7 + sin(q.x*1.3-q.y*.7)) +
                  .6*cos(q.y*5.4 + time*2.4 + q.x*1.9) + .33*sin(q.y*12. + q.x*2. + time*3.);
        float d = length(cameraPosition - (modelMatrix*vec4(water,1.)).xyz);
        float glint = smoothstep(1.52,1.9,a) * (1. - smoothstep(18.,60.,d));
        vec3 sea = mix(vec3(.013,.195,.255), vec3(.009,.078,.161), smoothstep(-12.,65.,q.y));
        sea *= 1. + .8*water.y + .085*a;
        float aft = (stern-q.y)*sign(speed);
        float trail = abs(abs(q.x) - 3.14 - .24*aft - .26*a);
        float foam = (1.-smoothstep(.1,1.45,trail)) * smoothstep(-1.,2.,aft)
                   * (1.-smoothstep(2.,18.,aft)) * abs(speed);
        sea = mix(sea,vec3(.59,.91,.89),clamp(glint*.54+foam,0.,1.));
        sea = mix(sea,vec3(.47,.68,.72),smoothstep(45.,136.,d));
        gl_FragColor = vec4(sea,1.);
        #include <colorspace_fragment>
      }`,
  })
  const surfaceMesh = new T.Mesh(new T.PlaneGeometry(310, 253, 120, 156).rotateX(-pi / 2)
    .translate(0, 0.035, 102), surface)
  root.add(surfaceMesh)
  return surfaceMesh
}

export function buildCharter(root: T.Group) {
  const hull = group(root), sea = ocean(root)
  const blue = 0x123b57, wood = 0xb58154, steel = 0xa3bbbd
  // Broad working deck with an open boarding gate aft.
  box(hull, blue, 0, -0.56, -0.7, 6.86, 0.97, 4.64, 1)
  box(hull, cream, 0, -0.23, -0.69, 7.06, 0.28, 4.65, 1)
  box(hull, blue, 0, -0.141, -0.69, 7.09, 0.08, 4.68)
  for (let j = -11; j <= 11; j++)
    box(hull, j % 2 ? wood : 0xc19268, j * 0.293, -0.05, -0.7, 0.285, 0.1, 4.48)
  box(hull, cream, 0, 0.166, 1.51, 6.99, 0.53, 0.23, 1)
  box(hull, blue, 0, 0.425, 1.51, 7.05, 0.058, 0.251)
  for (let k = -3; k <= 3; k++) {
    const x = k * 1.12
    tube(hull, steel, x, 0.628, 1.51, 0.026, 0.409)
    tube(hull, metal, x, 0.465, 1.51, 0.058, 0.06)
    if (k) {
      tube(hull, metal, x - Math.sign(k) * 0.56, 0.46, 1.46, 0.049, 0.055)
      tube(hull, steel, x - Math.sign(k) * 0.56, 0.49, 1.46, 0.026, 0.013)
    }
  }
  line(hull, steel, [-3.38, 0.82, 1.51], [3.38, 0.82, 1.51], 0.031)
  for (const d of [-1, 1]) {
    const x = d * 3.36
    box(hull, cream, x, 0.192, -0.68, 0.235, 0.491, 4.41)
    box(hull, blue, x, 0.434, -0.68, 0.286, 0.07, 4.45)
    for (const z of [-2.74, -1.37, 0]) {
      tube(hull, steel, x, 0.64, z, 0.026, 0.413)
      ball(hull, cream, x + d * 0.212, 0.012, z, 0.112, 0.318, 0.112)
    }
    line(hull, steel, [x, 0.822, -2.75], [x, 0.822, 1.51], 0.032)
    tube(hull, d < 0 ? 0x38cb88 : red, x, 0.889, 1.51, 0.089, 0.131)
    ring(hull, 0xee5c23, x - d * 0.083, 0.517, -1.98, 0.332, 0.086).rotation.y = pi / 2
    box(hull, blue, d * 2.44, 0.184, -2.19, 1.12, 0.372, 0.85, 1)
    box(hull, cream, d * 2.44, 0.393, -2.19, 1.17, 0.111, 0.91, 1)
    box(hull, metal, d * 2.45, 0.049, -3.16, 0.527, 0.988, 0.613, 1)
    box(hull, red, d * 2.45, 0.352, -3.16, 0.543, 0.087, 0.629)
  }
  box(hull, cream, 0, 0.479, -2.29, 1.37, 0.975, 0.685, 1)
  box(hull, glass, 0, 1.138, -2.03, 1.355, 0.496, 0.058).rotation.x = -0.28
  box(hull, blue, 0, 1.413, -2.14, 1.47, 0.08, 0.129)
  ring(hull, metal, 0.22, 0.943, -2.698, 0.174, 0.021)
  tube(hull, metal, 0.643, 1.811, -2.14, 0.034, 1.947)
  ball(hull, amber, 0.643, 2.811, -2.14, 0.063)
  finish(hull)
  return {
    hull,
    update(w: World, now: number, reduced: boolean) {
      const trip = voyage(w, now)
      hull.position.set(0, deckHeight(w, now, reduced), trip.z)
      const u = sea.material.uniforms
      u.time.value = reduced ? 0 : (now - w.goal) / 1000
      u.stern.value = trip.z
      u.speed.value = trip.returning ? -trip.wake : trip.wake
    },
    dispose() {
      sea.geometry.dispose()
      sea.material.dispose()
    },
  }
}
