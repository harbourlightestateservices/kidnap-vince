import * as T from 'three'
import { clouds } from './sky-maps'
import type { World } from '../shared/sim'

const { sin, cos, min } = Math
const { lerp, smoothstep, clamp } = T.MathUtils

// Daylight follows scored stops. Detours and map votes never change the
// hour and a reconnect starts in the right part of the evening.
export function daylightProgress(w: World) {
  return w.city ? clamp(w.city.done.length / w.city.target, 0, 1) : w.stop === 9 ? 1 : 0
}

const seasons = [
  // Noon elevation, bearing from the quay, high sky, low sky and sea haze.
  [0.761, 0.729, 0x1c66bc, 0x67bce9, 0xffecd1],
  [0.643, 0.843, 0x306cb8, 0x85bbe4, 0xffdfb8],
  [0.531, 0.918, 0x4074ab, 0x99cbe4, 0xffeee2],
  [0.714, 0.665, 0x236bc0, 0x75c5e4, 0xffebd0],
]

export class Daylight {
  readonly sun = new T.Vector3()
  readonly moon = new T.Vector3()
  readonly zenith = new T.Color()
  readonly blue = new T.Color()
  readonly horizon = new T.Color()
  readonly haze = new T.Color()
  readonly key = new T.Color()
  readonly sky = new T.Color()
  readonly ground = new T.Color()
  readonly shade = new T.Color()
  readonly cloud = new T.Color()
  private tint = new T.Color()
  private last = -1
  progress = -1
  gold = 0
  night = 0
  lamps = 0
  sunPower = 0
  skyPower = 0

  update(target: number, season: number, ms: number) {
    // Avoid jumping from the afternoon to a full sunset when a short
    // itinerary advances. Reduced motion and a fresh join use the final hue.
    const dt = Math.max(0, ms - this.last)
    if (this.last < 0 || !ms || this.progress > target) this.progress = target
    else this.progress = min(target, this.progress + dt * 0.000026)
    this.last = ms
    const [height, bearing, top, middle, low] = seasons[season] ?? seasons[0]
    const p = this.progress
    const set = smoothstep(p, 0.08, 0.902)
    const warm = smoothstep(p, 0.165, 0.708)
    const night = (this.night = smoothstep(p, 0.714, 0.988))
    this.gold = warm * (1 - night)
    this.lamps = smoothstep(p, 0.478, 0.832)
    // Keep the bright disc just above the peaks at two thirds of the route.
    const angle = lerp(height, -0.103, set)
    const heading = bearing + 0.327 * (1 - set)
    this.sun.set(sin(heading) * cos(angle), sin(angle), cos(heading) * cos(angle))
    const lunar = 0.28 + night * 0.139
    this.moon.set(-sin(0.524) * cos(lunar), sin(lunar), cos(0.524) * cos(lunar))
    const a = this.tint
    const light = (c: T.Color, noon: number, late: number, midnight: number) => {
      c.setHex(noon).lerp(a.setHex(late), warm).lerp(a.setHex(midnight), night)
    }
    light(this.zenith, top, 0x4d619e, 0x091633)
    light(this.blue, middle, 0xcc91a1, 0x223965)
    light(this.horizon, low, 0xffb665, 0x987897)
    light(this.haze, season === 2 ? 0xcbdfe7 : 0xb3d5df, 0xd78e76, 0x374969)
    light(this.key, season === 2 ? 0xffedd6 : 0xffeed7, 0xffad6e, 0xabc5ff)
    light(this.sky, season === 2 ? 0xe6f6ff : 0xe3f4ff, 0xf2d7e0, 0x9fbde8)
    light(this.ground, season === 2 ? 0xe2e3e8 : 0xd8c7b7, 0xc7a590, 0x77778e)
    light(this.shade, season === 2 ? 0x9fbdd6 : 0x86b4e2, 0xab7081, 0x192b51)
    light(this.cloud, 0xfff8e7, 0xffde99, 0x60759b)
    this.sunPower = lerp(lerp(2.485, 1.92, warm), 0.82, night)
    this.skyPower = lerp(lerp(1.768, 1.604, warm), 1.365, night)
  }
}

