import * as T from 'three'

type Paint = CanvasRenderingContext2D
const { PI, sin, cos } = Math
const cream = '#ffedc7'

function star(c: Paint, x: number, y: number, r: number) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5,
      s = r * (i % 2 ? 0.46 : 1)
    c.lineTo(x + s * sin(a), y - s * cos(a))
  }
  c.closePath()
  c.fill()
}

function outline(c: Paint, x: number, y: number, w: number, h: number, r = 0) {
  c.beginPath()
  c.ellipse(x, y, w, h, r, 0, 2 * PI)
  c.stroke()
}

function drawing(c: Paint, k: number, x: number, y: number) {
  c.save()
  c.translate(x, y)
  c.lineJoin = c.lineCap = 'round'
  c.lineWidth = 5
  c.strokeStyle = cream
  c.beginPath()
  if (k === 1) {
    c.moveTo(-56, -8)
    c.lineTo(43, -8)
    c.quadraticCurveTo(42, 49, -6, 49)
    c.quadraticCurveTo(-51, 49, -56, -8)
    c.moveTo(45, 1)
    c.bezierCurveTo(82, -9, 67, 33, 34, 26)
    c.moveTo(-72, 52)
    c.lineTo(66, 52)
    for (const i of [-26, -3, 20]) {
      c.moveTo(i, -21)
      c.bezierCurveTo(i + 19, -31, i - 17, -37, i, -51)
    }
  } else if (k === 3) {
    c.moveTo(-84, -37)
    c.quadraticCurveTo(-26, 16, 9, 29)
    c.quadraticCurveTo(58, 33, 90, 0)
    c.quadraticCurveTo(35, -48, -10, -23)
    c.lineTo(-84, 37)
    c.closePath()
    c.moveTo(36, -26)
    c.quadraticCurveTo(17, 1, 39, 25)
    c.moveTo(58, -5)
    c.lineTo(62, -5)
    c.moveTo(-22, -18)
    c.lineTo(-4, -42)
    c.lineTo(21, -31)
  } else if (k === 5) {
    c.moveTo(-37, -8)
    c.lineTo(1, 67)
    c.lineTo(38, -8)
    c.closePath()
    c.moveTo(-38, -8)
    c.bezierCurveTo(-68, -32, -5, -31, -7, -62)
    c.bezierCurveTo(19, -65, 35, -38, 37, -31)
    c.quadraticCurveTo(63, -20, 38, -8)
    c.moveTo(-27, -27)
    c.quadraticCurveTo(1, -22, 28, -41)
    for (let i = 0; i < 3; i++) {
      c.moveTo(-27 + 9 * i, 11 + 17 * i)
      c.lineTo(12 + 8 * i, -8 + 14 * i)
    }
  } else if (k === 7) {
    c.moveTo(-78, 31)
    c.quadraticCurveTo(-75, -38, 0, -38)
    c.quadraticCurveTo(71, -36, 78, 31)
    c.quadraticCurveTo(0, 49, -78, 31)
    for (let i = -1; i <= 1; i++) {
      c.moveTo(i * 31 + 4, -28)
      c.quadraticCurveTo(i * 30 - 17, -4, i * 31 - 8, 9)
    }
  } else if (k === 4) {
    for (const d of [-1, 1]) {
      c.moveTo(-27 * d, 31)
      c.lineTo(26 * d, -31)
      c.moveTo(19 * d, -24)
      c.lineTo(37 * d, -12)
      c.lineTo(47 * d, -27)
      c.lineTo(28 * d, -34)
    }
  }
  c.stroke()
  c.restore()
}

