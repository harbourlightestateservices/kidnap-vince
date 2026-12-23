import { photograph } from './reel'
import { bridalPortrait } from './ceremony'
import { photoX,photoLineup,photoAt } from '../shared/ceremony'
import { SceneReveal } from './scene-reveal'
import { asset } from './assets'
import { crewProgress } from './screen-recovery'
import { crewLoads } from './crew-load'
import * as venues from './venues'
import {renderRoom} from './interior'
import { inFestival, renderFestival } from './festival'
import { invalidateStylist, renderStylist } from './stylist'
import { FrameBudget, renderScale, graphicsDefaults } from './stage-performance'
import { controlRing } from '../shared/struggle'
import { StreetPerson } from './street-people'
import { Winners } from './winners'
import { isEvent } from '../shared/city'
import { crewPhoto } from './crew-photo'
import { Simulator } from './world'
import type { Controls } from './drive'
import * as T from 'three'
import {LastCall} from './paint-scene'
import { Actor, ornament } from './actors'
import { wear, morningSubject, targetOf, names, active, type RoomState, eventName } from '../shared/data'
import {
  group,
  box,
  ball,
  tube,
  shade,
  ring,
  harbor,
  bedroom,
  wedding,
  ink,
  snow,
  teal,
  rust,
  gold,
} from './art'
export const photos: Record<string, string> = {}
export const portraits: Record<string, string> = {}
export const missing: string[] = []
export class Stage {
  paintInput?:import('./paint-screen').PaintScreen
  private lastCall?:LastCall
  controls?: Controls
  first?: Simulator
  private winners?: Winners
  private awardsQueued = false
  private approachingEvent() {
    const w = this.s?.world
    return this.s?.phase === 'WORLD' && w && !w.raid && isEvent(w.stop) &&
      (w.step === 'park' || w.step === 'grid' || (w.step === 'activity' && !w.goal))
  }
  private prepareAwards() {
    if (this.winners || this.awardsQueued || !this.approachingEvent() ||
      !this.gl.extensions.has('KHR_parallel_shader_compile')) return
    this.awardsQueued = true
    const preload = () => {
      this.awardsQueued = false
      if (!this.available || document.hidden || this.winners || !this.approachingEvent()) return
      this.winners = new Winners()
      this.winners.prepare(this).catch(error => console.warn('Podium warm-up', error))
    }
    if (typeof requestIdleCallback === 'function') requestIdleCallback(preload, {timeout: 750})
    else window.setTimeout(preload, 90)
  }
  private ceremony?: ReturnType<typeof bridalPortrait>
  private queued = false
  private prepareCity() {
    if (this.queued || this.first || !this.gl.extensions.has('KHR_parallel_shader_compile')) return
    this.queued = true
    const warm = () => {
      this.queued = false
      if (this.first || this.s?.phase !== 'LOBBY' || this.contextLost || document.hidden) return
      this.first = new Simulator(this)
      // A driver may start immediately. Drawing never waits on this promise.
      this.first.prepare(this.s.season).catch((error) => console.warn('City warm-up', error))
    }
    if (typeof requestIdleCallback === 'function') requestIdleCallback(warm, {timeout: 850})
    else window.setTimeout(warm, 90)
  }
  scene = new T.Scene()
  daylight?: T.CanvasTexture
  cam = new T.PerspectiveCamera(32, 1, 0.035, 78)
  gl: T.WebGLRenderer
  sun = new T.DirectionalLight(0xfff0ce, 2.35)
  sky = new T.HemisphereLight(0xfffaff, 0xc5c8ed, 1.75)
  rim = new T.DirectionalLight(0xb0edff, 2.35)
  actors = names.map((n) => new Actor(this.scene, n))
  set = new T.Group()
  fx = new T.Group()
  at = 0
  ready = false
  key = ''
  s: RoomState | null = null
  me = ''
  panel = 'menu'
  focus = 'Vince'
  private greeted = ''
  private greetingAt = 0
  time = () => 0
  setTown = group(this.scene)
  townKey = ''
  props = group(this.scene)
  phone = group(this.scene)
  highlights = true
  software = false
  painted = ''
  low = false
  reduced = false
  private budget = new FrameBudget()
  private reveal = new SceneReveal()
  private logicalSize = new T.Vector2()
  private resizePending = true
  private drawing = false
  private contextLost = false
  private device = graphicsDefaults()
  get available() {
    return this.ready && !this.contextLost
  }
  private pending: number | null = null
  get economy() {
    return this.low || this.software || this.budget.economy
  }
  dt = 0
  target = new T.Vector3()
  loading = true
  constructor(
    public canvas: HTMLCanvasElement,
    public refresh: () => void,
    private availability: (ready: boolean) => void = () => {},
  ) {
    this.gl = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: this.device.msaa,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    })
    // Ask while the GPU queue is empty. The first anisotropic road sign
    // would otherwise wait for every preceding draw in the first city frame.
    this.gl.capabilities.getMaxAnisotropy()
    const ctx = this.gl.getContext(),
      ext = ctx.getExtension('WEBGL_debug_renderer_info')
    this.software =
      !!ext && /SwiftShader|llvmpipe|software/i.test(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL))
    this.scene.add(this.sun, this.sky, this.rim, this.set, this.fx)
    this.sun.position.set(-3, 5, 4)
    this.rim.position.set(1, 3, -4)
    this.gl.outputColorSpace = T.SRGBColorSpace
    addEventListener('resize', () => this.resize())
    this.frame = this.frame.bind(this)
    document.addEventListener('visibilitychange', () => this.resume())
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault()
      this.contextLost = true
      this.resume()
      this.availability(false)
    })
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false
      this.gl.capabilities.getMaxAnisotropy()
      this.resume()
      this.availability(this.available)
    })
    addEventListener('pageshow', (e) => { if (e.persisted) this.resume() })
    this.load()
  }
  private resume() {
    if (this.pending !== null) cancelAnimationFrame(this.pending)
    this.pending = null
    this.budget.pause()
    this.reveal.reset()
    if (!this.ready || document.hidden || this.contextLost) return
    this.resize()
    this.pending = requestAnimationFrame(this.frame)
  }
  resize() {
    this.painted = ''
    invalidateStylist()
    this.resizePending = true
    // Leaving an event restores the full viewport in the current draw.
    if (this.drawing) this.fitCanvas()
  }
  private fitCanvas() {
    const w = Math.max(1, innerWidth),
      h = Math.max(1, innerHeight)
    const ratio = renderScale(w, h, devicePixelRatio, this.low, this.software, this.budget.scale)
    const size = this.gl.getSize(this.logicalSize)
    // EventCanvas owns the logical bounds below its header and the 2D HUD.
    const event = document.body.classList.contains('playing-event')
    const width = event ? size.x : w,
      height = event ? size.y : h
    if (width !== size.x || height !== size.y || ratio !== this.gl.getPixelRatio())
      this.gl.setDrawingBufferSize(width, height, ratio)
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
    this.resizePending = false
  }
  async load() {
    const studio = import.meta.env.DEV && new URLSearchParams(location.search).get('studio') === 'cast'
    const gl = this.gl
    if (!studio) photos.before = asset('/crew/before.webp')
    let warmed = false
    const size = this.software ? 2 : this.device.loads
    await crewLoads(this.actors, size, a => a.load(), async (a) => {
      if (a.missing) missing.push(a.name)
      if (studio) this.studioPortrait(a)
      else {
        portraits[a.name] = asset('/crew/' + a.name + '.webp')
        if (!warmed && !a.missing && !this.contextLost) {
          // Start preparing the backdrop and skinned shader while the rest of
          // the crew downloads. The player can already use the menu.
          warmed = true
          this.sceneFor('MENU', null)
          // A renderer can disappear between scheduling and submitting work.
          void Promise.resolve().then(() => gl.compileAsync(this.scene, this.cam)).catch(() => undefined)
        }
      }
      shade(a.root, 0, 0, 0.385, 0.227, 0.008)
      a.root.visible = false
      const count = Object.keys(portraits).length
      document.body.dataset.models = String(count)
      crewProgress(count)
      // Allow a turn for touch input between character decodes.
      if (count < this.actors.length) await new Promise<void>(resolve => setTimeout(resolve, 0))
    })
    this.ready = true
    this.resume()
    this.availability(this.available)
    this.refresh()
  }
  // Studio is enabled only on the local development server. Phones load the
  // seven default pictures once instead of compiling a second photo pipeline.
  private studioPortrait(a: Actor) {
    const g = new T.Scene()
    g.add(this.sun.clone(), this.sky.clone(), this.rim.clone())
    const cam = new T.PerspectiveCamera(27, 1, 0.01, 15)
    const gl = this.gl
    const cn = document.createElement('canvas')
    cn.width = cn.height = 224
    gl.setDrawingBufferSize(224, 224, 1)
    a.root.visible = true
    g.add(a.root)
    const y = a.height - 0.238
    cam.position.set(0, y + 0.027, 1.34)
    cam.lookAt(0, y, 0)
    a.root.rotation.y = -0.22
    gl.render(g, cam)
    cn.getContext('2d')!.clearRect(0, 0, 224, 224)
    cn.getContext('2d')!.drawImage(this.canvas, 0, 0)
    gl.clear()
    portraits[a.name] = cn.toDataURL('image/webp', 0.88)
    this.scene.add(a.root)
  }
  clear(x: T.Group) {
    x.traverse((a) => {
      if (a instanceof T.Mesh && a.geometry.attributes.color && !(a instanceof T.SkinnedMesh)) {
        a.geometry.dispose()
        a.material.dispose()
      }
    })
    x.clear()
  }
  sceneFor(ph: string, s: RoomState | null) {
    const k = [ph, s?.scene, s?.season, s?.event, s?.ride, s?.group, this.panel === 'wardrobe'].join('/')
    if (this.key === k) return
    this.key = k
    this.clear(this.set)
    this.clear(this.fx)
    this.props.clear()
    this.phone.clear()
    let g = this.set
    const bed = ['BEDROOM', 'MORNING'].includes(ph),
      wed = ph === 'WEDDING' || (ph === 'RECAP' && s?.group)
    const evening = ph === 'HOME'
    this.canvas.style.background = wed
      ? 'linear-gradient(150deg,#8bcdeb,#fff4c3 69%)'
      : bed
        ? '#322639'
        : evening
          ? 'linear-gradient(#da7882,#ffcc82 57%,#8c8ca8)'
          : ph === 'LOBBY'
            ? 'linear-gradient(162deg,#27659c 2%,#84c0de 18%,#f4d6ae 48%,#d97459 68%)'
            : 'linear-gradient(165deg,#47ace0 3%,#a0def6 39%,#ffefd1 76%)'
    if (wed && !this.daylight) {
      const c = document.createElement('canvas')
      c.width = 2
      c.height = 256
      const ctx = c.getContext('2d')!,
        sky = ctx.createLinearGradient(0, 0, 0, 256)
      sky.addColorStop(0, '#84bee2')
      sky.addColorStop(0.51, '#ffefd2')
      sky.addColorStop(1, '#aed8de')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, 2, 256)
      this.daylight = new T.CanvasTexture(c)
      this.daylight.colorSpace = T.SRGBColorSpace
    }
    this.scene.background = wed ? this.daylight! : null
    this.sun.color.setHex(wed ? 0xffe5c5 : bed ? 0xffdcac : evening ? 0xff986b : 0xffe5c7)
    this.sky.color.setHex(wed || bed ? 0xd8eeff : 0xfffaff)
    this.sky.groundColor.setHex(wed ? 0xe1ceb8 : bed ? 0xd5b297 : 0xc5c8ed)
    this.sun.intensity = bed ? (ph === 'MORNING' ? 1.63 : 0.6) : wed ? 2.45 : 2.25
    this.sky.intensity = bed ? (ph === 'MORNING' ? 1.48 : 0.87) : 1.85
    this.rim.intensity = bed ? 0.68 : wed ? 1.92 : 1.51
    this.scene.fog = bed
      ? null
      : new T.FogExp2(evening ? 0xffb085 : wed ? 0xffefd2 : 0xc2e4f4, wed ? 0.011 : 0.031)
    if(ph==='LOBBY'){
      this.scene.fog=new T.FogExp2(0xffdabd,.061)
      this.rim.color.setHex(0xffdb99)
      shade(g,.04,.04,.64,.36)
    }else this.rim.color.setHex(0xb0edff)
    this.setTown.visible = !bed && !wed
    const location =
      ph === 'REVEAL' || ph === 'VOTE' || (ph === 'ENCOUNTER' && s?.lastPhase === 'REVEAL') ? s?.scene : 0
    const town = [location || 0, s?.season || 0].join()
    if (this.setTown.visible && town !== this.townKey) {
      this.clear(this.setTown)
      this.townKey = town
      harbor(this.setTown, location, s?.season)
    }
    this.ceremony=undefined
    if (bed) {
      const room = group(g, 0, -0.222, -11.35)
      room.rotation.y = Math.PI
      bedroom(room)
      for (const d of [-1, 1]) {
        const light = new T.PointLight(0xffbd7d, ph === 'MORNING' ? 4 : 8, 8)
        light.position.set(d * 2.51, 1.78, -8.88)
        room.add(light)
      }
    } else if (wed) {
      wedding(g)
      this.ceremony=bridalPortrait(g)
    }

    if (ph === 'EVENT' || ph === 'INTRO' || ph === 'BONUS') {
      venues.venue(g, this.fx, s?.full && ph !== 'BONUS' ? s.event : 4)
    }
    if (['TRAVEL', 'HOME', 'REVEAL'].includes(ph)) venues.vehicle(this.fx, s?.ride || 0)
    if (ph === 'REVEAL') {
      box(this.phone, ink, 0.096, 1.475, 0.31, 0.108, 0.208, 0.032, 1)
      box(this.phone, gold, 0.105, 1.54, 0.329, 0.044, 0.045, 0.006)
      s?.props.forEach((id, j) =>
        venues.prop(group(this.props, (j - (s.props.length - 1) * 0.5) * 0.638, 1.09, 1.009), id),
      )
    }
    if (ph === 'ENCOUNTER' || ph === 'CAUGHT') {
      for (let j = 0; j < 3; j++) {
        const person = new StreetPerson('officer', j)
        person.root.position.set((j - 1) * 1.05, 0, 0)
        this.fx.add(person.root)
      }
      if (ph === 'ENCOUNTER')
        for (let i = 0; i < 3; i++) {
          const x = (i - 1) * 1.524
          box(g, [teal, rust, 0x665899][i], x, 0.894, -1.394, 1.421, 1.724, 0.148, 1)
          venues.decal(g, ['🌊', '🐟', '☁️'][i], x, 1.256, -1.298, 0.655, 0.631)
        }
    }
    if (ph === 'DRAFT') {
      for (let i = 0; i < 3; i++) {
        box(g, i % 2 ? teal : rust, -1.93 + i * 0.44, 0.31, -1, 0.492, 0.611, 0.424, 1)
        box(g, gold, -1.93 + i * 0.44, 0.313, -0.77, 0.076, 0.614, 0.025)
      }
    }
    if (ph === 'SNACK') {
      tube(this.fx, 0xd98442, 0, 0.56, 0, 0.08, 1.12, 4)
      for (let i = 0; i < 3; i++) ball(this.fx, [snow, 0xe7798e, teal][i], 0, 1.19 + i * 0.33, 0, 0.377)
    }
  }
  frame(ts: number) {
    this.pending = null
    if (document.hidden || this.contextLost || !this.ready) return
    this.pending = requestAnimationFrame(this.frame)
    const s = this.s
    const active = this.controls && s?.world && (s.phase === 'WORLD' || s.phase === 'DRAFT')
    if (active && !this.winners) this.prepareAwards()
    const scene = active ? (inFestival(s) ? s.world!.festival!.kind : 'city') : s?.phase==='PAINTBALL'?'paintball':''
    const scale = this.budget.scale
    // The pointer and controls have their own full-speed clocks. Leave
    // headroom for them when a software or overloaded GPU is drawing the city.
    const dial = (this.software || this.budget.economy) && s?.phase === 'WORLD' &&
      !!this.controls && !!controlRing(s.world, this.controls.me)
    if (!this.budget.due(ts, scene, this.low || this.software || this.reduced, dial)) return
    if (this.resizePending || scale !== this.budget.scale) this.fitCanvas()
    const drawingScale = this.budget.scale
    const start = performance.now()
    this.drawing = true
    try {
      this.draw(ts)
      this.reveal.drawn(this.canvas, s, this.controls?.me ?? -1, ts, this.reduced)
      if (this.highlights && active && !inFestival(s)) photograph(s, this.me, this.time(), ts, this.canvas, this.economy)
    } finally {
      this.drawing = false
      this.budget.record(ts, performance.now() - start)
      if (drawingScale !== this.budget.scale) this.resizePending = true
    }
  }
  private draw(ts: number) {
    const t = this.reduced ? 0 : ts / 1000,
      s = this.s,
      ph = this.panel === 'wardrobe' ? 'WARDROBE' : s?.phase || 'MENU',
      menu = ph === 'MENU',
      small = innerWidth < 710 && innerHeight > innerWidth,
      wide = this.cam.aspect
    if (s?.phase==='PAINTBALL'&&s.paint&&this.paintInput){
      this.first?.exit()
      this.lastCall??=new LastCall()
      this.lastCall.draw(this,this.paintInput,s.paint,ts)
      return
    }
    if(this.lastCall?.showing)this.lastCall.exit(this)
    if (renderFestival(this, ts, portraits)) return
    if (renderRoom(this,ts))return
    if (ph==='WORLD' && s?.world?.step==='places' && s.order.length) {
      this.first?.exit()
      this.winners ??= new Winners()
      this.winners.draw(this)
      return
    }
    if (s?.world && (ph === 'WORLD' || ph === 'DRAFT') && this.controls) {
      this.first ??= new Simulator(this)
      this.first.frame(s, this.controls, ts)
      return
    }
    this.first?.exit()
    if (ph === 'LOBBY') this.prepareCity()
    if (renderStylist(this, t, portraits)) return
    const token = [
      s?.players.map((p) => p.style).join(','),
      ph,
      s?.epoch,
      s?.cue?.id,
      this.me,
      this.focus,
      this.dt,
      s?.turn,
      s?.players.find((p) => p.id === this.me)?.out,
      s?.players.find((p) => p.id === this.me)?.lane,
      ph === 'REVEAL' && Math.floor(this.time() / 2400),
      ph === 'WEDDING' && s && [s.players.map(p=>p.pose??0).join(''),this.time()>=photoAt(s)],
    ].join('/')
    if (this.software || this.reduced) {
      if (this.painted === token) return
      this.painted = token
    }
    this.sceneFor(ph, s)
    const elapsed = s ? (this.time() - s.start) / 1000 : 0
    this.props.visible = ph === 'REVEAL' && elapsed >= 9 && elapsed < 15
    this.phone.visible = ph === 'REVEAL' && elapsed < 7
    this.props.children.forEach((a, j) => {
      a.rotation.z = 0.336 * Math.cos(t * 5 + j)
      a.position.y = 1.117 + 0.12 * Math.sin(t * 4 + j)
    })
    const cam = this.cam,
      fx = this.fx
    fx.position.set(0, 0, 0)
    fx.rotation.set(0, 0, 0)
    if(ph!=='LOBBY')this.greeted=''
    else if(this.greeted!==this.focus) {
      this.greeted=this.focus
      this.greetingAt=ts
    }
    const focus = this.panel === 'wardrobe' ? this.focus : this.focus || this.me || 'Vince'
    let x = 0,
      y = 1.08,
      z = 5.25,
      pan = 0
    const course = s?.full && ph !== 'BONUS' ? s.event : 4
    const lineup = ['Brody', 'Cameron', 'Vince', 'Dominic', 'Brandon', 'Grant']
    const end = ph === 'WEDDING' || (ph === 'RECAP' && s?.group)
    const show = end && s ? photoLineup(s) : s?.players.filter((p) => !p.caught).map((a) => a.id) || names
    const photoTime=ph==='WEDDING'?Math.max(0,Math.min(6.8,elapsed)):6.8
    if(end)this.ceremony?.(show,photoTime,this.reduced)
    const latest = s?.cue,
      beat = latest ? Math.max(0, 1 - Math.abs(latest.at - this.time()) / 550) : 0
    const intro = ph === 'REVEAL'
    const travelling = ph === 'HOME' || ph === 'TRAVEL'
    const encounter = ph === 'CAUGHT' || ph === 'ENCOUNTER'
    let view = focus
    if (s && s.phase !== 'LOBBY' && s.phase !== 'RECAP' && this.panel !== 'wardrobe')
      view = s.players.find((a) => a.id === this.me && !a.caught && !a.passed)?.id || show[0] || 'Vince'
    const player = s?.players.find((a) => a.id === view)
    const laser =
      s && course === 1 && latest && player ? targetOf(s, player, latest) : show.find((v) => v !== view)
    if (menu) {
      x = small ? 0 : -1.365
      y = small ? 1.03 : 1.05
      z = small ? Math.max(10.72, 5.31 / wide) : Math.max(4.42, 11.92 / wide)
      pan = small ? 0.11 : 0
    } else if (ph === 'LOBBY') {
      z = small ? 5.32 : 4.24
      x = small ? 0 : wide * .605
      y = small ? 1.437 : .948
      pan = small ? 0.316 : 0
    } else if (end) {
      const reveal=this.reduced?1:T.MathUtils.smoothstep(photoTime,.31,2.45)
      const couple=photoX(show,show.indexOf('Vince')-.5)
      x=couple*(1-reveal)
      z=T.MathUtils.lerp(Math.max(3,3.42/wide),Math.max(innerHeight<480?6.48:5.74,(show.length*.726+.54)/(.571*wide)),reveal)
      y=T.MathUtils.lerp(1.48,innerHeight<480?1.09:1.286,reveal)
      // Keep the group behind the final report without stranding a guest
      // at the edge of the display.
      if (ph === 'RECAP') z = Math.max(12, 15 / wide)
    } else if (travelling) {
      z = Math.max(5.68, 8.64 / wide)
      y = 1.375
      fx.position.y = 0.028 * Math.sin(t * 11)
      fx.rotation.z = Math.sin(t * 3) * 0.038
      fx.rotation.y = -0.45
    } else if (intro) {
      if (elapsed < 4) {
        z = Math.max(6.6, 3.61 / wide)
      } else if (elapsed < 7 || (elapsed > 14 && elapsed < 18)) {
        z = elapsed < 7 ? 2.38 : 3.21
        y = 1.565
      } else z = Math.max(5.75, 7.45 / wide)
      fx.position.set(
        elapsed < 7 || elapsed >= 14 ? -20 : Math.min(-0.63, (elapsed - 9) * 3.5 - 0.63),
        0,
        -1.52,
      )
      fx.rotation.y = -0.275
    } else if (ph === 'BEDROOM' || ph === 'MORNING') {
      x = small ? 0.46 : 0.74
      z = Math.max(7.12, 4.36 / wide)
      y = 1.27
    } else if (encounter) {
      z = Math.max(4.8, 3.0 / wide)
      fx.position.set(0, 0, 0.645)
      fx.rotation.z = 0
      y = 1
    } else if (ph === 'EVENT' || ph === 'INTRO' || ph === 'BONUS') {
      z = Math.max(5.67, 4.39 / wide)
      y = 1.197
      if (course === 0) {
        fx.position.x =
          0.49 + Math.max(-0.99, Math.min(0.99, latest ? (this.time() - latest.at) * 0.000721 : 0))
      }
      if (course === 1) fx.position.x = ((latest?.key ?? 1) - 1) * 0.633
      if (course === 2) fx.position.y = 0.083 * Math.sin(t * 4) + beat * 0.193
      if (course === 3) {
        z = Math.max(6.62, 5.5 / wide)
        y = 0.871
        fx.position.x = ((player?.lane ?? 1) - 1) * 1.137
      }
      if (course === 4) {
        fx.rotation.z = (latest ? [0.198, 0, -0.198, 0][latest.key] || 0 : 0) * beat + 0.1 * Math.sin(t * 6)
        fx.rotation.x = Math.sin(t * 5) * 0.137
      }
    } else if (ph === 'SNACK') {
      fx.position.x = 0.65
      fx.rotation.z = 0.12 * Math.sin(t * 3)
    } else if (ph === 'RESULTS') {
      z = small ? 5.6 : 5.12
      y = 1.255
      x = small ? 0 : -wide * 0.559
    } else if (ph === 'WARDROBE') {
      y = 1.22
      z = 5
    }
    if (!menu && ph !== 'LOBBY' && small) pan = 0.066
    if (ph === 'EVENT' || ph === 'BONUS') {
      if (course === 3) {
        pan = 0.142
        y = 0.982
      } else if (course === 4) {
        pan = 0.069
        y = 1.353
      } else if (course === 2) pan = 0.072
    }
    if (ph === 'DRAFT' && !small) x = -wide * 0.5
    if (ph === 'BEDROOM' && small) pan = 0.05
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i],
        n = a.name,
        p = s?.players[i],
        is = n === view
      let visible = is,
        ax = 0,
        az = 0,
        ay = 0,
        turn = 0.04,
        mode = 'idle'
      let gear = p?.gear || [],
        outfit =
          s && !['VOTE', 'LOBBY'].includes(ph) && (!intro || n !== 'Vince' || elapsed > 18) ? s.outfit : -1
      if (menu) {
        const j = lineup.indexOf(n)
        visible = true
        const poses = small
          ? [
              [1.135, -0.455],
              [-1.031, -0.44],
              [0.185, 0.68],
              [-0.475, 0.49],
              [0.704, 0.343],
              [-0.17, -0.92],
            ]
          : [
              [-1.66, -0.31],
              [-0.997, 0.074],
              [-0.31, 0.48],
              [0.373, 0.44],
              [1.034, 0.027],
              [1.69, -0.34],
            ]
        ;[ax, az] = poses[j]
        turn = -ax * 0.191
        mode = !small && (n === 'Brody' || n === 'Dominic') ? 'wave' : 'idle'
      } else if (ph === 'LOBBY' || ph === 'WARDROBE') {
        visible = n === focus
        turn = (small ? .05 : .23) + .26 * Math.sin(t * .994)
        mode = !this.software && !this.reduced && ts-this.greetingAt<2700 ? 'wave' : 'idle'
        if (ph === 'WARDROBE') {
          gear = this.panel === 'wardrobe' && this.dt ? [0, 1, 2, 4, 5] : [3]
          outfit = this.dt ? 0 : -1
        }
      } else if (end) {
        outfit = 1
        visible = show.includes(n)
        const slot = show.indexOf(n)
        ax = photoX(show,slot)
        az = n === 'Vince' ? 0.211 : -0.06 - 0.096 * Math.abs(ax) + 0.062 * Math.sin(slot * 3)
        ay = 0.006
        turn = -0.167 * ax
        if(n==='Vince' && !this.reduced)turn-=.48*(1-T.MathUtils.smoothstep(photoTime,.45,2.19))
        mode = 'idle'
        // Change for the ceremony. Prizes stay with the player for the next scene.
        gear = []
      } else if (ph === 'VOTE') {
        visible = n === 'Vince'
        mode = 'wave'
        ax = wide * 0.65
      } else if (intro) {
        visible = n === 'Vince' || (elapsed > 9 && !(elapsed > 14 && elapsed < 18))
        if (n !== 'Vince') {
          ax = (i - 2) * 0.727
          az = 0.094
          mode = 'cheer'
          if (i === 2) az = -0.785
        } else {
          az = elapsed > 9 ? 0.66 : 0
          mode = elapsed > 17 ? 'wave' : elapsed < 7 ? 'phone' : 'idle'
          turn = elapsed < 8 ? -0.45 : 0
        }
      } else if (travelling) {
        visible = show.includes(n)
        ax = (show.indexOf(n) - (show.length - 1) * 0.5) * 0.557
        az = -0.184
        ay = [2, 7].includes(s?.ride || 0) ? 0.257 : 0.801
        mode = 'sit'
      } else if (encounter) {
        visible = ph === 'CAUGHT' ? !!s?.gag.includes(n) : is
        mode = 'caught'
        az = -0.695
        ax =
          ph === 'CAUGHT'
            ? ((s?.gag.indexOf(n) || 0) - ((s?.gag.length || 1) - 1) / 2) * 0.7
            : (p && p.panel >= 0 ? p.panel - 1 : 0) * 1.508
      } else if (['INTRO', 'EVENT', 'BONUS'].includes(ph)) {
        if (course === 4) {
          mode = p?.out ? 'blush' : 'bull'
          ay = p?.out ? 0.16 : 0.675
          ax = p?.out ? 1.21 : 0
          az = -0.134
          turn = -0.123
        } else if (course === 3) {
          mode = 'sit'
          ax = fx.position.x
          ay = 0.085
          az = -0.142
        } else if (course === 1) {
          visible = is || n === laser
          ax = is ? -0.492 : 0.51
          turn = is ? 0.82 : -0.72
          mode = p?.out ? 'blush' : 'tag'
        } else {
          ax = -0.653
          turn = 0.768
          mode = course === 0 ? 'throw' : 'fish'
        }
      } else if (ph === 'RESULTS') {
        visible = n === s?.order[0] || n === s?.order.at(-1)
        mode = n === s?.order[0] ? 'cheer' : 'blush'
        ax = mode === 'cheer' ? -0.462 : 0.49
      } else if (ph === 'DRAFT') {
        visible = n === s?.turn
        mode = 'wave'
      } else if (ph === 'BEDROOM' || ph === 'MORNING') {
        visible = ph === 'MORNING' && s ? n === morningSubject(s, this.me) : is
        ax = 0.46
        az = 0.535
        ay = 0.03
        mode = ph === 'MORNING' ? 'wave' : 'blush'
        if (ph === 'MORNING') gear = gear.filter((id) => wear[id]?.slot !== 'face').slice(-1)
      } else if (ph === 'SNACK') {
        ax = -0.56
        mode = 'cheer'
      } else if (ph === 'RECAP') {
        visible = n === this.me || (!this.me && n === 'Vince')
        mode = p?.passed ? 'cheer' : 'blush'
      }
      a.root.visible = !!visible
      if (!visible) continue
      a.root.position.set(ax, ay, az)
      a.root.rotation.set(0, turn, 0)
      a.fit(gear, outfit, p?.style, !!end)
      a.animate(ph === 'CAUGHT' ? 0 : t, mode, latest && latest.key === 0 ? 1 : latest?.key === 2 ? -1 : 0)
      if (end) a.photo(photoTime, this.reduced,p?.pose)
    }
    cam.position.set(x, y + (ph === 'MORNING' || ph === 'BEDROOM' ? 1.124 : 0.081), z)
    cam.lookAt(x, y, 0)
    cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * pan, innerWidth, innerHeight)
    this.gl.render(this.scene, cam)
    if (menu || end) {
      if (ph==='WEDDING' && s && this.time() < photoAt(s))return
      const key = menu ? 'before' : 'after'
      if (photos[key]) return
      const high = crewPhoto(this.gl, this.scene, this.actors, menu)
      if (high) {
        photos[key] = high
        if (ph === 'RECAP') this.refresh()
        return
      }
      const photo = document.createElement('canvas')
      photo.width = 1248
      photo.height = 644
      const ctx = photo.getContext('2d')!
      ctx.fillStyle = '#9fd9ef'
      ctx.fillRect(0, 0, photo.width, photo.height)
      const w = this.canvas.width,
        h = this.canvas.height
      const ratio = photo.width / photo.height
      const sw = Math.min(w, h * ratio),
        sh = sw / ratio
      if (menu && !small)
        ctx.drawImage(this.canvas, 0.365 * w, 0.235 * h, 0.635 * w, 0.59 * h, 0, 0, photo.width, photo.height)
      else if (small && menu)
        ctx.drawImage(this.canvas, 0, h * 0.235, w, w / ratio, 0, 0, photo.width, photo.height)
      else ctx.drawImage(this.canvas, (w - sw) * 0.5, (h - sh) * 0.5, sw, sh, 0, 0, photo.width, photo.height)
      photos[key] = photo.toDataURL('image/webp', 0.9)
      if (ph === 'RECAP') this.refresh()
    }
  }
}
