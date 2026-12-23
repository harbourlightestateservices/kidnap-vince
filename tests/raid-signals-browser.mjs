// Run against a loopback GAME_TEST dev server. Set SWAT_GPU=1 to check
// context restoration. Seed scenes and clock positions through the solo
// lab, then exercise each player action through a real key or touch target.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

const base = new URL(process.env.BASE || 'http://127.0.0.1:4783/')
assert.equal(base.hostname, '127.0.0.1')
process.env.BASE = base.href
const gpu = process.env.SWAT_GPU === '1'

// Optional, local only. Match the game's graphics harness and exercise a
// real context loss while the player still has time to use the decoy.
async function watchStage(p) {
  await p.evaluate(async () => {
    const uri = performance.getEntriesByType('resource').find((q) => q.name.includes('/src/stage.ts'))?.name
    const { Stage } = await import(uri || '/src/stage.ts')
    const resize = Stage.prototype.resize
    Stage.prototype.resize = function (...args) {
      window.stageTest = this
      return resize.apply(this, args)
    }
    try {
      window.dispatchEvent(new Event('resize'))
    } finally {
      Stage.prototype.resize = resize
    }
  })
  await p.waitForFunction(() => !!window.stageTest)
}

async function recover(p) {
  const capable = await p.evaluate(() => {
    const gl = window.stageTest.gl.getContext()
    const extension = gl.getExtension('WEBGL_lose_context')
    if (!extension) return false
    gl.canvas.addEventListener(
      'webglcontextrestored',
      () => {
        window.restored = window.stageTest.gl.info.render.frame
      },
      { once: true },
    )
    gl.canvas.addEventListener('webglcontextlost', () => setTimeout(() => extension.restoreContext(), 420), {
      once: true,
    })
    extension.loseContext()
    return true
  })
  assert.ok(capable, 'Missing WEBGL_lose_context')
  await p.waitForFunction(
    () => window.restored !== undefined && window.stageTest.gl.info.render.frame > window.restored + 3,
  )
}

async function sample(p, name) {
  const m = await p.evaluate(() => {
    const renderer = window.stageTest.gl
    const stamp = document.createElement('canvas')
    stamp.width = 16
    stamp.height = 12
    const ctx = stamp.getContext('2d')
    ctx.drawImage(renderer.domElement, 0, 0, 16, 12)
    const pixels = new Uint32Array(ctx.getImageData(0, 0, 16, 12).data.buffer)
    return {
      alive: !renderer.getContext().isContextLost(),
      colors: new Set(pixels).size,
      calls: renderer.info.render.calls,
      ...renderer.info.memory,
    }
  })
  console.log('GPU', name, JSON.stringify(m))
  assert.ok(m.alive && m.colors >= 4, 'Lost or blank SWAT frame at ' + name)
}

