import * as T from 'three'
import { box, group, tube, pools, ball, line } from './art'
import { type ModelKit } from './festival/kit'
import { bud, ceilingFan, trailingPlant, turnFan } from './venue-furnishings'
import { essentials } from './venue-essentials'

const { PI, cos, sin } = Math
const dark = 0x142b3c,
  pale = 0xffeed0,
  metal = 0x324958,
  ochre = 0xd59649,
  cedar = 0x75432f,
  gold = 0xffc45a,
  coral = 0xca5046
const sides = [-1, 1]
const cool = ['terminal', 'vault', 'clinic', 'tech', 'studio', 'taxi']
const botanical = ['spa', 'market', 'flower']
const colour = (n: number) => '#' + n.toString(16).padStart(6, '0')

function transom(kit: ModelKit, parent: T.Group, theme: string, accent: number, trim: number) {
  const paint = kit.paint(1280, 90, (c) => {
    c.fillStyle = colour(dark)
    c.fillRect(0, 0, 1280, 90)
    c.fillStyle = c.strokeStyle = colour(accent)
    c.lineWidth = 3
    if (theme === 'clinic') {
      c.beginPath()
      for (let i = 0; i < 8; i++) {
        const x = i * 160
        for (const [u, v] of [
          [0, 49],
          [29, 49],
          [47, 36],
          [68, 49],
          [83, 49],
          [93, 61],
          [103, 14],
          [116, 74],
          [126, 49],
          [160, 49],
        ])
          c.lineTo(x + u, v)
      }
      c.stroke()
    } else if (['lodge', 'surf', 'terminal', 'taxi', 'club'].includes(theme)) {
      c.fillStyle = colour(trim)
      c.fillRect(0, 0, 1280, 90)
      c.fillStyle = colour(accent)
      c.beginPath()
      c.arc(949, 37, 27, 0, 2 * PI)
      c.fill()
      for (let layer = 0; layer < 2; layer++) {
        c.fillStyle = layer === 0 ? '#537f8c' : '#1a3e4f'
        c.beginPath()
        c.moveTo(0, 91)
        for (let i = 0; i <= 80; i++) {
          const x = 16 * i,
            y =
              (layer ? 67 : 43) +
              11 * sin(i * 0.68 + layer * 4) +
              11 * cos(i * 0.32 + layer) +
              5 * sin(i * 2.83)
          c.lineTo(x, y)
        }
        c.lineTo(1280, 91)
        c.fill()
      }
      if (theme === 'lodge') {
        for (let i = 0; i < 100; i++) {
          const x = (i * 113) % 1280
          c.beginPath()
          c.moveTo(x - 10, 91)
          c.lineTo(x, 87 - ((57 * i) % 41))
          c.lineTo(x + 10, 91)
          c.fill()
        }
      } else {
        c.fillStyle = colour(accent)
        for (let i = 0; i < 97; i++) c.fillRect(i * 13, 72 + 4 * sin(i), 4 + ((i * 39) % 19), 2)
        c.strokeStyle = colour(pale)
        for (const x of [122, 316, 765, 1031]) {
          c.beginPath()
          c.moveTo(x - 17, 14)
          c.quadraticCurveTo(x - 8, 11, x, 24)
          c.quadraticCurveTo(x + 8, 11, x + 17, 14)
          c.stroke()
        }
      }
    } else if (botanical.includes(theme)) {
      for (let i = 0; i < 39; i++) {
        const x = i * 34,
          y = 42 + 17 * sin(0.37 * i)
        c.fillStyle = i % 2 ? '#588951' : '#96b469'
        c.beginPath()
        c.ellipse(x, y, 29, 11, 0.56 * cos(i), 0, PI * 2)
        c.fill()
        if (i % 2) continue
        for (let j = 0; j < 5; j++) {
          const a = j * PI * 0.4
          c.fillStyle = i % 4 === 0 ? colour(accent) : '#e77765'
          c.beginPath()
          c.arc(x + 10 * cos(a), y + 10 * sin(a), 9, 0, 2 * PI)
          c.fill()
        }
        c.fillStyle = '#f5bd44'
        c.beginPath()
        c.arc(x, y, 7, 0, 2 * PI)
        c.fill()
      }
    } else {
      for (let i = 0; i <= 24; i++) {
        const x = i * 54
        c.beginPath()
        c.moveTo(x - 22, 46)
        c.lineTo(x, 14)
        c.lineTo(x + 22, 46)
        c.lineTo(x, 76)
        c.closePath()
        c.stroke()
        c.beginPath()
        c.arc(x, 46, 7, 0, 2 * PI)
        c.fill()
      }
    }
    c.fillStyle = colour(accent)
    for (const y of [2, 85]) c.fillRect(0, y, 1280, 3)
  })
  const m = kit.mesh(parent, new T.PlaneGeometry(13.62, 0.937), new T.MeshBasicMaterial({ map: paint }))
  m.position.set(0, 3.913, -5.248)
}

