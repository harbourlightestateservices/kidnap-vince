import * as T from 'three'

const tau = Math.PI * 2
const { sin, cos, round, max, PI } = Math
const tone = (r: number, g: number, b = 0) => 'rgb(' + round(r) + ',' + round(g) + ',' + round(b) + ')'
function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Panoramas use direction as their horizontal coordinate. Each end wraps at
// due west. These are material masks, so no light or season is baked in.
function canvas(width: number, height: number, low: boolean) {
  const image = document.createElement('canvas')
  image.width = low ? width / 2 : width
  image.height = low ? height / 2 : height
  const c = image.getContext('2d', { alpha: false })!
  c.setTransform(image.width / width, 0, 0, -image.height / height, 0, image.height)
  const map = new T.CanvasTexture(image)
  map.wrapS = T.RepeatWrapping
  return { c, map }
}

// Encode depth, facet shading and practical lights in one sample. The town
// on the far shore sits behind the playable blocks, beyond the street fog.
export function skyline(low: boolean) {
  const W = 4096,
    H = 256
  const { c, map } = canvas(W, H, low),
    rand = random(541)
  const rect = (x: number, y: number, w: number, h: number) => c.fillRect(x, y, w, h)
  function stroke(a: number, b: number, x: number, y: number, r: number) {
    c.beginPath()
    c.moveTo(a, b)
    c.lineTo(x, y)
    c.lineWidth = r
    c.stroke()
  }
  function ridge(layer: number, depth: number) {
    const unit = 4
    function peak(x: number) {
      const a = (tau * x) / W
      // The sheltered bay opens toward the water. Inland ridges are taller.
      const shore = 0.5 - 0.5 * sin(a)
      const hill =
        0.43 + 0.27 * sin(7 * a + layer) + 0.168 * cos(13 * a + layer * 3) + 0.093 * sin(31 * a - 5 * layer)
      const crag = 0.058 * cos(57 * a + layer) + 0.028 * sin(129 * a) + 0.011 * sin(313 * a + 2)
      const gap = 0.76 + 0.24 * sin(3 * a + layer)
      return 2 + (13 + layer * 4 + 93 * shore + 21 * gap) * (hill + crag + 0.42) * [1.16, 0.64, 0.31][layer]
    }
    c.fillStyle = tone(depth, 99)
    c.beginPath()
    c.moveTo(0, 0)
    for (let x = 0; x <= W; x += unit) c.lineTo(x, peak(x))
    c.lineTo(W, 0)
    c.fill()
    for (let x = 0; x < W; x += 20) {
      const top = peak(x + 8),
        right = peak(x + 16),
        left = peak(x)
      const shift = rand() * 35 - 18
      const mark = (right - left) * 1.48
      c.fillStyle = tone(depth + 2, 102 + mark)
      c.beginPath()
      c.moveTo(x, left)
      c.lineTo(x + 8, top)
      c.lineTo(x + 16, right)
      c.lineTo(x + 18 + shift, top * 0.654)
      c.lineTo(x + shift, top * 0.413)
      c.fill()
    }
  }
  ridge(0, 51)
  ridge(1, 92)
  const lamp = tone(206, 161, 249)
  function tower(x: number, w: number, h: number, near: boolean) {
    const depth = (near ? 171 : 113) + rand() * 36
    const side = 1 + round(w * 0.27)
    c.fillStyle = tone(depth, 108 + rand() * 77)
    rect(x, 0, w, h)
    c.fillStyle = tone(depth + 9, 24 + rand() * 64)
    rect(x + w - side, 0, side, h)
    const office = w > 10
    if (office) {
      rect(x + 2, h, round(w * 0.54), 3)
      if (rand() > 0.68) {
        rect(x + 3, h, 1, 9)
        c.fillStyle = lamp
        rect(x + 3, h + 9, 1.5, 1.5)
      }
    }
    for (let y = 4; y < h - 2; y += office ? 4 : 5) {
      if (rand() < 0.18) continue
      for (let j = 1; j < w - 2; j += 3) {
        if (rand() > 0.36) continue
        c.fillStyle = tone(depth, 119, 56 + rand() * 175)
        rect(x + j, y, office ? 1.4 : 1.8, office ? 1.35 : 1.73)
      }
    }
  }
  function quarter(x: number, width: number, maxHeight: number, spacing: number) {
    for (let k = 0; k < 2; k++) {
      for (let j = 0; j < width;) {
        const w = round(5 + rand() * spacing)
        const hill = 0.46 + 0.497 * sin((j / width) * PI)
        const h = 5 + round(hill * (0.27 + rand() * 0.73) * maxHeight * (k ? 0.6 : 1))
        tower(x + j, w, h, k === 1)
        j += round(w * (0.64 + rand() * 0.76))
      }
    }
  }
  quarter(188, 371, 92, 11)
  quarter(736, 174, 55, 9)
  quarter(1159, 239, 96, 15)
  quarter(1676, 386, 76, 14)
  quarter(2117, 207, 129, 13)
  quarter(2730, 402, 140, 18)
  quarter(3512, 371, 80, 8)
  const dark = tone(206, 72)
  // Signal hill and two broadcast towers.
  for (const [x, h] of [
    [1293, 123],
    [2978, 156],
  ]) {
    c.fillStyle = c.strokeStyle = dark
    stroke(x - 6, 8, x, h, 2)
    stroke(x + 6, 8, x, h, 2)
    stroke(x, 28, x, h + 32, 1.35)
    rect(x - 9, h - 16, 18, 6)
    rect(x - 5, h - 11, 10, 3)
    c.fillStyle = lamp
    rect(x - 1, h + 29, 2, 3)
  }
  // Gabled cathedral above the eastern docks.
  for (const x of [1947, 1965]) {
    c.fillStyle = dark
    rect(x, 12, 9, 60)
    c.beginPath()
    c.moveTo(x - 1, 72)
    c.lineTo(x + 4, 103)
    c.lineTo(x + 10, 72)
    c.fill()
    c.fillStyle = lamp
    rect(x + 3, 64, 3, 7)
  }
  c.fillStyle = dark
  rect(1956, 8, 9, 48)
  ridge(2, 173)
  // Suspension bridge between the harbour and Signal Hill.
  const x0 = 956,
    y0 = 20,
    gap = 159
  c.fillStyle = c.strokeStyle = dark
  rect(x0 - 83, y0, gap + 174, 3)
  for (const x of [x0, x0 + gap]) {
    rect(x - 3, 0, 6, 76)
    rect(x - 7, 0, 14, 9)
    rect(x - 4, 62, 8, 3)
  }
  for (let i = -80; i < gap + 89; i += 8) {
    const cable = (j: number) => 32 + 39 * (1 + cos((tau * j) / gap)) * 0.5
    stroke(x0 + i, y0, x0 + i, cable(i), 1)
    stroke(x0 + i, cable(i), x0 + i + 8, cable(i + 8), 1.63)
  }
  c.fillStyle = lamp
  for (let i = -78; i < gap + 90; i += 14) rect(x0 + i, y0 + 3, 1.8, 1.5)
  for (const x of [x0, x0 + gap]) rect(x - 1.25, 76, 2.5, 3)
  for (const [x, h] of [
    [1424, 32],
    [1454, 36],
    [1727, 42],
    [568, 48],
  ]) {
    c.fillStyle = c.strokeStyle = dark
    rect(x, 4, 3, h)
    stroke(x + 10, h - 1, x - 24, h + 14, 2)
    stroke(x - 19, h + 13, x + 1, h - 12, 1.75)
    stroke(x - 19, h + 13, x - 19, h - 1, 1)
    c.fillStyle = lamp
    rect(x - 24, h + 14, 2, 1.7)
  }
  c.fillStyle = dark
  rect(0, 0, W, 3)
  for (let x = 0; x < W; x += 5) {
    if (rand() > 0.55) continue
    c.fillStyle = tone(197, 129, 67 + rand() * 181)
    rect(x, 3 + rand() * 5, 1 + rand() * 3, 1.41)
  }
  return map
}

