import * as T from 'three'
import type { PersonalStyle } from '../shared/style'
import { names } from '../shared/data'
import { swatches } from './stylist-colors'
import { shapeFit } from './stylist-fit'
import { inkShader, inkUniforms, setInk } from './stylist-ink'

// The cast exports are one skinned primitive each. These are the starts of
// separate surfaces in the append order from tools/sculpt-crew.mjs. Keep the
// baked mouths, eye whites and individual highlights out of the dye masks.
// A different vertex count disables masking on that asset, never cut an unknown mesh.
type Sculpt = {
  vertices: number
  neck: number
  brow: number
  moustache: [number, number]
  hair: number
  cap?: number
  width: number
  skin: number
  dye: number
  beard: number
}
export const sculpts: Record<string, Sculpt> = {
  Brandon: {
    vertices: 60401,
    neck: 19835,
    brow: 32714,
    moustache: [33106, 36460],
    hair: 37604,
    width: 1,
    skin: 0xe1a284,
    dye: 0x241d20,
    beard: 0x392623,
  },
  Dominic: {
    vertices: 39931,
    neck: 15682,
    brow: 24232,
    moustache: [29535, 30954],
    hair: 32073,
    width: 1,
    skin: 0xd99a76,
    dye: 0x332624,
    beard: 0x32201d,
  },
  Brody: {
    vertices: 51292,
    neck: 24976,
    brow: 34318,
    moustache: [41236, 42403],
    hair: 43522,
    cap: 46448,
    width: 1.07,
    skin: 0xe5a486,
    dye: 0x47312a,
    beard: 0x543326,
  },
  Cameron: {
    vertices: 37507,
    neck: 18259,
    brow: 26809,
    moustache: [35269, 36388],
    hair: 37507,
    width: 1.035,
    skin: 0xe7ac90,
    dye: 0x583727,
    beard: 0x78472d,
  },
  Grant: {
    vertices: 44211,
    neck: 19063,
    brow: 28207,
    moustache: [34279, 35170],
    hair: 36289,
    cap: 39215,
    width: 0.94,
    skin: 0xe7ae8a,
    dye: 0x3c2a21,
    beard: 0x543021,
  },
  Vince: {
    vertices: 44781,
    neck: 21047,
    brow: 30506,
    moustache: [33445, 35524],
    hair: 36643,
    cap: 39569,
    width: 0.99,
    skin: 0xdf9879,
    dye: 0x593d2b,
    beard: 0x603e2b,
  },
}

const enum Part {
  Original,
  Skin,
  Jaw,
  Eye,
  Brow,
  Beard,
  Moustache,
  Hair,
  Cap,
  Glasses,
  Earbud,
  Top,
  Pants,
  Shoes,
}
type Buffers = {
  base: T.BufferAttribute
  triangles: T.BufferAttribute
  weights: T.BufferAttribute
  sleeves: T.BufferAttribute
  bridges: Uint8Array
  concealed: Uint8Array
  print: ReturnType<typeof printShader>
  parts: Uint8Array
  head: number
  hem: number
  hidden: number
  mood: number
}
const originals = new WeakMap<T.BufferGeometry, Buffers>()
const longSleeves = 1 << 14
const reaching = 1 << 15
const shortSleeves = 1 << 16
const clamp = T.MathUtils.clamp
const inRange = (i: number, a: number, b: number) => i >= a && i < b

