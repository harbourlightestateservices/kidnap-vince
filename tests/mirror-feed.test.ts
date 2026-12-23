import { it, describe, expect, vi, afterEach } from 'vitest'
import * as T from 'three'
import { Mirror } from '../src/mirror.ts'

function rig(width = 201, height = 443, ratio = 0.625) {
  const screen = new T.PerspectiveCamera(62, 1, 0.04, 100)
  const scene = new T.Scene()
  scene.add(screen)
  const region = new T.Vector4(2, 1, 170, 300)
  const clip = new T.Vector4(7, 2, 140, 100)
  let clipped = false
  const start = () => [region.toArray(), clip.toArray(), clipped, gl.shadowMap.autoUpdate, screen.visible]
  const frames: T.Texture[] = []
  const gl = {
    getPixelRatio: () => ratio,
    getDrawingBufferSize: (v: T.Vector2) => v.set(width, height),
    getViewport: (v: T.Vector4) => v.copy(region),
    getScissor: (v: T.Vector4) => v.copy(clip),
    getScissorTest: () => clipped,
    setScissorTest: (on: boolean) => (clipped = on),
    setViewport: (x: T.Vector4 | number, y: number, w: number, h: number) =>
      typeof x === 'number' ? region.set(x, y, w, h) : region.copy(x),
    setScissor: (x: T.Vector4 | number, y: number, w: number, h: number) =>
      typeof x === 'number' ? clip.set(x, y, w, h) : clip.copy(x),
    shadowMap: { autoUpdate: true },
    render: () => {
      expect(clipped).toBe(true)
      expect(region.equals(clip)).toBe(true)
      expect(screen.visible).toBe(false)
      expect(gl.shadowMap.autoUpdate).toBe(false)
    },
    copyFramebufferToTexture: (texture: T.FramebufferTexture) => {
      const box = texture.image as { width: number; height: number }
      expect(box.width).toBeLessThanOrEqual(width)
      expect(box.height).toBeLessThanOrEqual(height)
      expect(box.width).toBe(Math.round(region.z * ratio))
      expect(box.height).toBe(Math.round(region.w * ratio))
      expect(texture.isFramebufferTexture).toBe(true)
      frames.push(texture)
    },
  }
  const mirror = new Mirror()
  const draw = (at: number, low = true) =>
    mirror.draw(
      gl as unknown as T.WebGLRenderer,
      scene,
      screen,
      { x: 774.93, y: 1.45, z: -38.35, yaw: -1.48, id: 'driver', street: true, behind: 2.1 },
      at,
      low,
      true,
    )
  return { draw, frames, gl, start }
}

describe('cabin rear lens', () => {
  afterEach(() => vi.unstubAllGlobals())
  it.each([
    [201, 443, 0.625],
    [392, 179, 1],
    [980, 511, 1.5],
    [113, 45, 0.41],
  ])('shares the main shader path on %i by %i at %f scale', (width, height, ratio) => {
    const { start, frames, draw } = rig(width, height, ratio)
    const saved = start()
    vi.stubGlobal('innerWidth', width / ratio)
    vi.stubGlobal('innerHeight', height / ratio)
    draw(100)
    draw(119)
    expect(start()).toEqual(saved)
    expect(frames.length).toBe(1)
    draw(201)
    expect(frames.length).toBe(2)
    expect(frames[0]).toBe(frames[1])
  })
  it('restores the main camera and viewport even when the GPU rejects the copy', () => {
    const { gl, start, draw } = rig()
    const saved = start()
    gl.copyFramebufferToTexture = () => {
      throw Error('GPU unavailable')
    }
    expect(() => draw(100)).toThrow('GPU unavailable')
    expect(start()).toEqual(saved)
  })
})