const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['390x844', '1360x800', '844x390']) {
    const { p, snap, errors, touch, tap, finish } = await solo(browser, size, { name: 'swat-lab', seed: 164 })
    p.setDefaultTimeout(28000)
    try {
      if (gpu) await watchStage(p)
      const act = async (key = 'e', selector = '#use') => {
        if (touch) await tap(selector)
        else await p.keyboard.press(key)
      }
      const view = async (name) => {
        await p.evaluate(
          () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
        )
        const result = await p.evaluate(() => {
          const box = (s) => {
            const e = document.querySelector(s)
            if (!e || !e.getClientRects().length) return
            const { x, y, width, height } = e.getBoundingClientRect()
            return [x, y, x + width, y + height].map(Math.round)
          }
          const nodes = [
            '#raid section',
            '#raid em',
            '#map',
            '#use',
            '#journey',
            '#checkFace',
            '#checkInfo',
            '#gauge',
            '#rideToggle',
            '#stats',
          ]
          return {
            hud: box('#raid section')
              ? ['#raid small', '#raid strong', '#raid em']
                  .map((q) => document.querySelector(q)?.textContent)
                  .join(' · ')
              : '',
            goal: document.querySelector('#goal')?.textContent,
            boxes: Object.fromEntries(nodes.map((q) => [q, box(q)])),
          }
        })
        console.log(size, name, result.hud, JSON.stringify(result.boxes))
        if (gpu) await sample(p, name)
        await snap(name)
        assert.deepEqual(errors, [])
        const [width, height] = size.split('x').map(Number)
        for (const [key, b] of Object.entries(result.boxes))
          if (b) {
            assert.ok(
              b[0] >= -1 && b[2] <= width + 1 && b[1] >= -1 && b[3] <= height + 1,
              key + ' off screen',
            )
          }
        function separate(a, b) {
          const first = result.boxes[a],
            second = result.boxes[b]
          if (first && second) {
            const overlap =
              first[0] < second[2] && second[0] < first[2] && first[1] < second[3] && second[1] < first[3]
            assert.ok(!overlap, a + ' overlaps ' + b)
          }
        }
        for (const name of ['#map', '#journey']) separate('#raid section', name)
        for (const name of ['#use', '#rideToggle']) separate('#gauge', name)
        for (const name of ['#map', '#stats']) separate('#journey', name)
        return result
      }
      const move = async (ms = 0) => p.evaluate((ms) => window.move(ms), ms)
      await p.evaluate(async () => {
        const room = window.practiceRoom
        clearInterval(room.timer)
        const g = room.game,
          t = g.street,
          w = t.w
        window.move = (ms) => {
          const end = g.now + ms
          while (g.now < end) g.advance(Math.min(end, g.now + 40))
          room.setPaused(true)
          room.tick()
          room.setPaused(false)
        }
        const { stopX } = await import('/shared/sim.ts')
        window.startCloset = () => {
          delete w.hunt
          delete w.chase
          w.join = true
          w.trip = w.stop = 1
          w.goal = 0
          t.step('activity', 60000)
          Object.assign(w.van, { x: stopX(1) - 2, z: -31.4, yaw: Math.PI / 2 })
          w.people.forEach((q, i) =>
            Object.assign(q, {
              x: i ? stopX(1) + i * 0.84 : stopX(1) - 6.6,
              z: i ? -17 + (i % 2) * 2 : -21.48,
              seat: -1,
              inside: true,
              stamp: 0,
              held: -1,
              hiddenUntil: i ? 999999 : 0,
            }),
          )
          g.s.sus = 92
          t.raid.begin()
          window.move(480)
        }
        window.startCloset()
      })
      await p.waitForFunction(() =>
        document.querySelector('#use')?.innerText.toLowerCase().includes('closet'),
      )
      await view('warning')
      await act()
      await move(970)
      await p.waitForSelector('#fp.hiding')
      await view('closet')
      await p.evaluate(() => {
        const g = window.practiceRoom.game,
          w = g.street.w,
          r = w.raid
        window.move(r.searchAt - g.now - 1)
        const h = r.hiding[0],
          player = w.people[0]
        Object.assign(r.officers[0], { x: h.spot.x + 6, z: h.spot.z, deployed: true, yaw: -Math.PI / 2 })
        Object.assign(player, { phoneNoise: g.now + 700, held: 13 })
        w.loot.push({ x: player.x, z: player.z, who: 0, id: 13 })
        window.move(100)
      })
      await p.waitForFunction(() => window.practiceRoom.game.street.w.raid.hiding[0].officer !== undefined)
      const check = await view('door-check')
      if (gpu) {
        await recover(p)
        const restored = await view('restored')
        assert.equal(restored.hud, check.hud)
      }
      await act('g', '#pocket [data-role="item"]')
      await move(560)
      const escape = await view('diverted')
      assert.ok(
        await p.evaluate(() => {
          const w = window.practiceRoom.game.street.w
          return w.people[0].held === -1 && w.raid.hiding[0].officer === undefined && w.raid.hiding[0].inside
        }),
      )
      assert.match(escape.hud, /decoy|diverted|distracted/i)
      await act()
      await move(1500)
      const initial = await p.evaluate(() => {
        const t = window.practiceRoom.game.street,
          w = t.w
        if (w.raid.hiding?.[0]) throw Error('Failed to leave the closet')
        const [a, b] = w.people
        Object.assign(a, { hiddenUntil: 0, stance: undefined })
        Object.assign(b, { x: a.x + 1.28, z: a.z, stamp: 0, hiddenUntil: 0 })
        t.raid.capture(1, 'SWAT')
        window.move(0)
        return b.ring.half
      })
      await p.waitForFunction(() => document.querySelector('#use')?.innerText.toLowerCase().includes('help'))
      const help = await view('help')
      assert.match(help.hud, /widen|noise/i)
      await act()
      await move(80)
      const assist = await p.evaluate(() => window.practiceRoom.game.street.w.people[1].ring)
      assert.equal(assist.helper, 0)
      assert.ok(assist.half > initial)
      assert.equal(assist.hits, 0)
      await p.evaluate(() => {
        window.practiceRoom.game.street.raid.capture(0, 'SWAT')
        window.move(0)
      })
      await p.waitForSelector('#checkFace')
      for (let j = 0; j < 3; j++) {
        await p.evaluate(() => {
          const g = window.practiceRoom.game
          window.move(g.street.w.people[0].ring.center - g.now)
        })
        if (!j) await view('cuffs')
        await act('e', '#checkFace')
        await move(50)
        const state = await p.evaluate(() => {
          const g = window.practiceRoom.game
          return { hits: g.street.w.people[0].ring?.hits, caught: g.s.players[0].caught }
        })
        assert.equal(state.hits, j < 2 ? j + 1 : undefined)
        assert.ok(!state.caught)
      }
      await p.evaluate(() => {
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w
        t.raid.finish()
        window.move(w.limit - g.now + 40)
        if (w.raid || w.step !== 'activity') throw Error('Did not resume the activity')
        w.trip = w.stop = 10
        t.step('road')
        t.convoy.start()
        w.people.forEach((a, i) =>
          Object.assign(a, {
            seat: i,
            stamp: 0,
            inside: false,
            pitch: -0.09,
            yaw: 0,
            hiddenUntil: 0,
          }),
        )
        Object.assign(w.van, { x: 375, z: -146.5, yaw: Math.PI / 2, speed: 0 })
        g.s.sus = 93
        t.syncSeats()
        t.raid.begin()
        const r = w.raid
        window.move(r.searchAt - g.now - 1)
        Object.assign(r.pursuit.police[0], { x: w.van.x - 14.5, z: w.van.z, yaw: w.van.yaw })
        w.van.speed = 10
        window.move(100)
      })
      await p.waitForSelector('#fp.carChase:not(.chaseFilm)')
      const light = await view('light')
      assert.match(light.hud, /beam|spotlight|searchlight/i)
      await p.evaluate(() => {
        const t = window.practiceRoom.game.street,
          w = t.w,
          c = w.raid.pursuit
        const b = c.blocks[0]
        Object.assign(w.van, { x: b.x - 17, z: b.z, speed: 7 })
        Object.assign(c.police[0], { x: w.van.x - 28, z: w.van.z })
        t.syncSeats()
        window.move(180)
      })
      const road = await view('roadblock')
      assert.match(road.hud, /roadblock/i)
      assert.match(road.hud, /left/i)
      // Play the same interruption without a decoy. SWAT must reach and
      // physically open the closet before the struggle and custody shot.
      await p.evaluate(() => {
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w
        t.raid.finish()
        window.move(w.limit - g.now + 40)
        if (w.raid) throw Error('Did not resume the ride')
        window.startCloset()
      })
      await p.waitForFunction(() =>
        document.querySelector('#use')?.innerText.toLowerCase().includes('closet'),
      )
      await act()
      await move(960)
      await p.waitForSelector('#fp.hiding')
      await p.evaluate(() => {
        const g = window.practiceRoom.game,
          w = g.street.w,
          r = w.raid
        window.move(r.searchAt - g.now - 1)
        const h = r.hiding[0]
        Object.assign(r.officers[0], { x: h.spot.x + 5, z: h.spot.z, deployed: true, yaw: -Math.PI / 2 })
        w.people[0].phoneNoise = g.now + 440
        for (let n = 0; n < 110 && h.opened === undefined; n++) g.advance(g.now + 40)
        if (h.opened === undefined) throw Error('No physical door check')
        window.move(640)
        if (r.exposure[0] !== 0 || w.people[0].ring) throw Error('Caught before the door opened')
      })
      const opened = await view('opened')
      assert.match(opened.hud, /found you/i)
      assert.match(opened.goal, /break sight/i)
      await p.evaluate(() => {
        const g = window.practiceRoom.game,
          w = g.street.w
        for (let n = 0; n < 170 && !w.people[0].ring; n++) g.advance(g.now + 40)
        window.move(0)
        if (w.people[0].ring?.kind !== 'swat') throw Error('Expected a struggle after detection')
      })
      await p.waitForSelector('#checkFace')
      for (let n = 0; n < 2; n++) {
        await p.evaluate(() => {
          const g = window.practiceRoom.game,
            ring = g.street.w.people[0].ring
          window.move(ring.center - g.now - ring.half - 280)
        })
        await act('e', '#checkFace')
        await move(100)
        const failed = await p.evaluate(() => {
          const g = window.practiceRoom.game
          return { misses: g.street.w.people[0].ring?.misses, caught: !!g.s.players[0].caught }
        })
        assert.equal(failed.caught, n === 1)
        assert.equal(failed.misses, n ? undefined : 1)
      }
      await move(1100)
      const custody = await view('custody')
      assert.equal(custody.boxes['#raid section'], undefined)
      console.log('PASS', size)
    } catch (e) {
      await snap('failed')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
