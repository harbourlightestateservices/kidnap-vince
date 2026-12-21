import * as T from 'three'
import { ornament } from './actors'

// Use the same meshes and renderer as the characters. Cache each miniature
// across turns so a five-second pick never waits on a network request.
const previews = new Map<number, string>()
export function preparePrizes(gl: T.WebGLRenderer, hand: number[]) {
  const needed = hand.filter((id) => !previews.has(id))
  if (!needed.length) return
  const scene = new T.Scene()
  const key = new T.DirectionalLight(0xfff1d8, 2.5)
  const rim = new T.DirectionalLight(0xbbefff, 2.1)
  key.position.set(-3, 5, 4)
  rim.position.set(2, 2, -4)
  scene.add(key, rim, new T.HemisphereLight(0xfffbff, 0xc5d7ed, 1.85))
  const canvas = document.createElement('canvas')
  const width = (canvas.width = 240),
    height = (canvas.height = 160)
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(width, height)
  const pixels = new Uint8Array(image.data.length)
  const target = new T.WebGLRenderTarget(width, height, { colorSpace: T.SRGBColorSpace })
  const previous = gl.getRenderTarget()
  const alpha = gl.getClearAlpha()
  try {
    gl.setRenderTarget(target)
    gl.setClearAlpha(0)
    for (const id of needed) {
      const item = new T.Group()
      ornament(item, id)
      // Look down into the rings and hats, face the labels and glasses.
      const tilt = [1, 3, 5, 7, 18, 19, 20, 21, 24, 26, 32, 33, 35].includes(id)
      item.rotation.set(tilt ? 0.53 : 0.1, id === 9 ? 0 : -0.3, id === 9 ? 0.5 : -0.07)
      scene.add(item)
      const bounds = new T.Box3().setFromObject(item, true)
      const size = bounds.getSize(new T.Vector3())
      const h = Math.max(size.y, (size.x * height) / width) * 0.55,
        w = (h * width) / height
      const camera = new T.OrthographicCamera(-w, w, h, -h, 0.1, 8)
      bounds.getCenter(camera.position)
      camera.position.z += 3
      gl.render(scene, camera)
      gl.readRenderTargetPixels(target, 0, 0, width, height, pixels)
      for (let y = 0; y < height; y++) {
        const row = y * width * 4
        image.data.set(pixels.subarray(row, row + width * 4), (height - 1 - y) * width * 4)
      }
      ctx.putImageData(image, 0, 0)
      previews.set(id, canvas.toDataURL('image/webp', 0.94))
      // Materials and geometry are shared with the original character meshes.
      scene.remove(item)
    }
  } finally {
    gl.setRenderTarget(previous)
    gl.setClearAlpha(alpha)
    target.dispose()
  }
}

export function prizeArt(id: number) {
  const src = previews.get(id)
  return src ? `<img alt="" src="${src}">` : ''
}