// The floor uses the original planks/tiles so physical loading and texture
// lifetime stay unchanged. Add fine grain, scuffs, wall falloff and grazing
// light near the four practical pendant locations in the same opaque draw.
export function roomSurfaces(g: T.Group, tile: boolean) {
  const mesh = g.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  mesh.material.customProgramCacheKey = () => (tile ? 'guest-tile' : 'guest-timber')
  mesh.material.onBeforeCompile = (shader) => {
    const shared = 'varying vec3 shopPosition;\n'
    shader.vertexShader =
      shared +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nshopPosition=position;',
      )
    const finish = tile
      ? `
      float stone=fract(dot(p,vec2(4.331, 1.269)));
      float glint=1.-smoothstep(.0,.148,abs(stone-.67));
      diffuseColor.rgb*=1.+.038*glint;
      roughnessFactor=.479;
   `
      : `
      float grain=p.y*163.+sin(p.x*2.47+p.y*13.)*2.9+sin(p.y*44.+p.x*.8)*3.57;
      float variation=sin(grain)*.034+.046*sin(.41*grain);
      diffuseColor.rgb*=1.+variation;
      roughnessFactor=.617;
   `
    shader.fragmentShader =
      shared +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
    #include <emissivemap_fragment>
    {
      vec2 p=shopPosition.xz;
      float y=shopPosition.y;
      float border=min(6.98-abs(p.x),5.76-abs(p.y-.27));
      float shade=smoothstep(-.1,.952,border);
      diffuseColor.rgb*=.676+.324*shade;
      if(y>-.01&&y<=.001) {
         ${finish}
         vec2 spot=p-vec2(sign(p.x)*2.875,-1.316);
         diffuseColor.rgb*=.86+.31*max(0.,1.-dot(spot,spot)*.156);
      }
      else if(y>0.)diffuseColor.rgb*=.743+.257*smoothstep(0.,.64,y);
      if(y>3.56)diffuseColor.rgb*=1.-.206*smoothstep(3.56,4.5,y);
    }
   `,
      )
  }
}

function ambientClock(g: T.Group, moving: T.Group, accent: number) {
  const x = 0,
    y = 3.904,
    z = -5.031
  tube(g, dark, x, y, z, 0.444, 0.171).rotation.x = PI / 2
  tube(g, accent, x, y, z + 0.11, 0.417, 0.074).rotation.x = PI / 2
  tube(g, pale, x, y, z + 0.156, 0.364, 0.03).rotation.x = PI / 2
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    box(
      g,
      dark,
      x + 0.307 * sin(a),
      y + 0.307 * cos(a),
      z + 0.183,
      0.027,
      i % 3 === 0 ? 0.091 : 0.054,
      0.012,
    ).rotation.z = -a
  }
  for (const [a, l] of [
    [-1.216, 0.164],
    [0.361, 0.259],
  ]) {
    box(g, dark, x + l * 0.5 * sin(a), y + l * 0.5 * cos(a), z + 0.201, 0.039, l, 0.019).rotation.z = -a
  }
  moving.position.set(x, y, z + 0.234)
  moving.userData.motion = 'clock'
  box(moving, coral, 0, 0.103, 0, 0.018, 0.414, 0.023)
  bud(moving, ochre, 0, 0, 0.013, 0.061, 0.06, 0.046)
}

function hangingJet(g: T.Group, moving: T.Group) {
  const x = 4.357
  moving.position.set(x, 4.12, -4.251)
  moving.userData.motion = 'jet'
  // Only the two suspension points remain fixed. Slight pitch and
  // roll give the model the slow drift of a balanced hanging mobile.
  box(g, dark, x, 4.3, -4.251, 0.062, 0.39, 0.062)
  const jet = group(moving, 0, -1.499, 0)
  jet.rotation.set(0.163, 0.373, -0.137)
  for (const s of sides) {
    line(moving, dark, [0, 0, 0], [0.071 * s, -1.523 - 0.118 * s, 0.668 * s], 0.011)
  }
  ball(jet, pale, 0, 0, 0, 1.514, 0.184, 0.188)
  box(jet, metal, -0.069, 0, 0, 0.443, 0.057, 3.112)
  for (const d of sides) {
    box(jet, pale, 0.134, -0.008, 0.763 * d, 0.139, 0.083, 1.618).rotation.y = -0.298 * d
    tube(jet, marineBlue, 0.153, -0.162, 0.866 * d, 0.148, 0.468).rotation.z = PI / 2
    tube(jet, dark, 0.398, -0.163, 0.866 * d, 0.103, 0.046).rotation.z = PI / 2
    box(jet, coral, -1.038, 0.055, 0.298 * d, 0.296, 0.048, 0.659)
  }
  box(jet, coral, -1.051, 0.242, 0, 0.427, 0.47, 0.058).rotation.z = 0.271
  for (let i = 0; i < 8; i++) box(jet, marineBlue, 0.737 - i * 0.221, 0.052, 0.187, 0.124, 0.06, 0.034)
}

const marineBlue = 0x225476

// A room has one small moving batch. Its transform is a deterministic
// function of display time. Zero time gives reduced motion a stable pose.
export function animateDisplay(m: T.Object3D | undefined, ms: number) {
  if (!m) return
  switch (m.userData.motion) {
    case 'clock':
      m.rotation.z = (-Math.floor(ms / 1000) * PI) / 30
      break
    case 'jet':
      m.rotation.z = 0.053 * sin(ms * 0.00073)
      m.rotation.x = 0.027 * sin(ms * 0.00117)
      break
    case 'basket':
      m.rotation.z = 0.079 * sin(ms * 0.00129)
      break
    case 'mirror':
      m.rotation.y = ms * 0.000427
      break
    default:
      turnFan(m, ms)
  }
}

function signature(kit: ModelKit, g: T.Group, root: T.Group, k: number, theme: string, accent: number) {
  let motion: T.Group
  if (cool.includes(theme) || botanical.includes(theme) || theme === 'stage') {
    motion = group(root)
    if (theme === 'terminal') hangingJet(g, motion)
    else if (theme === 'flower') {
      motion.position.set(-3.963, 4.29, -3.099)
      motion.userData.motion = 'basket'
      for (const d of sides)
        box(motion, dark, 0.129 * d, -0.452, 0, 0.019, 0.961, 0.019).rotation.z = 0.263 * d
      trailingPlant(motion, 0, -0.957, 0, ochre, 0xf292ad)
    } else if (theme === 'stage' || theme === 'studio') {
      motion.position.set(0, 3.65, -1.913)
      motion.userData.motion = 'mirror'
      box(g, metal, 0, 4.042, -1.913, 0.036, 0.818, 0.036)
      bud(motion, 0x687db2, 0, 0, 0, 0.493)
      for (let j = 0; j < 16; j++) {
        const a = (j * PI) / 8
        for (let n = -1; n <= 1; n++) {
          const r = n === 0 ? 0.462 : 0.419
          box(
            motion,
            [0xe4c8ec, 0x96c8f4, 0xe67fa6][(j + n + 1) % 3],
            r * sin(a),
            n * 0.132,
            r * cos(a),
            0.141,
            0.106,
            0.026,
          ).rotation.set(0, a, 0)
        }
      }
    } else ambientClock(g, motion, accent)
    kit.pack(motion)
  } else {
    motion = ceilingFan(g, root, k, -0.142, 3.973, 4.447, theme === 'club' ? metal : cedar)
    const mesh = motion.children[0] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
    kit.keep(mesh.geometry)
    kit.keep(mesh.material)
  }
  motion.name = 'room-motion'
  animateDisplay(motion, 0)
}

function windowTrim(g: T.Group, d: number, z: number, trim: number, modern: boolean) {
  const x = 6.712 * d
  box(g, trim, x, 3.456, z, 0.24, 0.162, 3.813)
  box(g, trim, x, 1.132, z, 0.277, 0.118, 3.683)
  for (const e of sides) box(g, trim, x, 2.275, z + 1.697 * e, 0.221, 2.229, 0.167)
  for (let j = 0; j < 3; j++)
    box(g, modern ? pale : ochre, x - 0.09 * d, 3.32 - j * 0.08, z, 0.079, 0.037, 3.317).rotation.z =
      -d * 0.326
}

function interiorFrame(g: T.Group, theme: string, accent: number, trim: number) {
  const modern = cool.includes(theme)
  const beam = modern ? metal : cedar
  for (const d of sides) {
    for (const x of [2.821, 6.629]) {
      box(g, beam, x * d, 2.147, -5.158, 0.213, 4.275, 0.219)
      box(g, accent, x * d, 2.127, -5.033, 0.062, 4.083, 0.047)
      box(g, dark, x * d, 0.262, -5.061, 0.426, 0.52, 0.374)
      box(g, trim, x * d, 3.346, -5.017, 0.416, 0.132, 0.392)
    }
    for (const z of [-3.98, 3.911]) windowTrim(g, d, z, beam, modern)
    box(g, beam, 2.411 * d, 2.159, 5.733, 0.194, 4.301, 0.15)
    box(g, trim, 1.597 * d, 1.509, 5.764, 0.126, 3.011, 0.16)
    box(g, trim, 3.121 * d, 4.357, 0.144, 0.309, 0.212, 10.73)
    box(g, accent, 3.121 * d, 4.234, 0.144, 0.089, 0.028, 10.624)
    for (let j = 0; j < 7; j++) {
      const z = -4.32 + 1.507 * j
      box(g, beam, d * 6.38, 3.977, z, 0.166, 1.279, 0.144).rotation.z = d * 0.85
      bud(g, ochre, d * 6.031, 4.203, z + 0.072, 0.078, 0.073, 0.074)
    }
    for (const y of [0.71, 2.096, 3.396]) {
      box(g, trim, d * 4.77, y, -5.093, 3.458, 0.088, 0.114)
    }
  }
  box(g, trim, 0, 3.396, -5.083, 13.714, 0.117, 0.237)
  box(g, dark, 0, 4.389, -5.116, 13.756, 0.143, 0.21)
  box(g, accent, 0, 4.279, -5.093, 13.704, 0.056, 0.251)
  box(g, trim, 0, 1.98, -5.151, 5.5, 0.071, 0.14)
  box(g, beam, 0, 2.912, 5.741, 3.441, 0.129, 0.252)
  for (let i = -10; i <= 10; i++) {
    box(g, i % 3 === 0 ? trim : dark, i * 0.27, 1.224, -5.217, 0.051, 2.343, 0.045)
  }
}

function counterDetails(g: T.Group, k: number, theme: string, accent: number, trim: number) {
  const modern = cool.includes(theme)
  for (const d of sides) {
    for (const n of [1.074, 2.247]) {
      box(g, trim, n * d, 0.517, -2.011, 1.049, 0.617, 0.089)
      for (const side of sides) box(g, dark, (n + 0.463 * side) * d, 0.524, -1.952, 0.057, 0.53, 0.052)
      for (const y of [0.251, 0.779]) box(g, dark, n * d, y, -1.95, 0.964, 0.061, 0.053)
      if (n > 1.5) {
        box(g, accent, n * d, 0.517, -1.925, 0.166, 0.166, 0.041).rotation.z = 0.785
        bud(g, trim, n * d, 0.517, -1.897, 0.065, 0.068, 0.029)
      }
    }
    box(g, dark, 2.776 * d, 0.525, -2.596, 0.134, 0.992, 1.191)
    box(g, accent, 2.782 * d, 0.52, -1.984, 0.034, 0.84, 0.043)
    box(g, dark, 2.684 * d, 0.289, -1.962, 0.077, 0.052, 0.36)
  }
  box(g, modern ? metal : ochre, 0, 0.279, -1.808, 5.47, 0.078, 0.066)
  box(g, modern ? dark : cedar, 0, 1.04, -1.977, 5.856, 0.108, 0.064)
  for (const y of [0.312, 0.83]) box(g, ochre, 0, y, -1.993, 1.42, 0.058, 0.07)
  const pad = group(g, essentials(k) ? 1.289 : k === 20 || k === 21 ? -0.888 : 0.821, 1.117, -2.237)
  pad.rotation.y = -0.145
  box(pad, dark, 0, 0.029, 0, 0.282, 0.058, 0.241)
  box(pad, metal, 0, 0.137, 0, 0.094, 0.204, 0.072)
  box(pad, dark, 0, 0.239, 0, 0.372, 0.237, 0.049).rotation.x = -0.217
  box(pad, 0x83dbcf, 0, 0.244, 0.031, 0.306, 0.168, 0.024).rotation.x = -0.217
  box(pad, dark, -0.038, 0.256, 0.059, 0.175, 0.024, 0.014).rotation.x = -0.217
  box(pad, accent, 0.031, 0.211, 0.051, 0.168, 0.019, 0.012).rotation.x = -0.217
}

function flooring(
  kit: ModelKit,
  g: T.Group,
  root: T.Group,
  theme: string,
  trim: number,
  accent: number,
  tile: boolean,
) {
  const runner = !tile && theme !== 'club' && theme !== 'surf'
  const edge = runner ? 1.27 : 1.816
  if (runner) {
    box(g, dark, 0, 0.002, 1.877, 2.783, 0.004, 6.832)
    box(g, trim, 0, 0.004, 1.877, 2.453, 0.002, 6.636)
    for (let j = -6; j <= 6; j++) {
      for (const d of sides)
        box(g, accent, d * 1.151, 0.005, 1.877 + j * 0.477, 0.059, 0.002, 0.059).rotation.y = PI / 4
    }
  } else if (!tile) {
    for (let j = 0; j < 14; j++) {
      const z = 0.24 + (j - 6.5) * 0.824
      for (let m = -1; m <= 1; m++)
        box(g, cedar, 3.689 * m + 1.166 * sin(j * 33), 0.001, z, 0.023, 0.002, 0.81)
    }
  }
  for (const d of sides) {
    box(g, accent, d * edge, 0.005, 1.871, 0.032, 0.002, 6.703)
    box(g, accent, 0, 0.005, 1.879 + d * 3.347, 2 * edge, 0.002, 0.031)
  }
  const shade: number[][] = [
    [0, 0.012, -2.527, 4.03, 1.257],
    [0, 0.009, -2.221, 3.752, 0.911],
    [0, 0.013, 5.769, 2.376, 0.868],
    [-5.92, 0.009, 0, 1.389, 3.124],
    [5.92, 0.009, -0.75, 1.389, 3.082],
  ]
  for (const d of sides)
    shade.push(
      [d * 4.16, 0.012, -4.56, 3.983, 1.377],
      [d * 3.167, 0.009, -2.617, 0.742, 0.831],
      [d * 5.66, 0.011, 4.579, 0.719, 0.798],
    )
  kit.keep(pools(root, 0x121922, 0.619, shade))
  kit.keep(
    pools(root, tile ? 0xe6f6ff : 0xffcf8b, 0.276, [
      [-2.83, 0.016, -1.28, 1.83, 1.98],
      [2.83, 0.016, -1.28, 1.83, 1.98],
      [-4.671, 0.017, 0, 1.445, 2.121],
      [4.671, 0.017, -0.71, 1.434, 2.113],
      [-5.93, 0.019, 3.806, 1.367, 2.042, 0.384],
      [5.93, 0.019, 3.806, 1.394, 2.07, 0.384],
    ]),
  )
}

function carousel(g: T.Group, x: number, z: number) {
  box(g, metal, x, 0.385, z, 3.536, 0.766, 1.08)
  box(g, dark, x, 0.794, z, 3.66, 0.109, 1.142)
  for (let n = -6; n <= 6; n++) box(g, 0x516271, x + n * 0.258, 0.868, z, 0.236, 0.051, 0.912)
  for (let i = -1; i <= 1; i++) {
    const suitcase = group(g, x + i * 0.862, 0.899, z)
    suitcase.rotation.y = 0.127 + i * 0.301
    box(suitcase, [coral, marineBlue, ochre][i + 1], 0, 0.218, 0, 0.713, 0.441, 0.358)
    for (const d of sides) {
      box(suitcase, dark, 0.257 * d, 0.219, 0.184, 0.044, 0.447, 0.024)
      box(suitcase, dark, 0.14 * d, 0.511, 0, 0.044, 0.166, 0.053)
    }
    box(suitcase, dark, 0, 0.579, 0, 0.298, 0.053, 0.057)
  }
}

function departures(kit: ModelKit, g: T.Group, parent: T.Group) {
  const x = -4.543
  box(g, metal, x, 2.488, -4.946, 3.639, 1.526, 0.334)
  const texture = kit.paint(544, 209, (c) => {
    c.fillStyle = '#112430'
    c.fillRect(0, 0, 544, 209)
    c.font = '900 39px "Barlow Condensed",sans-serif'
    c.fillStyle = '#ffc568'
    c.fillText('DEPARTURES', 22, 39)
    c.font = '700 25px "Barlow Condensed",sans-serif'
    for (const [j, row] of ['07   NORTH TERMINAL', '12   GULL MOUNTAIN', '19   HARBOUR'].entries()) {
      c.fillStyle = j % 2 ? '#1b3646' : '#264354'
      c.fillRect(11, 57 + j * 49, 522, 44)
      c.fillStyle = '#f5f2d1'
      c.fillText(row, 28, 88 + j * 49)
      c.fillStyle = '#71d5c3'
      c.fillText(['AT GATE', 'BOARDING', 'ON TIME'][j], 374, 88 + j * 49)
    }
  })
  const m = kit.mesh(parent, new T.PlaneGeometry(3.452, 1.362), new T.MeshBasicMaterial({ map: texture }))
  m.position.set(x, 2.489, -4.768)
  carousel(g, x, -4.604)
  carousel(g, -x, -4.604)
}

function stadium(g: T.Group, k: number) {
  for (const side of sides) {
    const x = 4.653 * side
    const color = side > 0 ? coral : marineBlue
    box(g, dark, x, 2.895, -5.036, 3.224, 0.89, 0.081)
    for (let j = -3; j <= 3; j++) {
      const xx = x + j * 0.423
      box(g, j % 2 ? color : gold, xx, 2.878, -4.98, 0.333, 0.516, 0.069)
      box(g, pale, xx, 2.984, -4.927, 0.211, 0.039, 0.044)
      box(g, pale, xx, 2.713, -4.927, 0.208, 0.059, 0.022)
    }
    if (k === 63 && side > 0) {
      box(g, metal, x, 1.512, -5.031, 3.176, 2.262, 0.122)
      for (let j = -1; j <= 1; j++) {
        const xx = x + j * 0.793
        box(g, 0x1f4555, xx, 1.503, -4.952, 0.674, 2.021, 0.063)
      }
    }
  }
}

function coffeeHouse(g: T.Group, theme: string) {
  if (
    theme === 'flower' ||
    theme === 'market' ||
    theme === 'coffee' ||
    theme === 'cocoa' ||
    theme === 'spa'
  ) {
    for (const d of sides) {
      if (d < 0 && theme === 'flower') continue
      const x = 3.95 * d
      for (const s of sides)
        box(g, dark, x + 0.113 * s, 3.981, -3.247, 0.022, 0.937, 0.024).rotation.z = s * 0.238
      trailingPlant(g, x, 3.582, -3.247, ochre, theme === 'flower' ? 0xff89a9 : 0xeab362)
    }
    for (let i = -10; i <= 10; i++) {
      const x = i * 0.588
      const z = 1.066 + 0.194 * sin(i * 1.81)
      const y = 4.094 + 0.28 * (i / 10) ** 2
      box(g, cedar, x, y, z, 0.627, 0.036, 0.04).rotation.y = -0.301 * cos(i * 1.827)
      bud(g, i % 2 === 0 ? 0x337055 : 0x609046, x, y - 0.087, z, 0.361, 0.143, 0.139)
      bud(g, i % 3 === 0 ? ochre : 0xf69782, x + 0.163, y - 0.197, z + 0.067, 0.092)
    }
  }
}

export function roomDetails(
  kit: ModelKit,
  root: T.Group,
  g: T.Group,
  k: number,
  theme: string,
  accent: number,
  trim: number,
  tile: boolean,
) {
  transom(kit, root, theme, accent, trim)
  interiorFrame(g, theme, accent, trim)
  counterDetails(g, k, theme, accent, trim)
  flooring(kit, g, root, theme, trim, accent, tile)
  coffeeHouse(g, theme)
  if (theme === 'terminal') departures(kit, g, root)
  if (theme === 'club') stadium(g, k)
  signature(kit, g, root, k, theme, accent)
}
