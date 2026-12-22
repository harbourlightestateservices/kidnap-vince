import {
  box,
  clamp,
  cream,
  disk,
  gold,
  grad,
  ink,
  mint,
  path,
  pink,
  stroke,
  type Brush,
  type Frame,
} from './brawl-stage'

export function cabinetLayout(w: number, h: number, touch: boolean) {
  const edge = clamp(Math.min(w, h) * 0.022, 5, 21)
  const panel = touch
    ? h < 408
      ? Math.min(91, h * 0.28)
      : w < h * 0.87
        ? Math.min(175, h * 0.31)
        : Math.min(132, h * 0.27)
    : clamp(h * 0.169, 53, 159)
  const lip = h - panel
  return { edge, panel, lip, width: w - 2 * edge, height: lip - edge * 1.66 }
}
type Size = ReturnType<typeof cabinetLayout>

export function monitor(c: Brush, w: number, h: number, l: Size) {
  const { edge: e, lip, width, height } = l
  c.fillStyle = '#0e142b'
  c.fillRect(0, 0, w, h)
  for (const side of [1, -1]) {
    c.save()
    c.translate(side === 1 ? 0 : w, 0)
    c.scale(side, 1)
    const rail = c.createLinearGradient(0, 0, e, 0)
    for (const [i, col] of ['#241c37', '#723962', '#291737', '#272b4c', '#090e1a'].entries())
      rail.addColorStop(i / 4, col)
    c.fillStyle = rail
    c.fillRect(0, 0, e, lip)
    c.fillStyle = grad(c, 0, lip, '#e54265', '#efa455', '#ee516e')
    c.fillRect(0.21 * e, 0, 0.18 * e, lip)
    for (const y of [1.52 * e, lip - 2.06 * e]) {
      disk(c, 0.65 * e, y, 0.154 * e, '#9491a3', '#171422', 0.9)
      stroke(c, ink, 0.7, [0.56 * e, y - 0.06 * e, 0.74 * e, y + 0.06 * e])
    }
    c.restore()
  }
  box(c, e * 0.81, e * 0.4, width + 0.38 * e, height + 0.45 * e, 1.2 * e, '#11142a', '#475371', 1.5)
  c.save()
  c.beginPath()
  c.roundRect(e, e * 0.66, width, height, e)
  c.clip()
  c.translate(e, e * 0.66)
}
export function consoleTop(c: Brush, w: number, l: Size) {
  const { width, height, panel, edge: e, lip } = l
  // A soft reflection inside the glass leaves the fighters and their names readable.
  path(c, '#f2faff0c', [width * 0.62, 0, width * 0.86, 0, width * 0.61, height, width * 0.4, height])
  path(c, '#f2faff0c', [width * 0.87, 0, width * 0.897, 0, width * 0.64, height, width * 0.622, height])
  c.fillStyle = grad(c, height - 14, 14, '#0e132700', '#0c102353')
  c.fillRect(0, height - 14, width, 14)
  c.restore()
  c.fillStyle = grad(c, lip, panel, '#504e72', '#2f3656', '#1d2949', '#131931')
  c.fillRect(0, lip, w, panel)
  c.fillStyle = '#9c8aa7'
  c.fillRect(0, lip, w, 2)
  c.fillStyle = '#0b1128'
  c.fillRect(0, lip + 3, w, 3)
  for (let j = 0; j < 2; j++) {
    c.save()
    c.translate(j ? w : 0, lip)
    c.scale(j ? -1 : 1, 1)
    for (const [k, color] of ['#241d41', '#ea546b', '#ea8955', '#f5be52'].entries()) {
      const left = w * (0.162 + k * 0.014)
      path(c, color, [
        left,
        6,
        left + w * 0.011,
        6,
        left - panel * 0.49 + w * 0.011,
        panel,
        left - panel * 0.49,
        panel,
      ])
    }
    for (let y = 0; y < 5; y++) {
      const x = w * 0.5 - 61 + y * 3
      stroke(c, '#090e24', 3, [x, 8 + panel * 0.046 * y, x + 36, 8 + panel * 0.046 * y])
    }
    disk(c, e * 0.74, lip * 0.022, 0.16 * e, '#696e86', '#171829', 1)
    c.restore()
  }
}
function grip(c: Brush, x: number, y: number, lean: number) {
  c.save()
  c.translate(x, y)
  c.rotate(lean * 0.068)
  const skin = grad(c, -8, 55, '#fff1cb', '#eaaf76', '#a25b42')
  path(c, '#162637', [-94, 124, -123, 96, -49, 9, -23, -11, 6, 17, -7, 51, -39, 121], ink, 4)
  stroke(c, '#236869', 16, [-78, 46, -27, 78])
  stroke(c, mint, 4, [-73, 40, -23, 71])
  path(c, skin, [-59, 19, -42, 0, -23, -7, 5, 1, 19, 31, -2, 59, -34, 60, -67, 38], ink, 3)
  for (let j = 0; j < 3; j++) {
    const f = 11 - j * 4
    box(c, f, 9 + j * 11, 14, 15, 8, skin, ink, 1.8)
  }
  c.restore()
}
function lever(c: Brush, x: number, y: number, tilt: number, go: number) {
  const dx = x + tilt * 36,
    dy = y - 35 + go * 11
  disk(c, x, y + 6, 56, '#1b1d37', '#716c86', 3, 22)
  disk(c, x, y, 46, ink, '#0e142b', 3, 18)
  for (let i = 0; i < 3; i++) disk(c, x, y - i * 5, 34 - i * 6, '#272640', '#151429', 3, 11)
  stroke(c, ink, 19, [x, y - 5, dx, dy])
  stroke(c, '#8596ac', 12, [x, y - 5, dx, dy])
  stroke(c, '#e9efec', 3.3, [x - 4, y - 5, dx - 4, dy])
  grip(c, dx, dy, tilt)
  const cherry = c.createRadialGradient(dx - 9, dy - 11, 2, dx, dy, 30)
  for (const [i, col] of ['#fff6c8', '#ff805e', '#e74949', '#751b49'].entries())
    cherry.addColorStop(i / 3, col)
  disk(c, dx, dy, 26, cherry, ink, 3.5)
  disk(c, dx - 9, dy - 13, 8, '#fffbd976', undefined, 0, 4.5)
  c.save()
  c.translate(dx, dy)
  c.rotate(-0.36)
  box(c, -49, -8, 44, 22, 11, '#e9ac78', ink, 3)
  box(c, -24, -5, 14, 11, 4, '#ffdbac')
  c.restore()
}

