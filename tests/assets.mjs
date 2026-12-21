import fs from 'node:fs'
import assert from 'node:assert/strict'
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
  const tri = json.accessors[prim.indices].count / 3
  assert(tri > 4000)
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
