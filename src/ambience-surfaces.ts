import * as T from 'three'
import type { Daylight } from './sky'
import { windowAtlas } from './ambience-windows'

export const asphalt = 0x535962
const panes = new Set([
  0x344e60, 0x385a69, 0x1b3745, 0x518293, 0x75a0a4, 0x365f73, 0x6798a5, 0x384e63, 0x426577, 0x326070,
])
const leaves = new Set([0x315e4f, 0x4b8869, 0x81a459, 0x994c3b, 0xe59743, 0x39724c, 0xa6be58])
export const pennants = [0xe25746, 0xffc352, 0x2bb8a7, 0xf3efd9, 0x327595]
// Decorative bulbs light themselves without consuming a lamp pool on the road.
export const festoon = 0xffda87
const cloth = new Set(pennants)
const bulb = 0xfff2c9,
  lit = 0xe2af71
const enum Finish {
  Plain,
  Glass,
  Lighted,
  Cladding,
  Asphalt,
  Lantern,
  Leaves,
  Banner,
}

// Four bytes per instance. Identify the surface while assembling the
// block, so the common shader doesn't have to compare dozens of colours.
export function finishes(id: number, parts: { pose: T.Matrix4; tint: number }[]) {
  const data = new Uint8Array(parts.length * 4)
  for (let i = 0; i < parts.length; i++) {
    const { tint, pose } = parts[i],
      m = pose.elements
    const hash = Math.abs(Math.round(m[12] * 43.12 + m[13] * 167.9 + m[14] * 213.23))
    let kind = Finish.Plain
    let bays = 1
    if (tint === bulb || tint === festoon) kind = Finish.Lantern
    else if (id === 2 && leaves.has(tint)) kind = Finish.Leaves
    else if (id === 0) {
      const h = Math.abs(m[5])
      if (tint === asphalt) kind = Finish.Asphalt
      else if (cloth.has(tint)) kind = Finish.Banner
      else if (h > 0.61) {
        const w = Math.hypot(m[0], m[2]),
          d = Math.hypot(m[8], m[10])
        if (Math.max(w, d) > 0.51 && Math.min(w, d) < 0.48 && (tint === lit || panes.has(tint))) {
          kind = tint === lit ? Finish.Lighted : Finish.Glass
          bays = Math.max(1, Math.round(Math.max(w, d) / (1.18 * h)))
        } else if (h > 2.85 && Math.max(w, d) > 4.7) kind = Finish.Cladding
      }
    }
    data[i * 4] = kind
    data[i * 4 + 1] = hash % 8
    data[i * 4 + 2] = hash % 251
    data[i * 4 + 3] = bays
  }
  return new T.InstancedBufferAttribute(data, 4)
}

// A small tile supplies grit and the broad, irregular water masks. Keeps
// noise generation off the GPU and works on the streamed and coastal roads.
function gritTile() {
  const n = 128,
    texels = new Uint8Array(n * n * 4)
  let seed = 167
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const fields = [4, 8, 16].map((size) => {
    const grid = Array.from({ length: size * size }, random)
    return (x: number, y: number) => {
      const u = (x * size) / n,
        v = (y * size) / n,
        i = Math.floor(u),
        j = Math.floor(v)
      const at = (x: number, y: number) => grid[(x % size) + (y % size) * size]
      const row = (y: number) => T.MathUtils.lerp(at(i, y), at(i + 1, y), T.MathUtils.smoothstep(u - i, 0, 1))
      return T.MathUtils.lerp(row(j), row(j + 1), T.MathUtils.smoothstep(v - j, 0, 1))
    }
  })
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const start = (x + n * y) * 4
      texels[start] = random() * 255
      texels[start + 1] = fields[0](x, y) * 134 + fields[1](x, y) * 86 + fields[2](x, y) * 35
      texels[start + 2] = fields[2](x, y) * 201 + random() * 54
      texels[start + 3] = 255
    }
  const texture = new T.DataTexture(texels, n, n)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.needsUpdate = true
  return texture
}
const roadLight = { value: new T.Vector4() }
const clock = { value: 0 }
const sun = { value: new T.Vector3() }
const lamps = [0xffe8a1, 0x3be3ff, 0xff36a5, 0xffecd1, 0xffdf96].map((c) => new T.Color(c))

