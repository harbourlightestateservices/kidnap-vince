import * as T from 'three'
import type { Daylight } from './sky'

// Drifting blossoms, maple leaves and snow share one batch. Seed positions
// are fixed in world space, wrapped beyond the fade distance as the van moves.
export function weather(scene: T.Scene, light: Daylight) {
  const total = 853
  const geometry = new T.InstancedBufferGeometry()
  const plane = new T.PlaneGeometry(2, 2)
  geometry.setAttribute('position', plane.attributes.position)
  geometry.setIndex(plane.index)
  const seeds = new Float32Array(total * 4)
  let seed = 89021
  for (let i = 0; i < seeds.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    seeds[i] = seed / 4294967296
  }
  geometry.setAttribute('wind', new T.InstancedBufferAttribute(seeds, 4))
  const uniforms = { state: { value: 0 }, clock: { value: 0 }, evening: { value: 0 }, rain: { value: 0 }, gust: { value: 0 } }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float state,clock,evening,rain,gust;
      attribute vec4 wind;
      varying vec2 p;
      varying vec4 tint;
      void main(){
        bool snow=state==2.;
        bool leaf=state==1.;
        bool drop=wind.w<rain*.975;
        float t=clock;
        float u=wind.w;
        vec2 extent=vec2(36.);
        float fall=drop?8.9:snow?1.46:.847;
        vec2 drift=vec2(t*(snow?.71:1.12),.41*t);
        drift.x+=.53*sin(t*1.38+u*19.74);
        drift.y+=.659*cos(t*1.11+u*13.87);
        drift+=gust*vec2(2.55,.68)*sin(t*1.8+wind.z*2.7);
        vec2 delta=mod(wind.xy*extent+drift-cameraPosition.xz,extent)-extent*.5;
        float h=mod(wind.z*13.-t*fall*(1.+.39*u),13.);
        vec3 centre=vec3(cameraPosition.x+delta.x,h,cameraPosition.z+delta.y);
        vec4 eye=viewMatrix*vec4(centre,1.);
        float radius=(snow?.026:leaf?.098:.054)*(.872+.654*u);
        float d=length(eye.xyz);
        float fade=smoothstep(2.1,4.37,d)*(1.-smoothstep(11.5,17.6,d));
        fade*=smoothstep(.071,.836,h)*(1.-smoothstep(10.,13.,h));
        float flap=t*(1.256+u*2.53)+u*87.161;
        float a=sin(flap),b=cos(flap);
        p=position.xy;
        vec2 size=p;
        if(!snow)size.x*=.21+.723*abs(cos(2.*flap));
        if(drop){
          // Slant in world space so the wind stays consistent as the
          // camera turns. Keep a small minimum width on distant streaks.
          vec3 streak=mat3(viewMatrix)*vec3(-.054,.24,-.017);
          eye.xy+=streak.xy*p.y + vec2(p.x*(.009+.00066*d),0.);
        }else eye.xy+=mat2(a,b,-b,a)*size*radius;
        vec3 leaves=mix(vec3(.896,.088,.012),vec3(1.,.586,.048),u);
        vec3 petals=mix(vec3(1.,.359,.471),vec3(1.,.877,.851),u);
        tint=vec4(snow?vec3(.803,.913,1.):leaf?leaves:petals,fade*(snow?.731:.952));
        if(drop)tint=vec4(.714,.89,1.,fade*(.256+.36*u));
        tint.rgb*=1.-.39*evening;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec2 p;
      varying vec4 tint;
      uniform float state;
      void main(){
        float shape=dot(p,p);
        vec3 rgb=tint.rgb;
        if(state==1.){
          vec2 q=vec2(abs(p.x),p.y);
          float notch=1.-smoothstep(.1,.39,abs(q.x-.37));
          shape+=notch*.443+max(0.,q.y)*q.x*.24;
          if(q.x<.035&&q.y<.847)shape=.4;
          rgb*=.773+.227*smoothstep(-.052,.023,p.x);
        }
        gl_FragColor=vec4(rgb,tint.a*(1.-smoothstep(.462,1.,shape)));
        #include <colorspace_fragment>
      }`,
  })
  const batch = new T.Mesh(geometry, material)
  batch.frustumCulled = false
  scene.add(batch)
  return (season: number, t: number, low: boolean, outside: boolean) => {
    batch.visible = outside && season > 0 && t > 0
    if (!batch.visible) return
    uniforms.state.value = season
    uniforms.clock.value = t * 0.001
    uniforms.evening.value = light.night
    uniforms.rain.value = season === 3 ? light.rain : 0
    uniforms.gust.value = light.front
    const dry = low ? 68 : 179
    const storm = low ? 390 : total
    const density = season === 2 ? 0.47 + 0.53 * light.front : season === 1 ? 0.32 * light.front : uniforms.rain.value
    geometry.instanceCount = Math.floor(dry + (storm - dry) * density)
  }
}
