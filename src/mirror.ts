import { slope } from '../shared/blocks'
import * as T from 'three'
import { coast, onGrid } from '../shared/blocks'
import { roadZ } from '../shared/road'

const free = (x: number, z: number) =>
  onGrid(x, z, 2.16) ||
  (x < 8.7 && x > -9.8 && z >= -42 && z < 17) ||
  (x > -9.6 && x < coast[9] + 23 && Math.abs(z - roadZ(x)) < 8.35)

// Keep the rear lens inside a narrow alley, even with the boot flush against a wall.
export function boom(x: number, z: number, heading: number, length: number) {
  const s = Math.sin(heading),
    c = Math.cos(heading)
  for (let d = 1; d <= length; d += 0.34) {
    if (!free(x - s * d, z + c * d)) return Math.max(0.35, d - 0.39)
  }
  return length
}

export type RearLens = {
  id: string
  x: number
  y: number
  z: number
  yaw: number
  behind: number
  street: boolean
}

// Position the extra glass away from both hands and the central sight line.
export function mirrorLayout(w: number, h: number, chase: boolean) {
  const slim = w < 680 && w < h,
    flat = h < 480
  const width = Math.round(slim ? Math.min(w * 0.414, 211) : Math.min(flat ? 151 : 328, w * 0.242))
  const height = Math.round(width / 3.27)
  const x = slim ? 10 + width * 0.5 : chase && !flat ? w * 0.753 : w * 0.5
  const y = slim ? Math.min(h * 0.665, h - 227) : flat ? h * 0.737 : chase ? h * 0.699 : height * 0.5 + 77
  return { width, height, x, y }
}

export class Mirror {
  private camera = new T.PerspectiveCamera(39, 3.27, 0.07, 94)
  private last = -1000
  private id = ''
  private target = new T.WebGLRenderTarget(416, 128, { depthBuffer: true, generateMipmaps: false })
  private screen = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: { feed: { value: this.target.texture } },
      vertexShader: `varying vec2 lens;
      void main(){ lens=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 lens;
      uniform sampler2D feed;
      void main(){
        vec2 p=abs(lens-.5)*vec2(3.27,1.)-vec2(1.481,.346);
        float e=length(max(p,0.))+min(max(p.x,p.y),0.)-.154;
        if(e>0.)discard;
        vec3 rgb=texture2D(feed,vec2(1.-lens.x,lens.y)).rgb;
        rgb=mix(rgb,vec3(.58,.73,.81),.042+.034*lens.y);
        rgb=mix(rgb,vec3(.008,.018,.034),smoothstep(-.069,-.05,e));
        rgb=mix(rgb,vec3(.17,.29,.35),smoothstep(-.021,-.003,e));
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    }),
  )
  constructor() {
    this.screen.renderOrder = 9999
    this.screen.frustumCulled = false
    this.screen.name = 'Cabin mirror'
  }
  draw(
    gl: T.WebGLRenderer,
    scene: T.Scene,
    cam: T.PerspectiveCamera,
    source: RearLens | undefined,
    ts: number,
    low: boolean,
    chase: boolean,
  ) {
    const pane = this.screen
    pane.visible = false
    if (!source) {
      this.id = ''
      return
    }
    if (!pane.parent) cam.add(pane)
    const { x, y, z, yaw, behind, street, id } = source
    if (id !== this.id || ts - this.last >= (low ? 90 : 50) || ts < this.last) {
      const length = street ? boom(x, z, yaw, behind) : behind
      this.camera.position.set(
        x - Math.sin(yaw) * length,
        y + (street ? Math.tan(slope(z)) * Math.cos(yaw) * length : 0),
        z + Math.cos(yaw) * length,
      )
      this.camera.rotation.set(-0.118 + (street ? slope(z) * Math.cos(yaw) : 0), Math.PI - yaw, 0, 'YXZ')
      // Reuse shadows. Hide the foreground camera rig to avoid feedback
      // from the mirror and prevent first-person equipment entering the feed.
      const before = gl.getRenderTarget(),
        shadows = gl.shadowMap.autoUpdate,
        visible = cam.visible
      try {
        cam.visible = false
        gl.shadowMap.autoUpdate = false
        gl.setRenderTarget(this.target)
        gl.render(scene, this.camera)
        this.last = ts
        this.id = id
      } finally {
        gl.setRenderTarget(before)
        gl.shadowMap.autoUpdate = shadows
        cam.visible = visible
      }
    }
    const w = innerWidth,
      h = innerHeight,
      l = mirrorLayout(w, h, chase)
    const distance = cam.near + 0.034,
      pixel = (2 * distance * Math.tan((cam.fov * Math.PI) / 360)) / h
    pane.position.set((l.x - w * 0.5) * pixel, (h * 0.5 - l.y) * pixel, -distance)
    pane.scale.set(l.width * pixel, l.height * pixel, 1)
    pane.visible = true
  }
}
