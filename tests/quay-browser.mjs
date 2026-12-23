// Clock and actors are live during the errand. Aim at each marker, then walk
// with the keyboard or on-screen stick and collect with the actual button.
import { solo, launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  for (const size of process.argv.length > 2 ? process.argv.slice(2) : ['1280x750', '390x844', '844x390']) {
    const { p, touch, snap, finish, tap, errors } = await solo(browser, size, {
      name: 'quay',
      who: 'Vince',
      seed: 112,
    })
    try {
      const cdp = await p.context().newCDPSession(p)
      await p.evaluate(async () => {
        const m = performance.getEntriesByType('resource').find((x) => x.name.includes('/src/stage.ts'))
        const { Stage } = await import(m.name)
        const draw = Stage.prototype.draw
        Stage.prototype.draw = function (ts) {
          const result = draw.call(this, ts)
          if (this.first?.active) window.quayStage = this
          return result
        }
        window.opening = await import('/shared/hunt.ts')
      })
      await p.waitForFunction(() => window.quayStage?.controls?.me === 5)
      const launchAt = async (site) => {
        await p.evaluate((site) => {
          const room = window.practiceRoom,
            g = room.game
          g.s.scene = site
          g.s.ride = 0
          g.s.sus = 0
          g.open()
          const c = window.quayStage.controls,
            h = g.street.w.hunt
          c.mode = 'watch'
          c.yaw = g.street.w.people[5].yaw
          c.pitch = -0.23
          room.setPaused(false)
          room.dirty = true
          room.tick()
          window.quayStage.first.exit()
        }, site)
        await p.waitForFunction(
          (i) =>
            window.quayStage?.s?.scene === i &&
            window.quayStage.first.outside.getObjectByName('Quay errand 0')?.visible &&
            window.quayStage.first.outside.getObjectByName('Quay errand 0').position.z ===
              window.opening.errandPoint(i, 0).z,
          site,
          { timeout: 4400 },
        )
        await p.waitForTimeout(360)
      }
      const startWalk = async () => {
        if (!touch) return p.keyboard.down('w')
        const r = await p.locator('#joystick').boundingBox()
        const finger = (dy) => [{ x: r.x + r.width / 2, y: r.y + r.height * dy, id: 1 }]
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: finger(0.5) })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: finger(0.15) })
      }
      const stopWalk = () =>
        touch
          ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
          : p.keyboard.up('w')
      const site = touch ? (size.startsWith('390') ? 1 : 3) : 0
      await launchAt(site)
      await snap('vince')
      assert.doesNotMatch(
        await p.locator(touch ? '#use' : '#action').textContent(),
        /Talk to/,
        'Keep the errand target clear',
      )
      assert.doesNotMatch(await p.locator('#notice').textContent(), /follow his live marker/i)
      for (let j = 0; j < 3; j++) {
        const id = await p.evaluate(() => {
          const h = window.practiceRoom.game.street.w.hunt
          return window.opening.pickupSites[h.site].verb
        })
        if (touch) await tap('[data-role=centre]:visible')
        else await p.keyboard.press('q')
        await startWalk()
        const choice = p.locator((touch ? '#use' : '#action') + ':visible').filter({ hasText: id })
        await p.waitForFunction((n) => window.quayStage.controls.use === 'errand:' + n, j, { timeout: 3900 })
        await choice.waitFor({ timeout: 3800 })
        await stopWalk()
        if (j === 0) await snap('take')
        if (touch) await choice.tap()
        else await p.keyboard.press('e')
        await p.waitForFunction((n) => window.quayStage.controls.state.world.hunt?.collected === n, j + 1, {
          timeout: 3000,
        })
      }
      await snap('rush-earned')
      // Let the actual drivers pull over. Inspect the real bonus, not just the notice.
      await p.waitForFunction(() => window.practiceRoom.game.street.w.chase, {}, { timeout: 38000 })
      assert.equal(await p.evaluate(() => window.practiceRoom.game.street.w.people[5].charges), 1)
      await snap('meet')
      // Stage an outcome at arm's length for a reproducible camera sample.
      await p.evaluate(() => {
        const room = window.practiceRoom,
          g = room.game,
          t = g.street,
          w = t.w
        t.rings.cancel(5)
        w.chase.holder = -1
        w.chase.immune = 0
        const z = w.people[5].z
        Object.assign(w.people[0], { x: 4.34, z: z + 1, seat: -1, stance: undefined, speed: 0 })
        Object.assign(w.people[5], { x: 4.34, z, seat: -1, stance: undefined, speed: 0 })
        t.party.grab(0)
        t.party.end(true)
        room.setPaused(true)
        g.now += 560
      })
      await p.waitForFunction(() => window.quayStage.first.reveal?.confetti.visible, null, { timeout: 4800 })
      await p.waitForTimeout(560)
      await snap('surprise')
      assert.doesNotMatch(
        await p.locator(touch ? '#use' : '#action').textContent(),
        /Talk to/,
        'Keep the surprise clear',
      )
      const both = await p.evaluate(() => [0, 5].every((i) => window.quayStage.first.people[i].visible))
      assert.ok(both, 'Both people visible in the surprise shot')
      await p.evaluate(() => window.practiceRoom.setPaused(false))
      await p.waitForFunction(() => !window.quayStage.first.reveal.confetti.visible)
      if (!touch) {
        for (let i = 0; i < 5; i++) {
          await launchAt(i)
          await p.evaluate(() => {
            const c = window.quayStage.controls
            c.yaw = Math.PI / 2
            c.pitch = -0.08
          })
          await p.waitForTimeout(300)
          await snap('address-' + i)
        }
      }
      console.log('PASS', size, 'three items, real crew arrival, earned Rush, shot and return')
    } catch (error) {
      console.log(
        'Live frame',
        await p.evaluate(() => {
          const st = window.quayStage
          const f = st?.first,
            obj = f?.outside.getObjectByName('Quay errand 0')
          const c = st?.controls,
            u = c?.state?.world?.people[5]
          return JSON.stringify({
            code: f?.key,
            site: st?.s.scene,
            token: [obj?.position, obj?.visible],
            use: c?.use,
            player: [u?.x, u?.z, c?.yaw],
            goal: c && u && c.goal(c.state.world, u, 5),
            count: st?.s.world.hunt?.collected,
          })
        }),
      )
      console.error(
        size,
        errors,
        await p
          .locator('body')
          .innerText()
          .then((a) => a.slice(0, 560)),
      )
      await snap('error')
      throw error
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
