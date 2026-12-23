import {keys as gameKeys} from '../bindings'
import { optionalRound, rewardsFor } from '../../shared/activity-perks'
import skate from './skate'
import court from './court'
import workout from './workout'
import tabletop from './tabletop'
import { active, colors, names, type RoomState } from '../../shared/data'
import type { StageName } from '../../shared/festival'
import { place } from '../../shared/city'
import type { Controls } from '../drive'
import type { Stage } from '../stage'
import type { GameView, ViewFrame, TouchPoint } from './view'
import { audio, sound } from '../audio'
import './shell.css'
import { SportCamera, sportCamera } from './sport-camera'
import golf from './golf'
import poker from './poker'
import brawl from './brawl'
import pottery from './pottery'
import bumper from './bumper'
import dive from './dive'
import vault from './vault'
import counter from './counter'
import flight from './flight'
import alpine from './alpine'
import sports from './sports'
import breaks from './break'

const factories: Partial<Record<StageName, (stop: number) => GameView<any>>> = {
  court,
  workout,
  tabletop,
  skate,
  counter,
  vault,
  flight,
  alpine,
  sports,
  brawl,
  poker,
  golf,
  pottery,
  dive,
  bumper,
  break: breaks,
}
const $ = (id: string) => document.getElementById(id)!
const portraits = new Map<string, HTMLImageElement>()
export function inFestival(s?: RoomState | null) {
  const w = s?.world
  return !!(
    s?.phase === 'WORLD' &&
    w?.step === 'activity' &&
    w.festival &&
    !w.raid &&
    factories[w.festival.kind]
  )
}