// Only the bulbs and luminous strips need emission. The mask takes one
// byte per vertex on the existing indexed stop batch and no extra draw.
export function fixtureLights(group: T.Group) {
  const mesh = group.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  const colors = mesh.geometry.getAttribute('color')
  const mask = new Uint8Array(colors.count)
  for (let i = 0; i < colors.count; i++) {
    const r = colors.getX(i),
      g = colors.getY(i),
      b = colors.getZ(i)
    if (r < 0.99 && b < 0.99) continue
    for (const c of lamps)
      if (Math.abs(r - c.r) + Math.abs(g - c.g) + Math.abs(b - c.b) < 0.0001) {
        mask[i] = 255
        break
      }
  }
  mesh.geometry.setAttribute('bulb', new T.Uint8BufferAttribute(mask, 1, true))
  mesh.material.customProgramCacheKey = () => 'local-fixtures'
  mesh.material.onBeforeCompile = (s) => {
    s.uniforms.quayLight = roadLight
    s.vertexShader =
      'attribute float bulb; varying float lamp;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlamp=bulb;')
    s.fragmentShader =
      'varying float lamp; uniform vec4 quayLight;\n' +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lamp*(.367+.928*quayLight.x)*diffuseColor.rgb;',
      )
  }
}
let grit: T.DataTexture | undefined
let rooms: T.CanvasTexture | undefined
export function surfaceLight(day: Daylight, ms: number) {
  roadLight.value.set(day.lamps, day.wetness, day.rain, day.gold)
  clock.value = ms * 0.001
  sun.value.copy(day.sun)
}

const roads = `
  vec2 street=quayPosition.xz;
  vec4 grit=texture2D(quayGrit,street*.219);
  vec4 damp=texture2D(quayGrit,street*vec2(.072,.174));
  float pool=smoothstep(.509,.648,damp.g+.093*(grit.b-.5));
  float sheen=quayLight.y*(.22+.78*pool);
  diffuseColor.rgb*=(.679+.296*grit.r+.191*damp.g+.094*grit.b)*(1.-.47*sheen);
  roughnessFactor=.912-.679*sheen;
  if(sheen>.0){
    vec3 eye=normalize(cameraPosition-quayPosition);
    vec3 wetRay=reflect(-eye,vec3(0.,1.,0.));
    float ripples=grit.b-.5;
    wetRay.xz+=ripples*.057;
    float side=1.-smoothstep(.04,.68,eye.y);
    float sky=side*side*(1.-.76*quayLight.x);
    float glint=max(0.,1.-length(quaySun-wetRay)*2.27);
    float streetLamp=1.-smoothstep(.017,.134,abs(fract((street.x+eye.x*12.+ripples)*.059)-.5));
    vec3 sunHue=mix(vec3(.83,.92,1.),vec3(1.,.449,.158),quayLight.w);
    totalEmissiveRadiance+=sheen*(sky*vec3(.082,.158,.234)
      +sunHue*(glint*glint*(1.-quayLight.z)*.56+streetLamp*quayLight.x*.15));
  }`

const windows = `
  // Recess the back wall slightly. Its parallax changes independently of
  // the moving sky highlight on the pane and of the fixed wooden frame.
  float bay=quayPane.x*quayInfo.w;
  vec2 pane=vec2(fract(bay),quayPane.y);
  vec2 inside=clamp(pane*.798+.101-quayPane.zw*.116,vec2(.024),vec2(.976));
  float roomIndex=mod(quayInfo.y+floor(bay)*3.,8.);
  vec2 tile=vec2(mod(roomIndex,4.),floor(roomIndex*.25));
  vec3 room=texture2D(quayRooms,(tile+inside)*vec2(.25,.5)).rgb;
  vec2 frame=min(pane,1.-pane);
  float depth=smoothstep(.008,.089,min(frame.x,frame.y));
  float glow=quayInfo.x==2.?1.:smoothstep(.63,.99,fract(quayInfo.z/251.+floor(bay)*.317));
  float glare=1.-smoothstep(.021,.214,abs(pane.x+.54*pane.y+.4*quayPane.z-.87));
  float night=quayLight.x;
  vec3 reflection=vec3(.109,.233,.312)*(.28+glare*.66+.64*pane.y);
  float warmth=.219+.781*night;
  diffuseColor.rgb*=.471+.22*depth;
  diffuseColor.rgb+=depth*(room*mix(vec3(.069,.138,.207),vec3(.245,.21,.158),glow)+reflection*.288);
  totalEmissiveRadiance+=depth*(room*(.019+glow*warmth*.91)+reflection*(.22-.153*night));
  roughnessFactor=.348;
`

