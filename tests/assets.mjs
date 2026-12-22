import fs from 'node:fs'
import assert from 'node:assert/strict'
const manifest = JSON.parse(fs.readFileSync('public/cast/manifest.json', 'utf8'))
let bytes = 0
for (const name of ['Brandon', 'Dominic', 'Brody', 'Cameron', 'Grant', 'Vince']) {
  const file = fs.readFileSync('public/cast/' + name + '.glb')
  assert.equal(file.toString('utf8', 0, 4), 'glTF')
  const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString())
  const prim = json.meshes[0].primitives[0]
  assert.ok(json.skins[0].joints.length >= 23)
  assert.ok(prim.attributes.COLOR_0 != null)
  assert.ok(json.nodes.some((n) => n.name === 'head'))
  assert.ok(json.nodes.some((n) => n.name === 'hand.L'))
  // Verify the actual skinned geometry, including the head used in the HUD portraits.
  assert.equal(file.readUInt32LE(8), file.length, name + ' GLB length')
  const start = 28 + file.readUInt32LE(12)
  const read = (id) => {
    const a = json.accessors[id]
    const view = json.bufferViews[a.bufferView]
    const ArrayType = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[
      a.componentType
    ]
    const dim = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type]
    const offset = file.byteOffset + start + (view.byteOffset || 0) + (a.byteOffset || 0)
    return new ArrayType(file.buffer, offset, a.count * dim)
  }
  const skin = json.skins[0]
  const head = skin.joints.findIndex((id) => json.nodes[id].name === 'head')
  assert.ok(head >= 0)
  const pivot = -read(skin.inverseBindMatrices)[16 * head + 13]
  const xyz = read(prim.attributes.POSITION)
  const joints = read(prim.attributes.JOINTS_0)
  const weights = read(prim.attributes.WEIGHTS_0)
  assert.ok(
    xyz.every(Number.isFinite) && read(prim.attributes.NORMAL).every(Number.isFinite),
    name + ' finite geometry',
  )
  assert.ok(
    read(prim.indices).every((i) => i < xyz.length / 3),
    name + ' valid indices',
  )
  assert.ok(
    joints.every((j) => j < skin.joints.length),
    name + ' valid influences',
  )
  let abovePivot = 0
  for (let i = 0; i < xyz.length / 3; i++) {
    const j = i * 4
    assert.equal(weights[j] + weights[j + 1] + weights[j + 2] + weights[j + 3], 255)
    if (xyz[i * 3 + 1] <= pivot) continue
    abovePivot++
    assert.equal(joints[j], head, name + ' upper head follows head joint')
    assert.equal(weights[j], 255, name + ' rigid upper head')
  }
  assert.ok(abovePivot > 0, name + ' missing head geometry')
  const tri = json.accessors[prim.indices].count / 3
  assert(tri > 4000)
  const info = manifest.find((entry) => entry.id === name)
  assert.deepEqual(
    skin.joints.map((id) => json.nodes[id].name),
    info.rig,
  )
  assert.equal(info.triangles, tri)
  assert(Math.abs(info.height - json.accessors[prim.attributes.POSITION].max[1]) < 0.001)
  assert.equal(json.accessors[prim.attributes.JOINTS_0].count, json.accessors[prim.attributes.POSITION].count)
  assert.equal(
    json.accessors[prim.attributes.WEIGHTS_0].count,
    json.accessors[prim.attributes.POSITION].count,
  )
  console.log(name, tri, file.length)
  bytes += file.length
}
console.log('Total bytes', bytes)

const vanFile = fs.readFileSync('public/world/panel-van.glb')
const van = JSON.parse(vanFile.subarray(20, 20 + vanFile.readUInt32LE(12)).toString())
const names = van.nodes.map((n) => n.name)
for (const id of ['Body', 'Driver', 'Passenger', 'Slider', 'Wheel0', 'Wheel1', 'Wheel2', 'Wheel3'])
  assert.ok(names.includes(id), 'van part ' + id)
assert.equal(van.meshes.length, 8)
assert.ok(!van.images?.length && !van.animations?.length)
console.log('Cargo van • 8 independent meshes', vanFile.length)