// The source decimator welded some vertices across the sleeve and torso.
// When an arm is raised, omit those bridges and keep each side's existing
// influences. The original rig and rest attributes stay available for reset.
function sleeveSeams(mesh: T.SkinnedMesh, count: number) {
  const g = mesh.geometry,
    xyz = g.getAttribute('position')
  const weights = g.getAttribute('skinWeight') as T.BufferAttribute
  const sleeves = weights.clone(),
    bones = g.getAttribute('skinIndex')
  const shoulder = -mesh.skeleton.boneInverses[12].elements[13]
  const influence = new Uint8Array(count)
  const arm = (joint: number) => inRange(joint, 12, 15) || inRange(joint, 20, 23)
  for (let i = 0; i < count; i++) {
    const below = shoulder - xyz.getY(i)
    if (!inRange(below, 0.035, 0.49)) continue
    let amount = 0
    for (let n = 0; n < 4; n++) if (arm(bones.getComponent(i, n))) amount += weights.getComponent(i, n)
    const sleeve = amount >= 0.5
    if (sleeve) influence[i] = 1
    if (amount < 0.002 || amount > 0.998 || !inRange(below, 0.075, 0.43)) continue
    for (let n = 0; n < 4; n++) {
      const matching = arm(bones.getComponent(i, n)) === sleeve
      sleeves.setComponent(i, n, matching ? weights.getComponent(i, n) / (sleeve ? amount : 1 - amount) : 0)
    }
  }
  const tris = g.index!.array,
    bridges = new Uint8Array(tris.length / 3),
    concealed = new Uint8Array(tris.length / 3)
  const cuff = -mesh.skeleton.boneInverses[14].elements[13] + 0.048
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i],
      b = tris[i + 1],
      c = tris[i + 2]
    if (a >= count || b >= count || c >= count) continue
    // A long jacket covers the old sleeve and the skin down to its cuff.
    // This prevents a coloured patch coming through on a bent elbow.
    if (influence[a] + influence[b] + influence[c] >= 2 && xyz.getY(a) > cuff) {
      concealed[i / 3] = shoulder - Math.min(xyz.getY(a), xyz.getY(b), xyz.getY(c)) < 0.144 ? 2 : 1
    }
    if (influence[a] === influence[b] && influence[a] === influence[c]) continue
    if (inRange(shoulder - (xyz.getY(a) + xyz.getY(b) + xyz.getY(c)) / 3, 0.075, 0.43)) bridges[i / 3] = 1
  }
  return { weights, sleeves, bridges, concealed }
}

