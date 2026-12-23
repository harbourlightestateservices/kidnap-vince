// BASE=http://127.0.0.1:4762 node tests/city-art-browser.mjs 1152x648 quay,airport,market
// Uses the Vite solo module graph. No camera controls ship to clients.
import { launch } from './solo-lab.mjs'
import { writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const size = process.argv[2] || '1152x648'
const scenes = {
  quay: { x: 113, z: -40.6, yaw: -Math.PI / 2, pitch: 0.037 },
  coast: { x: 94, z: -35.9, yaw: Math.PI / 2, pitch: 0.09 },
  airport: { id: 47 },
  clinic: { id: 48, done: 11 },
  market: { id: 50, done: 7 },
  local: { id: 23, done: 3, z: -152.64 },
  chemist: { id: 22, done: 1 },
  chemistNear: { id: 22, z: -142, done: 4, wind: true, pitch: 0.1 },
  liquorNear: { id: 23, z: -142, done: 6, wind: true, pitch: 0.1 },
  liquorNight: { id: 29, z: -142, done: 11, wind: true, pitch: 0.1 },
  rxSide: { id: 28, x: 824, z: -268, yaw: -2.346, done: 10, wind: true },
  spiritSide: { id: 35, x: 1589, z: -268, yaw: 2.413, done: 8, wind: true },
  avenue: { x: 313, z: -149, yaw: 1.15, done: 6, pitch: 0.11 },
  wharf: { x: 56, z: -35, yaw: -1.18, done: 7, pitch: 0.12 },
  cafe: { stop: 1, z: -22, yaw: Math.PI },
  fries: { stop: 3, z: -22, yaw: Math.PI },
  sundae: { stop: 5, z: -22, yaw: Math.PI },
  bakery: { stop: 7, z: -22, yaw: Math.PI },
  laser: { stop: 2, z: -21, yaw: Math.PI },
  timber: { stop: 4, z: -20, yaw: Math.PI },
  rodeo: { stop: 8, z: -22, yaw: Math.PI },
  drydock: { room: 63 },
  lobby: { room: 47 },
  florist: { room: 25 },
  floristNight: { room: 25, done: 11 },
  exit: { room: 23, door: true, done: 11 },
  doorsOpen: { room: 22, door: true, atDoor: true },
  raining: { room: 22, door: true, atDoor: true, done: 4, season: 3 },
  rainInside: { room: 27, done: 4, season: 3, wind: true },
  pharmacy: { room: 22 },
  bottle: { room: 23 },
  pharmacyDesk: { room: 22, desk: true },
  bottleDesk: { room: 23, desk: true },
  marketDesk: { room: 50, desk: true },
  tech: { room: 24 },
  marketRoom: { room: 50 },
  clinicRoom: { room: 48 },
  vault: { room: 49 },
  pub: { room: 16 },
  studio: { room: 21 },
  karaoke: { room: 20 },
  climbing: { room: 61 },
  board: { room: 62 },
  lodge: { room: 55 },
  surf: { room: 53 },
  hallFront: { x: 433, z: -38, yaw: Math.PI, pitch: 0.18, stop: 2 },
  cafeFront: { x: 247, z: -38, yaw: Math.PI, pitch: 0.18, stop: 1 },
  timberFront: { x: 818, z: -38, yaw: Math.PI, pitch: 0.18, stop: 4 },
  sundaeFront: { x: 1004, z: -38, yaw: Math.PI, pitch: 0.18, stop: 5, done: 10 },
  dockFront: { x: 1219, z: -38, yaw: Math.PI, pitch: 0.131, stop: 6 },
  rodeoFront: { x: 1597, z: -38, yaw: Math.PI, pitch: 0.231, stop: 8, done: 8 },
  duskQuay: { x: 113, z: -40.6, yaw: -Math.PI / 2, pitch: 0.037, done: 7 },
  fullNight: { x: 113, z: -40.6, yaw: -Math.PI / 2, pitch: 0.037, done: 11 },
  axeSide: { x: 816, z: -20, yaw: 2.438, pitch: 0.105, stop: 4 },
  patisserie: { x: 1402, z: -21, yaw: -2.791, pitch: 0.121, stop: 7 },
  stand: { x: 249, z: -21.7, yaw: 2.443, pitch: 0.088, stop: 1 },
  fishHouse: { x: 105, z: -44, yaw: -0.77, pitch: 0.04 },
  shopFlowers: { id: 25, done: 5 },
  shopCocoa: { id: 26, done: 6 },
  shopFood: { id: 27, done: 3 },
  quarterdeck: { room: 12 },
  parlor: { room: 29 },
  diner: { room: 62 },
  leaf: { id: 11, done: 4, season: 1, wind: true },
  snow: { id: 55, done: 11, season: 2, wind: true },
  north: { x: 921, z: -778, yaw: 0.62, pitch: 0.26, done: 11, season: 2, wind: true },
  rain: { x: 326, z: -149, yaw: -1, pitch: 0.08, done: 4, season: 3, wind: true },
  clear: { x: 326, z: -149, yaw: -1, pitch: 0.08, done: 6, season: 3, wind: true },
}
const selected = process.argv[3]?.split(',') ?? Object.keys(scenes)
await mkdir('.tmp/harbour-art', { recursive: true })
const browser = await launch()
try {
  const [width, height] = size.split('x').map(Number),
    touch = width < 1000
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  p.setDefaultTimeout(60000)
  const glErrors = []
  p.on('console', (m) => {
    if (m.type() === 'error') glErrors.push(m.text().slice(0, 450))
  })
  p.on('pageerror', (e) => glErrors.push(e.stack?.slice(0, 480)))
  try {
    await p.goto((process.env.BASE ?? 'http://127.0.0.1:4762/') + '?seed=117', {
      waitUntil: 'domcontentloaded',
    })
    await p.waitForFunction(() => document.body.dataset.models === '6')
    const hit = (selector) => (touch ? p.tap(selector) : p.click(selector))
    await hit('[data-go=solo]')
    await p.fill('#nick', 'Harbour')
    await hit('[data-act=enter]')
    await p.waitForSelector('#roomcode')
    await hit('[data-night="11"]')
    await p.waitForSelector('[data-night="11"][aria-pressed=true]')
    for (const name of ['quick', 'ready', 'start']) await hit('[data-act="' + name + '"]')
    await p.waitForSelector('#fp')
    await p.evaluate(async () => {
      const load = async (path) =>
        import(performance.getEntriesByType('resource').findLast((a) => a.name.includes(path))?.name ?? path)
      const { Simulator } = await load('/src/world.ts')
      const { place } = await load('/shared/city.ts')
      const { GuestRoom } = await load('/src/interior.ts')
      const { animateDisplay } = await load('/src/venue-rooms.ts')
      const original = Simulator.prototype.frame
      Simulator.prototype.frame = function (s, c, t) {
        const scene = window.shot
        if (!scene) return original.call(this, s, c, t)
        const { id, stop = 0, room, done = 0, season = 0, wind = false } = scene
        const w = s.world,
          people = [...w.people]
        const pos = place(id ?? stop)
        const face = Math.sign(pos.road - pos.z)
        const x = scene.x ?? pos.x,
          z = scene.z ?? pos.road + (innerWidth < innerHeight ? 6.9 : 3.9) * face
        const yaw = scene.yaw ?? (face > 0 ? 0 : Math.PI),
          pitch = scene.pitch ?? (stop ? 0.106 : 0.188)
        people[c.me] = { ...people[c.me], x, z, yaw, pitch, seat: -1, kart: -1, inside: !!stop && z > -30 }
        const city = { ...w.city, pin: 0, target: 11, done: Array(done).fill(0) }
        const world = {
          ...w,
          city,
          people,
          stop,
          trip: stop,
          step: 'road',
          hunt: undefined,
          chase: undefined,
        }
        const controls = Object.assign(Object.create(c), { yaw, pitch })
        this.stage.reduced = !wind || scene.frames < 2
        if (scene.frames === 1) this.switchAt = t - 1000
        original.call(this, { ...s, season, world }, controls, t)
        const gl = this.stage.gl
        if (room != null) {
          if (window.guest?.placeId !== room) {
            window.guest?.dispose()
            window.guest = new GuestRoom(room)
          }
          const g = window.guest
          animateDisplay(g.display, t)
          g.environment?.update(
            0.14,
            scene.atDoor ? 5.15 : scene.door ? 4.645 : scene.desk ? 0.95 : 4.5,
            done / 11,
            season,
            t,
            scene.frames === 0,
          )
          g.camera.aspect = innerWidth / innerHeight
          g.camera.fov = g.camera.aspect < 0.74 ? 82 : 68
          g.camera.updateProjectionMatrix()
          g.camera.position.set(0.14, 1.615, 4.5)
          if (scene.door) {
            g.camera.position.z = scene.atDoor ? 5.15 : 3.63
            g.camera.lookAt(0, 1.61, 8.22)
          } else if (scene.desk) {
            g.camera.position.set(0, 1.615, 0.95)
            g.camera.rotation.set(-0.05, 0, 0, 'YXZ')
          } else g.camera.lookAt(0, 1.6, -2.5)
          gl.render(g.scene, g.camera)
        }
        ++scene.frames
        if (scene.frames === 7) {
          const info = gl.info
          const loc = [this.cam.position.x, this.cam.position.z]
          const pixels = gl.domElement.toDataURL('image/jpeg', 0.91)
          // A small contact sheet makes it practical to inspect every
          // approach before opening the full-resolution captures.
          const { label, slot, columns, rows } = scene
          const w = innerWidth < innerHeight ? 216 : 378
          const h = Math.round((w * innerHeight) / innerWidth)
          if (!slot) {
            window.sheet = document.createElement('canvas')
            window.sheet.width = columns * w
            window.sheet.height = rows * (h + 22)
          }
          const ctx = window.sheet.getContext('2d')
          const left = (slot % columns) * w,
            top = Math.floor(slot / columns) * (h + 22)
          ctx.drawImage(gl.domElement, left, top, w, h)
          ctx.fillStyle = '#eee'
          ctx.font = 'bold 14px sans-serif'
          ctx.fillText(label, left + 8, top + h + 16)
          window.output = {
            pixels,
            loc,
            calls: info.render.calls,
            triangles: info.render.triangles,
            textures: info.memory.textures,
          }
        }
      }
    })
    const columns = width < height ? 5 : 3
    const rows = width < height ? 2 : 3
    const perSheet = columns * rows
    for (const [index, name] of selected.entries()) {
      assert.ok(scenes[name], name)
      await p.evaluate(
        ({ spec, label, slot, columns, rows }) => {
          window.output = null
          window.shot = { ...spec, label, slot, columns, rows, frames: 0 }
        },
        { spec: scenes[name], label: name, slot: index % perSheet, columns, rows },
      )
      await p.waitForFunction(() => !!window.output)
      const { pixels, ...info } = await p.evaluate(() => window.output)
      assert.ok(info.calls > 0 && info.triangles > 500)
      console.log(
        name,
        info.calls,
        'draws',
        info.triangles,
        'triangles',
        info.textures,
        'textures',
        info.loc.map(Math.round),
      )
      await writeFile(
        '.tmp/harbour-art/' + size + '-' + name + '.jpg',
        Buffer.from(pixels.split(',')[1], 'base64'),
      )
      if ((index + 1) % perSheet === 0 || index + 1 === selected.length) {
        const grid = await p.evaluate(() => window.sheet.toDataURL('image/jpeg', 0.93))
        await writeFile(
          '.tmp/harbour-art/' + size + '-grid' + Math.floor(index / perSheet) + '.jpg',
          Buffer.from(grid.split(',')[1], 'base64'),
        )
      }
    }
    assert.deepEqual(glErrors, [])
  } finally {
    await p.close()
  }
} finally {
  await browser.close()
}