// Paint the atmosphere last among opaque meshes so the depth buffer rejects
// fragments behind buildings on mobile. Both panoramas are generated once.
export function skyDome(scene: T.Scene, light: Daylight, low: boolean, terrain: T.Texture) {
  const uniforms = {
    terrain: { value: terrain },
    weather: { value: clouds(low) },
    zenith: { value: light.zenith },
    blue: { value: light.blue },
    horizon: { value: light.horizon },
    cloudShadow: { value: light.shade },
    cloudTop: { value: light.cloud },
    sun: { value: light.sun },
    moon: { value: light.moon },
    night: { value: 0 },
    gold: { value: 0 },
    lamps: { value: 0 },
    clock: { value: 0 },
    winter: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 ray;
      varying vec2 angles;
      void main(){
        ray=position;
        angles=uv;
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      varying vec2 angles;
      uniform sampler2D terrain, weather;
      uniform vec3 sun,moon,zenith,blue,horizon,cloudShadow,cloudTop;
      uniform float clock,night,gold,lamps,winter;
      void main(){
        vec3 v=normalize(ray);
        float h=v.y;
        float air=smoothstep(.0,.43,h);
        vec3 sky=mix(horizon,blue,air);
        sky=mix(sky,zenith,smoothstep(.136,.898,h));
        float r=length(v-sun);
        float up=smoothstep(-.067,.031,sun.y);
        float area=up*exp(-3.5*r*r);
        float edge=up*exp(-29.*r*r);
        float glare=up*exp(-160.*r*r);
        vec3 light=mix(vec3(1.,.88,.64),vec3(1.,.41,.104),gold);
        sky+=light*(.36*area+.335*edge+.355*glare);
        float disc=1.-smoothstep(.033+gold*.008,.035+gold*.008,r);
        sky=mix(sky,vec3(1.4,1.28,.993),disc*up);
        float q=length(v-moon);
        if(night>0.){
          float star=texture2D(weather,vec2(angles.x,2.*angles.y-1.)).b;
          float twinkle=.86+.14*sin(13.*angles.x+101.*h+.775*clock);
          sky+=vec3(.78,.89,1.)*(star*twinkle*smoothstep(.103,.27,h)*(1.-smoothstep(.92,.99,h))
            +.17*exp(-25.*q*q)+.16*exp(-397.*q*q))*night;
          float moonlight=(1.-smoothstep(.034,.036,q))*night;
          float shade=smoothstep(.022,.043,length(v-moon+vec3(.024,.008,.011)));
          sky=mix(sky,mix(vec3(.663,.751,.883),vec3(.98,.983,.82),shade),moonlight);
        }

        vec2 uvCloud=vec2(angles.x+.000724*clock,2.*angles.y-1.);
        vec2 bank=texture2D(weather,uvCloud).rg;
        float cover=bank.r*smoothstep(.011,.106,h);
        float bright=bank.g/max(.025,bank.r);
        vec3 vapour=mix(cloudShadow,cloudTop,bright);
        vapour+=light*area*(.288+.28*bright);
        vapour+=night*vec3(.374,.48,.6)*exp(-11.*q*q)*bright;
        sky=mix(sky,vapour,cover*(1.-.27*night));

        // Three mountain ranges, the town, the port and bridge share a
        // depth mask. Cool distant faces and light up the piers at sunset.
        vec3 marks=texture2D(terrain,vec2(angles.x,h/.332)).rgb;
        float depth=marks.r;
        float slope=marks.g;
        vec3 hills=mix(vec3(.088,.217,.277),vec3(.021,.039,.098),night);
        hills=mix(hills,vec3(.248,.128,.174),.714*gold);
        vec3 rocks=mix(sky,hills,clamp(depth+.237,0.,.935));
        rocks*=.798+.392*slope;
        float frost=winter*smoothstep(.071,.148,h)*(.63+.277*slope)*(1.-smoothstep(.353,.41,depth));
        rocks=mix(rocks,cloudTop,frost);
        rocks+=light*(.216*edge+.066*area);
        rocks+=marks.b*vec3(1.,.512,.167)*(.081+.811*lamps);
        sky=mix(sky,rocks,smoothstep(.012,.142,depth));
        vec3 sea=mix(vec3(.099,.326,.406),vec3(.012,.042,.083),night);
        sea=mix(sea,vec3(.356,.202,.199),gold*.712);
        sky=mix(sky,sea,1.-smoothstep(-.021,-.009,h));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(154, 80, 36), material)
  mesh.frustumCulled = false
  mesh.renderOrder = 900
  scene.add(mesh)
  return (camera: T.Camera, season: number, t: number) => {
    mesh.position.copy(camera.position)
    uniforms.night.value = light.night
    uniforms.gold.value = light.gold
    uniforms.lamps.value = light.lamps
    uniforms.winter.value = season === 2 ? 1 : 0
    uniforms.clock.value = t * 0.001
  }
}
