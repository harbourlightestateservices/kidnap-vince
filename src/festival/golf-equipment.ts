import * as T from 'three'
import { ballRadius } from '../../shared/festival/golf'
import { ball, box, group, line, tube } from '../art'

const steel = 0xa9b8c8,
  shine = 0xfffcf1,
  ink = 0x10223a,
  grip = 0x193548,
  gold = 0xffbd28,
  mint = 0x37d5ac,
  rubber = 0x1a4350
const up = new T.Vector3(0, 1, 0)

// A mallet putter with a two-ball-width blade. Local +Z faces the player's
// toes. The player’s hands follow the moving grip using the cast skeleton.
export function buildPutter(head: T.Group, arms: T.Group) {
  const plate = group(head, 0, 0.125, 0.33)
  box(plate, ink, 0, 0, 0, 0.605, 0.169, 0.197, 1)
  box(plate, steel, 0, 0.072, -0.03, 0.602, 0.057, 0.135, 1)
  box(plate, shine, 0, 0.102, -0.073, 0.596, 0.008, 0.041)
  box(plate, 0x396073, 0, 0, -0.097, 0.572, 0.128, 0.018, 1)
  for (const side of [-1, 1]) {
    const x = side * 0.237
    box(plate, ink, x, -0.004, 0.139, 0.112, 0.139, 0.164, 1)
    box(plate, steel, x, 0.049, 0.137, 0.114, 0.04, 0.162, 1)
    box(plate, shine, x, 0.059, 0.208, 0.106, 0.028, 0.023)
    tube(plate, ink, x, 0.072, 0.131, 0.037, 0.008)
    tube(plate, gold, x, 0.078, 0.131, 0.021, 0.011)
    box(plate, ink, side * 0.09, 0.104, -0.035, 0.013, 0.006, 0.122)
    box(plate, mint, side * 0.111, 0.082, 0.062, 0.016, 0.012, 0.057)
  }
  box(plate, ink, 0, 0.087, 0.065, 0.281, 0.034, 0.187, 1)
  box(plate, gold, 0, 0.107, 0.019, 0.034, 0.012, 0.249)
  box(plate, shine, 0, 0.041, 0.139, 0.249, 0.017, 0.043)
  for (let j = -3; j <= 3; j++) box(plate, 0x376378, j * 0.042, -0.009, 0.102, 0.012, 0.064, 0.012)

  const shaft = group(arms, -0.218, 0.223, 0.33)
  const axis = new T.Vector3(-0.341, 0.971, 0)
  shaft.quaternion.setFromUnitVectors(up, axis.normalize())
  tube(shaft, steel, 0, 0.372, 0, 0.027, 0.748)
  tube(shaft, ink, 0, 0.071, 0, 0.037, 0.151)
  tube(shaft, gold, 0, 0.162, 0, 0.038, 0.024)
  line(shaft, shine, [-0.019, 0.164, 0.013], [-0.019, 0.7, 0.013], 0.008)
  tube(shaft, grip, 0, 0.852, 0, 0.045, 0.404, 1.17)
  for (let i = 0; i < 11; i++) tube(shaft, rubber, 0, 0.7 + i * 0.032, 0, 0.051, 0.009)
  for (const y of [0.665, 0.693, 1.029, 1.052]) tube(shaft, y > 1 ? gold : mint, 0, y, 0, 0.054, 0.014)
}

// Each player has their own numbered, striped ball. The recessed dimple paint
// stays attached through rolling and bank shots, even without a shadow map.
export function stampedBall(color: string, index: number, own: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const q = canvas.getContext('2d')!
  const paint = new T.Color(color).multiplyScalar(0.76).getStyle()
  q.fillStyle = own ? '#fffdf5' : paint
  q.fillRect(0, 0, 512, 256)
  if (!own) {
    q.fillStyle = '#fff8e3'
    q.fillRect(0, 121, 512, 5)
    q.fillRect(0, 130, 512, 5)
  }
  for (let y = 0; y < 18; y++) {
    const n = Math.round(36 * Math.sin(((y + 0.5) * Math.PI) / 18))
    const w = 512 / n
    for (let j = -1; j <= n; j++) {
      q.save()
      q.translate((j + (y % 2) / 2) * w, ((y + 0.5) * 256) / 18)
      q.scale(w / 16, 0.92)
      const grad = q.createLinearGradient(-1, -6, 1, 6)
      grad.addColorStop(0, '#0023405d')
      grad.addColorStop(0.44, '#10355021')
      grad.addColorStop(0.71, '#ffffed10')
      grad.addColorStop(1, '#ffffed83')
      q.fillStyle = grad
      q.beginPath()
      q.arc(0, 0, 6.26, 0, Math.PI * 2)
      q.fill()
      q.restore()
    }
  }
  for (const x of [128, 384]) {
    if (own) {
      q.fillStyle = paint
      for (const k of [-1, 1]) q.fillRect(x + k * 11 - 2, 36, 4, 168)
      q.fillStyle = '#10273d'
      q.fillRect(x - 5, 45, 10, 140)
      q.beginPath()
      q.moveTo(x, 17)
      q.lineTo(x - 20, 54)
      q.lineTo(x + 20, 54)
      q.fill()
      q.beginPath()
      q.arc(x, 133, 24, 0, Math.PI * 2)
      q.fill()
      q.fillStyle = '#ffcc33'
      q.beginPath()
      q.arc(x, 133, 16, 0, Math.PI * 2)
      q.fill()
      continue
    }
    q.fillStyle = '#fff9df'
    q.strokeStyle = '#183448'
    q.lineWidth = 3
    q.beginPath()
    q.arc(x, 128, 24, 0, Math.PI * 2)
    q.fill()
    q.stroke()
    q.fillStyle = '#10273d'
    q.font = '900 38px "Barlow Condensed", sans-serif'
    q.textBaseline = 'middle'
    q.textAlign = 'center'
    q.fillText(String(index + 1), x, 130)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(
    new T.SphereGeometry(ballRadius, 36, 24),
    new T.MeshStandardMaterial({ map, roughness: 0.39 }),
  )
  return mesh
}
