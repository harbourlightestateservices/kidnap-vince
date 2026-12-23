import { afterEach, expect, it, vi } from 'vitest'
import { SportCamera } from '../src/festival/sport-camera'

function setup() {
  const button = {
    dataset: {},
    setAttribute() {},
    querySelector: () => ({}),
    blur() {},
    getBoundingClientRect: () => ({ left: 20, top: 30, right: 84, bottom: 82 }),
    setPointerCapture() {},
    remove() {},
  } as unknown as HTMLButtonElement
  vi.stubGlobal('document', {
    createElement: (tag: string) => (tag === 'button' ? button : { remove() {}, setAttribute() {} }),
    addEventListener() {},
    removeEventListener() {},
  })
  const tap = vi.fn()
  const blocked = vi.fn(() => false)
  const camera = new SportCamera(56, { append() {} } as unknown as HTMLElement, blocked, tap)
  const event = (params = {}) =>
    ({
      pointerId: 7,
      pointerType: 'touch',
      clientX: 60,
      clientY: 43,
      detail: 1,
      timeStamp: 600,
      stopPropagation() {},
      preventDefault() {},
      ...params,
    }) as unknown as PointerEvent
  return { button, camera, tap, event, blocked }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

it('toggles on a completed touch even if the browser suppresses click after a flick', () => {
  const { button, camera, tap, event } = setup()
  button.onpointerdown!(event())
  expect(camera.first).toBe(false)
  button.onpointerup?.(event())
  expect(camera.first).toBe(true)
  button.onclick!(event({ timeStamp: 725 }))
  expect(camera.first).toBe(true)
  expect(tap).toHaveBeenCalledTimes(1)
  camera.dispose()
})

it('ignores a drag off the icon, a cancellation and a touch interrupted by an overlay', () => {
  const { button, camera, tap, event, blocked } = setup()
  button.onpointerdown!(event())
  button.onpointerup?.(event({ clientY: 151 }))
  button.onclick!(event({ clientY: 151 }))
  button.onpointerdown!(event())
  button.onpointercancel?.(event())
  button.onpointerup?.(event())
  button.onpointerdown!(event())
  blocked.mockReturnValue(true)
  button.onpointerup?.(event())
  blocked.mockReturnValue(false)
  button.onclick!(event())
  expect(camera.first).toBe(false)
  expect(tap).not.toHaveBeenCalled()
  camera.dispose()
})

it('allows an immediate mouse click and keyboard activation after a touch', () => {
  const { button, camera, tap, event } = setup()
  button.onpointerdown!(event())
  button.onpointerup?.(event())
  button.onclick!(event({ detail: 0, pointerType: '' }))
  expect(camera.first).toBe(false)
  const mouse = event({ pointerType: 'mouse' })
  button.onpointerdown!(mouse)
  button.onpointerup?.(mouse)
  expect(camera.first).toBe(false)
  button.onclick!(mouse)
  expect(tap).toHaveBeenCalledTimes(3)
  camera.dispose()
})
