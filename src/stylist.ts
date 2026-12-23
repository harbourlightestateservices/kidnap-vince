import * as T from 'three'
import type { Stage } from './stage'
import type { Actor } from './actors'
import type { RoomState } from '../shared/data'
import { decodeStyle, encodeStyle, normalizeStyle, styleOptions, type StyleField } from '../shared/style'
import { swatches } from './stylist-colors'
import { career, earned } from './career'
import { availableStyle, rewards, shuffled } from './stylist-looks'
import './stylist.css'

type Send = (type: 'style', value: string) => void
type Notify = (message: string) => void
type Look = { name: string; style: string }

const tabs = {
  Face: ['skin', 'eyes', 'expression', 'glasses', 'ears'],
  Hair: ['cut', 'hair', 'beard', 'whiskers'],
  Body: ['build', 'fit', 'idle', 'walk', 'tattoo', 'ink'],
  Gear: ['hat', 'hatColor', 'wrist', 'metal'],
  Clothes: ['shirt', 'print', 'pants', 'legs', 'shoes', 'footwear', 'trim'],
  Layers: ['jacket', 'jacketColor', 'neck'],
  Saved: [],
} as const
type Tab = keyof typeof tabs
const labels: Record<StyleField, string> = {
  skin: 'Skin tone',
  eyes: 'Eye colour',
  glasses: 'Eyewear',
  ears: 'Ears',
  cut: 'Haircut',
  hair: 'Hair & eyebrows',
  beard: 'Facial hair',
  whiskers: 'Beard colour',
  hat: 'Headwear',
  hatColor: 'Hat colour',
  wrist: 'Wrist',
  metal: 'Metal finish',
  shirt: 'Shirt',
  print: 'Print',
  pants: 'Pants',
  shoes: 'Shoes',
  jacket: 'Outerwear',
  jacketColor: 'Jacket colour',
  legs: 'Trouser style',
  footwear: 'Footwear',
  neck: 'Neckwear',
  build: 'Build',
  fit: 'Clothing fit',
  tattoo: 'Forearm tattoos',
  ink: 'Ink colour',
  expression: 'Expression',
  idle: 'Idle stance',
  walk: 'Walk',
  trim: 'Trim colour',
}
// Outfit shortcuts leave the player's face, hair, headwear and jewellery alone.
const sets = [
  {
    label: 'Home team',
    look: {
      shirt: 2,
      print: 0,
      jacket: 1,
      jacketColor: 11,
      pants: 1,
      legs: 1,
      shoes: 3,
      footwear: 1,
      neck: 1,
    },
  },
  {
    label: 'Summit',
    look: {
      shirt: 1,
      print: 8,
      jacket: 2,
      jacketColor: 4,
      pants: 6,
      legs: 2,
      shoes: 12,
      footwear: 2,
      neck: 3,
    },
  },
  {
    label: 'Wharf',
    look: {
      shirt: 2,
      print: 1,
      jacket: 3,
      jacketColor: 7,
      pants: 8,
      legs: 3,
      shoes: 1,
      footwear: 3,
      neck: 0,
    },
  },
  {
    label: 'Black tie',
    look: {
      shirt: 2,
      print: 0,
      jacket: 4,
      jacketColor: 1,
      pants: 1,
      legs: 0,
      shoes: 1,
      footwear: 0,
      neck: 2,
    },
  },
]
const icons: Record<string, string> = {
  Face: 'M5 11V9a7 7 0 0 1 14 0v2m-14 0q-4 0-1 4l1 1q7 12 14 0l1-1q3-4-1-4M9 11v1m6-1v1m-5 4q2 2 4 0',
  Hair: 'M4 18Q1 6 7 6L6 3q4 0 6 2l3-3 1 3q7 1 4 13l-3-7q-5 2-10 0z',
  Body: 'M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M4 17v-5q8-6 16 0v5m-12-3v7m8-7v7M8 20h8',
  Gear: 'M4 14v-3a8 8 0 1 1 16 0v3M3 13h18l-4 5H2zM12 5v4',
  Clothes: 'M8 3q4 6 8 0l6 4-3 5-3-2v11H8V10l-3 2-3-5z',
  Layers: 'M7 5l3-2 2 4 2-4 3 2 3 3 2 11-4 1-2-9v10H8V11L6 20l-4-1 2-11zM12 7v14m-2-6-1 1m5-1 1 1',
  Saved: 'M5 3h14v18l-7-5-7 5z',
  undo: 'M8 5 3 10l5 5M4 10h10q7 0 7 5t-7 5h-2',
  turn: 'M16 5l4 4-4 4M20 9H9a5 5 0 1 0 0 10h6',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4m-4 4v2',
  reset: 'M5 5v6h6M5 11a8 8 0 1 1 1 6',
  random: 'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3',
  close: 'M5 5l14 14M5 19 19 5',
  check: 'M4 12l5 5L20 6',
  left: 'M14 5 7 12l7 7',
  right: 'm10 5 7 7-7 7',
  move: 'M8 3a4 4 0 1 0 8 0M12 8v6l-6 7m6-7 6 7M3 9l9 2 9-2',
  zoom: 'M16 16l5 5M10 6v8m-4-4h8m4 0a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  remove: 'M4 6h16M9 3h6M6 6l1 15h10l1-15M10 10v7m4-7v7',
}
const icon = (key: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`
const hex = (c: number) => '#' + c.toString(16).padStart(6, '0')
const wornKey = (name: string) => 'kvs.style.' + name
const savedKey = 'kvs.looks.v1'
function read(key: string) {
  try {
    return localStorage.getItem(key) || ''
  } catch {
    return ''
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}
function looks(): Look[] {
  try {
    const rows: unknown = JSON.parse(read(savedKey))
    return Array.isArray(rows)
      ? rows
          .filter(
            (r) =>
              r &&
              typeof r.name === 'string' &&
              r.name.length <= 22 &&
              typeof r.style === 'string' &&
              normalizeStyle(r.style) === r.style,
          )
          .slice(0, 12)
      : []
  } catch {
    return []
  }
}

function lightStage(stage: Stage) {
  const scene = new T.Scene()
  scene.add(stage.sun.clone(), stage.sky.clone(), stage.rim.clone())
  return scene
}
const basePortraits = new Map<string, string>()
const portraitStyles = new Map<string, string>()
// Only redraw changed faces. This also refreshes other players' lobby cards
// without six extra WebGL contexts or resetting the lobby form.
function updatePortraits(stage: Stage, portraits: Record<string, string>) {
  const { gl, s } = stage
  let changed = false
  for (const [i, actor] of stage.actors.entries()) {
    const name = actor.name,
      value = s?.players[i]?.style || ''
    if (!portraits[name] || actor.missing || (portraitStyles.get(name) || '') === value) continue
    const style = normalizeStyle(value)
    if (!basePortraits.has(name)) basePortraits.set(name, portraits[name])
    portraitStyles.set(name, style)
    if (!style) portraits[name] = basePortraits.get(name)!
    else {
      const scene = lightStage(stage),
        cam = new T.PerspectiveCamera(27, 1, 0.01, 10)
      const y = actor.height - 0.183
      const parent = actor.root.parent!
      scene.add(actor.root)
      actor.root.visible = true
      actor.root.position.set(0, 0, 0)
      actor.root.rotation.set(0, -0.18, 0)
      actor.fit([], -1, style)
      actor.animate(0, 'portrait')
      cam.position.set(0, y + 0.03, 1.22)
      cam.lookAt(0, y, 0)
      const cv = document.createElement('canvas')
      cv.width = cv.height = 224
      const size = Math.min(224, stage.canvas.width, stage.canvas.height)
      gl.setViewport(0, 0, size / gl.getPixelRatio(), size / gl.getPixelRatio())
      gl.render(scene, cam)
      cv.getContext('2d')!.drawImage(stage.canvas, 0, stage.canvas.height - size, size, size, 0, 0, 224, 224)
      portraits[name] = cv.toDataURL('image/webp', 0.9)
      gl.setViewport(0, 0, innerWidth, innerHeight)
      parent.add(actor.root)
      actor.root.visible = false
    }
    const img = document.querySelector<HTMLImageElement>('[data-claim="' + name + '"] img')
    if (img) img.src = portraits[name]
    changed = true
  }
  if (changed) stage.painted = ''
}

let editor: Editor | undefined
let seat = ''
export function restoreStyle(state: RoomState, me: string, room: string, send: Send) {
  if (editor && (state.phase !== 'LOBBY' || editor.actor.name !== me)) editor.close()
  const id = state.phase === 'LOBBY' && me ? room + '/' + me : ''
  if (seat === id) return
  seat = id
  if (!seat) return
  const saved = availableStyle(read(wornKey(me)), earned(career()).length)
  const current = state.players.find((p) => p.id === me)
  if (saved && current && !current.style) send('style', saved)
}

export function openStylist(stage: Stage, send: Send, notify: Notify) {
  const actor = stage.actors.find((a) => a.name === stage.me)
  if (!actor || !stage.ready || stage.s?.phase !== 'LOBBY' || editor) return
  if (actor.missing) return notify('This model is still unavailable. Reload to try again.')
  editor = new Editor(stage, actor, send, notify)
}

export function invalidateStylist() {
  if (editor) editor.dirty = true
}

export function renderStylist(stage: Stage, t: number, portraits?: Record<string, string>) {
  if (editor && (stage.s?.phase !== 'LOBBY' || editor.actor.name !== stage.me)) editor.close()
  if (editor) {
    editor.frame(t)
    return true
  }
  if (portraits && (!stage.s || stage.s.phase === 'LOBBY')) updatePortraits(stage, portraits)
  return false
}

const patchCount = (n: number) => n + (n === 1 ? ' patch' : ' patches')
function options(field: StyleField, selected: number, count: number) {
  const colors = (swatches as Partial<Record<StyleField, number[]>>)[field]
  return `<fieldset class="stylist-field" data-field="${field}"><legend>${labels[field]} <span>${styleOptions[field][selected]}</span></legend>
  <div role="toolbar" aria-label="${labels[field]}" class="${colors ? 'stylist-swatches' : 'stylist-choices'}">${styleOptions[field]
    .map((label, index) => {
      const color = colors?.[index]
      const rgb = new T.Color(color || 0)
      const light = 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b > 0.216
      const reward = rewards.find(r => r.field === field && r.index === index)
      const locked = reward && reward.patches > count ? patchCount(reward.patches) : ''
      const title = locked ? label + ' · Unlock with ' + locked : label
      const mark = locked ? `<small>${icon('lock')}${locked}</small>` : ''
      return `<button type="button" data-option="${index}" title="${title}" aria-label="${title}"
        aria-pressed="${index === selected}" tabindex="${index === selected ? 0 : -1}" ${locked ? 'disabled' : ''}
        ${colors ? `style="--paint:${color ? hex(color) : 'transparent'};--tick:${light ? '#0c2132' : 'white'}"` : ''}>${colors ? icon(color ? 'check' : 'reset') : label + mark}</button>`
    })
    .join('')}</div></fieldset>`
}

class Editor {
  readonly patches = earned(career()).length
  dialog = document.createElement('dialog')
  scene: T.Scene
  cam = new T.PerspectiveCamera(27, 1, 0.02, 12)
  tab: Tab = 'Face'
  draft: string
  history: string[] = []
  savedName = ''
  view: string = 'Face'
  angle = -0.12
  pose = 'idle'
  dirty = true
  body: HTMLElement
  window: HTMLElement
  lastRect: DOMRect | undefined
  observer: ResizeObserver
  held?: { x: number; angle: number }
  private centre = new T.Vector3()
  private elbow = new T.Vector3()
  constructor(
    public stage: Stage,
    public actor: Actor,
    private send: Send,
    private notify: Notify,
  ) {
    this.draft = availableStyle(stage.s?.players.find((p) => p.id === actor.name)?.style, this.patches)
    this.scene = lightStage(stage)
    this.scene.add(actor.root)
    actor.root.visible = true
    actor.root.position.set(0, 0, 0)
    const d = this.dialog
    d.className = 'stylist'
    d.setAttribute('aria-labelledby', 'stylist-title')
    d.setAttribute('aria-describedby', 'stylist-help')
    d.innerHTML = `
      <section class="stylist-preview">
        <div class="stylist-head"><h2 id="stylist-title"><span class="sr">Customize </span><em>${actor.name}</em></h2>
        <button data-do="undo" aria-label="Undo change" title="Undo change (Ctrl+Z)" disabled>${icon('undo')}</button>
        <button data-do="close" aria-label="Cancel changes" title="Cancel changes">${icon('close')}</button></div>
        <div class="stylist-window" role="group" aria-label="Character preview. Drag to rotate">
          <button data-do="left" aria-label="Turn left">${icon('left')}</button>
          <button data-do="right" aria-label="Turn right">${icon('right')}</button>
        </div>
        <div class="stylist-view">
          <label>${icon('zoom')}<select aria-label="Zoom" id="stylist-zoom"><option>Face</option><option>Full body</option><option>Shirt</option><option>Arms</option><option>Shoes</option></select></label>
          <button data-do="turn" aria-label="Turn around" title="Turn around">${icon('turn')}</button>
          <label>${icon('move')}<select id="stylist-pose" aria-label="Pose"><option value="idle">Idle</option><option value="wave">Wave</option><option value="walk">Walk</option><option value="run">Sprint</option><option value="jump">Jump</option><option value="cheer">Cheer</option><option value="phone">Phone</option><option value="sit">Sit</option></select></label>
        </div>
      </section>
      <section class="stylist-tools" aria-label="Appearance">
        <div class="stylist-top"><h2>Customize</h2><small>Drag to turn · ${patchCount(this.patches)}</small></div>
        <p class="sr" id="stylist-help">Use arrow keys to change panels and options. Tab moves to the next control. Ctrl+Z undoes a change.</p>
        <p class="sr" id="stylist-status" role="status"></p>
        <div class="stylist-tabs" role="tablist" aria-label="Customize">${(Object.keys(tabs) as Tab[]).map((key) =>
          `<button role="tab" id="style-${key}" aria-controls="stylist-panel" data-tab="${key}" tabindex="${key === this.tab ? 0 : -1}" aria-selected="${key === this.tab}">${icon(key)}${key}</button>`).join('')}</div>
        <div class="stylist-body" id="stylist-panel" role="tabpanel" aria-labelledby="style-Face"></div>
        <footer>
          <button data-do="reset">${icon('reset')}Reset</button>
          <button data-do="random">${icon('random')}Shuffle</button>
          <button data-do="wear" class="yellow">Wear look ${icon('check')}</button>
        </footer>
      </section>`
    this.body = d.querySelector('.stylist-body')!
    this.window = d.querySelector('.stylist-window')!
    this.observer = new ResizeObserver(() => {
      this.dirty = true
    })
    this.observer.observe(this.window)
    this.fill()
    d.addEventListener('click', (e) => this.action(e))
    d.addEventListener('cancel', (e) => {
      e.preventDefault()
      this.close()
    })
    d.addEventListener('keydown', e => this.key(e))
    d.addEventListener('change', (e) => {
      const el = e.target as HTMLSelectElement
      if (el.id === 'stylist-zoom') this.zoom(el.value)
      if (el.id === 'stylist-pose') {
        this.pose = el.value
        if (this.pose !== 'idle') this.zoom('Full body')
      }
      this.dirty = true
    })
    const w = this.window
    w.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || (e.target as Element).closest('button')) return
      this.held = { x: e.clientX, angle: this.angle }
      w.setPointerCapture(e.pointerId)
    })
    w.addEventListener('pointermove', (e) => {
      if (!this.held || !e.isPrimary) return
      this.angle = this.held.angle + ((e.clientX - this.held.x) * Math.PI * 2) / Math.max(200, w.clientWidth)
      this.dirty = true
    })
    w.addEventListener('lostpointercapture', () => {
      this.held = undefined
    })
    document.body.dataset.styling = ''
    document.body.append(d)
    d.showModal()
    d.querySelector<HTMLButtonElement>('[data-tab="Face"]')!.focus({ preventScroll: true })
  }
  close() {
    if (editor !== this) return
    this.observer.disconnect()
    this.stage.scene.add(this.actor.root)
    this.stage.painted = ''
    this.dialog.close()
    this.dialog.remove()
    delete document.body.dataset.styling
    editor = undefined
    document.querySelector<HTMLButtonElement>('[data-act="style"]')?.focus({ preventScroll: true })
  }
  key(e: KeyboardEvent) {
    e.stopPropagation()
    const target = e.target as HTMLElement
    if (target.matches('input,select')) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      this.undo()
      return
    }
    const row = target.closest('[role=toolbar],[role=tablist]')
    if (!row || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const buttons = [...row.querySelectorAll<HTMLButtonElement>('button:enabled')]
    const i = buttons.findIndex(b => b === target)
    const step = e.key === 'ArrowLeft' ? -1 : 1
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : (i + step + buttons.length) % buttons.length
    buttons[next].focus({ preventScroll: true })
    buttons[next].scrollIntoView({ block: 'nearest' })
    buttons[next].click()
  }
  change(next: string) {
    if (next === this.draft) return
    this.history.push(this.draft)
    if (this.history.length > 32) this.history.shift()
    this.dialog.querySelector<HTMLButtonElement>('[data-do=undo]')!.disabled = false
    this.draft = next
  }
  undo() {
    const previous = this.history.pop()
    if (previous === undefined) return
    const undo = this.dialog.querySelector<HTMLButtonElement>('[data-do=undo]')!
    const focus = document.activeElement
    const field = focus?.closest<HTMLElement>('[data-field]')?.dataset.field
    this.draft = previous
    this.refresh()
    undo.disabled = !this.history.length
    if (field) this.body.querySelector<HTMLButtonElement>('[data-field=' + field + '] [aria-pressed=true]')?.focus()
    else if (undo.disabled && focus === undo) this.dialog.querySelector<HTMLButtonElement>('[aria-selected=true]')?.focus()
    this.dialog.querySelector('#stylist-status')!.textContent = 'Restored the previous look.'
  }
  zoom(value: string) {
    if (value === 'Arms' && this.view !== value) this.angle = -0.49
    else if (this.view === 'Arms' && value !== this.view) this.angle = -0.12
    this.view = value
    this.dialog.querySelector<HTMLSelectElement>('#stylist-zoom')!.value = value
    if (value !== 'Full body') {
      this.pose = 'idle'
      this.dialog.querySelector<HTMLSelectElement>('#stylist-pose')!.value = 'idle'
    }
    this.dirty = true
  }
  fill() {
    const style = decodeStyle(this.draft)
    if (this.tab === 'Saved') this.saved()
    else {
      this.body.innerHTML =
        tabs[this.tab].map((key) => options(key, style[key], this.patches)).join('') +
        (this.tab === 'Clothes'
          ? '<p>The crew vote sets your shirt for the night. Your personal shirt stays saved. Trim colours carry through to your jacket and shoes.</p>'
          : this.tab === 'Layers'
            ? this.outfits()
            : this.tab === 'Gear'
              ? '<p>Hats cover your haircut. Party gear can take its place during the game.</p>'
              : this.tab === 'Body'
                ? '<p>Tattoos roll your sleeves up. Your stance and walk change your moves and keep your speed the same.</p>'
              : '')
    }
    this.dirty = true
  }
  refresh() {
    if (this.tab === 'Saved') this.saved()
    else {
      // Keep the original controls, scroll position and keyboard focus when
      // trying on a colour. Update related choices, such as hat and haircut.
      const style = decodeStyle(this.draft)
      for (const group of this.body.querySelectorAll<HTMLElement>('[data-field]')) {
        const key = group.dataset.field as StyleField
        const active = group.querySelector<HTMLButtonElement>('[aria-pressed=true]')!
        if (Number(active.dataset.option) === style[key]) continue
        active.setAttribute('aria-pressed', 'false')
        active.tabIndex = -1
        const next = group.querySelector<HTMLButtonElement>('[data-option="' + style[key] + '"]')!
        next.setAttribute('aria-pressed', 'true')
        next.tabIndex = 0
        group.querySelector('legend span')!.textContent = styleOptions[key][style[key]]
      }
    }
    this.dirty = true
  }
  outfits() {
    return `<fieldset class="stylist-field" data-outfits>
    <legend>Complete outfits<span>Clothes only</span></legend>
    <div class="stylist-sets">${sets
      .map(({ label, look }, index) => {
        const colors = [look.jacketColor, look.shirt, look.pants].map((i) => hex(swatches.shirt[i]))
        return `<button type="button" data-set="${index}"><i style="--coat:${colors[0]};--tee:${colors[1]};--pants:${colors[2]}"></i>${label}</button>`
      })
      .join('')}</div>
    </fieldset><p>Your jacket stays on over the crew shirt. Prizes take priority over matching accessories.</p>
    <p><b>Career gear · ${patchCount(this.patches)}</b><br>Finish scored nights to earn patches. Unlock the ship wheel at 1, two-tone shoes at 4 and the Headliner jacket at 8.</p>`
  }
  saved() {
    const current = looks()
    this.body.innerHTML = `<form class="stylist-save"><label for="stylist-name">Name this look</label>
      <input id="stylist-name" maxlength="22" placeholder="Friday night" autocomplete="off" required>
      <button type="submit" class="blue">Save</button></form>
      <p role="status">Saved on this device. Wear a look with any character.</p>`
    const input = this.body.querySelector('input')!
    const form = this.body.querySelector('form')!
    const message = this.body.querySelector('p')!
    const match = () =>
      current.findIndex((row) => row.name.toLowerCase() === input.value.trim().toLowerCase())
    const update = () => {
      this.savedName = input.value
      form.querySelector('button')!.textContent = match() === -1 ? 'Save' : 'Update'
    }
    input.value = this.savedName
    input.oninput = update
    update()
    form.onsubmit = (e) => {
      e.preventDefault()
      const name = input.value.trim().slice(0, 22)
      if (!name) {
        message.textContent = 'Enter a name for this look.'
        input.focus()
        return
      }
      const next = current.filter((_, i) => i !== match())
      if (next.length >= 12) {
        message.textContent = 'All 12 slots are full. Update or remove a look first.'
        return
      }
      next.unshift({ name, style: this.draft })
      if (!write(savedKey, JSON.stringify(next))) {
        message.textContent = 'Storage unavailable. You can still wear this look.'
        return
      }
      this.savedName = ''
      this.saved()
      this.body.querySelector('p')!.textContent = name + ' saved on this device.'
      this.body.querySelector<HTMLButtonElement>('[data-look="0"]')!.focus({ preventScroll: true })
    }
    current.forEach((row, i) => {
      const data = decodeStyle(row.style),
        block = document.createElement('div')
      block.className = 'stylist-saved'
      block.innerHTML = `<button data-look="${i}" aria-pressed="${row.style === this.draft}"><i></i><span></span>${icon('check')}</button>
        <button data-remove="${i}">${icon('remove')}</button>`
      block.querySelector('span')!.textContent = row.name
      block.querySelector('i')!.style.background =
        `linear-gradient(125deg,${hex(swatches.shirt[data.shirt] || 0x23978c)} 50%,${hex(swatches.pants[data.pants] || 0x14253a)} 50%)`
      const remove = block.querySelector<HTMLButtonElement>('[data-remove]')!
      remove.setAttribute('aria-label', 'Remove ' + row.name)
      remove.onclick = () => {
        if (remove.dataset.confirm !== 'yes') {
          remove.dataset.confirm = 'yes'
          remove.textContent = 'Delete?'
          remove.setAttribute('aria-label', 'Confirm removal of ' + row.name)
          return
        }
        if (write(savedKey, JSON.stringify(current.filter((_, j) => i !== j)))) this.saved()
        else message.textContent = 'Storage unavailable.'
      }
      this.body.append(block)
    })
  }
  action(e: MouseEvent) {
    e.stopPropagation()
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!button || button.disabled) return
    const { tab, option, look, do: act } = button.dataset
    if (tab) {
      this.tab = tab as Tab
      for (const b of this.dialog.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
        b.setAttribute('aria-selected', String(b === button))
        b.tabIndex = b === button ? 0 : -1
      }
      this.body.setAttribute('aria-labelledby', button.id)
      this.zoom(['Body', 'Clothes', 'Layers', 'Saved'].includes(this.tab) ? 'Full body' : 'Face')
      this.body.scrollTop = 0
      this.fill()
    } else if (button.dataset.set !== undefined) {
      const index = Number(button.dataset.set)
      this.change(encodeStyle({ ...decodeStyle(this.draft), ...sets[index].look }))
      this.zoom('Full body')
      this.refresh()
    } else if (option !== undefined) {
      const field = button.closest<HTMLElement>('[data-field]')!.dataset.field as StyleField
      const style = decodeStyle(this.draft)
      style[field] = Number(option)
      if (field === 'jacketColor' && style.jacketColor && !style.jacket) style.jacket = 1
      if (field === 'cut' && style.cut > 0) style.hat = 1
      if (
        field === 'hatColor' &&
        (style.hat === 1 || (!style.hat && !['Brody', 'Grant', 'Vince'].includes(this.actor.name)))
      )
        style.hat = 2
      const necklace = [1, 4, 5].includes(style.neck)
      if (field === 'metal' && !style.wrist && !style.ears && style.glasses < 2 && style.hat < 2 && !necklace)
        style.wrist = 1
      if (field === 'ink' && !style.tattoo) style.tattoo = 1
      if (field === 'trim' && style.trim && !style.jacket && !style.print && !style.footwear && !style.legs)
        style.print = 1
      this.change(encodeStyle(style))
      if (field === 'idle' || field === 'walk') {
        this.zoom('Full body')
        this.pose = field
        this.dialog.querySelector<HTMLSelectElement>('#stylist-pose')!.value = field
      } else if (['build', 'fit', 'pants', 'legs'].includes(field)) this.zoom('Full body')
      else if (['wrist', 'tattoo', 'ink'].includes(field) || (field === 'metal' && style.wrist)) this.zoom('Arms')
      else if (field === 'metal' && necklace) this.zoom('Shirt')
      else if (field === 'trim') this.zoom(style.jacket || style.print ? 'Shirt' : style.footwear ? 'Shoes' : 'Full body')
      else if (['shirt', 'print', 'jacket', 'jacketColor', 'neck'].includes(field)) this.zoom('Shirt')
      else if (field === 'shoes' || field === 'footwear') this.zoom('Shoes')
      else this.zoom('Face')
      this.refresh()
    } else if (look !== undefined) {
      const row = looks()[Number(look)]
      if (row) {
        this.change(availableStyle(row.style, this.patches))
        this.zoom('Full body')
        this.refresh()
        if (row.style !== this.draft) this.body.querySelector('p')!.textContent =
          'Some gear is locked. Earn more career patches to wear the complete look.'
        this.body.querySelector<HTMLButtonElement>('[data-look="' + look + '"]')?.focus({ preventScroll: true })
      }
    } else if (act === 'undo') this.undo()
    else if (act === 'turn' || act === 'left' || act === 'right') {
      this.angle += act === 'turn' ? Math.PI : act === 'right' ? Math.PI * 0.25 : -Math.PI * 0.25
      this.dirty = true
    } else if (act === 'close') this.close()
    else if (act === 'wear') {
      const style = availableStyle(this.draft, this.patches)
      const saved = write(wornKey(this.actor.name), style)
      this.send('style', style)
      this.close()
      if (!saved) this.notify('Applied for this room. Local storage is unavailable.')
    } else if (act === 'reset' || act === 'random') {
      this.change(act === 'reset' ? '' : shuffled(this.patches))
      if (act === 'random') this.zoom('Full body')
      this.angle = -0.12
      this.refresh()
    }
  }
  frame(t: number) {
    const { stage, actor } = this
    const still = stage.reduced || this.view === 'Arms' || (stage.software && this.pose === 'idle')
    if (!this.dirty && still) return
    if (this.dirty) this.lastRect = this.window.getBoundingClientRect()
    this.dirty = false
    const { left, bottom, width, height } = this.lastRect!
    if (width < 1 || height < 1) return
    const ratio = width / height,
      arms = this.view === 'Arms' && !!actor.j.handL
    let y = actor.height * 0.51, size = 2.19, minWidth = 1.1
    if (this.view === 'Face') {
      y = actor.height - 0.15
      size = 0.535
      minWidth = 0.51
    } else if (this.view === 'Shirt') {
      y = actor.height * 0.739
      size = 1.246
    } else if (this.view === 'Shoes') {
      y = 0.218
      size = 0.548
      minWidth = 0.77
    } else if (arms) {
      size = 0.496
      minWidth = 0.44
    } else if (this.pose === 'jump') {
      y = 1.22
      size = 2.74
    }
    const distance = Math.max(size, minWidth / ratio) / (2 * Math.tan((this.cam.fov * Math.PI) / 360))
    // Extend the portrait under the zoom controls, preserving the centre
    // of the drag area and avoiding a hard crop across the shoulders.
    const extra = this.view === 'Face' ? Math.min(74, Math.max(0, innerHeight - bottom)) : 0
    this.cam.setViewOffset(width, height, 0, 0, width, height + extra)
    const walking = this.pose === 'walk',
      running = this.pose === 'run',
      jump = this.pose === 'jump'
    const u = stage.reduced ? 0.5 : (t % 1.6) / 0.68
    const lift = jump && u <= 1 ? 2.36 * u * (1 - u) : 0
    actor.root.rotation.set(0, this.angle, 0)
    actor.root.position.set(0, lift, 0)
    actor.fit([], -1, this.draft)
    actor.animate(
      still ? 0 : t,
      arms ? 'portrait' : walking || running ? 'jog' : jump ? 'idle' : this.pose,
      0,
      walking ? 1.7 : running ? 5.6 : 0,
      lift,
    )
    // Track the fitted arm as the player rotates the model. This works
    // across the six different builds without moving a joint for display.
    const centre = this.centre.set(0, y, 0)
    if (arms) actor.j.handL.getWorldPosition(centre).lerp(actor.j.forearmL.getWorldPosition(this.elbow), 0.45)
    this.cam.position.copy(centre)
    this.cam.position.y += 0.024
    this.cam.position.z += distance
    this.cam.lookAt(centre)
    const gl = stage.gl
    gl.setViewport(left, innerHeight - bottom - extra, width, height + extra)
    gl.render(this.scene, this.cam)
    gl.setViewport(0, 0, innerWidth, innerHeight)
  }
}
