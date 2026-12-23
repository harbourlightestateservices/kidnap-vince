import {keys as gameKeys} from '../bindings'
// Camera selection is strictly local. Changing it must never be sent to the
// room as a move, cancel a held turn or reset a jump on a connected client.
export function sportCamera(stop: number) {
  return (stop >= 53 && stop <= 59) || stop === 63
}

export function preferredView(stop: number): boolean {
  try {
    const value = globalThis.localStorage?.getItem('kvs.view.' + stop)
    if (value === '1' || value === '3') return value === '1'
  } catch {
    // Some browsers disable storage for single-file games.
  }
  return ![53, 54, 56, 63].includes(stop)
}

export class SportCamera {
  private button = document.createElement('button')
  private notice = document.createElement('output')
  first: boolean

  constructor(
    private stop: number,
    root: HTMLElement,
    private blocked: () => boolean,
    private tap: () => void,
  ) {
    this.first = preferredView(stop)
    const b = this.button
    b.type = 'button'
    b.className = 'sportCamera'
    b.innerHTML =
      '<svg viewBox="0 0 24 19" width="21" height="17" aria-hidden="true"><path fill="currentColor" d="M2 3h4l2-3h8l2 3h4q2 0 2 2v12q0 2-2 2H2q-2 0-2-2V5q0-2 2-2Z"/><circle fill="#122b40" cx="12" cy="11" r="6"/><circle fill="#5cf0c9" cx="12" cy="11" r="3"/></svg><span></span><kbd></kbd>'
    this.notice.className = 'cameraNote'
    this.notice.setAttribute('aria-live', 'polite')
    // Browsers can suppress a click during a two-finger gesture or
    // immediately after a flick. Finish the camera tap on release.
    let finger: number | undefined
    let lastTouch = -Infinity
    const activate = () => {
      this.toggle()
      b.blur()
    }
    b.onpointerdown = (e) => {
      e.stopPropagation()
      if (e.pointerType !== 'touch') {
        lastTouch = -Infinity
        return
      }
      if (finger === undefined && !this.blocked()) {
        finger = e.pointerId
        b.setPointerCapture(e.pointerId)
      }
    }
    b.onpointerup = (e) => {
      if (e.pointerType !== 'touch') return
      e.stopPropagation()
      lastTouch = e.timeStamp
      if (e.pointerId !== finger) return
      finger = undefined
      const { left, right, top, bottom } = b.getBoundingClientRect()
      if (e.clientX >= left && e.clientX <= right && e.clientY >= top && e.clientY <= bottom) activate()
    }
    b.onpointercancel = b.onlostpointercapture = (e) => {
      if (e.pointerId === finger) {
        finger = undefined
        lastTouch = e.timeStamp
      }
    }
    b.onclick = (e) => {
      e.stopPropagation()
      // Ignore the follow-up click only. Mouse down resets the guard
      // and keyboard / assistive activations have zero click count.
      if (e.detail && e.timeStamp - lastTouch < 850) return
      activate()
    }
    root.append(b, this.notice)
    document.addEventListener('gamekeys', this.label)
    this.label()
  }
  dispose() {
    document.removeEventListener('gamekeys', this.label)
  }
  private label = () => {
    const key = gameKeys.label('KeyC')
    this.button.querySelector('kbd')!.textContent = key
    this.button.setAttribute('aria-keyshortcuts',key)
    const view = this.first ? 'First person' : 'Third person'
    const target = this.first ? 'third' : 'first'
    this.button.querySelector('span')!.textContent = this.first ? '1st' : '3rd'
    this.button.dataset.view = this.first ? 'first' : 'third'
    this.button.title = view + ' · Switch to ' + target + ' person (' + key + ')'
    this.button.setAttribute('aria-label', view + '. Switch to ' + target + ' person')
  }
  toggle() {
    if (this.blocked()) return
    this.first = !this.first
    this.label()
    try {
      localStorage.setItem('kvs.view.' + this.stop, this.first ? '1' : '3')
    } catch {}
    this.notice.value = this.first ? 'First person' : 'Third person'
    this.notice.getAnimations?.().forEach((a) => a.cancel())
    this.notice.animate?.([{ opacity: 1 }, { opacity: 1, offset: 0.73 }, { opacity: 0 }], 950)
    this.tap()
  }
}
