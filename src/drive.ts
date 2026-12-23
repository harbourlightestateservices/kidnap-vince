import { keys, refreshKeyLabels } from './bindings'
import { photoFrame } from '../shared/album'
import { photoHud } from './field-camera'
import { WalkBack, canWalkBack } from '../shared/walkBack'
import { preference, remember, lookSensitivity } from './preferences'
import {roadAudio} from './road-audio'
import { condition } from './road-readout'
import { jettyAt, jettyTarget, pool } from '../shared/footing'
import { vaultPath } from '../shared/vault'
import './road-readout.css'
import {VisitHud} from './visitHud'
import {restrooms} from '../shared/city'
import {attendant,visiting,atDoor,stallX,stallZ,stallBusy} from '../shared/visits'
import { ShopView,shopOpen } from './shops'
import { Atlas,atlasOpen,localChart,cityGoal,cityTip,onFootGPS } from './atlas'
import { streetTarget } from '../shared/streetActs'
import { place } from '../shared/city'
import { festivalKey, inFestival } from './festival'
import { jailTarget } from '../shared/jail'
import { jailHUD } from './jail'
import { incidentTarget } from '../shared/incident'
import { incidentHint } from './incident'
import { citizen, neighbour, pillHint } from '../shared/commerce'
import { impaired, perceivedProp } from '../shared/buzz'
import { buzzHUD } from './buzz'
import { closestShop, shops } from '../shared/gifts'
import { surpriseShot } from './quay-camera'
import { errandTarget,pickupSites } from '../shared/hunt'
import { controlRing, ringInput } from '../shared/struggle'
import {Gallery} from './gallery'
import { overlayMarkup, standins, updateCheck } from './struggle'
import { enterMs, searchSpot, spotKey } from '../shared/hiding'
import { pickupIcon } from './propIcon'
import { PhoneView } from './phone'
import { activityHUD, sportCue } from './activities'
import { axePitch, facingBoard, targetZ } from '../shared/activities'
import { updateScores } from './podium'
import './podium.css'
import { fishRun, releaseLine } from '../shared/charter'
import { raidHUD } from './raid'
import { bedroomHUD, bedroomHeading } from './bedrooms'
import { bedroomTarget } from '../shared/bedrooms'
import { raidTarget } from '../shared/raid'
import { effectText, itemEffects } from '../shared/party'
import {
  rideOption,
  arrival,
  atWheel,
  vehicleOf,
  vehicleIndex,
  mountPoint,
  bestSeat,
  capacity,
  rideLabel,
} from '../shared/fleet'
import { roadAim, roadBlocks, roadZ, boarder } from '../shared/sim'
import { kartChart, kartGoal } from './kart-hud'
import { courseAt } from '../shared/circuit-course'
import {
  pads,
  safePad,
  station,
  stopX,
  entrance,
  operations,
  clamp,
  angle,
  action,
  dist,
  toward,
  rank,
  compareKarts,
  driver,
  seatAt,
  doorAt,
  rel,
  local,
  gate,
  kartExitAim,
  grid,
  route,
  track,
  loop,
  gates,
  destination,
  arrestAge,
  nearVenue,
  powerChoice,
  type Point,
  type World,
  type Input,
  type Driver,
} from '../shared/sim'
import { names, props, wear, scenes, active, type RoomState } from '../shared/data'
import { audio, sound, prefs } from './audio'
import { vanApproach, stickInput, touchLook, pedalAt, type PedalZone } from './touch'
import './drive.css'
import './touch.css'
import { crewHUD, crewStrip, togglePack } from './crewHud'
const $ = (id: string) => document.getElementById(id)!
const num = (v: number) => String(v).padStart(2, '0')
const fine = matchMedia('(pointer:fine)').matches
export function target(w: World, p: Driver, i: number): Point {
  if (w.incident) return incidentTarget(w, i)
  if (w.jail) return jailTarget(w, i)
  if (w.city&&w.step==='road')return cityGoal(w,p)
  if (w.step === 'road' && (nearVenue(w, p) || (p.seat < 0 && dist(p, entrance(w)) < 33))) return entrance(w)
  if (p.seat < 0 && (w.step === 'road' || (w.step === 'hunt' && i !== 5)))
    return vehicleOf(w, rideOption(w, i)?.seat ?? bestSeat(w, p))
  if (w.step === 'hunt') return i === 5 ? (errandTarget(w.hunt) ?? w.van) : w.people[5]
  if (w.step === 'squad') return raidTarget(w, i)
  if (w.step === 'meet' && w.chase)
    return i === 5 ? w.people.slice(0, 5).sort((a, b) => dist(p, a) - dist(p, b))[0] : w.people[5]
  if (w.step === 'house') return p.inside && w.bedrooms ? bedroomTarget(w, i) : entrance(w)
  if (w.step === 'activity') return p.z < -23.8 ? entrance(w) : station(w, i)
  if (w.step === 'return' && !w.stop && p.z > -22.2) return kartExitAim(p)
  if (w.step === 'return' && p.z > -23.2) return entrance(w)

  if (w.step === 'meet' || w.step === 'return') {
    if (w.ride) return mountPoint(w, bestSeat(w, p))
    const j = w.people.some((q) => q.seat === 0) ? (w.people.some((q) => q.seat === 1) ? 2 : 1) : 0
    const n = j === 0 && p.x > w.van.x && !w.stop && !w.parked && boarder(w, 1) < 0 ? 1 : j,
      [x, z] = doorAt(n)
    return local(w.van, x, z)
  }
  if (w.step === 'road') {
    const v = vehicleOf(w, p.seat),
      q = arrival(w, vehicleIndex(w, p.seat))
    return dist(v, q) < 12 ? q : roadAim(w, v, 14)
  }
  if (w.step === 'park' || w.step === 'grid') {
    if (p.z < -22.68) return { x: gate.x, z: -21.6 }
    const free = Array.from({ length: 6 }, (_, k) => k).filter((k) => !w.people.some((q) => q.kart === k))
    return grid(free.sort((a, b) => dist(grid(a), p) - dist(grid(b), p))[0] ?? 0)
  }
  if (w.step === 'race') return track(((p.gate + 1) * loop) / gates)
  return gate
}
export class Controls {
  mirrorOn=preference('kvs.mirrorOn')==='1'
  atlas=new Atlas(this)
  visits=new VisitHud(this)
  shops=new ShopView(this)
  state?: RoomState
  gallery = new Gallery()
  me = -1
  yaw = 0
  pitch = 0
  seq = 0
  last = 0
  key = ''
  mode = ''
  held = new Set<string>()
  axis = [0, 0]
  bumpAt = -1
  lastSound = ''
  local = true
  use = ''
  stamp = 0
  deferredNotice = ''
  deferredUntil = 0
  private touches = new Map<number, { x: number; y: number; role: string; zones?: PedalZone[] }>()
  private lookAt = 0
  private walkBack = new WalkBack()
  private inputMode = ''
  private disconnectedState?: RoomState
  private phone = new PhoneView((id) => this.act(id))
  private resetStick() {
    this.axis = [0, 0]
    if ($('stick')) $('stick').style.transform = ''
    const ring = $('joystick')
    if (ring) {
      ring.style.transform = ''
      ring.classList.remove('pressed')
    }
  }
  release(send = true) {
    this.walkBack.cancel()
    this.axis = [0, 0]
    this.touches.clear()
    this.held.clear()
    this.resetStick()
    $('fp')
      ?.querySelectorAll('.pressed')
      .forEach((el) => el.classList.remove('pressed'))
    $('fp')?.classList.remove('expanded')
    $('fp')?.querySelector('[data-role=more]')?.setAttribute('aria-expanded', 'false')
    if (send) this.flush()
  }
  disconnected() {
    this.release(false)
    this.disconnectedState = this.state ?? this.disconnectedState
    this.state = undefined
    // Even in the same seat a stand-in may have turned or aimed during
    // the outage. The first fresh snapshot supplies the starting view.
    this.mode = this.inputMode = this.lastSound = this.use = ''
  }
  sensitivity = lookSensitivity()
  constructor(
    public send: (type: string, value: Input) => void,
    public clock: () => number,
    private portraits: Record<string, string>,
  ) {
    // A shortcut is a temporary interruption to gameplay. Tab navigation,
    // on the other hand, should return to the launcher when a sheet closes.
    let shortcut = ''
    document.addEventListener('game-panel',event=>{
      shortcut = ''
      const next=(event as CustomEvent<string>).detail
      if(next!=='pack')togglePack(false)
      if(next!=='phone')this.phone.dismiss()
    })
    const touches = this.touches
    const can = () => this.active() && !!$('fp') && !$('overlay').textContent &&
      !document.hidden && !$('screenRecovery')
    const look = (dx: number, dy: number, touch = false) => {
      const stop = $('fp')?.dataset.activity
      const [yaw, pitch] = touch
        ? touchLook(dx, dy, innerWidth, stop === '4' || stop === '6')
        : [dx * 0.00245, -dy * 0.00224]
      const axe = stop === '4'
      const fine = axe ? (touch ? .53 : .72) : 1
      this.yaw = angle(this.yaw + yaw * this.sensitivity * fine)
      this.pitch = clamp(this.pitch + pitch * this.sensitivity * fine, -1.24, 1.24)
      if (axe && (this.state?.world?.people[this.me]?.tries ?? 0) < 9) {
        this.yaw = angle(Math.PI + clamp(angle(this.yaw - Math.PI), -.175, .175))
        this.pitch = clamp(this.pitch, .05, .448)
      }
      if(stop==='6' && this.state?.world?.people[this.me]?.carry===6)
        this.pitch=clamp(this.pitch,-.546,.325)
      if(stop==='8' && this.state?.world?.people[this.me]?.inside)
        this.pitch=clamp(this.pitch,-.74,.33)
      if (touch) this.lookAt = performance.now()
    }
    addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey && can()) {
        shortcut = ''
        const dialog = document.querySelector<HTMLElement>('#cell:not([hidden]), #contents:not([hidden])')
          ?? (!atlasOpen() && !shopOpen() ? $('roomService') : null)
        if (dialog) {
          const list = [...dialog.querySelectorAll<HTMLElement>('button:enabled, input:enabled, select:enabled, summary, a[href], [tabindex="0"]')].filter(b => b.tabIndex >= 0 && b.getClientRects().length)
          const end = list.length - 1
          if (list.length && (!dialog.contains(document.activeElement) || document.activeElement === list[e.shiftKey ? 0 : end])) {
            e.preventDefault()
            list[e.shiftKey ? end : 0].focus()
          }
          return
        }
      }
      const code = keys.action(e.code,inFestival(this.state))
      if (!code || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement)?.tagName)) return
      if (code === 'Escape' && document.pointerLockElement) document.exitPointerLock()
      if (!can() || e.repeat || e.ctrlKey || e.metaKey) return
      if ((e.code==='Space' || e.key==='Enter') && (e.target as Element)?.closest?.('#contents button, #pocket button, #cell button, #inspectMeters, #fp button:focus-visible, #fp summary:focus-visible, #map:focus-visible')) return
      if(shopOpen()){
        if(['Enter','NumpadEnter','Space','Tab'].includes(code))return
        this.shops.key(code)
        e.preventDefault()
        return
      }
      if (!atlasOpen() && $('cell')?.hidden !== false && $('contents')?.hidden !== false && this.visits.key(code)){e.preventDefault();return}
      if (atlasOpen()){
       if(code==='Escape'||code==='KeyM'){this.atlas.close(code==='Escape');e.preventDefault()}
       return
      }
      if (code === 'KeyY' && this.active() && this.state?.world && !inFestival(this.state) &&
          !$('contents')?.matches(':not([hidden])') && !$('cell')?.matches(':not([hidden])') &&
          neighbour(this.state.world, this.state.world.people[this.me])) {
        e.preventDefault()
        this.shops.begin('local:chat')
        return
      }
      if(code==='KeyN' && $('shutter') && !$('shutter').closest('[hidden],:disabled')) {
        e.preventDefault()
        $('shutter').click()
        return
      }
      if(code==='KeyM'&&this.state?.world?.city&&!inFestival(this.state)){this.atlas.toggle();e.preventDefault();return}
      const timing = controlRing(this.state?.world, this.me)
      if (timing && (code === 'KeyE' || code === 'Space')) {
        e.preventDefault()
        audio()
        this.act(ringInput(timing))
        return
      }
      if(code==='KeyI'&&$('pack')&&!$('pack').hidden){
        togglePack()
        // Closing by hotkey returns the keyboard to the game. Activating
        // the actual Close button still returns focus to its launcher.
        if ($('contents').hidden) $('pack').blur()
        else shortcut='pack'
        e.preventDefault()
        return
      }
      if($('contents')&&!$('contents').hidden){
        if(code==='Escape'){
          togglePack(false)
          if(shortcut==='pack'||inFestival(this.state))$('pack').blur()
          e.preventDefault()
          return
        }
        const slot=/^(?:Digit|Numpad)([1-4])$/.exec(code)
        if(slot){
          if(!e.repeat)$('satchel')?.querySelectorAll<HTMLButtonElement>('[data-role^="bag:"]')[Number(slot[1])-1]?.click()
          e.preventDefault()
          return
        }
      }
      if (code === 'KeyP') {
        e.preventDefault()
        if (this.state?.world?.people[this.me]?.phone?.state === 'call') this.phone.answer()
        else {
          this.phone.toggle()
          this.display()
          if ($('cell')?.hidden) $('checkin')?.blur()
          else shortcut='phone'
        }
        return
      }
      if (code === 'Escape' && $('cell') && !$('cell').hidden) {
        this.phone.toggle()
        if(shortcut==='phone'||inFestival(this.state))$('checkin')?.blur()
        return
      }
      if(inFestival(this.state)){
        if(code==='Tab'||e.metaKey||e.altKey)return
        e.preventDefault()
        if(!timing&&$('cell')?.hidden&&$('contents')?.hidden){
          const focused = document.activeElement
          if (focused instanceof HTMLButtonElement && $('fp').contains(focused)) focused.blur()
          const activity = this.state?.world?.festival?.kind
          if(code==='KeyG' && activity!=='alpine' && activity!=='skate'){
            if(!e.repeat)this.act('item')
            return
          }
          this.held.add(code)
          festivalKey(code,true)
        }
        return
      }
      if(code==='KeyC'){
        const p=this.state?.world?.people[this.me]
        if(p&&(p.seat>=0||p.kart>=0)){this.switchView();e.preventDefault();return}
      }
      const bind: Record<string, string> = {
        KeyK: 'kit',
        KeyO: 'outfit',
        KeyC: 'crouch',
        KeyZ: 'prone',
        KeyJ: 'punch',
        KeyG: 'item',
        KeyB: 'burst',
        KeyV: 'drop',
        KeyT: 'stash',
      }
      const w = this.state?.world,
        p = w?.people[this.me]
      if (code === 'Space' && w && !w.raid?.pursuit && p && p.seat < 0 && p.kart < 0 && w.step !== 'house')
        bind.Space = 'jump'
      if (bind[code]) {
        e.preventDefault()
        audio()
        this.act(bind[code])
        return
      }
      if (
        [
          'ShiftLeft',
          'ShiftRight',
          'KeyW',
          'KeyS',
          'KeyD',
          'KeyA',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Space',
          'KeyE',
          'KeyR',
          'KeyH',
          'KeyF',
          'KeyQ',
          'KeyX',
        ].includes(code)
      ) {
        e.preventDefault()
        audio()
        this.held.add(code)
        if (p?.carry === 6 && !p.work && /^(Key[AD]|Arrow(?:Left|Right))$/.test(code)) this.flush()
        // A quick key press can land between two network samples.
        if (this.walkBack.running && /^(Key[WASD]|Arrow(?:Up|Down|Left|Right))$/.test(code)) {
          this.walkBack.cancel()
          this.flush()
        }
        if (code === 'KeyE') this.act()
        if (code === 'KeyR') {
          if (p && (p.seat >= 0 || p.kart >= 0)) this.act('reset')
          else if (!$('searchSpot').hidden && !$('searchSpot').matches(':disabled')) this.act('search')
        }
        if (code === 'KeyH') this.act('honk')
        if (code === 'KeyF') this.act('power')
        if (code === 'KeyX') {
          const w = this.state?.world
          const option = w && rideOption(w, this.me)
          if (!e.repeat && w && (this.walkBack.running || (!option && canWalkBack(w,this.me)))) this.act('walkBack')
          else if (!e.repeat && option) this.act(option.id)
        }
        if (code === 'KeyQ') this.face()
      }
    })
    addEventListener('keyup', (e) => {
      const code = keys.action(e.code,inFestival(this.state))
      if (!code) return
      this.held.delete(code)
      const p = this.state?.world?.people[this.me]
      if (p?.carry === 6 && !p.work && /^(Key[AD]|Arrow(?:Left|Right))$/.test(code)) this.flush()
      if(inFestival(this.state))festivalKey(code,false)
    })
    const release = () => this.release()
    addEventListener('orientationchange', release)
    addEventListener('pagehide', release)
    addEventListener('resize', () => {
      if (touches.size) release()
    })
    document.addEventListener('contextmenu', (e) => {
      if (can() && (e.target as Element).closest('#fp')) e.preventDefault()
    })
    addEventListener('blur', release)
    document.addEventListener('visibilitychange', release)
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement) release()
    })
    document.addEventListener('mousemove', (e) => {
      if (can() && document.pointerLockElement) look(e.movementX, e.movementY)
    })
    let stickTravel = 0
    const steerStick = (dx: number, dy: number) => {
      const fp = $('fp'),
        driving = fp.classList.contains('driving'),
        rail = fp.classList.contains('rail')
      this.axis = stickInput(dx, dy, rail, driving ? prefs.steering : 1)
      if (this.walkBack.running && Math.hypot(...this.axis) > 0.08) this.walkBack.cancel()
      const span = stickTravel
      $('stick').style.transform = 'translate(' + this.axis[0] * span + 'px,' + -this.axis[1] * span + 'px)'
    }
    const lightStick = (sx: number, sy: number, float = true) => {
      const ring = $('joystick'),
        r = ring.getBoundingClientRect()
      stickTravel = (ring.offsetWidth - $('stick').offsetWidth) / 2 - 3
      const reserved = Math.max($('partyActions').offsetWidth, $('pedals').offsetWidth, $('use').offsetWidth)
      const edge = Math.min(innerWidth * 0.48, innerWidth - reserved - 21)
      const x = clamp(sx, r.width / 2 + 5, edge - r.width / 2)
      const y = clamp(sy, r.height / 2 + 5, innerHeight - r.height / 2 - 6)
      if (float)
        ring.style.transform =
          'translate(' + (x - r.left - r.width / 2) + 'px,' + (y - r.top - r.height / 2) + 'px)'
      ring.classList.add('pressed')
    }
    const markPedals = () => {
      for (const el of $('pedals').querySelectorAll<HTMLButtonElement>('button'))
        el.classList.toggle('pressed', this.held.has(el.dataset.role!))
    }
    document.addEventListener('pointerdown', (e) => {
      if (!can()) return
      const fp = $('fp')
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-role]')
      // The pack scrolls. Only a completed click spends an item or an ability.
      if((e.target as HTMLElement).closest('#contents'))return
      if (!(e.target as HTMLElement).closest('#pack,#inspectMeters')) togglePack(false)
      let role = el?.dataset.role
      if (!el || !role || el.matches(':disabled') || (e.pointerType === 'mouse' && e.button !== 0)) return
      const finger = e.pointerType !== 'mouse'
      if (finger) fp.classList.add('touch')
      audio()
      const timing = controlRing(this.state?.world, this.me)
      if (timing && (role === 'timing' || (timing.kind !== 'talk' && (role === 'look' || role === 'use')))) {
        e.preventDefault()
        this.act(ringInput(timing))
        return
      }
      if (role === 'look' && document.pointerLockElement && timing?.kind === 'talk') {
        this.act(ringInput(timing))
        return
      }
      if (role === 'look' && !finger) {
        if (document.pointerLockElement) role = 'use'
        else
          try {
            el.requestPointerLock()?.catch(() => {})
          } catch {}
      }
      // The visible stick is a home position, not the boundary of the thumb pad.
      if (
        finger &&
        role === 'look' &&
        e.clientX < innerWidth * 0.46 &&
        e.clientY > innerHeight * 0.54 &&
        $('joystick').offsetWidth
      )
        role = 'joy'
      if (role === 'more') {
        fp.classList.toggle('expanded')
        el.setAttribute('aria-expanded', String(fp.classList.contains('expanded')))
        return
      }
      let originX = e.clientX
      if (role === 'joy') {
        if ([...touches.values()].some((t) => t.role === 'joy')) return
        const ring = $('joystick'),
          r = ring.getBoundingClientRect()
        const railPress = fp.classList.contains('rail') && el.id === 'joystick'
        const centre = r.left + r.width / 2
        lightStick(e.clientX, e.clientY, !railPress)
        if (railPress && Math.abs(e.clientX - centre) > r.width * 0.26) {
          originX = centre
          steerStick(e.clientX - centre, 0)
          this.flush()
        }
      }
      // A moving pickup may appear under a thumb. Commit on a tap, and give a
      // drag to movement instead so a swipe cannot take, drop or spend a prop.
      if (finger && el.closest('#pocket')) {
        try {
          fp.setPointerCapture(e.pointerId)
        } catch {}
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY, role: 'pocket:' + role })
        return
      }
      if(role==='camera'){this.switchView();return}
      if (role === 'centre') this.face()
      else if (!['joy', 'look', 'use', 'Space', 'KeyW', 'KeyS'].includes(role)) {
        if (el.closest('#partyActions div')) {
          fp.classList.remove('expanded')
          fp.querySelector('[data-role=more]')?.setAttribute('aria-expanded', 'false')
        }
        this.act(role)
        return
      }
      const pedal = el.parentElement?.id === 'pedals'
      if (pedal && [...touches.values()].some((t) => t.zones)) return
      const zones = pedal
        ? Array.from($('pedals').querySelectorAll<HTMLButtonElement>('button'), (b) => {
            const { left, right } = b.getBoundingClientRect()
            return { key: b.dataset.role!, left, right }
          })
        : undefined
      // Keep capture on a stable element when an interaction changes the label or layout.
      try {
        fp.setPointerCapture(e.pointerId)
      } catch {}
      touches.set(e.pointerId, { x: originX, y: e.clientY, role, zones })
      if (role === 'centre') this.held.add('Track')
      if (role.startsWith('Key') || role === 'Space') {
        this.held.add(role)
        if (pedal) markPedals()
        else el.classList.add('pressed')
        this.flush()
      }
      if (role === 'use') {
        this.held.add('UsePointer')
        if (finger && fp.classList.contains('chasing')) this.held.add('TrackGrab')
        $('use').classList.add('pressed')
        this.act()
      }
    })
    document.addEventListener('pointermove', (e) => {
      if (!can()) return
      const t = touches.get(e.pointerId)
      if (!t) return
      const dx = e.clientX - t.x,
        dy = e.clientY - t.y
      if (t.role.startsWith('pocket:')) {
        if (Math.hypot(dx, dy) < 9) return
        if (
          t.x < innerWidth * 0.46 &&
          t.y > innerHeight * 0.54 &&
          $('joystick').offsetWidth &&
          ![...touches.values()].some((other) => other.role === 'joy')
        ) {
          t.role = 'joy'
          lightStick(t.x, t.y)
        } else {
          touches.delete(e.pointerId)
          return
        }
      }
      if (t.role === 'look' && !document.pointerLockElement) {
        look(dx, dy, e.pointerType !== 'mouse')
        t.x = e.clientX
        t.y = e.clientY
      } else if (t.role === 'joy') {
        steerStick(dx, dy)
      } else if (t.zones) {
        const key = pedalAt(t.zones, e.clientX, t.role)
        if (key !== t.role) {
          this.held.delete(t.role)
          this.held.add(key)
          t.role = key
          markPedals()
          this.flush()
        }
      }
    })
    const up = (e: PointerEvent) => {
      const t = touches.get(e.pointerId)
      if (!t) return
      touches.delete(e.pointerId)
      if ([...touches.values()].some((other) => other.role === t.role)) return
      if (t.role.startsWith('pocket:')) {
        if (e.type === 'pointerup' && can() && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 9)
          this.act(t.role.slice(7))
        return
      }
      if (t.role === 'joy') this.resetStick()
      if (t.role === 'look') {
        if (e.pointerType !== 'mouse') this.lookAt = performance.now()
        return
      }
      if (t.role === 'use') {
        this.held.delete('TrackGrab')
        $('use')?.classList.remove('pressed')
      }
      this.held.delete(t.role === 'use' ? 'UsePointer' : t.role === 'centre' ? 'Track' : t.role)
      if (t.zones) markPedals()
      else if (t.role === 'Space') $('aux')?.querySelector('.pressed')?.classList.remove('pressed')
      this.flush()
    }
    document.addEventListener('pointerup', up)
    document.addEventListener('pointercancel', up)
    document.addEventListener('lostpointercapture', up)
    document.addEventListener('click',e=>{
      if (!e.detail && can()) {
        const choice=(e.target as HTMLElement).closest<HTMLButtonElement>('#pocket button[data-role]')
        if(choice?.dataset.role && !choice.disabled)this.act(choice.dataset.role)
        const command=(e.target as HTMLElement).closest<HTMLButtonElement>('#use, #rideToggle, #searchSpot, #partyActions button, #checkFace, #aux button[data-role]')
        if (command && !command.disabled) {
          const role=command.dataset.role
          if (role==='centre') this.face()
          else if (role==='more') {
            const expanded=$('fp').classList.toggle('expanded')
            command.setAttribute('aria-expanded',String(expanded))
          } else if (role==='camera') this.switchView()
          else if (role==='timing') {
            const r=controlRing(this.state?.world,this.me)
            if(r)this.act(ringInput(r))
          } else if(role) this.act(role==='use'?'':role)
        }
      }
      const b=(e.target as HTMLElement).closest<HTMLButtonElement>('#contents [data-role]')
      if(b&&!b.disabled&&b.dataset.role){this.act(b.dataset.role);togglePack(false)}
    })
    document.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement
      if (target.id === 'sensitivity') {
        this.sensitivity = +target.value
        remember('kvs.sensitivity', target.value)
      }
    })
    setInterval(() => {
      if (can()) {
        const fp = $('fp')
        if (
          fp.classList.contains('driving') &&
          fp.classList.contains('touch') &&
          prefs.recentre &&
          performance.now() - this.lookAt > 800 &&
          ![...touches.values()].some((t) => t.role === 'look')
        ) {
          const k = prefs.motion ? 1 : 0.33
          this.yaw *= 1 - k
          this.pitch += (-0.12 - this.pitch) * k
        }
        this.flush()
      } else if ($('fp')?.classList.contains('arrest')) this.display()
    }, 60)
  }
  private switchView() {
    const w=this.state?.world,p=w?.people[this.me]
    if(!w||!p||w.raid||w.jail||w.incident||(p.seat<0&&p.kart<0))return
    this.mirrorOn=!this.mirrorOn
    remember('kvs.mirrorOn',this.mirrorOn?'1':'0')
    this.face(false)
    this.display()
  }
  active() {
    const s = this.state,
      p = s?.players[this.me]
    return !!s?.world && s.phase === 'WORLD' && !!p && active(p)
  }
  private guideDriver(w: World, i: number) {
    return (
      $('fp')?.classList.contains('touch') &&
      this.state?.host === names[i] &&
      w.step === 'meet' &&
      !w.ride &&
      !w.chase &&
      w.people[i].seat < 0 &&
      boarder(w, 0) < 0
    )
  }
  private goal(w: World, p: Driver, i: number) {
    if (w.jail) return jailTarget(w,i)
    if (p.swimming) {
      const dock = jettyAt(p)
      if (dock) return jettyTarget(dock, Math.abs(dock.x - pool.centre) > 1.2 ? pool.lane + 0.35 : pool.stairs)
    }
    if (p.phone?.state === 'seeking' && !p.phone.paused && !p.gift) return closestShop(p,!!w.city)
    if (this.guideDriver(w, i)) {
      const q = rel(w.van, p)
      return local(w.van, ...vanApproach(q.x, q.z))
    }
    return target(w, p, i)
  }
  face(send = true) {
    const w = this.state?.world,
      p = w?.people[this.me]
    if (!w || !p) return
    const guest=visiting(w,this.me)
    if(guest){
       const wc=restrooms.includes(guest.place)
       const side=guest.x<0?-1:1,dir=wc&&stallBusy(w.city!,guest.place,side)?-side:side
       this.yaw=toward(guest,wc?{x:dir*stallX,z:stallZ}:{x:0,z:-3.4})
       this.pitch=wc?-.14:-.075
       if(send)this.flush()
       return
    }
    const shot=photoFrame(w,this.me,this.yaw,this.pitch)
    if(shot && p.seat<0){
      this.yaw=angle(this.yaw+shot.turn)
      this.pitch=clamp(this.pitch+shot.tilt,-.3,.42)
      if(send)this.flush()
      return
    }
    if (w.step === 'activity' && p.inside && w.stop === 2) {
      // Level the sights without snapping to a rival or revealing a hidden target.
      this.pitch = -0.05
      if (send) this.flush()
      return
    }
    this.yaw = p.seat >= 0 || p.kart >= 0 ? 0 : toward(p, this.goal(w, p, this.me))
    this.pitch = p.seat >= 0 || p.kart >= 0 ? -0.12 : -0.2
    if (w.step === 'house' && p.inside) this.pitch = -0.42
    if (w.step==='activity'&&p.inside&&w.stop===6) {
      this.yaw = p.work ? fishRun(p, this.clock()).yaw : Math.PI
      this.pitch=p.work?(p.extra-11)/14:-.23
    }
    if (w.step==='activity'&&p.inside&&w.stop===8) {
      this.yaw=Math.PI
      this.pitch=-.36
    }
    if (w.step==='activity'&&p.inside&&w.stop===4) {
      const dx = station(w, this.me).x - p.x
      this.yaw = Math.atan2(dx, p.z - targetZ)
      this.pitch = axePitch(1.65, Math.hypot(dx, targetZ - p.z))
    }
    if (send) this.flush()
  }
  act(id = '') {
    if (!this.active()) return
    const cmd=id||this.use
    if (cmd==='walkBack' && this.state?.world) {
      if (this.walkBack.running) this.walkBack.cancel()
      else this.walkBack.start(this.state.world,this.me)
      this.flush()
      return
    }
    if (cmd === 'throw' && this.state?.world?.stop === 4 && !facingBoard(this.yaw)) {
      this.face()
      return
    }
    if(cmd==='cast'){
      const w=this.state?.world
      const p=w?.people[this.me]
      if(w?.step==='activity'&&w.stop===6&&p?.carry===6&&!p.work&&-Math.cos(this.yaw)<.52){
        this.face()
        return
      }
    }
    if (cmd === 'reset' && this.state?.world?.step === 'race') this.face(false)
    if(cmd.startsWith('local:'))return this.shops.begin(cmd)
    this.flush(cmd)
  }
  flush(use = '') {
    if (!this.active()) return
    const w = this.state?.world
    const trackingVince = w?.step === 'meet' && w.chase && this.me !== 5 && w.people[this.me]?.seat < 0
    if (
      (w?.jail && this.held.has('KeyQ')) ||
      this.held.has('Track') ||
      (trackingVince && (this.held.has('TrackGrab') || this.held.has('KeyQ')))
    ) this.face(false)
    const match = (...codes: string[]) => Number(codes.some((c) => this.held.has(c)))
    const u = {
      seq: ++this.seq,
      steer: clamp(match('KeyD', 'ArrowRight') - match('KeyA', 'ArrowLeft') + this.axis[0], -1, 1),
      go: clamp(match('KeyW', 'ArrowUp') - match('KeyS', 'ArrowDown') + this.axis[1], -1, 1),
      yaw: this.yaw,
      pitch: this.pitch,
      sprint: !!match('ShiftLeft', 'ShiftRight') || Math.hypot(...this.axis) >= 0.96,
      brake: this.held.has('Space'),
      hold: !!match('KeyE', 'UsePointer'),
      use,
    }
    if (w && this.walkBack.running) {
      this.walkBack.drive(w,this.me,u,this.clock())
      this.yaw=u.yaw
      this.pitch=u.pitch
    }
    this.send('control', u)
  }
  set(s: RoomState | undefined, id: string) {
    if (s && s === this.disconnectedState) return
    this.disconnectedState = undefined
    if(this.state?.lesson?.instance!==s?.lesson?.instance){
      this.atlas.close()
      this.shops.close()
      if($('contents'))togglePack(false)
    }
    if (!s?.world || id!==names[this.me] || s.phase!=='WORLD' || !canWalkBack(s.world,this.me) || !active(s.players[this.me]))
      this.walkBack.cancel()
    if (s?.runId!==this.state?.runId || this.me!==names.indexOf(id)) this.gallery.reset()
    this.state = s
    this.me = names.indexOf(id)
    if (!s?.world || s.phase !== 'WORLD') {
      this.atlas.close()
      this.shops.close()
      this.visits.clear()
      if (this.key && document.pointerLockElement) document.exitPointerLock()
      this.key = ''
      this.deferredNotice = ''
      this.deferredUntil = 0
      if (this.touches.size || this.held.size) this.release(false)
      this.inputMode = ''
      return
    }
    const w = s.world,
      p = w.people[this.me]
    const mode = p
      ? [
          this.me,
          s.lesson?.page,s.lesson?.instance,
          w.step === 'road' ? 'street' : w.trip,
          visiting(w,this.me)?.place,
          !!w.jail,
          !!w.incident,
          !!w.raid?.pursuit?.boarded[this.me],
          p.seat,
          p.kart,
          p.inside,
          w.step === 'squad',
          !!w.raid?.hiding?.[this.me]?.inside,
        ].join('/')
      : 'watch'
    const parking = !!p && p.seat >= 0 && !!w.raid?.pursuit?.roads?.[vehicleIndex(w, p.seat)]?.hide
    const nextInput = [mode, p?.ring?.id, w.step, !!w.chase, this.active(), parking].join('/')
    if (nextInput !== this.inputMode) {
      // Cancel the approach throttle when the garage takes over. A fresh press
      // while parked still revs the engine and can give the crew away.
      // Let a held Go pedal launch from the grid. All seat, raid and
      // pointer ownership changes still cancel the previous input.
      const green = w.step === 'race' && p?.kart >= 0 &&
        this.inputMode === [mode, p?.ring?.id, 'grid', !!w.chase, this.active(), parking].join('/')
      if (this.inputMode && !green && (this.mode !== mode || parking || $('fp')?.classList.contains('touch')))
        this.release(false)
      this.inputMode = nextInput
    }
    if (this.mode !== mode || (!this.key && w.step === 'meet')) {
      const board = this.mode !== '' && p && (p.seat >= 0 || p.kart >= 0 || w.raid?.pursuit?.boarded[this.me])
      // Restore the actual aim after check-in, a patrol interruption or a reconnect.
      const here=visiting(w,this.me)
      this.yaw = board ? 0 : (here?.yaw??p?.yaw ?? 0)
      // The first errand should be in sight before the crew turns the corner.
      if (this.mode === 'watch' && this.me === 5 && w.step === 'hunt' && w.hunt && p)
        this.yaw = toward(p, errandTarget(w.hunt) ?? w.hunt.bays[0])
      this.pitch = board ? -0.15 : (here?.pitch??p?.pitch ?? 0)
      if (w.step === 'house' && p?.inside && this.pitch > -0.2) this.pitch = -0.27
      this.mode = mode
    }
    if (
      w.step === 'meet' &&
      p &&
      w.chase &&
      w.chase.holder >= 0 &&
      (this.me === w.chase.holder || this.me === 5)
    ) {
      this.yaw = toward(p, w.people[this.me === 5 ? w.chase.holder : 5])
      this.pitch = -0.193
    }
    const k = 'world/' + this.me
    if (this.key !== k || !$('fp')) {
      this.key = k
      if (document.pointerLockElement) document.exitPointerLock()
      this.held.clear()
      this.axis = [0, 0]
      $('ui').innerHTML =
        `<section id="fp" class="${fine ? '' : 'touch'}"><div class="padlook" data-role="look"></div>
 <div id="journey"><button type="button" id="objectiveHelp" data-act="guide" aria-label="Help with this objective" aria-haspopup="dialog" title="Help with this objective"></button><small id="where"></small><strong id="task"></strong><div id="goal"></div><div id="jailHint"></div><button id="sideMission" hidden></button></div>
 <div class="vitals"><div id="stats"></div><button data-act="settings" aria-label="Settings">⚙</button></div>
 <canvas id="map" width="300" height="200"></canvas><div id="navpoint"></div>
 <i class="cross"></i><div id="notice" role="status"></div><div id="action"></div><div id="gauge"></div><div id="guide"></div>
 <div id="custody" role="status"><small></small><strong></strong></div>
 <div id="joystick" data-role="joy" role="group" aria-label="Move, push to the edge to sprint"><svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M45 12L50 7L55 12 M45 88L50 93L55 88"/><path d="M13 44L7 50L13 56 M87 44L93 50L87 56"/></svg><b id="stick"></b></div>
 <div id="pedals"><button data-role="KeyS" aria-label="Reverse">Rev</button><button data-role="Space">Brake</button><button data-role="KeyW">Go</button></div>
 <div id="partyActions"></div><div id="pocket"></div><div id="struggle" hidden><b></b><div><i></i></div></div>
 <button id="searchSpot" aria-keyshortcuts="R" data-role="search" hidden><kbd>R</kbd><svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><span id="searchLabel"></span></button>
 <button id="rideToggle" aria-keyshortcuts="X" hidden><kbd>X</kbd><span></span></button>
 ${overlayMarkup}<div id="aux"></div><button id="use" data-role="use"></button><div id="scores"></div></section>`
      refreshKeyLabels()
    }
    $('sideMission').onclick=(event)=>this.atlas.toggle(event.detail===0 ? $('sideMission') : undefined)
    const playing = w.step==='activity' && p?.inside && w.goal && [2,4,6,8].includes(w.stop)
    const cue = playing ? sportCue(w.stop,p) : ''
    const noise = playing ? [w.stop,p?.tag,p?.tries,w.stop===2?p?.extra:w.stop===8?p?.saddle?.beat:''].join('/') :
      [w.doors.join(), p?.seat, p?.kart, p?.held, w.disco, p?.tag, w.step, w.message].join('/')
    if (w.step==='places' && !$('scores').childElementCount) sound('podium')
    else if (w.step!=='places' && this.lastSound && noise !== this.lastSound && (!playing || cue))
      sound(
        cue ? cue : w.message.includes('squeee') || p?.tag.includes('stirring')
          ? 'squeak'
          : w.step === 'squad'
            ? 'ENCOUNTER'
            : p?.tag.includes('Bite') || p?.tag.includes('Ring')
              ? 'hit'
              : w.step === 'race'
                ? 'banner'
                : 'door',
      )
    this.lastSound = noise
    this.display()
  }
  display() {
    const s = this.state,
      w = s?.world
    if (!s || !w || !$('fp')) return
    this.atlas.update()
    this.shops.update()
    this.visits.update()
    const frame=photoHud(this,!atlasOpen()&&!shopOpen()&&!inFestival(s)&&!$('overlay').textContent)
    crewStrip(s, this.me, this.portraits)
    updateCheck(s, this.me, $('fp').classList.contains('touch'))
    standins(s, this.me, this.portraits)
    $('fp').classList.toggle('watch', !this.active())
    this.gallery.draw(s,this.me,this.clock(),!this.active())
    const age = arrestAge(w.people[this.me], this.clock())
    const touch = $('fp').classList.contains('touch')
    $('fp').classList.toggle('arrest', age >= 0)
    if (age >= 0) {
      $('rideToggle').hidden = $('searchSpot').hidden = true
      if (document.pointerLockElement) document.exitPointerLock()
      this.held.clear()
      this.axis = [0, 0]
      this.use = ''
      raidHUD(w, this.me, this.clock(), this.yaw)
      const caption = age < 2.8 ? 'Under arrest' : 'In custody'
      const card = $('custody')
      if (card.lastElementChild!.textContent !== caption) {
        const reason =
          w.step === 'house' && s.players[this.me].last.includes('woke up')
            ? s.players[this.me].last
            : names[this.me]
        card.firstElementChild!.textContent = reason + '  /  SWAT'
        card.lastElementChild!.textContent = caption
      }
      return
    }
    const i = this.gallery.subject(s,this.me),
      p = w.people[i]
    if(inFestival(s)){
      this.use=''
      this.phone.update(w,i,this.clock(),this.active(),s.players[i].silent)
      crewHUD(s,w,i,this.clock(),touch,this.active())
      buzzHUD(w,this.active()?i:-1,this.clock())
      return
    }
    const interactionReady =
      !w.incident || (this.clock() >= p.stamp && (p.seat >= 0 || this.clock() >= w.incident.ready))
    // Leave a passer-by on the secondary Talk button during the errand
    // and the surprise. The central action must stay on the pickup.
    const available = this.active() && interactionReady ? action(w, i, s) : undefined
    const backgroundTalk = available?.id==='local:chat' &&
      ((i===5 && w.step==='hunt' && errandTarget(w.hunt)) || surpriseShot(w,i,this.clock(),prefs.motion))
    const a = backgroundTalk ? undefined : available,
      car = vehicleOf(w, p.seat),
      fleetId = vehicleIndex(w, p.seat),
      pursuit = p.seat < 0 && w.raid?.pursuit?.kind === 'road' ? undefined : w.raid?.pursuit,
      skiing = pursuit?.kind === 'sea' && pursuit.boarded[i],
      drive =
        !w.incident &&
        !w.jail &&
        atWheel(w, p.seat) &&
        (pursuit?.kind === 'road' ||
          w.step === 'road' ||
          (w.step === 'hunt' && !w.hunt?.parked[fleetId] && !w.hunt?.pulling[fleetId])),
      racing = p.kart >= 0 && w.step === 'race',
      launching = p.kart >= 0 && w.step === 'grid' && !!w.trackStart,
      tied = racing && w.people.some((q) => q !== p && q.kart >= 0 && compareKarts(q, p) === 0),
      vehicle = drive || (racing && !p.finish) || launching || !!skiing
    this.use = a?.id || ''
    const now = this.clock(),
      time = Math.max(0, Math.ceil((w.limit - now) / 1000)),
      t = this.goal(w, { ...p, yaw: this.yaw }, i)
    const hide = w.raid?.hiding?.[i]
    const entering = !!hide?.inside && now < hide.start + enterMs
    const boarding = w.step === 'meet' || w.step === 'return'
    const aboard = boarding
      ? w.people.filter((q, j) => q.seat >= 0 && active(s.players[j])).length +
        ' / ' +
        s.players.filter(active).length +
        ' aboard'
      : ''
    const ready = w.people.filter((q) => q.kart >= 0).length
    const me = s.players[i],
      speed = Math.abs(vehicle ? (drive ? car.speed : p.speed) : 0)
    let head =
      w.step === 'meet' || w.step === 'return'
        ? p.seat < 0
          ? 'Find a seat'
          : 'Waiting for the crew'
        : w.step === 'road'
          ? drive
            ? 'Drive to ' + w.sign
            : 'Riding with ' + (names[boarder(w, fleetId * capacity[w.ride || 0])] || 'the crew')
          : w.step === 'grid' || w.step === 'park'
            ? p.seat >= 0
              ? 'Step out'
              : p.kart >= 0
                ? courseAt(w).name + ' · Grid'
                : p.z < -23
                  ? 'Enter Harbour Karts'
                  : 'Choose a kart'
            : w.step === 'race'
              ? p.finish
                ? 'Race finished'
                : courseAt(w).name
              : w.step === 'places'
                ? 'Race results'
                : 'Harbour Circuit'
    let tip = boarding
      ? aboard
      : w.step === 'road'
        ? !w.stop && car.z > -24
          ? 'Turn right at the traffic lights'
          : 'Follow the gold route · dodge roadworks'
        : w.step === 'park' || w.step === 'grid'
          ? w.trackStart
            ? launching ? (touch ? 'Hold Go' : 'Hold W') + ' for green · 3 laps' : 'Race starting'
            : 'Walk through the open gate  ·  ' + ready + ' / ' + s.players.filter(active).length + ' seated'
          : w.step === 'race'
            ? p.kart < 0 ? 'Watching the race' : kartGoal(w, p, now)
            : 'Winner picks first'
    const chase = w.step === 'meet' ? w.chase : undefined
    // Vince gets a short head start after an escape. Both displays count down
    // to the same server deadline. Holding a tracking input is still useful.
    const grabDelay = chase && chase.holder < 0 && chase.immune > now
      ? Math.ceil((chase.immune - now) / 1000)
      : 0
    $('struggle').hidden = !chase || chase.holder < 0 || i === 5
    if (chase) {
      const holding = chase.holder >= 0,
        groom = i === 5,
        seconds = Math.max(0, Math.ceil((chase.deadline - now) / 1000))
      head = groom
        ? holding
          ? 'Break free!'
          : 'Escape the crew'
        : holding
          ? chase.holder === i
            ? 'Hold on to Vince!'
            : 'Help ' + names[chase.holder]
          : 'Catch Vince'
      tip =
        (groom
          ? holding
            ? touch
              ? 'Tap when the needle hits mint'
              : 'Press E when the needle hits mint'
            : 'Dodge for a rush charge'
          : holding
            ? 'Hold ' + (touch ? 'the grab button' : 'E') + ' close to Vince'
            : touch
              ? 'Hold Grab and move toward Vince'
              : 'Hold Q to track · get close and hold E') +
        '  ·  ' +
        seconds +
        's'
      if (grabDelay) {
        tip = groom
          ? 'Head start · ' + grabDelay + 's'
          : (touch ? 'Track Vince' : 'Hold Q to track') + ' · Grab in ' + grabDelay + 's'
      }
      if (p.seat >= 0) {
        head = 'Catch Vince'
        tip = touch ? 'Tap Get out to join the chase' : 'Press X to join the chase'
      }
      if (holding) {
        const bar = $('struggle')
        bar.querySelector('i')!.style.width = clamp(chase.grip * 100, 0, 100) + '%'
        bar.querySelector('b')!.textContent =
          (groom ? 'Break their grip' : 'Crew grip') + '  ' + Math.round(chase.grip * 100) + '%'
      }
    } else if (w.step === 'meet' && p.seat < 0)
      tip =
        rideLabel(s.ride) +
        ' · ' +
        (w.ride
          ? 'Aim at a seat'
          : this.guideDriver(w, i)
            ? 'Hold Aim and walk to the driver’s door'
            : 'Left door drives · right door rides') +
        ' · ' +
        time +
        's'
    if (w.step === 'road' && !w.jail && !w.incident) {
      if (a?.id === 'enterVenue') {
        head = w.sign
        tip = touch ? 'Tap Enter to bring everyone in' : 'Press E to bring everyone in'
      } else tip += ' · ' + Math.round(dist(car, entrance(w))) + ' m'
    }
    $('fp').classList.toggle('hunting', w.step === 'hunt' && !w.incident)
    if (w.step === 'hunt' && !w.incident) {
      const errand = i===5 && errandTarget(w.hunt)
      const parked = w.hunt?.parked[fleetId],
        parking = w.hunt?.pulling[fleetId]
      head =
        i === 5
          ? errand ? pickupSites[s.scene].prompt : 'Watch for the crew'
          : p.seat < 0
            ? 'Regroup at the curb'
            : parked
              ? 'Get out'
              : parking
                ? 'Parking…'
                : 'Find Vince'
      tip =
        i === 5
          ? errand ? w.hunt!.collected + '/3 for Rush · Crew ' + Math.round(dist(w.van,p)) + ' m'
            : (w.hunt?.collected === 3 ? 'Rush earned' : scenes[s.scene]) + ' · Crew ' + Math.round(dist(w.van, p)) + ' m'
          : p.seat < 0
            ? 'Waiting for the crew'
            : parked
              ? 'Catch Vince on foot'
              : parking
                ? 'Get ready to jump out'
                : car.x < 33
                  ? 'Turn left at the lights'
                  : drive
                    ? (w.city?(touch?'Drive or hold GPS':'WASD or hold E'):(touch ? 'Hold Go + steer assist' : 'Hold W + E for assist')) + ' · ' + time + 's'
                    : scenes[s.scene] + ' · Call the turn'
    }
    if (w.step === 'return') {
      head = p.kart >= 0 ? 'Step out of your kart' : p.seat >= 0 ? 'Back on board' : 'Back to your ride'
      if (p.seat < 0)
        tip = aboard + (p.z > -23.6 ? '  ·  Walk out to the street' : '  ·  Look at a seat or door')
    }
    if (w.step === 'activity' || w.step === 'house') {
      head =
        p.seat >= 0 ? 'Step out' : p.z < -23.7 ? 'Enter ' + w.sign : p.inside ? w.sign : operations[w.stop]
      tip = p.seat >= 0 ? 'Parked outside ' + w.sign : 'Follow the marker  ·  ' + time + ' s'
      if (p.inside && !w.goal) tip = 'Ready · waiting for the crew · ' + time + 's'
      if (w.step === 'house' && p.seat < 0) {
        const bedroom = bedroomHeading(w, i, time, touch)
        head = bedroom.head
        tip = bedroom.tip
      }
    }
    if (w.step === 'squad') {
      head = w.zone === 1 ? 'SWAT incoming' : w.zone === 2 ? 'SWAT searching' : 'Squad departing'
      tip =
        w.zone === 3
          ? 'Returning to the game'
          : pursuit
            ? pursuit.kind === 'sea'
              ? skiing
                ? 'Stay ahead of the boats'
                : 'Board and outrun the patrol boats'
              : pursuit.roads?.[fleetId]?.hide
                ? 'Release gas · keep quiet'
                : 'Find a teal alley or break sight'
            : hide
              ? hide.inside
                ? hide.opened !== undefined || hide.exit !== undefined
                  ? 'Run and break sight'
                  : hide.officer !== undefined
                    ? 'They’re checking your cover'
                    : 'Look around · keep quiet'
                : 'Move to leave cover'
              : 'Green glow · hide or run'
    }
    if (w.raid?.pursuit?.kind === 'road' && p.seat < 0 && w.raid.escaped?.[i] && w.zone !== 3) {
      head = 'You’re clear'
      tip = 'Waiting for the crew'
    }
    if (pursuit?.kind === 'road' && w.zone === 2) {
      const cover = pursuit.roads?.[fleetId]?.hide
      head = cover ? 'In the alley' : 'SWAT pursuit'
      if (w.raid?.escaped?.[i]) tip = cover?.exit ? 'Pulling back onto the road' : 'Waiting for crew'
      else if (cover && !drive) tip = 'Keep your phone quiet'
      else if (drive && now - (pursuit.roads?.[fleetId]?.stalledSince ?? now) > 400)
        tip = 'Hold gas to straighten up'
      else if (drive && a?.id === 'alley') tip = 'Turn into the teal entrance'
    }
    if (w.step === 'park' && p.seat < 0 && p.z < w.van.z) tip = 'Walk around your ride to the gate'
    const waitingInRide = boarding && !chase && p.seat >= 0
    const option = this.active() ? rideOption(w, i) : undefined
    const ride = this.active() && canWalkBack(w,i) && (!option||this.walkBack.running)
      ? {id:'walkBack', label:this.walkBack.running?'Stop walking':'Walk to ride'} : option
    const onRoad =
      !w.incident &&
      !w.jail &&
      p.seat < 0 &&
      (w.step === 'road' ||
        (w.step === 'hunt' && i !== 5 && !w.hunt?.parked[vehicleIndex(w, p.lastSeat ?? 0)]))
    const walkingIn = onRoad && w.step === 'road' && dist(p, entrance(w)) < 33
    if (walkingIn) {
      head = w.sign
      tip = nearVenue(w, p)
        ? 'Walk in or ' + (touch ? 'tap Enter' : 'press E')
        : 'Walk to the entrance · ' + Math.ceil(dist(p, entrance(w))) + ' m'
    } else if (onRoad) {
      head = 'Back to your ride'
      tip = ride
        ? (touch ? 'Tap ' : 'Press X to ') + (touch ? ride.label : ride.label.toLowerCase())
        : 'Follow the marker · ' + Math.ceil(dist(p, t)) + ' m'
    }
    const dock = onRoad && w.step === 'road' && jettyAt(p)
    const vault = onRoad && w.step === 'road' && !p.lift && !!vaultPath(w, p, p.yaw)
    const missed = w.step === 'activity' && w.goal && !p.inside
    const recovering = this.active() && w.step === 'house' && me.stirred
    if (missed) {
      head = 'Missed check-in'
      tip = 'Wait for regroup  ·  ' + time + ' s'
      this.use = ''
    } else if (
      waitingInRide ||
      (!w.trackStart && (w.step === 'park' || w.step === 'grid' || (w.step === 'activity' && !w.goal)))
    ) {
      const missing = s.players.filter((other, j) => {
        if (!active(other)) return false
        const q = w.people[j]
        if (waitingInRide) return q.seat < 0
        return w.step === 'activity' ? !q.inside : q.kart < 0
      })
      if (missing.length) {
        const pending =
          missing
            .slice(0, 2)
            .map((other) => other.id)
            .join(', ') + (missing.length > 2 ? ' +' + (missing.length - 2) : '')
        tip = (waitingInRide ? aboard + '  ·  ' : '') + 'Waiting for ' + pending + '  ·  ' + time + ' s'
      } else if (waitingInRide) tip = aboard + '  ·  Leaving now'
    }
    if (w.step === 'places') head = w.sign + ' results'
    if(w.city&&w.step==='road'&&!w.raid&&!w.jail&&!w.incident){
      const selected=place(w.city.pin)
      if(a?.id==='enterVenue'){
       head=a.label
       tip=(touch?'Tap Enter':'Press E')+' to bring everyone in'
      } else if (dock && dock.d > 0.75) {
        head = p.swimming ? 'Swimming' : 'Swim pier'
        tip = p.swimming
          ? (touch ? 'Tap Aim' : 'Press Q') + ' to face the steps'
          : dock.d > pool.stairs ? 'Walk up the steps to climb out' : 'Follow the rails down to the water'
      }else if(p.seat<0){
       const next=onFootGPS(w,p),near=dist(p,selected)<34
       head=near||next?selected.name:'On foot'
       tip=ride?.id.startsWith('board')?'Board or keep exploring':near?'Walk to the door · '+Math.round(dist(p,selected))+' m':next?'Follow GPS · hail a taxi on the map':'Follow the arrow to your ride'
       const local = streetTarget(w, this.me)
       if (local && near) tip = 'Meet ' + local.who.name + ' outside · ' + Math.round(dist(p, local)) + ' m'
       if (vault) tip = touch ? 'Tap Vault to climb over' : 'Press Space to vault'
      }else{
       head=selected.name
       tip=cityTip(w,p,car.yaw)
      }
    }
    if(w.city?.receipt&&w.city.receipt.until>now&&w.step==='return')tip=w.city.receipt.rewards[i]+' · '+aboard
    const set = (id: string, v: string) => {
      if (!touch && (id==='goal'||id==='guide'||id==='action'||id==='use')) v=keys.prompt(v)
      const el = $(id)
      if (el && el.textContent !== v) el.textContent = v
    }
    set(
      'where',
      this.active()
        ? names[i] +
            '   /   ' +
            (w.step === 'hunt' || w.step === 'meet' || w.openingAlert
              ? 'STAG DAY'
              : w.city
                ? w.step==='house'?'HOME':w.city.done.length+'/'+w.city.target+' DONE'
              : w.stop === 9
                ? 'HOME'
                : w.stop % 2
                  ? 'FOOD ' + (w.stop + 1) / 2 + ' / 4'
                  : 'EVENT ' + (w.stop / 2 + 1) + ' / 5')
        : 'SPECTATING  /  ' + names[i],
    )
    $('fp').classList.toggle('phoneShot', w.incident?.phase === 'snap')
    if (w.incident) [head, tip] = incidentHint(w, i, now)
    if (p.ring && this.active()) {
      head = p.ring.hits + ' / ' + p.ring.need + ' hits'
      tip =
        p.ring.kind === 'swat'
          ? 'Escape costs 12 Sus and 2 visibility'
          : p.ring.kind === 'vince'
            ? 'Break free to earn a rush'
            : p.ring.kind === 'wrestle'
              ? 'Teammates can hold to help'
              : 'Bring them back'
    }
    if (p.phone?.state === 'seeking' && !p.phone.paused && !p.gift) {
      head = 'Find a gift shop'
      tip =
        p.seat >= 0
          ? (touch ? 'Tap Get out' : 'Press X') + ' near a shop'
          : 'Follow GIFT · flowers or chocolate'
    }
    if (p.phone?.state === 'visit' && !p.phone.paused) {
      head = 'She found you'
      tip = p.gift ? 'Hand over your gift' : 'Find a gift before time runs out'
    }
    const here=visiting(w,i)
    if (a?.id === 'visit:enter' && p.seat>=0 && !p.phone?.paused && !s.lesson && p.phone?.state!=='visit' && p.phone?.state!=='seeking') {
      const door = w.city && atDoor(w,i)
      if (door && door.kind==='shop') {
        head=door.name
        tip=(touch?'Tap Enter':'E to enter')+' · curbside orders in Pack'
      }
    }
    if(here&&!p.ring&&p.phone?.state!=='visit'){
      head=place(here.place).name
      tip=a?.label??(restrooms.includes(here.place)?'Walk to an open stall or the sinks':'Walk to '+attendant(here.place)[0]+' or a side shelf')
    }
    const regroup=w.city?.gather
    if(regroup&&w.step==='road'&&!w.raid&&!w.jail&&!w.incident&&!here&&regroup.until>now&&p.phone?.state!=='visit'&&p.phone?.state!=='seeking'){
      const wait=s.players.filter((a,j)=>a.online&&active(a)&&(w.city?.guests?.[j]||w.city?.acts?.[j])).map(a=>a.id)
      if(wait.length){
        head='Next · '+place(regroup.place).game
        tip=(regroup.host===i?'Stay nearby · ':'')+'Waiting for '+wait.join(', ')+' · '+Math.ceil((regroup.until-now)/1000)+'s'
      }
    }
    if (ride?.id==='walkBack' && !p.phone?.paused && p.phone?.state!=='visit') {
      if (this.walkBack.running) tip='Following the exit · Move to cancel'
      else if (!w.city?.receipt || w.city.receipt.until<=now) tip=aboard + (touch?' · Tap Walk to ride':' · X to walk to ride')
    }
    if(frame && !regroup && !s.lesson && !p.phone?.paused){
      head='Photo · '+place(frame.id).name
      tip=frame.hint ? (/^(Look|Turn)/.test(frame.hint)?(touch?'Tap Aim':'Q to aim')+' · '+frame.hint:frame.hint) : (touch?'Tap Take photo':'N to take a photo')
    }
    set('task', head)
    set('goal', tip)
    this.phone.update(w, i, now, this.active(), s.players[i].silent)
    const spoken = crewHUD(s, w, i, now, touch, this.active())
    if(p.seat>=0&&!w.jail&&!w.incident&&(w.step==='hunt'||w.step==='road'||pursuit?.kind==='road')) roadAudio(car,w.ride??0)
    const hit = racing ? p : car
    if (vehicle && hit.bumpAt !== undefined && this.bumpAt !== hit.bumpAt) {
      this.bumpAt = hit.bumpAt
      sound('clatter')
    }
    buzzHUD(w, this.active() ? i : -1, now)
    $('fp').classList.toggle(
      'onfoot',
      !skiing && p.seat < 0 && p.kart < 0 && !p.inside && w.step !== 'places',
    )

    const canRun =
      !skiing &&
      p.seat < 0 &&
      p.kart < 0 &&
      !p.stance &&
      !p.ring &&
      !hide?.inside &&
      !w.incident?.carrying &&
      w.chase?.holder !== i &&
      (!p.inside || w.stop === 2) &&
      this.active()
    $('joystick').classList.toggle('canRun', !!canRun)
    $('joystick').classList.toggle('swim', !!p.swimming)
    const stickLabel = p.inside && w.step === 'activity' && w.stop === 4 ? 'Step within your throwing lane'
      : p.inside && w.step === 'activity' && w.stop === 6 ? p.work ? 'Steer your rod left or right' : 'Choose a lure, left or right'
      : p.inside && w.step === 'activity' && w.stop === 8 ? 'Lean to stay balanced'
      : p.swimming ? 'Swim, push to the edge to kick faster'
      : vehicle ? 'Steer' : canRun ? 'Move, push to the edge to sprint' : 'Move'
    if ($('joystick').getAttribute('aria-label') !== stickLabel) $('joystick').setAttribute('aria-label', stickLabel)
    $('joystick').classList.toggle('running', !!canRun && Math.hypot(...this.axis) >= 0.96)
    const watching = w.watch && w.watch.until > now && w.step !== 'squad' ? w.watch.warning : ''
    const message = i===5 && w.step==='hunt' && w.message==='Vince spotted • follow his live marker'
      ? errandTarget(w.hunt) ? (touch ? 'Tap Aim, then walk to the marker' : keys.prompt('Press Q to face the next marker')) : 'The crew is on the way'
      : w.message
    const news = watching || (w.voice?.alert && spoken) || (now < w.until ? message : '') || spoken
    if (recovering && news) {
      this.deferredNotice = news
      this.deferredUntil = now + 2600
    }
    if (w.step !== 'house' || now > this.deferredUntil) this.deferredNotice = ''
    set('notice', recovering ? '' : news || this.deferredNotice)
    $('fp').classList.toggle('recovering', recovering)
    const own = s.players[this.me]
    if (!this.active() && own) {
      set(
        'where',
        names[this.me] +
          (own.sentHome ? '  /  ' + own.caught : own.caught ? '  /  CAUGHT' : '  /  MISSION PASSED'),
      )
      set('task', s.players.some(active) ? 'Watching ' + names[i] : 'Crew results')
      set('goal', s.players.some(active) ? w.sign + '  ·  ' + head : w.sign)
    }
    if (a?.id === 'throw') {
      if (!facingBoard(this.yaw)) a.label = 'Face the board'
      else if (now < p.until) a.label = 'Next axe · ' + (Math.ceil((p.until - now) / 100) / 10).toFixed(1) + ' s'
    }
    if (a?.id==='cast') {
      if(p.work&&now<p.until)a.label='Wait for a bite'
      else if(p.work&&releaseLine(p.energy, fishRun(p, now)))a.label='Release!'
      else if(!p.work&&now<p.until)a.label='Resetting…'
      else if(!p.work&&-Math.cos(this.yaw)<.52)a.label='Face the water'
    }
    const canUse = !!a && !missed && !entering && !(grabDelay && a.id === 'grab')
    if (!canUse) this.use = ''
    set('action', canUse ? (touch ? '' : 'E   ') + a.label : '')
    const search = $('searchSpot') as HTMLButtonElement
    const spot = this.active() && !impaired(p, now) ? searchSpot(w, i, now) : undefined
    search.hidden = !spot
    if (spot) {
      const found = w.searches?.[spotKey(spot)]
      search.disabled = !!found && (found.state !== 'pill' || p.held >= 0)
      set(
        'searchLabel',
        !found
          ? 'Search ' + spot.kind!.toLowerCase()
          : found.state === 'empty'
            ? spot.kind + ' empty'
            : found.state === 'taken'
              ? 'Pill collected'
              : p.held < 0
                ? 'Take sober pill'
                : 'Pill · free your pocket',
      )
    }
    const toggle = $('rideToggle')
    toggle.hidden = !ride || (touch && canUse && (a.id === 'exit' || a.id === 'dismount'))
    if (ride) {
      toggle.dataset.role = ride.id
      const name = toggle.querySelector('span')!
      if (name.textContent !== ride.label) name.textContent = ride.label
    }
    const focusGrab = touch && !!chase && p.seat < 0 && i !== 5 && this.active()
    const reach = canUse && (a.id === 'grab' || a.id === 'help')
    if (focusGrab && !reach) this.use = ''
    const jailButton = !!a?.id.startsWith('jail')
    $('fp').classList.toggle('jailAction', jailButton)
    set(
      'use',
      focusGrab && !reach
        ? grabDelay ? 'Track · ' + grabDelay + 's' : 'Hold Grab to track'
        : canUse
          ? (!touch && jailButton ? 'E  ·  ' : '') + a.label
          : 'Use',
    )
    $('use').hidden = !canUse && !focusGrab
    $('use').classList.toggle('tracking', focusGrab && !reach)
    $('use').classList.toggle(
      'available',
      (focusGrab && reach) || a?.id === 'alley' || a?.id === 'enterVenue' || a?.id === 'visit:enter',
    )
    set(
      'gauge',
      vehicle
        ? (racing ? (tied ? 'Tied P' : 'P') + rank(w, p) + '   ·   ' : '') + Math.round(speed * 3.6) + ' km/h'
        : p.held >= 0
          ? props[perceivedProp(p, p.held)]
          : me.gear.length
            ? wear[me.gear.at(-1)!].name
            : '',
    )
    set(
      'guide',
      !this.active()
        ? 'Spectating ' + names[i]
        : p.kart >= 0 && w.step === 'grid'
          ? launching ? 'Hold W to launch    A / D Steer    Narrow gold pads give a longer boost'
            : 'Wait for green    E Step out    C Mirror    Stay on the gas through bends to charge a drift'
        : racing && p.finish
          ? 'Chequered flag    C Mirror    Waiting for the pack'
        : vehicle
          ? 'W / S Drive     A / D Steer     Space Brake' + (w.step === 'road' ? ' / drift' : '') +
            '     R Reset     Q Centre     C Mirror'
          : p.seat >= 0
            ? w.step === 'road'
              ? 'Drag to look   ·   H   Squeak   ·   Q   Centre   ·   C   Mirror'
              : 'Look around   ·   E   Step out   ·   Q   Face forward'
            : p.swimming
              ? 'WASD Swim   ·   Shift Swim faster   ·   Q Face steps   ·   Space Stroke'
              : 'WASD Move   ·   Shift Sprint   ·   Q Aim   ·   E Use   ·   Space ' + (vault ? 'Vault' : 'Jump') +
                '   ·   J Punch   ·   C Crouch   ·   Z Lie down',
    )
    const riding = p.seat >= 0 && !w.incident && !w.jail && (drive || w.step === 'road' || w.step === 'hunt')
    if (riding && !drive && car.damage) set('gauge', Math.round(Math.abs(car.speed) * 3.6) + ' km/h')
    condition($('gauge'), riding ? car : undefined, drive && !w.raid && this.active(), touch)
    $('fp').classList.toggle('driving', vehicle)
    $('fp').classList.toggle('large', prefs.bigButtons)
    $('fp').classList.toggle('seated', p.seat >= 0 || p.kart >= 0)
    $('fp').classList.toggle(
      'rail',
      vehicle || (p.inside && w.step === 'activity' && [5, 6, 7].includes(w.stop)),
    )
    $('fp').classList.toggle('chasing', !!chase && i !== 5 && this.active())
    activityHUD(w, s, i, now, touch, i === this.me ? this : p)
    if (w.step === 'squad')
      set(
        'guide',
        pursuit
          ? pursuit.kind === 'road'
            ? drive
              ? 'W / S  Drive    A / D  Steer into alley    Space  Brake    E  Assist / Take alley'
              : 'E  Duck    P  Phone'
            : 'W / S  Throttle   A / D  Steer   Space  Brake   ·   Stay ahead of SWAT'
          : hide?.inside
            ? hide.opened !== undefined || hide.exit !== undefined
              ? 'WASD  Move    Shift  Sprint    Break their line of sight'
              : 'Look around    E  Exit    P  Phone'
            : 'C  Crouch    Z  Lie down    E  Hide    Run to break sight',
      )
    if (chase && i === 5 && !touch)
      set(
        'guide',
        'WASD  Dodge    Shift  Sprint    J  Punch    E  Struggle    B  Spend a rush    Space  Jump',
      )
    if (!p.inside && !vehicle && p.seat < 0)
      set(
        'gauge',
        hide?.inside ? '' : p.stance === 'prone' ? 'Prone' : p.stance === 'crouch' ? 'Crouched' : '',
      )
    if (w.step === 'house')
      set(
        'guide',
        recovering
          ? 'Stay still to calm both sleepers. At 100% SWAT arrests you.'
          : 'WASD   Move     Space   Tiptoe     Q   Aim     E   Use     Avoid red toys and boards',
      )
    if (!this.active()) {
      set('guide', '')
      set('notice', '')
    }
    const choice = powerChoice(s.pool, me.status)
    const boost =
      !me.used &&
      this.active() &&
      !recovering &&
      !missed &&
      w.zone !== 3 &&
      (w.step === 'squad' || me.status) &&
      choice !== undefined
        ? '<button data-role="power" title="' +
          ['Clear Brain Freeze', 'Slower detection', 'Save yourself on a miss'][choice] +
          '">' +
          (touch ? 'Use ' : keys.label('KeyF')+' · ') +
          ['Water', 'Warmers', 'Chicken'][choice] +
          '</button>'
        : ''
    const button = (action: string, label: string) =>
      '<button data-role="' + action + '">' + label + '</button>'
    const crouch = button('crouch', p.stance === 'crouch' ? 'Stand' : 'Crouch')
    const prone = button('prone', p.stance === 'prone' ? 'Stand' : 'Lie down')
    const moves =
      '<button data-role="more" aria-expanded="' + $('fp').classList.contains('expanded') + '">Moves</button>'
    const actions = w.incident
      ? button('centre', 'Aim')
      : w.jail
        ? button('centre', 'Aim') + crouch
        : hide?.inside
          ? ''
          : button('centre', 'Aim') +
            (pursuit
              ? ''
              : w.step === 'squad'
                ? (hide ? '' : crouch) + prone
                : p.swimming ? button('jump', 'Stroke') : button('jump', vault ? 'Vault' : 'Jump') +
                  moves +
                  '<div>' +
                  crouch +
                  prone +
                  button('punch', 'Punch') +
                  '</div>')
    const movesBar = $('partyActions')
    if (movesBar.dataset.content !== actions) {
      movesBar.innerHTML = actions
      movesBar.dataset.content = actions
    }
    const tags: string[] = []
    const timed = (end: number | undefined, text: string) => {
      if (end && end > now) tags.push(text + ' ' + Math.ceil((end - now) / 1000) + 's')
    }
    timed(p.focusUntil, 'Easier texts')
    timed(p.boostUntil, 'Boost')
    timed(p.hiddenUntil, 'Hidden')
    timed(p.wobbleUntil, 'Wobble')
    timed(w.scanUntil, w.raid?'Patrol paths':'Red = reporting')
    if (me.status) tags.push(me.status)
    if (i === 5 && p.escapes) tags.push(p.escapes + ' escapes')
    if (p.flairUntil && p.flairUntil > now && p.flair) tags.push(p.flair)
    const stash = p.seat >= 0 && p.held < 0 ? w.loot.find((l) => l.who === -2) : undefined
    const person = a?.id !== 'local:chat' && w.city && neighbour(w, p)
    const talk = person ? button('local:chat', (touch ? '' : keys.label('KeyY')+' · ') + 'Talk to ' + citizen(w, person).name) : ''
    const pocket =
      !this.active() || w.incident || w.jail || w.step === 'places'
        ? ''
        : (tags.length ? '<small>' + tags.join(' · ') + '</small>' : '') +
          talk +
          (focusGrab && canUse && !reach ? button(a.id, a.label) : '') +
          (p.held >= 0
            ? button(
                'item',
                (touch ? '' : keys.label('KeyG')+' · ') +
                  (p.held===35?'Use · ':'') + pickupIcon(perceivedProp(p, p.held)) +
                  ' ' +
                  props[perceivedProp(p, p.held)] +
                  '<small>' +
                  ((p.held===35 && pillHint(s,i)) || effectText(perceivedProp(p, p.held), p.buzz?.doses)) +
                  '</small>',
              ) + (p.seat < 0 && !p.inside && !here && p.kart < 0 ? button('drop', touch ? 'Drop' : keys.label('KeyV')+' · Drop') : '')
            : '') +
          (stash
            ? button('stash', (touch ? 'Take ' : keys.label('KeyT')+' · Take ') + props[perceivedProp(p, stash.id)])
            : '') +
          (p.charges ? button('burst', (touch ? '' : keys.label('KeyB')+' · ') + 'Rush ×' + p.charges) : '')
    // Compare source strings. DOM serialization escapes '&' in effect text and
    // replacing the button on every server tick interrupts a finger mid-tap.
    const inventory = $('pocket')
    if (inventory.dataset.content !== pocket) {
      inventory.dataset.content = pocket
      inventory.innerHTML = pocket
    }
    const viewButton= !w.raid && (p.seat>=0||p.kart>=0) ?
      '<button data-role="camera" aria-label="Rear-view mirror" aria-pressed="'+this.mirrorOn+'">Mirror</button>':''
    const aux =
      pursuit || w.incident || w.jail
        ? ''
        : w.step === 'house' && p.seat < 0 && touch
          ? '<button data-role="Space">Tiptoe</button>'
          : vehicle
            ? '<button data-role="centre" aria-label="Face forward">Centre</button>'+viewButton+'<button data-role="reset" aria-label="Reset vehicle">Reset</button>'
            : p.seat >= 0 && w.step === 'road'
              ? viewButton+'<button data-role="honk">Squeak</button>'
              : viewButton
    // Compare against the original string. Browsers normalize SVG markup
    // when serializing, which could replace a button under a held pointer.
    const controls=$('aux')
    if(controls.dataset.markup!==aux+boost){
      controls.dataset.markup=aux+boost
      controls.innerHTML=aux+boost
    }
    $('aux').classList.toggle('power', !!boost)
    updateScores($('scores'),s,names[this.me],now)
    const n = $('navpoint'),
      y = (this.active() ? this.yaw : p.yaw) + (p.seat >= 0 ? car.yaw : p.kart >= 0 ? p.angle : 0)
    const diff = angle(toward(p, t) - y)
    n.hidden =
      !!(frame && frame.distance <= 22 && p.seat < 0) ||
      !this.active() ||
      !!missed ||
      (!!w.incident && !!a && p.seat < 0) ||
      recovering ||
      w.step === 'squad' ||
      (w.step === 'road' && p.seat >= 0 && !!w.parkedFleet?.[fleetId]) ||
      (!!chase && i === 5) ||
      (p.inside && w.step !== 'house') ||
      (w.step === 'hunt' &&
        !w.incident &&
        (i === 5 ? !errandTarget(w.hunt) || !!a?.id.startsWith('errand:') :
          (!onRoad && (!!w.hunt?.parked[fleetId] || !!w.hunt?.pulling[fleetId])))) ||
      (!!a && w.step !== 'hunt' && w.step !== 'road' && !(focusGrab && !reach)) ||
      w.step === 'places' ||
      (p.seat >= 0 && w.step !== 'road' && w.step !== 'hunt') ||
      (p.kart >= 0 && !racing) ||
      (racing && !!p.finish)
    const shopping = p.phone?.state === 'seeking' && !p.phone.paused && !p.gift
    if(w.city?.job?.target&&w.step==='road'&&!w.jail&&!w.incident)n.hidden=false
    if (this.active() && shopping) n.hidden = !!a?.id.startsWith('buy:')
    if (p.phone && ['visit', 'thanks', 'home'].includes(p.phone.state)) n.hidden = true
    const markerX = clamp(50 + diff * 49, w.step === 'hunt' ? 20 : 13, w.step === 'hunt' ? 80 : 87) + '%'
    n.style.left = w.step === 'road'
      ? 'clamp(var(--route-left, 66px), ' + markerX + ', calc(100% - var(--route-right, 66px)))'
      : markerX
    set(
      'navpoint',
      (diff < -0.68 ? '◀ ' : diff > 0.68 ? '▶ ' : '◆ ') +
        (p.swimming ? 'STEPS  ' : shopping
          ? 'GIFT  '
          : walkingIn
            ? 'ENTER  '
            : onRoad
              ? w.city&&w.step==='road'&&onFootGPS(w,p)?'GPS  ':'RIDE  '
              : w.step === 'hunt' && !w.incident
                ? i===5?'NEXT  ':'VINCE  '
                : '') +
        (dist(p,t)<.5?'Here':Math.round(dist(p, t)) + ' m'),
    )
    if (!w.raid && !(w.step === 'house' && p.inside)) this.map(w, p, t, y, now)
    bedroomHUD(w, i, touch, y)
    raidHUD(w, i, now, y)
    jailHUD(s, i, now, y, this.use, this.me, () => this.send('jailKnock', { seq: ++this.seq, yaw: 0, pitch: 0, steer: 0, go: 0 }))
  }
  map(w: World, p: Driver, t: Point, yaw: number, now: number) {
    const c = ($('map') as HTMLCanvasElement).getContext('2d')!
    c.clearRect(0, 0, 300, 200)
    c.save()
    c.translate(150, 100)
    function line(arr: Point[], color: string, width: number) {
      c.beginPath()
      arr.forEach((pt) => c.lineTo(pt.x, pt.z))
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }
    function dot(q: Point, color: string, r: number) {
      c.fillStyle = color
      c.beginPath()
      c.arc(q.x, q.z, r, 0, Math.PI * 2)
      c.fill()
    }
    if (w.step === 'hunt') {
      const end = Math.max(56, p.x + 10),
        scale = Math.min(3, 264 / (end + 6))
      c.scale(scale, scale)
      c.translate(-end / 2 + 3, 19)
      const routeToVince = Array.from({ length: Math.ceil(end / 2) + 1 }, (_, j) => {
        const x = Math.max(0, end - 2 * j)
        return { x, z: roadZ(x) }
      })
      routeToVince.push({ x: 0, z: 1 })
      line(routeToVince, '#4e697a', 13)
      line(routeToVince, '#ffd04c', 1.6)
      for (const v of w.fleet!) dot(v, '#fff1da', 3.2 / scale)
      const errand=this.me===5 && errandTarget(w.hunt)
      dot(errand||w.people[5], '#261b02', 10 / scale)
      dot(errand||w.people[5], '#ffd04c', 7 / scale)
      c.translate(p.x, p.z)
      c.scale(4 / scale, 4 / scale)
      c.translate(-p.x, -p.z)
    } else if(w.city&&(w.step==='road'||(w.trip>=10&&w.step==='return'))){
      localChart(c,w,p,t)
    } else if (w.step === 'road') {
      const car = p.seat < 0 ? p : vehicleOf(w, p.seat),
        cx = car.x + (!w.stop && car.z > -26 ? 5 : 13)
      c.scale(3.05, 3.05)
      c.translate(-cx, -car.z)
      line(
        [
          { x: 0, z: 20 },
          { x: 0, z: -34 },
        ],
        '#486070',
        10,
      )
      line(
        Array.from({ length: 56 }, (_, j) => {
          const x = Math.max(0, cx - 55 + j * 2)
          return { x, z: roadZ(x) }
        }),
        '#486070',
        12,
      )
      line(route(w), '#ffd04c', 1)
      for (const q of roadBlocks) {
        c.fillStyle = '#ff7245'
        c.fillRect(q.x - 0.65, q.z - q.depth / 2, 1.3, q.depth)
      }
      for (const v of w.fleet!) dot(v, '#fff1da', 1.35)
      dot(t, '#ffd04c', 1.6)
    } else if (!w.stop && ['grid', 'race', 'places'].includes(w.step)) {
      kartChart(c, w, p, t)
    } else if (w.stop) {
      const cx = stopX(w.trip),
        scale = 3.95
      c.scale(scale, scale)
      c.translate(-cx, 24)
      line(
        [
          { x: cx - 50, z: -34 },
          { x: cx + 50, z: -34 },
        ],
        '#486070',
        11,
      )
      line([w.van, destination(w), entrance(w), station(w)], '#ffd04c', 0.8)
      c.strokeStyle = '#fff5'
      c.lineWidth = 0.6
      c.strokeRect(stopX(w.trip) - 10, -24, 20, 20)
      dot(t, '#ffc43c', 1.55)
      dot(w.van, '#faf7e7', 1.5)
      for (const a of w.people) if (a.seat < 0 && !(w.step === 'house' && a.inside)) dot(a, '#f0cc95', 0.83)
    } else {
      c.scale(3.75, 3.75)
      c.translate(-16, 17)
      line(
        [
          { x: -2, z: 8 },
          { x: -2, z: -34 },
          { x: 64, z: -34 },
        ],
        '#486070',
        11,
      )
      line(route(w), '#ffcf43', 0.85)
      dot(destination(w), '#ffc43c', 1.66)
      dot(w.van, '#faf7e7', 1.5)
      for (const a of w.people) if (a.seat < 0) dot(a, '#f0cc95', 0.83)
    }
    if (w.step !== 'road' && w.step !== 'hunt') {
      for (const v of w.fleet!) dot(v, '#fff1da', 1.2)
      for (const l of w.loot) if (l.who === -1) dot(l, '#a4f5fd', 0.64)
      if (w.chase) dot(w.people[5], '#ffd04c', 1.72)
    }
    if ((w.scanUntil || 0) > now && w.watch) {
      for (const q of w.watch.crowd) {
        if (!q.reporting || q.until <= now) continue
        dot(q, '#fff2d6', 2.4)
        dot(q, '#be203f', 2.05)
        c.fillStyle = '#ffffff'
        c.textAlign = 'center'
        c.font = '900 3.6px sans-serif'
        c.fillText('!', q.x, q.z + 1.25)
      }
    }
    if (!w.jail && p.phone && w.step !== 'race')
      for (const shop of shops) {
        if (Math.abs(shop.x - p.x) > 110) continue
        dot(shop, '#102438', 2.4)
        dot(shop, shop.gift === 'flowers' ? '#ff96bf' : '#ffbe7a', 1.92)
        c.fillStyle = '#442639'
        c.font = '900 3px sans-serif'
        c.textAlign = 'center'
        c.fillText(shop.gift === 'flowers' ? '✿' : '♥', shop.x, shop.z + 1)
      }
    c.translate(p.x, p.z)
    c.rotate(yaw)
    c.beginPath()
    c.moveTo(0, -2.5)
    c.lineTo(1.72, 1.63)
    c.lineTo(0, 0.9)
    c.lineTo(-1.72, 1.63)
    c.closePath()
    c.fillStyle = '#5ef4db'
    c.fill()
    c.strokeStyle = '#092034'
    c.lineWidth = 0.4
    c.stroke()
    c.restore()
    if(w.city&&$('fp')?.classList.contains('atlas-available')){
      c.save()
      const touch=$('fp').classList.contains('touch')
      c.fillStyle='#5fe5ce';c.beginPath();c.roundRect(4,159,touch?132:114,37,11);c.fill()
      c.font='900 24px "Barlow Condensed",sans-serif';c.fillStyle='#0c2134';c.textAlign='left'
      c.fillText(touch?'TAP FOR MAP':'M  •  MAP',14,186,114)
      c.restore()
    }
  }
}
