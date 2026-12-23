import * as T from 'three'
import { voyage } from '../shared/activities'
import { pi, type World } from '../shared/sim'
import { fishingBoat } from './fishing-boat'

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
        float aft = (stern-q.y)*sign(speed) - (speed>0. ? 5.4 : 1.5);
        float trail = abs(abs(q.x) - 3.14 - .24*aft - .26*a);
        float foam = (1.-smoothstep(.1,1.45,trail)) * smoothstep(-1.,2.,aft)
                   * (1.-smoothstep(2.,18.,aft)) * abs(speed);
        float wash = (1.-smoothstep(1.1,3.35,abs(q.x+.22*a))) * smoothstep(-.65,2.9,aft)
                   * (1.-smoothstep(5.,19.,aft))*abs(speed)*(.45+.19*a);
        sea = mix(sea,vec3(.69,.95,.93),clamp(glint*.54+foam+wash,0.,1.));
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
  const hull = fishingBoat(root), sea = ocean(root)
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