// Watercolour cloud banks. Red carries coverage and green stores illumination
// within each stack. An independent blue mask keeps the night stars stationary.
export function clouds(low: boolean) {
  const W = 3072,
    H = 768
  const { c, map } = canvas(W, H, low),
    rand = random(937)
  function bank(x: number, y: number, w: number, h: number, opacity: number) {
    const crown = 0.24 + rand() * 0.53
    const lobes = 3 + Math.floor(4 * rand())
    const mass = [{ x: crown, r: 0.21 + 0.139 * rand(), h: 0.612 + rand() * 0.25 }]
    for (let i = 0; i < lobes; i++) {
      const u = (i + 0.5) / lobes
      mass.push({ x: u, r: 0.108 + rand() * 0.184, h: (1 - Math.abs(crown - u)) * (0.31 + rand() * 0.391) })
    }
    const shape = new Path2D()
    const count = Math.round(w * 0.64)
    const tilt = h * (0.093 - 0.186 * rand())
    const phase = tau * rand()
    const height = (u: number) => {
      let body = 0.087 * Math.sin(u * PI)
      for (const m of mass) {
        const dx = (u - m.x) / m.r
        if (Math.abs(dx) < 1) body = max(body, m.h * Math.sqrt(1 - dx * dx))
      }
      const wisps = 0.018 * sin(32 * u + phase) + 0.019 * cos(23 * u + phase)
      return h * Math.sin(PI * u) ** 0.434 * (body + wisps) + tilt * u
    }
    shape.moveTo(x, y)
    for (let i = 1; i <= count; i++) {
      const u = i / count
      shape.lineTo(x + u * w, y + height(u))
    }
    shape.bezierCurveTo(x + w * 0.742, y + tilt - h * 0.104, x + w * 0.196, y - h * 0.048, x, y)
    shape.closePath()
    const shade = c.createLinearGradient(0, y - h * 0.157, 0, y + h * 0.739)
    shade.addColorStop(0, tone(211, 72))
    shade.addColorStop(0.341, tone(243, 139))
    shade.addColorStop(0.616, tone(246, 193))
    shade.addColorStop(1, tone(249, 246))
    c.fillStyle = shade
    const draw = () => {
      c.globalAlpha = opacity
      c.fill(shape)
      c.globalAlpha = opacity * 0.456
      c.strokeStyle = tone(236, 234)
      c.lineWidth = Math.min(1.573, h * 0.076)
      c.stroke(shape)
    }
    draw()
    if (x < 0 || x + w > W) {
      c.save()
      c.translate(x < 0 ? W : -W, 0)
      draw()
      c.restore()
    }
    c.globalAlpha = 1
  }
  for (let i = 0; i < 24; i++) {
    const x = i * 124 + 20 * rand(),
      w = 74 + rand() * 203
    bank(x, 39 + rand() * 47, w, 14 + rand() * 43, 0.33 + rand() * 0.27)
  }
  for (const [x, y, w, h] of [
    [55, 155, 303, 152],
    [267, 138, 252, 83],
    [481, 237, 191, 95],
    [832, 196, 222, 121],
    [968, 184, 149, 43],
    [1249, 247, 310, 124],
    [1481, 222, 253, 57],
    [1752, 146, 214, 157],
    [2031, 218, 247, 116],
    [2376, 177, 349, 118],
    [2609, 163, 244, 72],
    [2771, 356, 219, 151],
    [531, 419, 366, 135],
    [1197, 472, 344, 151],
    [2184, 403, 297, 81],
  ]) {
    bank(x + 22, y + 13, w * 0.9, h * 0.964, 0.53)
    bank(x, y, w, h * 0.635, 0.873)
    bank(x - 24, y - 9, w * 0.81, h * 0.256, 0.612)
    bank(x + w * 0.65, y - 6, w * 0.5, h * 0.127, 0.612)
  }
  for (let i = 0; i < 75; i++) {
    const w = 23 + rand() * 181,
      y = 60 + rand() * 425
    bank(rand() * (W - w), y, w, 4 + rand() * 11, 0.124 + rand() * 0.16)
  }
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 1470; i++) {
    const r = 0.472 + Math.pow(rand(), 5) * 1.151
    const x = rand() * W,
      y = rand() * H
    c.fillStyle = tone(0, 0, 130 + rand() * 125)
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    c.fill()
    if (r > 1.546) {
      c.fillStyle = tone(0, 0, 97)
      c.fillRect(x - 0.431, y - 4, 0.862, 8)
      c.fillRect(x - 3, y - 0.37, 6, 0.74)
    }
  }
  return map
}