// Sample prints in bind space per pixel. The original garment is too coarse
// for vertex-colour checks and stripes. It bends with the cloth as usual.
function printShader(mesh: T.SkinnedMesh, parts: Uint8Array, head: number, hem: number, markers: Int8Array) {
  const material = mesh.material as T.MeshStandardMaterial
  const centre = (joint: number) =>
    new T.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[joint]).negate()
  const wrist = centre(14), line = centre(13).sub(wrist)
  line.y = 1 / line.y
  const uniforms = {
    ...inkUniforms(),
    inkWrist: { value: wrist },
    inkLine: { value: line },
    printCode: { value: 0 },
    shirtNumber: { value: 1 },
    printTrim: { value: new T.Color() },
    trackTrim: { value: new T.Color() },
    track: { value: false },
    expression: { value: new T.Vector2() },
    acting: { value: new T.Vector4() },
    smirk: { value: 0 },
    printSize: { value: new T.Vector2(head + 0.03, 1 / (head + 0.03 - hem)) },
  }
  for (let i = 0; i < parts.length; i++) {
    markers[i * 3] = parts[i] === Part.Top ? 1 : parts[i] === Part.Pants ? -1 : 0
  }
  mesh.geometry.setAttribute('cloth', new T.Int8BufferAttribute(markers, 3))
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      'uniform int inkCode; uniform vec3 inkWrist; uniform vec3 inkLine;\n' +
      'attribute vec3 cloth; attribute vec2 articulation; varying vec4 shirt; uniform vec2 printSize; uniform vec2 expression; uniform vec4 acting; uniform float smirk;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y+=dot(vec2(cloth.y,max(0.,cloth.z)),expression);
        if(articulation.y<0.){
          float grip=articulation.x<0.?acting.z:acting.w;
          transformed.xy+=articulation*vec2(.001,-.001)*grip;
        }else{
          transformed.y+=dot(articulation*vec2(.01,-.01),acting.xy)*(1.+smirk*sign(position.x));
        }
        shirt=vec4(position.x,(printSize.x-position.y)*printSize.y,cloth.x,position.z);
        if(inkCode>0 && cloth.z<0.){
          float t=(position.y-inkWrist.y)*inkLine.y;
          vec2 centre=inkWrist.xz+inkLine.xz*t;
          shirt=vec4(abs(position.x)-centre.x,t,2.,position.z-centre.y);
        }`,
      )
    shader.fragmentShader =
      inkShader +
      `
      varying vec4 shirt;
      uniform int printCode;
      uniform int shirtNumber;
      uniform vec2 printSize;
      uniform vec3 printTrim;
      uniform vec3 trackTrim;
      uniform bool track;
      float edge(float v){float a=max(.0005,fwidth(v)*.56);return smoothstep(-a,a,v);}
      float bar(vec2 p,vec2 mid,vec2 span){
        vec2 d=abs(p-mid)-span;
        return -max(d.x,d.y);
      }
      // Block numerals follow the cloth on both sides of the shirt.
      float jersey(vec2 p){
        if(shirtNumber==1){
          float stem=bar(p,vec2(.004,0.),vec2(.011,.055));
          float cap=bar(p,vec2(-.012,.043),vec2(.013,.012));
          return max(max(stem,cap),bar(p,vec2(0.,-.048),vec2(.027,.009)));
        }
        vec2 edgeSize=vec2(.032,.009);
        vec2 upright=vec2(.009,.028);
        float d=bar(p,vec2(0.),edgeSize);
        if(shirtNumber!=4)d=max(d,bar(abs(p),vec2(0.,.048),edgeSize));
        if(shirtNumber<=4)d=max(d,bar(p,vec2(.024,.025),upright));
        if(shirtNumber>=4)d=max(d,bar(p,vec2(-.024,.025),upright));
        if(shirtNumber!=2)d=max(d,bar(p,vec2(.024,-.025),upright));
        if(shirtNumber==2||shirtNumber==6)d=max(d,bar(p,vec2(-.024,-.025),upright));
        return d;
      }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      if(track && shirt.z<-.5 && abs(shirt.x)>.14){
        float centre=.013-.037*smoothstep(1.6,2.2,shirt.y)-.026*(1.-smoothstep(1.14,1.57,shirt.y));
        float ribbon=edge(.006-abs(abs(shirt.w-centre)-.011));
        diffuseColor.rgb=mix(diffuseColor.rgb,trackTrim,ribbon);
      }
      if(inkCode>0 && shirt.z>1.5) diffuseColor.rgb=tattoo(diffuseColor.rgb,shirt.xyw);
      else if(printCode>0 && shirt.z>.5){
        float x=shirt.x,w=abs(x),v=shirt.y;
        vec3 paint=printTrim;
        float ink=0.;
        if(printCode==1)ink=edge(sin(v*47.)-.38);
        if(printCode==2)ink=edge(max(.1-abs(v-.42),.025-abs(v-.71)));
        if(printCode==3)ink=edge(sin(x*45.)*cos(v*25.));
        if(printCode==4)ink=edge(.088-abs(v+x*.96-.5));
        if(printCode==5)ink=edge(x);
        if(printCode==6 || printCode==10 || printCode==18){
          vec2 p=vec2(fract(x/.115+.5*mod(floor(v*5.),2.)),fract(v*5.))-.5;
          float r=length(p);
          ink=edge(.28+.083*cos(5.*atan(p.y,p.x)) -r);
          paint=mix(vec3(1.,.50,.024),paint,edge(r-.11));
        }
        if(printCode==7){
          vec2 d=vec2(x*6.,v*5.);
          vec2 grid=abs(fract(d)-.5);
          float diamonds=edge(.47-grid.x-grid.y);
          float stitch=edge(.022-abs(grid.x-grid.y));
          ink=max(.72*diamonds,stitch);
        }
        if(printCode==8)ink=edge(.052-abs(fract(v*3.-w*2.7)-.5));
        if(printCode==9)ink=edge(.061-abs(fract(x*23.)-.5));
        if(printCode==11)ink=edge(.11-.255*v-w);
        if(printCode==12)ink=edge(max(.023-abs(x+.076-.29*v),.049-abs(v-.74)));
        if(printCode==13)ink=edge(max(max(w-.238,.009-w),.009-abs(w-.175)));
        if(printCode==14){
          ink=edge(max(.06-abs(v-.84),.039-abs(v-.219)));
          vec2 crest=vec2(x*sign(shirt.w),(.48-v)/printSize.y);
          float radius=length(crest);
          float rim=edge(.102-radius);
          vec3 patchColor=mix(printTrim,vec3(.012,.026,.069),edge(.096-radius));
          patchColor=mix(patchColor,vec3(.99,.50,.09),edge(.0024-abs(radius-.086)));
          paint=mix(paint,mix(patchColor,printTrim,edge(jersey(crest))),rim);
          ink=max(ink,rim);
        }
        if(printCode==15)ink=edge(sin(78.54*x));
        if(printCode==19)ink=edge(.1667-abs(fract(v*4.+.3333)-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,paint*.91,ink);
      }`,
      )
  }
  material.needsUpdate = true
  return uniforms
}

function regions(mesh: T.SkinnedMesh, name: string, p: Sculpt): Buffers {
  const g = mesh.geometry,
    base = g.getAttribute('color').clone() as T.BufferAttribute
  const position = g.getAttribute('position'),
    joints = g.getAttribute('skinIndex')
  const parts = new Uint8Array(base.count)
  const markers = new Int8Array(base.count * 3)
  // Two signed bytes per vertex. On the hands store the displacement
  // from an open palm to a fist in mm. Elsewhere store masks for the
  // corners of the mouth and jaw. Skinning follows this small deformation.
  const articulation = new Int8Array(base.count * 2)
  const head = -mesh.skeleton.boneInverses[6].elements[13] - 0.127
  const brandon = name === 'Brandon'
  const hem = -mesh.skeleton.boneInverses[0].elements[13] + (brandon || name === 'Dominic' ? 0.035 : 0.025)
  const elbow = -mesh.skeleton.boneInverses[13].elements[13]
  const range = (start: number, end: number, part: Part) => parts.fill(part, start, end)
  for (let i = 0; i < p.neck; i++) {
    const bone = joints.getX(i),
      y = position.getY(i)
    const r = base.getX(i),
      green = base.getY(i),
      b = base.getZ(i)
    if (bone === 14 || bone === 22) {
      const reach = -mesh.skeleton.boneInverses[bone].elements[13] - y
      const finger = reach - (brandon ? 0.071 : 0.079)
      if (finger > 0.003) {
        const arc = Math.min(3.13, finger * 39.8)
        const flex = Math.max(1, Math.round(16.4 * (1 - Math.cos(arc))))
        articulation[i * 2] = bone === 14 ? -flex : flex
        articulation[i * 2 + 1] = -Math.min(118, Math.max(1, Math.round(finger * 1000 - 22 * Math.sin(arc))))
      }
    }
    const arm = bone === 12 || bone === 13 || bone === 14 || bone >= 20
    // Reuse the negative half of the brow byte on the forearms. A jacket
    // rolls just above the ink so that the same markings show on every rig.
    if (arm && bone !== 14 && bone !== 22 && y < elbow + 0.067) markers[i * 3 + 2] = -1
    const limb = (bone >= 8 && bone <= 11) || (bone >= 16 && bone <= 19)
    const skin = r > 0.09 && green > r * 0.22 && green < r * 0.74 && b < green
    if (limb || (bone === 0 && y < hem)) parts[i] = y < 0.14 ? Part.Shoes : Part.Pants
    else if ((skin && (arm || y > head - 0.135)) || (arm && y < head - 0.35 && name !== 'Brody' && !brandon))
      parts[i] = Part.Skin
    else if (bone !== 6) parts[i] = Part.Top
  }
  const face = p.neck + (brandon ? 0 : 216)
  range(p.neck, face, Part.Skin)
  const ear = face + (brandon ? 7189 : 5110)
  range(face, ear, Part.Jaw)
  range(ear, ear + (brandon ? 1682 : 1394), Part.Skin)
  for (const side of [0, 1]) {
    const brow = p.brow + side * (brandon ? 3354 : 1345)
    const iris = brow - (brandon ? 738 : 717)
    range(iris, iris + (brandon ? 115 : 105), Part.Eye)
    range(brow - (brandon ? 408 : 441), brow, Part.Skin)
    range(brow, brow + (brandon ? 392 : 334), Part.Brow)
    // The sclera, iris, highlights and both lids fold onto the same soft
    // curve. Store local displacements in fifths of a millimetre so they
    // follow the head when skinned, without rewriting any of the sculpt.
    const first = brow - (brandon ? 1128 : 1011)
    const edge = brow - (brandon ? 408 : 441)
    let lo = Infinity,
      hi = -Infinity,
      centre = 0
    const count = brandon ? 115 : 105
    for (let v = iris; v < iris + count; v++) {
      lo = Math.min(lo, position.getY(v))
      hi = Math.max(hi, position.getY(v))
      centre += position.getX(v) / count
    }
    for (let v = first; v < brow; v++) {
      const lateral = (position.getX(v) - centre) * 52
      const closed = (lo + hi) * 0.5 - 0.003 + 0.002 * lateral * lateral
      markers[v * 3 + 1] = clamp(
        Math.round((closed - position.getY(v)) * 5000 * (v < edge ? 1 : 0.864)),
        -127,
        127,
      )
    }
    for (let v = brow; v < brow + (brandon ? 392 : 334); v++) markers[v * 3 + 2] = 1
  }
  range(p.hair, p.cap ?? p.vertices, Part.Hair)
  if (p.cap) range(p.cap, p.vertices, Part.Cap)
  if (brandon) {
    // Brandon's first sculpt interleaves sides, teeth and nape locks.
    range(37304, 37604, Part.Beard)
    range(43791, 46171, Part.Beard)
    range(46801, 49181, Part.Beard)
    range(56811, 57591, Part.Beard)
    range(58081, 58861, Part.Beard)
    range(51941, 52331, Part.Earbud)
    range(19657, 19835, Part.Hair)
  } else {
    const frames = p.brow + 1345 + 334
    const beard = frames + (name === 'Cameron' ? 1602 : 0)
    range(frames, beard, Part.Glasses)
    range(beard, p.hair, Part.Beard)
  }
  for (const start of p.moustache) range(start, start + (brandon ? 844 : 819), Part.Moustache)
  const smooth = T.MathUtils.smoothstep
  for (let v = p.neck; v < p.vertices; v++) {
    const x = Math.abs(position.getX(v)), y = position.getY(v) - head, z = position.getZ(v)
    if (z < 0.033 || x > 0.074 || y > 0.132) continue
    const edge = (1 - smooth(x, 0.034, 0.074)) * smooth(z, 0.033, 0.079)
    articulation[2 * v] = Math.round(100 * edge * smooth(x, 0.003, 0.028) * (1 - smooth(Math.abs(y - 0.096), 0.004, 0.035)))
    articulation[2 * v + 1] = Math.round(100 * edge * (1 - smooth(y, 0.078, 0.098)) * smooth(y, 0, 0.041))
  }
  g.setAttribute('articulation', new T.Int8BufferAttribute(articulation, 2))
  const result = {
    base,
    triangles: g.index!.clone(),
    parts,
    head,
    hem,
    hidden: 0,
    mood: 0,
    ...sleeveSeams(mesh, p.neck),
    print: printShader(mesh, parts, head, hem, markers),
  }
  originals.set(g, result)
  return result
}

// Keep whole triangles, including their original weights. Reuse the same GPU
// attributes across every preview, even after a hundred randomizations.
function filter(g: T.BufferGeometry, data: Buffers, hidden: number) {
  if (data.hidden === hidden) return
  data.hidden = hidden
  g.setAttribute('skinWeight', hidden & reaching ? data.sleeves : data.weights)
  const index = g.index!,
    src = data.triangles.array,
    dst = index.array
  let end = 0
  if (!hidden) dst.set(src)
  else
    for (let i = 0; i < src.length; i += 3) {
      if (hidden & reaching && data.bridges[i / 3]) continue
      if (hidden & longSleeves && data.concealed[i / 3]) continue
      if (hidden & shortSleeves && data.concealed[i / 3] === 2) continue
      if (hidden & (1 << data.parts[src[i]])) continue
      dst[end++] = src[i]
      dst[end++] = src[i + 1]
      dst[end++] = src[i + 2]
    }
  g.setDrawRange(0, hidden ? end : Infinity)
  index.needsUpdate = true
}

export function freeSleeves(mesh: T.SkinnedMesh, active: boolean) {
  const data = originals.get(mesh.geometry)
  if (data) filter(mesh.geometry, data, (data.hidden & ~reaching) | (active ? reaching : 0))
}

export function hasCap(name: string, s: PersonalStyle) {
  return s.hat > 1 || (!s.hat && !!sculpts[name]?.cap)
}

export function acting(mesh: T.SkinnedMesh) {
  return originals.get(mesh.geometry)?.print.acting.value
}

export function expression(mesh: T.SkinnedMesh, time: number, index: number, mode: string) {
  const data = originals.get(mesh.geometry)
  if (!data) return
  const print = data.print
  const pair = print.expression.value, face = print.acting.value
  // The saved expression is the resting face. Scripted reactions and
  // phone calls always own the mouth, brows and hand grips for their turn.
  const mood = mode === 'portrait' || mode === 'idle' || mode === 'jog' ? data.mood : 0
  print.smirk.value = mood === 4 ? 0.96 : 0
  face.set(0, 0, 0, 0)
  pair.set(0, 0)
  if (mood === 1) {
    face.x = 0.009
    pair.y = 0.0021
  } else if (mood === 2) {
    face.x = -0.004
    pair.set(0.000038, -0.0053)
  } else if (mood === 3) {
    face.y = index === 0 ? 0.003 : 0.009
    pair.y = 0.007
  } else if (mood === 4) {
    face.x = 0.006
    pair.y = 0.003
  }
  if (mode === 'portrait' || !time) {
    return
  }
  const breath = 0.5 + 0.5 * Math.sin(time * 4.3 + index)
  if (mode === 'wave') face.set(0.0055, 0.0012 + breath * 0.0011, 0.083, -0.375)
  else if (mode === 'cheer') face.set(0.0079, 0.0051 + 0.0037 * breath, 0.38, 0.38)
  else if (mode === 'caught') face.set(-0.0063, 0.0049, 0, 0)
  else if (mode === 'blush') face.set(-0.0069, 0.0015, 0, 0)
  else if (mode === 'phone') face.set(-0.0019, 0.0017, 0.473, 0)
  else if (mode === 'jog') face.set(face.x - 0.0015, face.y + 0.0011 + 0.003 * breath, 0.471, 0.471)
  else if (mode === 'fish' || mode === 'throw' || mode === 'tag' || mode === 'bull') face.z = 0.587
  else face.x += 0.0009 * Math.sin(1.867 * time + 1.743 * index)
  const cycle = 3.43 + 0.231 * index
  const phase = (time + 0.73 * index + 0.43) % cycle
  const shut =
    phase < 0.18
      ? T.MathUtils.smoothstep(phase, 0, 0.065) * (1 - T.MathUtils.smoothstep(phase, 0.092, 0.18))
      : 0
  const brow =
    mode === 'caught'
      ? 0.0048
      : mode === 'blush'
        ? -0.0022
        : mode === 'cheer'
          ? 0.0036
          : 0.00054 * Math.sin(time * 1.8 + index)
  pair.set(pair.x + (0.0002 - pair.x) * shut, pair.y + brow - 0.0018 * shut)
}

export function applyColors(
  mesh: T.SkinnedMesh,
  name: string,
  s: PersonalStyle,
  outfit: number,
  teamColor?: number,
) {
  const g = mesh.geometry as T.BufferGeometry,
    p = sculpts[name]
  const out = g.getAttribute('color') as T.BufferAttribute
  if (!p || !out || p.vertices !== out.count || !g.index) return
  const data = originals.get(g) ?? regions(mesh, name, p)
  data.mood = s.expression
  shapeFit(g, mesh.skeleton, s, p.neck)
  setInk(data.print, s)
  const { parts, base, head } = data
  const hidden =
    (s.jacket && !s.tattoo ? longSleeves : teamColor || s.jacket ? shortSleeves : 0) |
    (s.hat ? 1 << Part.Cap : 0) |
    (s.glasses ? 1 << Part.Glasses : 0) |
    (s.ears ? 1 << Part.Earbud : 0) |
    (s.beard ? 1 << Part.Beard : 0) |
    (s.beard === 1 || s.beard === 2 || s.beard >= 6 ? 1 << Part.Moustache : 0) |
    (s.cut || (s.hat > 1 && !p.cap) ? 1 << Part.Hair : 0)
  filter(g, data, hidden | (data.hidden & reaching))
  const skin = new T.Color(swatches.skin[s.skin] || p.skin)
  const native = new T.Color(p.skin)
  const hair = new T.Color(swatches.hair[s.hair] || p.dye)
  const beard = new T.Color(swatches.whiskers[s.whiskers] || p.beard)
  const hairLight = new T.Color(p.dye).r,
    beardLight = new T.Color(p.beard).r
  const iris = new T.Color(swatches.eyes[s.eyes]),
    cap = new T.Color(swatches.hatColor[s.hatColor])
  const shirt = new T.Color(teamColor ?? swatches.shirt[s.shirt]),
    pants = new T.Color(swatches.pants[s.pants])
  const shoes = new T.Color(swatches.shoes[s.shoes]),
    trim = new T.Color(
      swatches.trim[s.trim] ||
        (s.shirt === 2 || s.shirt === 5 || (!s.shirt && name === 'Dominic') ? 0x253851 : 0xfff2d8),
    )
  const xyz = g.getAttribute('position'), cloth = g.getAttribute('cloth'),
    c = new T.Color()
  data.print.printCode.value = outfit < 0 ? s.print : 10 + outfit
  data.print.shirtNumber.value = Math.max(1, names.indexOf(name) + 1)
  data.print.track.value = s.legs === 1
  data.print.trackTrim.value.setHex(swatches.trim[s.trim] || ([2, 5, 12].includes(s.pants) ? 0x192841 : 0xfff2d8))
  data.print.printTrim.value.copy(outfit < 0 ? trim : new T.Color(outfit === 2 ? 0x162840 : 0xfff6da))
  out.array.set(base.array)
  for (let i = 0; i < out.count; i++) {
    const part = parts[i]
    if (!part || hidden & (1 << part)) continue
    const x = xyz.getX(i),
      y = xyz.getY(i),
      z = xyz.getZ(i)
    const r = base.getX(i),
      green = base.getY(i),
      b = base.getZ(i)
    const light = 0.9 + 0.08 * Math.sin(17 * x + 34 * y) + 0.045 * Math.cos(z * 34 + y * 13)
    if (s.tattoo && cloth.getZ(i) < 0) {
      // Brandon and Brody have baked long sleeves. Expose the skin under
      // the rolled cuff without replacing the original vertex colours.
      c.copy(skin).multiplyScalar(light)
      out.setXYZ(i, c.r, c.g, c.b)
      continue
    }
    switch (part) {
      case Part.Skin:
      case Part.Jaw: {
        const h = (y - head) * 1000,
          a = Math.abs(x) * 1000
        const chin = part === Part.Jaw && z > 0 && h < 165
        if (!s.skin && !(chin && (s.beard || s.whiskers))) continue
        const body = i < p.neck
        const value = body
          ? y > head - 0.05
            ? 0.9
            : 0.91 * clamp((r + 0.06) / 0.65, 0.66, 1.13)
          : clamp(r / native.r, 0.15, 1.12)
        c.copy(skin).multiplyScalar(value)
        if (!body) {
          c.g *= clamp((green + 0.01) / (native.g * value + 0.01), 0.61, 1.12)
          c.b *= clamp((b + 0.01) / (native.b * value + 0.01), 0.65, 1.15)
        }
        if (chin && (s.beard || s.whiskers)) {
          const edge = clamp((136 - h) / 23, 0, 1) * clamp(z * 100, 0, 1)
          const shade = clamp((0.87 - value) * 1.2, 0, 1)
          c.lerp(skin, edge * clamp(shade * 3, 0, 1))
          const line = 67 + 73 * Math.pow(a / (74 * p.width), 3)
          const goatee = 1 - T.MathUtils.smoothstep(a, 20, 34)
          const coverage =
            s.beard === 4 || s.beard === 8
              ? goatee * clamp((83 - h) / 12, 0, 1)
              : s.beard === 7 ? clamp((line - h - 16) / 11, 0, 1)
              : s.beard === 2 || s.beard === 5
                ? clamp((line - h) / 13, 0, 1)
                : 0
          const t = s.beard === 0 ? shade : coverage * (s.beard === 2 ? 0.37 : 0.98)
          c.lerp(beard, t * edge).multiplyScalar(1 - 0.09 * t * (0.5 + 0.5 * Math.sin(i * 31)))
        }
        break
      }
      case Part.Eye:
        if (!s.eyes) continue
        c.copy(iris)
        break
      case Part.Brow:
      case Part.Hair:
        if (!s.hair) continue
        c.copy(hair).multiplyScalar(clamp(r / hairLight, 0.58, 1.36))
        break
      case Part.Beard:
      case Part.Moustache:
        if (!s.whiskers) continue
        c.copy(beard).multiplyScalar(clamp(r / beardLight, 0.58, 1.4))
        break
      case Part.Cap:
        if (!s.hatColor) continue
        // Preserve the stitched badges on the two forward caps.
        if (p.cap && i >= p.cap + 4844) continue
        c.copy(cap).multiplyScalar(clamp(r / (name === 'Vince' ? 0.56 : 0.016), 0.45, 1.4))
        break
      case Part.Top: {
        if (outfit < 0 && !s.shirt) continue
        c.copy(shirt).multiplyScalar(light)
        break
      }
      case Part.Pants:
        if (!s.pants) continue
        c.copy(pants).multiplyScalar(light * 0.8)
        break
      case Part.Shoes:
        if (!s.shoes) continue
        c.copy(y < 0.019 ? trim : shoes).multiplyScalar(light)
        break
      default:
        continue
    }
    out.setXYZ(i, Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b))
  }
  out.needsUpdate = true
}