class EventCanvas {
  root = document.createElement('section')
  canvas = document.createElement('canvas')
  ctx = this.canvas.getContext('2d')!
  view: GameView<any>
  frame?: ViewFrame<any>
  camera?: SportCamera
  time = -1
  note = 0
  pointers = new Set<number>()
  width = 0
  height = 0
  ratio = 0
  renderer: Stage
  previous = 0
  interrupted = false
  private heldKeys = new Set<string>()
  constructor(
    stage: Stage,
    public kind: StageName,
    public stop: number,
  ) {
    this.renderer = stage
    this.view = factories[kind]!(stop)
    this.root.id = 'festival'
    this.root.innerHTML =
      '<header><small></small><strong></strong><button type="button" aria-label="How to play">?</button><button type="button" data-act="settings" aria-label="Settings">⚙</button><div><em>GROUP SUS</em><progress max="100"></progress></div><time></time></header><aside hidden role="status"><b></b><strong></strong><span></span><small></small></aside>'
    this.root.querySelector('button')!.onclick = () => {
      this.note = this.note > performance.now() ? 0 : performance.now() + 4300
    }
    this.root.querySelector('small')!.textContent =
      place(stop).name === place(stop).game ? place(stop).area : place(stop).name
    const title = this.root.querySelector('header strong')!
    title.textContent = place(stop).game
    const compact: Record<number, string> = {
      1: 'Food',
      3: 'Snacks',
      5: 'Food',
      7: 'Food',
      10: 'Poker',
      11: 'Clay',
      12: 'Brawl',
      13: 'Golf',
      14: 'Dive',
      15: 'Karts',
      16: 'Bar',
      17: 'Spa',
      18: 'Cigars',
      19: 'Cards',
      20: 'Sing',
      21: 'Photo',
      47: 'Flight',
      51: 'Hoops',
      53: 'Surf',
      54: 'Wake',
      55: 'Ski',
      56: 'Snow',
      57: 'Sled',
      58: 'Glide',
      59: 'Fly',
      61: 'Climb',
      62: 'Games',
      63: 'Skate',
    }
    if (compact[stop]) {
      title.setAttribute('data-short', compact[stop])
      title.setAttribute('aria-label', place(stop).game)
    }
    this.canvas.setAttribute('aria-label', place(stop).game + ' · ' + place(stop).note)
    this.root.append(this.canvas)
    if (sportCamera(stop))
      this.camera = new SportCamera(
        stop,
        this.root,
        () => this.blocked(),
        () => sound('tap'),
      )
    $('fp').appendChild(this.root)
    document.body.classList.add('playing-event')
    stage.gl.shadowMap.enabled = false
    if (document.pointerLockElement) document.exitPointerLock()
    const pointer = (e: PointerEvent, type: TouchPoint['type']) => {
      const f = this.frame
      if (!f || f.me < 0) return
      if (type === 'down') {
        if ((e.pointerType === 'mouse' && e.button !== 0) || f.time < 0 || this.blocked()) return
        this.pointers.add(e.pointerId)
        this.canvas.setPointerCapture(e.pointerId)
        audio()
        this.note = 0
      } else if (!this.pointers.has(e.pointerId)) return
      const r = this.canvas.getBoundingClientRect()
      this.view.pointer?.(f, { type, id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top })
      if (type === 'up' || type === 'cancel') this.pointers.delete(e.pointerId)
      e.preventDefault()
    }
    this.canvas.onpointerdown = (e) => pointer(e, 'down')
    this.canvas.onpointermove = (e) => pointer(e, 'move')
    this.canvas.onpointerup = (e) => pointer(e, 'up')
    this.canvas.onpointercancel = (e) => pointer(e, 'cancel')
    this.canvas.onlostpointercapture = (e) => pointer(e, 'cancel')
    this.canvas.oncontextmenu = (e) => e.preventDefault()
    window.addEventListener('blur', this.cancelInput)
    window.addEventListener('pagehide', this.cancelInput)
    document.addEventListener('visibilitychange', this.cancelInput)
    stage.canvas.addEventListener('webglcontextlost', this.cancelInput)
    stage.controls?.release(false)
  }
  private cancelInput = () => {
    const f = this.frame
    if (!f) return
    this.view.cancelInputs?.(f)
    for (const id of this.pointers) {
      if (!this.view.cancelInputs) this.view.pointer?.(f, { id, type: 'cancel', x: 0, y: 0 })
      if (this.canvas.hasPointerCapture(id)) this.canvas.releasePointerCapture(id)
    }
    this.pointers.clear()
    if (!this.view.cancelInputs) for (const code of this.heldKeys) this.view.key?.(f, code, false)
    this.heldKeys.clear()
    this.renderer.controls?.release(false)
  }
  blocked() {
    return (
      document.hidden || !!$('screenRecovery') ||
      !!$('overlay')?.textContent ||
      !!$('roomService') ||
      ['cell', 'check', 'contents'].some((id) => $(id) && !$(id).hidden)
    )
  }
  key(code: string, down: boolean) {
    const f = this.frame
    if (this.camera && code === 'KeyC') {
      if (down) this.camera.toggle()
      return
    }
    if (!f || f.me < 0 || f.time < 0 || (down && this.blocked())) return
    if (down) {
      this.heldKeys.add(code)
      this.note = 0
      audio()
    } else if (!this.heldKeys.delete(code)) return
    this.view.key?.(f, code, down)
  }
  paint(s: RoomState, c: Controls, images: Record<string, string>, ts: number) {
    const w = s.world!,
      event = w.festival!,
      stage = this.renderer,
      gl = stage.gl
    const r = this.canvas.getBoundingClientRect(),
      width = Math.max(1, Math.floor(r.width)),
      height = Math.max(1, Math.floor(r.height))
    const ratio = Math.min(stage.low || stage.software ? 1.18 : 1.85, devicePixelRatio)
    if (this.width !== width || this.height !== height || this.ratio !== ratio) {
      // A captured finger is no longer over the same control after rotation.
      if (this.pointers.size) this.cancelInput()
      this.ratio = ratio
      this.width = width
      this.height = height
      this.canvas.width = Math.round(width * ratio)
      this.canvas.height = Math.round(height * ratio)
      gl.setSize(width, height, false)
      Object.assign(gl.domElement.style, {
        width: width + 'px',
        height: height + 'px',
        top: r.y + 'px',
        left: r.x + 'px',
      })
    }
    const ctx = this.ctx
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const controls = stage.controls!
    const me = s.players[c.me] && active(s.players[c.me]) ? c.me : -1
    const interrupted = me < 0 || this.blocked()
    if ((interrupted && !this.interrupted) || (this.frame && this.frame.me !== me)) this.cancelInput()
    this.interrupted = interrupted
    const time = event.elapsed + Math.max(0, Math.min(100, c.clock() - w.goal - event.elapsed))
    const frame: ViewFrame<unknown> = (this.frame = {
      ctx,
      gl,
      actors: stage.actors,
      w: width,
      h: height,
      s,
      event,
      me,
      follow: me<0 ? c.gallery.subject(s,c.me) : undefined,
      time,
      interrupted,
      reduced: stage.reduced,
      firstPerson: this.camera?.first,
      low: stage.low || stage.software,
      touch: $('fp').classList.contains('touch'),
      send: (command) => {
        // Putting a pitcher down is safe even when a menu has just taken focus.
        const dropping = event.kind === 'counter' && command === 'cancel'
        if (me >= 0 && time >= 0 && (dropping || !this.blocked())) controls.act('fest:' + command)
      },
      sound: (cue) =>
        sound({ tap: 'tap', good: 'hit', bad: 'clatter', win: 'banner', hit: 'door', go: 'watch' }[cue]),
      axis: (steer, go, hold = false, brake = false) => {
        controls.axis = [steer, go]
        if (hold) controls.held.add('UsePointer')
        else controls.held.delete('UsePointer')
        if (brake) controls.held.add('Space')
        else controls.held.delete('Space')
      },
      face: (i, x, y, r) => {
        const src = images[names[i]]
        let img = portraits.get(names[i])
        if (src && img?.src !== src) {
          img = new Image()
          img.src = src
          portraits.set(names[i], img)
        }
        ctx.save()
        ctx.beginPath()
        ctx.arc(x, y, r, 0, 2 * Math.PI)
        ctx.fillStyle = colors[i] || '#ffcc42'
        ctx.fill()
        ctx.lineWidth = Math.max(2, r * 0.14)
        ctx.strokeStyle = '#0e2435'
        ctx.stroke()
        ctx.clip()
        if (img?.complete && img.naturalWidth) ctx.drawImage(img, x - r, y - r, r * 2, r * 2)
        else {
          ctx.font = '900 ' + Math.floor(1.24 * r) + 'px "Barlow Condensed"'
          ctx.fillStyle = '#13263a'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(names[i]?.[0] || '?', x, y)
        }
        ctx.restore()
      },
    })
    ctx.save()
    this.view.draw(frame)
    ctx.restore()
    const limit = event.duration - Math.max(0, time)
    const remaining = this.view.remaining?.(frame) ?? limit
    const secs = Math.max(
      0,
      Math.ceil((Number.isFinite(remaining) ? Math.min(limit, remaining) : limit) / 1000),
    )
    this.root.querySelector('progress')!.value = s.sus
    const clock = this.root.querySelector('time')!
    const text = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')
    if (clock.textContent !== text) {
      clock.textContent = text
      clock.classList.toggle('urgent', secs <= 10)
    }
    const aside = this.root.querySelector('aside')!
    aside.hidden = time > 380 && ts > this.note
    if (!aside.hidden) {
      const count = Math.max(0, Math.ceil(-time / 1000))
      if (this.previous !== count && count < 4) sound(count ? 'tap' : 'watch')
      this.previous = count
      aside.querySelector('b')!.textContent =
        me < 0
          ? 'Watching'
          : time > 380
            ? 'How to play'
            : count > 3
              ? 'Get ready'
              : count
                ? String(count)
                : 'GO!'
      aside.querySelector('strong')!.textContent = gameKeys.prompt(this.view.how[0])
      aside.querySelector('span')!.textContent = gameKeys.prompt(this.view.how[1])
      const reward=aside.querySelector('small')!
      const q = place(w.stop)
      const terms = me >= 0 && optionalRound(q)
        ? rewardsFor(w.stop,w.city?.scores?.[w.stop]?.[me],s.players[me]?.safetyPass)
        : undefined
      const message = terms ? (s.practicing?'In a night · ':'')+terms.brief : ''
      if (reward.textContent !== message) reward.textContent=message
    }
  }
  dispose() {
    window.removeEventListener('blur', this.cancelInput)
    window.removeEventListener('pagehide', this.cancelInput)
    document.removeEventListener('visibilitychange', this.cancelInput)
    this.renderer.canvas.removeEventListener('webglcontextlost', this.cancelInput)
    this.cancelInput()
    this.camera?.dispose()
    this.view.dispose?.()
    this.renderer.controls?.release(false)
    this.root.remove()
    document.body.classList.remove('playing-event')
    const gl = this.renderer.gl
    Object.assign(gl.domElement.style, { width: '', height: '', top: '', left: '' })
    gl.setScissorTest(false)
    gl.autoClear = true
    gl.shadowMap.enabled = !this.renderer.software && !this.renderer.low
    this.renderer.resize()
  }
}
import { photograph } from '../reel'
let canvas: EventCanvas | undefined
export function readingGuide() {
  return !!canvas?.view.readingGuide
}
export function festivalKey(code: string, down: boolean) {
  canvas?.key(code, down)
}
export function renderFestival(stage: Stage, ts: number, images: Record<string, string>) {
  const s = stage.s,
    w = s?.world,
    ev = w?.festival
  const show = !!(inFestival(s) && stage.controls && $('fp'))
  if (canvas && (!show || !canvas.root.isConnected || w?.stop !== canvas.stop)) {
    canvas.dispose()
    canvas = undefined
  }
  if (!show || !w || !s || !ev) return false
  canvas ??= new EventCanvas(stage, ev.kind, w.stop)
  canvas.paint(s, stage.controls!, images, ts)
  if (stage.highlights) photograph(s,stage.me,stage.time(),ts,stage.canvas,stage.economy,canvas.canvas)
  return true
}