function cafeBoard(c: Paint, k: number, w: number, h: number) {
  const [bg, accent, title, sub] =
    k === 1
      ? ['#163c36', '#eec27b', 'HOUSE ROAST', 'DOUBLE DOUBLE']
      : k === 3
        ? ['#12374e', '#ffba70', 'COD & CHIPS', 'EXTRA CRISPY']
        : k === 5
          ? ['#7c364e', '#aadcd1', 'VANILLA', 'BLUEBERRY SWIRL']
          : ['#542e25', '#edb773', 'HOT TOUTONS', 'FRESH BREAD']
  c.fillStyle = bg
  c.fillRect(0, 0, w, h)
  c.globalAlpha = 0.085
  c.fillStyle = cream
  for (let i = 0; i < 443; i++)
    c.fillRect((i * 2393) % w, (i * i * 17 + 103 * i) % h, 2 + 4 * (i % 7), 1 + (i % 3))
  c.globalAlpha = 1
  c.strokeStyle = accent
  c.lineWidth = 6
  c.strokeRect(10, 10, w - 20, h - 20)
  c.lineWidth = 2
  c.strokeRect(21, 21, w - 42, h - 42)
  c.translate(w * 0.5, 0)
  for (const side of [-1, 1]) {
    const x = side * 495
    drawing(c, k, x, 100)
    c.fillStyle = accent
    for (let i = 0; i < 3; i++) star(c, x + side * (122 + i * 24), 76 + i * 15, 10 - i * 1.5)
    for (let i = 0; i < 5; i++) {
      c.beginPath()
      c.moveTo(side * 354, 38 + i * 27)
      c.quadraticCurveTo(side * (381 + sin(i) * 12), 54 + i * 27, side * 354, 69 + i * 27)
      c.stroke()
    }
    if (k === 1) {
      for (let j = 0; j < 6; j++) {
        c.save()
        c.translate(x + 118 * cos(j * 1.71), 253 + 46 * sin(j * 1.71))
        c.rotate(j * 2.18)
        c.lineWidth = 3
        outline(c, 0, 0, 21, 13)
        c.beginPath()
        c.moveTo(-19, 0)
        c.bezierCurveTo(-4, -14, 3, 13, 19, 0)
        c.stroke()
        c.restore()
      }
    } else if (k === 3) {
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < 12; i++) {
          c.beginPath()
          c.arc(x + (i - 5.5) * 29, 215 + r * 35, 14.5, 0, PI)
          c.stroke()
        }
    } else {
      for (let i = 0; i < 6; i++)
        star(c, x + 125 * cos(i * 2.29), 249 + 54 * sin(i * 2.29), 11 + (i % 3) * 1.9)
    }
  }
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 106px "Barlow Condensed",Arial,sans-serif'
  c.fillStyle = cream
  c.fillText(title, 0, 93, 598)
  c.fillStyle = accent
  c.font = '800 45px "Barlow Condensed",Arial,sans-serif'
  c.fillText(sub, 0, 166, 485)
  for (const side of [-1, 1]) {
    c.fillRect(260 * side - 28, 163, 56, 4)
    star(c, 321 * side, 164, 12)
  }
}

function sportsBoard(c: Paint, k: number, w: number, h: number) {
  const axe = k === 4
  c.fillStyle = axe ? '#193a41' : '#692d21'
  c.fillRect(0, 0, w, h)
  c.fillStyle = c.strokeStyle = '#ffd278'
  c.lineWidth = 5
  c.strokeRect(5, 5, w - 10, h - 10)
  c.translate(w * 0.5, h * 0.5)
  for (const d of [-1, 1]) {
    if (axe) {
      drawing(c, k, d * 404, 0)
      for (let i = 0; i < 6; i++) {
        c.save()
        c.translate(d * (477 + i * 34), 0)
        c.rotate(d * 0.473)
        c.fillRect(-9, -19, 18, 38)
        c.restore()
      }
    } else {
      star(c, d * 596, 0, 56)
      star(c, d * 686, 0, 25)
      for (const side of [-1, 1]) c.fillRect(d * 495 - 198, 88 * side, 396, 4)
    }
  }
  c.fillStyle = cream
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 ' + (axe ? 83 : 135) + 'px "Barlow Condensed",Arial,sans-serif'
  c.fillText(axe ? 'TIMBER LANES' : 'THE BUCKING COD', 0, -2, axe ? 632 : 1008)
}

// One opaque painting per venue. The cafe and rodeo paintings take the
// place of the original flat plate, sharing the lettering with the art.
export function handPaintedSign(parent: T.Group, k: number) {
  const cafe = k % 2 === 1,
    axe = k === 4
  const cv = document.createElement('canvas')
  cv.width = 1500
  cv.height = cafe ? 360 : axe ? 108 : 260
  const c = cv.getContext('2d')!
  if (cafe) cafeBoard(c, k, cv.width, cv.height)
  else sportsBoard(c, k, cv.width, cv.height)
  const map = new T.CanvasTexture(cv)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const width = cafe ? 14.98 : axe ? 12.48 : 10.21
  const m = new T.Mesh(
    new T.PlaneGeometry(width, (width * cv.height) / cv.width),
    new T.MeshBasicMaterial({ map }),
  )
  parent.add(m)
  m.position.set(0, cafe ? 3.032 : axe ? 4.592 : 3.22, cafe ? -12.92 : axe ? -7.916 : -4.291)
  m.rotation.y = PI
  return m
}
