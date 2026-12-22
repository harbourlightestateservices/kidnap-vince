import { boardNames } from '../../shared/festival/tabletop-rules'

type Pen = CanvasRenderingContext2D
const cream = '#fff3cd',
  navy = '#112942',
  red = '#ed5342',
  gold = '#ffca52',
  mint = '#63e3bd'
export const faceColor = [
  '#39ddb1',
  '#59a8ff',
  '#ff78a8',
  '#cf94ff',
  '#ff963b',
  '#ffdd4c',
  '#fb6753',
  '#f9e1ac',
]
export const tint = (i: number) => parseInt(faceColor[i].slice(1), 16)
export const sample = (j: number) => {
  const z = Math.sin(2701.2 * j + 230.5) * 17951.78
  return z - Math.floor(z)
}
function art(c: Pen) {
  const dot = (x: number, y: number, r: number, col: string, h = r) => {
    c.fillStyle = col
    c.beginPath()
    c.ellipse(x, y, r, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  const shape = (col: string, p: string) => {
    c.fillStyle = col
    c.fill(new Path2D(p))
  }
  const stroke = (col: string, p: string, w = 5) => {
    c.strokeStyle = col
    c.lineWidth = w
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.stroke(new Path2D(p))
  }
  const rect = (x: number, y: number, w: number, h: number, col: string, r = 0) => {
    c.fillStyle = col
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  const star = (x: number, y: number, r: number, col: string, n = 4) => {
    c.beginPath()
    for (let i = 0; i < 2 * n; i++) {
      const v = r * (i % 2 ? (n === 4 ? 0.24 : 0.51) : 1)
      c.lineTo(x + Math.sin((i * Math.PI) / n) * v, y - Math.cos((i * Math.PI) / n) * v)
    }
    c.fillStyle = col
    c.closePath()
    c.fill()
  }
  return { dot, shape, stroke, rect, star }
}

// Each colour also has a distinct stamped emblem. Match it on the player
// rail, sailing flag and counters even when two player colours look alike.
export function stamp(c: Pen, i: number, x: number, y: number, r: number, col = navy) {
  c.save()
  c.translate(x, y)
  c.scale(r / 20, r / 20)
  const { dot, shape, star, stroke } = art(c)
  switch (i) {
    case 0:
      star(0, 0, 23, col, 5)
      break
    case 1:
      shape(col, 'M0 -21 L17 0 0 21 -17 0Z')
      break
    case 2:
      shape(col, 'M0 19 Q-25 -1 -17 -11 Q-9 -21 0 -9 Q10 -21 17 -11 Q25 0 0 19Z')
      break
    case 3:
      shape(col, 'M5 -19 Q-16 0 15 12 A20 20 0 1 1 5 -19Z')
      break
    case 4:
      shape(col, 'M2 -20 L16 -20 4 -3 14 -3 -6 20 -2 4 -14 4Z')
      break
    case 5:
      for (let j = 0; j < 6; j++) {
        dot(0, 12, 4.4, col, 7)
        c.rotate(Math.PI / 3)
      }
      dot(0, 0, 5, col)
      break
    default:
      stroke(col, 'M-15 4 Q0 14 15 4 M-11 -7 Q0 0 11 -7', 5)
      dot(0, -13, 3, col)
  }
  c.restore()
}

function lighthouse(c: Pen) {
  const { shape, rect, stroke } = art(c)
  shape(cream, 'M-34 72 L-19 -39 H19 L34 72Z')
  shape(red, 'M-26 2 L-24 -18 H24 L26 2Z M-32 48 L-30 28 H30 L32 48Z')
  rect(-25, -73, 50, 36, navy, 3)
  rect(-15, -65, 30, 20, gold, 2)
  rect(-31, -42, 62, 8, navy)
  shape(red, 'M-34 -73 L0 -94 34 -73Z')
  stroke(navy, 'M0 -96 V-102 M0 15 V17 M0 65 V70', 8)
}

function sloop(c: Pen) {
  const { shape, stroke } = art(c)
  stroke(navy, 'M3 53 V-96', 6)
  shape(red, 'M0 -96 L54 -86 0 -69Z')
  shape(cream, 'M-4 -85 Q-19 -18 -71 20 L-4 20Z')
  shape(gold, 'M12 -54 Q40 -24 70 23 L11 20Z')
  shape(red, 'M-87 31 H89 L59 62 H-58Z')
  shape(navy, 'M-77 42 H78 L57 64 H-58Z')
  stroke(cream, 'M-54 52 H-31 M-20 52 H-5', 4)
}

function fish(c: Pen) {
  const { dot, shape, stroke } = art(c)
  shape(red, 'M28 -13 L84 -55 Q68 0 84 55 L28 17Z M-31 -29 L12 -69 28 -15Z')
  dot(-11, 0, 66, '#12a8ae', 46)
  shape('#108195', 'M-75 9 Q-25 33 50 8 Q39 45 -18 46 Q-58 45 -75 9')
  dot(-41, -9, 14, cream)
  dot(-44, -9, 8, navy)
  stroke(navy, 'M-69 12 Q-61 19 -53 12', 5)
  stroke(cream, 'M-9 -30 Q9 -12 -5 23 M11 -25 Q29 -11 17 16', 7)
}

// Printed pairs, drawn at a common 200 × 200 trim. The same illustrations
// are used on the matching game's box lid and on the tiles inside it.
export function catchTile(c: Pen, k: number) {
  const { dot, rect, shape, stroke, star } = art(c)
  c.save()
  c.translate(100, 100)
  rect(-99, -99, 198, 198, cream, 18)
  rect(-90, -90, 180, 180, ['#c4edda', '#b9e0ff', '#f6bd80', '#42638b', '#bee9ea', '#c2b4eb'][k % 6], 14)
  c.scale(0.83, 0.83)
  switch (k) {
    case 0:
      fish(c)
      break
    case 1:
      sloop(c)
      break
    case 2:
      lighthouse(c)
      dot(0, 73, 72, navy, 10)
      break
    case 3:
      star(0, 4, 94, '#ef6845', 5)
      star(0, 4, 79, gold, 5)
      for (let j = 0; j < 5; j++) {
        dot(0, -27, 5, red)
        dot(0, -41, 3, red)
        c.rotate((Math.PI * 2) / 5)
      }
      break
    case 4:
      for (const s of [-1, 1]) {
        c.save()
        c.scale(s, 1)
        for (let j = 0; j < 3; j++) stroke(red, 'M40 ' + (12 + j * 15) + ' l22 -5 14 10', 7)
        stroke(red, 'M34 -2 L63 -23', 9)
        shape(red, 'M50 -21 Q22 -28 44 -64 L56 -40 68 -72 Q98 -25 65 -20Z')
        c.restore()
      }
      dot(0, 14, 58, red, 42)
      for (const s of [-1, 1]) {
        dot(s * 25, -18, 15, cream)
        dot(s * 24, -16, 8, navy)
      }
      stroke(navy, 'M-13 17 Q0 33 13 17')
      break
    case 5:
      shape(
        '#284877',
        'M-80 25 Q-89 -52 -22 -41 Q11 -37 29 -8 Q53 10 55 -25 Q32 -35 27 -56 Q51 -58 62 -44 Q76 -61 92 -59 Q90 -36 69 -25 Q88 58 -5 56 Q-64 55 -80 25',
      )
      shape(cream, 'M-80 25 Q-40 27 3 39 Q-22 71 -80 25')
      dot(-42, 2, 7, cream)
      stroke('#1b75bf', 'M-36 -51 Q-47 -81 -60 -66 M-36 -51 Q-29 -77 -15 -72', 7)
      break
    case 6:
      stroke(
        navy,
        'M0 -31 V74 M-38 -19 H38 M-65 16 Q-65 57 0 74 Q65 57 65 16 M-78 32 L-65 8 -48 31 M78 32 L65 8 48 31',
        13,
      )
      dot(0, -57, 23, navy)
      dot(0, -57, 11, cream)
      break
    case 7:
      dot(0, 0, 82, cream)
      for (let j = 0; j < 4; j++) {
        shape(red, 'M-30 -79 Q0 -89 30 -79 L10 -21 -10 -21Z')
        c.rotate(Math.PI / 2)
      }
      dot(0, 0, 42, navy)
      dot(0, 0, 33, '#89cee4')
      break
    case 8:
      shape(cream, 'M-12 38 Q-78 4 -82 -65 Q-28 -57 -5 -8 Q33 -71 86 -61 Q62 6 17 33 L26 64 -26 64Z')
      shape(navy, 'M-56 -24 L-82 -65 -41 -49Z M47 -53 L86 -61 63 -24Z')
      dot(0, -10, 23, cream)
      dot(-9, -16, 4, navy)
      dot(9, -16, 4, navy)
      shape(gold, 'M-11 -5 H11 L0 11Z')
      break
    case 9:
      dot(0, 0, 75, '#c99a70', 69)
      dot(0, 33, 42, cream, 30)
      for (const s of [-1, 1]) {
        dot(s * 28, -12, 10, navy)
        dot(s * 28 - 3, -16, 3, cream)
        for (let j = 0; j < 3; j++)
          stroke(cream, 'M' + s * 30 + ' ' + (27 + j * 5) + ' l' + s * 53 + ' ' + (j - 1) * 14, 4)
      }
      dot(0, 15, 15, navy, 10)
      stroke(navy, 'M0 18 V37 M-12 41 Q-9 45 0 37 Q9 45 12 41', 4)
      break
    case 10:
      shape(
        '#f58472',
        'M-32 69 L-85 2 Q-91 -43 -57 -41 Q-46 -72 -23 -61 Q0 -88 23 -61 Q46 -72 57 -41 Q91 -43 85 2 L32 69Z',
      )
      for (const x of [-55, -25, 0, 25, 55])
        stroke('#be4257', 'M0 58 L' + x + ' ' + (Math.abs(x) * 0.41 - 51), 6)
      dot(0, 48, 19, cream)
      dot(-4, 43, 8, 'white')
      break
    case 11:
      shape('#28624a', 'M-52 64 L-87 -59 -31 -17 -10 -85 13 -19 68 -74 49 47Z')
      stroke('#173a38', 'M-49 62 L-11 -28 M50 62 L37 -8', 8)
      dot(-45, 23, 33, gold)
      dot(23, 36, 42, red)
      dot(5, -21, 28, '#ff9533')
      break
  }
  c.restore()
}

const covers = [
  ['#216882', '#43c5bf', '#073454', 'Sail for pearls', 'Plan a route'],
  ['#211d57', '#6d429c', '#211645', 'Drop your chips', 'Line up three'],
  ['#a33846', '#ffa561', '#431f3c', 'Build roads', 'Close a block'],
  ['#065f62', '#78d6b8', '#103e45', 'Flip two tiles', 'Find the pairs'],
]
export const lidPaint = [0x168d94, 0x563577, 0xc45037, 0x15816e]
export function cover(c: Pen, i: number) {
  const { dot, shape, stroke, star, rect } = art(c)
  const [high, low, base, a, b] = covers[i]
  const sky = c.createLinearGradient(0, 0, 0, 620)
  sky.addColorStop(0, high)
  sky.addColorStop(1, low)
  c.fillStyle = sky
  c.fillRect(0, 0, 600, 780)
  c.save()
  c.beginPath()
  c.rect(0, 0, 600, 586)
  c.clip()
  if (i === 0) {
    dot(399, 319, 104, '#ffda87')
    for (const [x, y] of [
      [56, 305],
      [315, 222],
      [467, 284],
    ])
      dot(x, y, 88, '#fff3cd88', 10)
    shape('#174967', 'M0 396 L65 328 144 332 232 412 480 406 574 363 600 361 V500 H0Z')
    c.save()
    c.translate(109, 282)
    c.scale(0.93, 0.93)
    lighthouse(c)
    c.restore()
    rect(0, 410, 600, 220, '#139598')
    for (let j = 0; j < 6; j++) rect(338 + 15 * j, 415 + 10 * j, 137 - 18 * j, 5, '#fbdb90', 3)
    c.save()
    c.translate(344, 376)
    c.scale(1.81, 1.81)
    sloop(c)
    c.restore()
    for (let j = 0; j < 3; j++) {
      c.save()
      c.translate(-j * 60, j * 36)
      shape(
        ['#3abdb8', '#14899d', '#0a5277'][j],
        'M0 443 Q110 423 222 481 Q313 524 451 461 T780 446 V654 H0Z',
      )
      stroke('#c9f4df', 'M0 443 Q110 423 222 481 Q313 524 451 461 T780 446', 7)
      c.restore()
    }
    for (const [x, y, r] of [
      [126, 491, 39],
      [73, 534, 31],
      [165, 554, 25],
    ]) {
      dot(x, y, r + 4, base)
      dot(x, y, r, '#c4deec')
      dot(x - 3, y - 5, r * 0.84, cream)
      dot(x - 10, y - 16, r * 0.28, 'white')
    }
    star(104, 448, 27, cream)
  }
  if (i === 1) {
    for (let j = 0; j < 100; j++)
      star(sample(j) * 600, 131 + sample(j + 159) * 445, 3 + sample(j * 2) * 13, cream)
    c.save()
    c.translate(460, 281)
    c.rotate(-0.41)
    dot(0, 0, 76, '#ec7677')
    dot(0, 0, 138, gold, 13)
    dot(0, 10, 110, '#bd5377', 7)
    c.restore()
    for (let j = 0; j < 6; j++) {
      const x = [114, 264, 414, 191, 341, 491][j],
        y = j < 3 ? 502 : 378
      const hot = j < 3
      dot(x, y + 12, 72, base)
      dot(x, y, 72, hot ? gold : mint)
      dot(x, y, 62, base)
      dot(x, y, 55, hot ? '#e86c32' : '#238fa6')
      star(x, y, 47, hot ? cream : mint, 5)
    }
    star(163, 241, 82, gold, 5)
    star(163, 241, 49, cream, 5)
    stroke('#ffdfa6', 'M28 299 L89 259 M71 314 L101 283 M209 183 L246 163', 7)
  }
  if (i === 2) {
    dot(360, 344, 128, '#ffcf79')
    for (let j = 0; j < 6; j++) {
      const x = j * 109 - 30,
        y = 328 + 60 * sample(j)
      rect(x, y, 107, 220, j % 2 ? '#81374a' : '#663950')
      shape(base, 'M' + (x - 11) + ' ' + y + ' l62 -62 62 62Z')
      for (let k = 0; k < 4; k++)
        rect(x + 15 + (k % 2) * 45, y + 21 + Math.floor(k / 2) * 60, 28, 39, k % 3 ? '#ffa764' : base)
    }
    shape(base, 'M0 507 L274 470 H356 L600 520 V600 H0Z')
    stroke(gold, 'M60 587 L277 490 M544 587 L368 490', 10)
    for (const s of [-1, 1]) {
      c.save()
      c.translate(300 + 182 * s, 361)
      c.scale(s === 1 ? 0.8 : 1.15, s === 1 ? 0.8 : 1.15)
      rect(-9, 0, 18, 161, navy, 6)
      rect(-21, 123, 42, 44, navy, 7)
      shape(navy, 'M-52 -97 H52 L36 19 H-36Z M-64 -96 L0 -150 64 -96Z')
      shape(gold, 'M-37 -85 H37 L24 6 H-24Z')
      dot(0, -37, 25, cream)
      stroke(navy, 'M0 -85 V4', 5)
      dot(0, -150, 10, navy)
      c.restore()
    }
    for (let j = 0; j < 23; j++)
      star(sample(j + 63) * 600, sample(j + 563) * 92 + 160, 6 + sample(j) * 9, cream)
  }
  if (i === 3) {
    for (let j = 0; j < 80; j++)
      dot(600 * sample(j + 23), 178 + 420 * sample(j + 831), 5 + sample(j) * 8, '#aeffdb4f')
    for (const s of [-1, 1]) {
      c.save()
      c.translate(300 + s * 118, 366 + s * 23)
      c.rotate(s * 0.23)
      rect(-134, -116, 268, 264, base, 27)
      c.scale(1.35, 1.35)
      c.translate(-100, -100)
      catchTile(c, 0)
      c.restore()
    }
    for (const [x, y] of [
      [84, 182],
      [496, 537],
      [290, 222],
      [280, 508],
    ])
      star(x, y, 22, gold)
  }
  c.restore()
  rect(0, 586, 600, 204, base)
  rect(0, 581, 600, 8, gold)
  c.strokeStyle = cream
  c.lineWidth = 4
  c.beginPath()
  c.roundRect(16, 15, 568, 748, 11)
  c.stroke()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 112px "Barlow Condensed", sans-serif'
  c.fillStyle = base
  c.fillText(boardNames[i].toUpperCase(), 301, 101, 517)
  c.fillStyle = cream
  c.fillText(boardNames[i].toUpperCase(), 300, 95, 517)
  c.font = '900 57px "Barlow Condensed", sans-serif'
  c.fillText(a.toUpperCase(), 300, 641, 498)
  c.font = '900 46px "Nunito Sans", sans-serif'
  c.fillStyle = gold
  c.fillText(b, 300, 708, 505)
  // Fine flecks in the printed ink take the plastic sheen off the box.
  for (let j = 0; j < 4300; j++)
    rect(600 * sample(j), 780 * sample(j + 127), 1.3, 1.4, j % 2 ? '#fff5cb33' : '#1828482b')
}