const siding = `
  vec2 wall=quayPane.xy;
  float fade=1.-smoothstep(30.,91.,length(cameraPosition-quayPosition));
  vec2 row=wall*vec2(1.89,5.6);
  row.x+=.5*mod(floor(row.y),2.);
  vec2 joint=abs(fract(row)-.5);
  float brick=step(3.5,quayInfo.y);
  float mortar=smoothstep(.404,.497,joint.y)+brick*smoothstep(.454,.5,joint.x);
  float shade=quayPane.z;
  float tint=fract(floor(row.y)*.329+brick*floor(row.x)*.173)-.5;
  diffuseColor.rgb*=mix(1.,.939-.153*mortar+.097*tint,fade)*(.727+.273*shade);
`

// Both kinds of road use this shading. The streamed blocks also supply
// per-instance glass, siding, lantern and vegetation treatments.
export function streetFinish(paint: T.MeshStandardMaterial, district: boolean) {
  paint.customProgramCacheKey = () => (district ? 'quay-block' : 'quay-road')
  paint.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      quayLight: roadLight,
      quayTime: clock,
      quaySun: sun,
      quayGrit: { value: (grit ??= gritTile()) },
    })
    if (district) shader.uniforms.quayRooms = { value: (rooms ??= windowAtlas()) }
    const shared =
      'varying vec3 quayPosition;\n' +
      (district ? 'flat varying vec4 quayInfo; varying vec4 quayPane;\n' : '')
    const vertex = district
      ? `
      quayInfo=surface;
      vec3 site=instanceMatrix[3].xyz;
      if(surface.x==6. && quayTime>0.) {
        transformed.x+=.049*(.61+position.y)*sin(quayTime*1.63+.58*site.x+site.z);
      }
      if(surface.x==7.) {
        transformed.x*=.55+.9*position.y;
        transformed.z+=1.65*(.5-position.y)*sin(quayTime*2.3+.384*site.z+.37*site.x+.7*position.x);
      }
      vec4 streetPoint=instanceMatrix*vec4(transformed,1.);
      quayPosition=(modelMatrix*streetPoint).xyz;
      quayPane=vec4(uv,0.,0.);
      if(surface.x==1.||surface.x==2.){
        vec3 toward=normalize(cameraPosition-site);
        vec3 right=normalize(cross(vec3(0.,1.,0.),mat3(instanceMatrix)*normal)+vec3(.000001));
        quayPane.zw=vec2(dot(right,toward),toward.y);
        if(abs(normal.y)>.5)quayInfo.x=0.;
      }
      if(surface.x==3.){
        quayPane.xy=vec2(abs(normal.z)>.5?quayPosition.x:quayPosition.z,quayPosition.y);
        quayPane.z=smoothstep(-.49,-.13,position.y);
        if(abs(normal.y)>.5)quayInfo.x=0.;
      }
    `
      : 'quayPosition=(modelMatrix*vec4(transformed,1.)).xyz;'
    shader.vertexShader =
      shared +
      (district ? 'attribute vec4 surface; uniform float quayTime;\n' : '') +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex)
    const fragment = district
      ? `
      if(quayInfo.x==1. || quayInfo.x==2.){ ${windows} }
      else if(quayInfo.x==3.){ ${siding} }
      else if(quayInfo.x==4.){ ${roads} }
      else if(quayInfo.x==5.)totalEmissiveRadiance+=quayLight.x*vec3(1.,.73,.38);
    `
      : roads
    shader.fragmentShader =
      shared +
      'uniform vec4 quayLight; uniform vec3 quaySun; uniform sampler2D quayGrit;\n' +
      (district ? 'uniform sampler2D quayRooms;\n' : '') +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n{' + fragment + '\n}',
      )
  }
}
