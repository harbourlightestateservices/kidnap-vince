import * as T from 'three'
import { pi, type World } from '../shared/sim'
import { berth } from '../shared/boat'
import { fishingBoat, movingRig } from './fishing-boat'
import { deckFrame } from './charter-motion'
import { releaseStreets } from './street-lifetime'

export function deckHeight(w: World, now: number, reduced: boolean) {
  return deckFrame(w, now, reduced).y
}

function ocean(root: T.Group) {
  // The wake and the wave field share a world-space coordinate system. The
  // coast stays put as the launch moves and the foam fades at anchor.
  const surface = new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 }, stern: { value: 0 }, speed: { value: 0 },
      chop: { value: 0 }, heading: { value: new T.Vector2(0, 1) },
    },
    vertexShader: `
      uniform float time, chop;
      varying vec3 water;
      void main(){
        water = position;
        water.y += (1. + .52*chop) * (
            .043*sin(position.z*.79 + time*1.7 + .33*position.x)
          + .026*cos(position.x*1.2 - position.z*.48 + time*1.3)
          + .016*sin(position.x*.53 + position.z*1.08 - time*1.76));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(water, 1.);
      }`,
    fragmentShader: `
      uniform float time, stern, speed, chop;
      uniform vec2 heading;
      uniform mat4 modelMatrix;
      varying vec3 water;
      void main() {
        vec2 q = water.xz;
        vec3 ray = cameraPosition - (modelMatrix*vec4(water,1.)).xyz;
        float d = length(ray);
        vec3 eye = ray/max(.01,d);
        // Cross-running capillary ripples break the reflected strip of sky.
        float eddy = sin(q.x*1.3-q.y*.74+time*.64);
        float a = sin(q.y*3.1+time*1.7+eddy+q.x*.61)
                + .61*cos(q.y*5.43+time*2.4+q.x*1.94)
                + .42*sin(q.y*11.3-q.x*4.59+time*3.27+eddy);
        float horizon = clamp(1.-eye.y + .044*a, 0., 1.);
        float sheen = horizon*horizon*horizon;
        vec3 sea = mix(vec3(.012,.211,.244),vec3(.005,.085,.143),smoothstep(-12.,65.,q.y));
        sea *= 1. + .85*water.y + .12*a - .087*chop;
        sea = mix(sea,vec3(.167,.414,.485),sheen*.61);
        float glint = smoothstep(1.47-.23*chop,1.97,a)*(1.-smoothstep(20.,59.,d));
        // Evaluate the bow wave, turbulent prop wash and divergent wake
        // in boat coordinates so they follow both turns on the way home.
        vec2 offset = q-vec2(0.,stern);
        float beam = abs(dot(offset,vec2(heading.y,-heading.x)));
        float z = dot(offset,heading);
        float aft = -z - 5.57;
        float edge = length(vec2(beam,max(0.,z))) - 3.01 + .095*a;
        float side = (1.-smoothstep(.04,.54,abs(edge)))*smoothstep(-7.,-4.,z);
        float trail = abs(beam - 3.12 - .259*aft - .163*a);
        float foam = (1.-smoothstep(.1,1.41,trail))*smoothstep(-1.2,2.,aft)*(1.-smoothstep(2.,17.,aft));
        float screws = abs(beam-1.06-.16*a);
        float wash = (1.-smoothstep(.37,1.03+.081*max(0.,aft),screws))*smoothstep(.62,2.73,aft)
                   * (1.-smoothstep(3.,18.,aft));
        float froth = speed*(side + .88*foam + wash)*(.71+.26*a+.14*eddy);
        sea *= .78 + .22 * smoothstep(-.07,1.28,edge+.09*a+max(0.,aft-1.64));
        sea = mix(sea,vec3(.79,.98,.94),clamp(glint*(.26+.18*sheen)+froth,0.,1.));
        sea = mix(sea,vec3(.47,.68,.72),smoothstep(50.,140.,d));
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
  const rig = movingRig(hull)
  return {
    hull,
    update(w: World, now: number, reduced: boolean) {
      const trip = deckFrame(w, now, reduced)
      hull.position.set(0, trip.y, trip.z)
      hull.rotation.set(trip.pitch, trip.yaw, trip.roll, 'YXZ')
      const latched = T.MathUtils.smoothstep(trip.z - berth, 0.16, 1.81)
      rig.gate.rotation.x = T.MathUtils.lerp(-0.47, pi / 2, latched)
      if (!reduced) {
        rig.radar.rotation.y = trip.time * 1.856
        rig.flag.rotation.y = 0.34 + (0.154 + trip.weather * 0.076) * Math.sin(trip.time * 5.671)
        rig.flag.rotation.x = -0.177 + 0.231 * trip.wake + Math.sin(trip.time * 4.12) * 0.083
      }
      const u = sea.material.uniforms
      u.time.value = reduced ? 0 : (now - w.goal) / 1000
      u.stern.value = trip.z
      u.speed.value = trip.wake
      u.chop.value = trip.weather
      u.heading.value.set(Math.sin(trip.yaw), Math.cos(trip.yaw))
    },
    dispose() {
      hull.removeFromParent()
      releaseStreets(hull)
      sea.removeFromParent()
      sea.geometry.dispose()
      sea.material.dispose()
    },
  }
}
