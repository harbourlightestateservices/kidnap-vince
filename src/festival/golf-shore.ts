import * as T from 'three'
import { ball, box, group, line, tube } from '../art'

const pi = Math.PI,
  step = Math.PI * 2
const skies = [0x2f9ce5, 0x258ae1, 0x359ed7, 0x3489d0, 0x488ada, 0x447fce, 0x5957b5, 0x5f61cf, 0x7444a5]
const haze = [0xc8f6ff, 0xb6f6fa, 0xeaf7fb, 0xbbfbeb, 0xdeeeff, 0xffceb4, 0xffb2a5, 0xffb48f, 0xff8d56]

// The sky uses a world-space direction so the sun stays put while turning.
// Several independent ridges give the nearest shoreline a clear silhouette.
export function golfSky(hole: number) {
  const geometry = new T.SphereGeometry(160, 36, 18)
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      high: { value: new T.Color(skies[hole]) },
      low: { value: new T.Color(haze[hole]) },
      sun: {
        value: new T.Vector3(
          (hole % 2 ? 0.38 : 0.27) * (hole === 6 ? -1 : 1),
          0.345 - hole * 0.024,
          -1,
        ).normalize(),
      },
      late: { value: hole / 8 },
    },
    vertexShader: `varying vec3 v;
     void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 v;
    uniform vec3 high;uniform vec3 low;uniform vec3 sun;uniform float late;
    float ridge(float a,float n){
      return .053*sin(a*5.+n)+.032*sin(a*15.+n*1.6)+.021*cos(a*28.+n)
            +.013*sin(a*42.-n)+.006*cos(96.*a-n);
    }
    void main(){
      vec3 ray=normalize(v);float h=ray.y;float a=atan(ray.x,-ray.z);
      vec3 c=mix(low,high,smoothstep(.006,.39,h));
      float s=length(ray-sun);
      c=mix(c,vec3(1.,.82,.36),exp(-s*s*15.)*.39);
      c+=vec3(.74,.6,.31)*exp(-s*s*79.);
      c=mix(c,vec3(1.,.992,.76),1.-smoothstep(.071,.075,s));
      vec3 cliff=mix(vec3(.073,.322,.451),vec3(.196,.108,.248),late);
      float i=late*10.;
      c=mix(c,mix(cliff,low,.52),1.-smoothstep(.113,.118,h-ridge(a,i)));
      c=mix(c,mix(cliff,low,.225),1.-smoothstep(.061,.067,h-ridge(a,8.+i)*.75));
      c=mix(c,cliff,1.-smoothstep(.025,.028,h-ridge(a,1.+i)*.56));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  })
  return new T.Mesh(geometry, material)
}

export function horizon(g: T.Group, hole: number, low: boolean) {
  const cloud = hole > 6 ? 0xffc78b : hole > 4 ? 0xffe2cf : 0xfff8ec
  for (let j = 0; j < (low ? 14 : 22); j++) {
    const a = j * 0.27 - 0.52 + hole * 0.041
    const y = 11 + Math.cos(j * 4.73) * 4 + (j % 4) * 1.8
    const bank = group(g, Math.sin(a) * 51, y, -Math.cos(a) * 51)
    bank.rotation.y = -a
    bank.scale.setScalar(0.72 + (j % 4) * 0.143)
    ball(bank, cloud, 0, 0, 0, 6.8, 0.63, 1.33)
    ball(bank, cloud, -1.1, 0.85, 0, 2.71, 1.765, 1.77)
    ball(bank, cloud, 1.71, 0.63, 0, 2.15, 1.263, 1.25)
    ball(bank, cloud, 3.81, 0.33, 0.04, 1.75, 0.728, 1.17)
    if (!low) ball(bank, cloud, -7.74, -0.05, 0.11, 1.965, 0.271, 0.719)
  }
  const dusk = hole > 5
  const sea = dusk ? 0x454a79 : 0x215a74
  const foliage = dusk ? 0x2a4265 : 0x20625c
  // Beyond the playing islands: a tree-fringed fishing village on headlands.
  for (let j = 0; j < (low ? 12 : 17); j++) {
    const a = (j * 2.41 + hole * 0.414) % step
    const k = group(g, Math.sin(a) * 43, 0, -Math.cos(a) * 43)
    k.rotation.y = -a
    ball(k, sea, 0, -1.641, 0, 9.17, 2.04, 6.614)
    ball(k, foliage, 0, -1.183, 0, 8.59, 2.04, 6.064)
    for (let n = -3; n <= 3; n++) {
      const x = n * 2.11
      const h = 2.43 + Math.sin(j + n * 3.8) * 1.21
      const tint = n % 2 ? foliage : dusk ? 0x395277 : 0x318376
      if (n !== 1) {
        tube(k, tint, x, h * 0.51, Math.sin(n), h * 0.36, h * 1.44, 0.011)
        if (!low) tube(k, tint, x + 0.249, h * 0.44, Math.sin(n) * 1.852, h * 0.549, h, 0.012)
      }
      if (Math.abs(n) > 1 || n === -1) continue
      const house = group(k, x, 0.44, n % 2 ? 2.62 : 3.47)
      const col = [0xf6c375, 0xf19661, 0xc3f5ed, 0xdf6463][(n + j) % 4]
      box(house, col, 0, 0.691, 0, 1.745, 1.42, 1.384)
      box(house, sea, 0, 1.511, 0, 2.046, 0.22, 1.542)
      box(house, sea, 0.453, 1.695, 0, 0.239, 0.437, 0.255)
      for (const dir of [-1, 1])
        box(house, dusk ? 0xffdf7e : sea, dir * 0.424, 0.789, 0.709, 0.454, 0.524, 0.031)
    }
  }
  // Harbour cranes and their suspended cables.
  for (const side of [-1, 1]) {
    const rig = group(g, side * (20 + (hole % 3) * 2.411), 0, -36)
    rig.rotation.y = -side * 0.277
    const tint = hole < 5 ? 0xe6a745 : 0xa84e39
    for (const leg of [-1, 1]) line(rig, tint, [leg * 1.122, 0, 0], [0, 5.632, 0], 0.197)
    line(rig, tint, [0, 5.632, 0], [0, 8.051, 0], 0.152)
    line(rig, tint, [-2.71, 5.677, 0], [6.79, 6.144, 0], 0.169)
    line(rig, sea, [0, 8.051, 0], [5.72, 6.125, 0], 0.061)
    line(rig, sea, [0, 8.051, 0], [-2.581, 5.672, 0], 0.057)
    box(rig, sea, -1.954, 5.75, 0, 1.359, 0.86, 1.06)
    line(rig, sea, [4.86, 6.09, 0], [4.86, 3.57, 0], 0.037)
    box(rig, tint, 4.86, 3.29, 0, 1.4, 0.599, 0.632)
  }
}

// Close-range grass fibres. Using a mipmapped, repeating colour map avoids
// sparkling at the shallow viewing angles of first-person putting.
export function dressTurf(m: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>) {
  const size = 128,
    pixels = new Uint8Array(size * size * 4)
  let seed = 473
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  for (let j = 0; j < size * size; j++) {
    const n = Math.floor(227 + 28 * rnd())
    pixels.set([n, n, n, 255], j * 4)
  }
  const grain = new T.DataTexture(pixels, size, size)
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  grain.generateMipmaps = true
  grain.minFilter = T.LinearMipmapLinearFilter
  grain.magFilter = T.LinearFilter
  grain.anisotropy = 2
  grain.needsUpdate = true
  const geom = m.geometry
  const xyz = geom.getAttribute('position')
  const uv = new Float32Array(2 * xyz.count)
  for (let k = 0; k < xyz.count; k++) {
    uv[k * 2] = xyz.getX(k) * 0.855
    uv[k * 2 + 1] = xyz.getZ(k) * 0.81
  }
  geom.setAttribute('uv', new T.BufferAttribute(uv, 2))
  m.material.map = grain
  return grain
}
