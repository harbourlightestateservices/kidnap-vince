import * as T from 'three'

// Eight tiny interiors share one texture. They are viewed through the
// existing glass faces. No geometry, cameras or extra lights behind a wall.
export function windowAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const c = canvas.getContext('2d', { alpha: false })!
  const box = (paint: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = paint
    c.fillRect(x, y, w, h)
  }
  const oval = (paint: string, x: number, y: number, w: number, h: number, angle = 0) => {
    c.fillStyle = paint
    c.beginPath()
    c.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
    c.fill()
  }
  const shades = ['#402e35', '#213a42', '#4b342f', '#30334a']
  const titles = ['#f9ab46', '#b55c42', '#549795', '#ded390', '#9bb486']
  for (let i = 0; i < 8; i++) {
    c.save()
    c.translate((i % 4) * 128, i < 4 ? 128 : 0)
    c.beginPath()
    c.rect(0, 0, 128, 128)
    c.clip()
    const ink = shades[i % 4],
      x = 37 + ((i * 19) % 54),
      y = 31 + (i % 3) * 6
    const wall = c.createRadialGradient(x, y, 4, x, y, 86)
    wall.addColorStop(0, '#ffecad')
    wall.addColorStop(0.42, i % 3 === 0 ? '#f6b464' : '#ec9d52')
    wall.addColorStop(1, i % 2 ? '#9b5b43' : '#985447')
    c.fillStyle = wall
    c.fillRect(0, 0, 128, 128)
    box(ink, 0, 0, 128, 8)
    box(ink, 0, 114, 128, 14)
    box(ink, x - 1, 0, 2, y)
    oval('#fff3c4', x, y + 3, 10, 9)
    oval(ink, x, y - 2, 16, 6)
    if (i % 2 === 0) {
      // Bookcase, print, and tall plant in a clay pot.
      for (let row = 0; row < 3; row++) {
        const h = 54 + row * 22
        box(ink, 5, h, 37, 4)
        for (let j = 0; j < 6; j++) {
          const height = 9 + ((row * 3 + i + j * 7) % 11)
          box(titles[(j + row + i) % 5], 7 + j * 5.4, h - height, 4.5, height)
          box(ink, 7 + j * 5.4, h - height + 2, 4.5, 1.6)
        }
      }
      box(ink, 74, 48, 36, 32)
      box('#f7e5ae', 78, 52, 28, 24)
      oval('#df7242', 96, 61, 6, 6)
      oval('#548582', 86, 72, 8, 4)
      for (let j = -2; j <= 2; j++) oval(ink, 73 + j * 7.5, 97 + Math.abs(j) * 3, 4, 16, -j * 0.54)
      box(ink, 63, 107, 21, 11)
    } else {
      // Mugs on the sideboard. A cat watches the street from one sill.
      box(ink, 18, 82, 93, 10)
      for (const leg of [21, 102]) box(ink, leg, 90, 6, 24)
      for (let j = 0; j < 3; j++) {
        const h = 8 + ((j * 4 + i) % 8)
        box(ink, 22 + 14 * j, 82 - h, 9, h)
        oval(ink, 31 + 14 * j, 86 - h, 4, 3)
      }
      if (i === 1) {
        oval(ink, 88, 93, 16, 26)
        oval(ink, 86, 71, 15, 13)
        for (const d of [-1, 1]) oval(ink, 86 + 10 * d, 62, 4, 11, -d * 0.38)
        c.strokeStyle = ink
        c.lineWidth = 6
        c.beginPath()
        c.moveTo(94, 110)
        c.bezierCurveTo(124, 112, 97, 85, 116, 86)
        c.stroke()
      } else {
        box(ink, 76, 36, 5, 46)
        box(ink, 63, 80, 31, 2)
        box('#943e37', 61, 44, 34, 20)
      }
    }
    // A strip of blinds or drawn curtains gives each room a different profile.
    if (i === 2 || i === 7) for (let j = 0; j < 7; j++) box(ink, 0, 9 + 7 * j, 128, 3.6)
    else
      for (const d of [-1, 1]) {
        c.save()
        c.translate(d < 0 ? 0 : 128, 0)
        c.scale(-d, 1)
        oval(ink, -5, 5, 27, 79, -0.12)
        box(ink, 0, 0, 9, 128)
        c.restore()
      }
    c.restore()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}