function keycaps(c: Brush, down: ReadonlySet<string>) {
  const face = ['jump', 'dash', 'jab', 'smash']
  const caps = [mint, '#aca1f6', gold, pink]
  const pos = face.map((key, j) => ({
    x: ((j % 2) - 0.5) * 59 + (j < 2 ? 12 : -16),
    y: j < 2 ? 28 : 63,
    on: down.has(key),
  }))
  for (const [j, { x, y, on }] of pos.entries()) {
    const f = caps[j]
    const top = y + (on ? 3 : -5)
    disk(c, x, y + 5, 31, '#090e24', '#595976', 3, 16.5)
    disk(c, x, y, 27, f, ink, 2.8, 14.6)
    disk(c, x, top, 27, on ? cream : f, ink, 2.5, 14.6)
    disk(c, x - 2, top - 5, 15, '#ffffff70', undefined, 0, 4.5)
  }
  const which = pos.findIndex((q) => q.on)
  const focus = pos[which < 0 ? 2 : which]
  const dx = clamp(focus.x * 0.31, -12, 18)
  const skin = grad(c, 35, 96, '#ffc896', '#edaf77', '#bb6e51')
  c.lineCap = c.lineJoin = 'round'
  stroke(c, ink, 91, [dx - 4, 106, dx + 53, 155])
  for (let j = 3; j >= 0; j--) {
    const x = dx - 22 + j * 24,
      y = 97 + Math.max(j - 1, 0) * 5
    const a =
      j === 0
        ? pos[0].on
          ? pos[0]
          : pos[2]
        : j === 1
          ? pos[1].on
            ? pos[1]
            : pos[3]
          : { x: dx + j * 23, y: 40 + j * 10, on: false }
    const knuckleX = j === 0 ? x - 6 : x - 2
    const points = [x + 5, y + 14, knuckleX, y - 14, a.x, a.y + (a.on ? 4 : 6)]
    stroke(c, ink, 26, points)
    stroke(c, skin, 21, points)
    stroke(c, '#ffdab3', 9, [a.x, a.y + (a.on ? 6 : 7), a.x + 1, a.y + (a.on ? 10 : 11)])
  }
  c.save()
  c.translate(dx - 3, 109)
  c.rotate(-0.19)
  box(c, -41, -26, 106, 91, 27, '#24365b', ink, 4)
  box(c, -24, -16, 59, 42, 10, '#3a4b70', ink, 2)
  stroke(c, mint, 6, [-11, 4, 0, -4, 11, 4])
  c.restore()
}

// Physical controls in the foreground follow the same inputs as the game.
export function cabinetControls(f: Frame, l: Size, down: ReadonlySet<string>, keys: ReadonlySet<string>) {
  const { ctx: c, w, touch } = f,
    { panel, lip } = l
  const control = clamp(panel / 106, 0.43, 1.36)
  const wide = w >= 624 || touch
  if (!touch && wide) {
    const tilt =
      Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
    const go = Number(keys.has('KeyS') || keys.has('ArrowDown'))
    c.save()
    c.translate(Math.max(70, w * 0.132), lip + panel * 0.633)
    c.scale(control, control)
    lever(c, 0, 0, tilt, go)
    c.restore()
    c.save()
    c.translate(w - Math.max(64, w * 0.13), lip)
    c.scale(control, control)
    keycaps(c, down)
    c.restore()
  }
  if (panel > 92) {
    const x = touch ? w * 0.5 - 13 : w * 0.5
    const y = lip + (touch ? 0.48 : 0.251) * panel
    const wide = !touch || w >= 400
    if (wide) {
      box(c, x - 32, y - 10, 64, 21, 6, '#070c20', '#555e81', 1.5)
      box(c, x - 24, y - 2, 35, 5, 3, '#eaaf65')
      disk(c, x + 20, y, 3.4, mint, '#103846', 1)
    }
  }
}
