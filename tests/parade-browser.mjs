// Only the street arrivals and the season are staged in this local fixture.
// All prompts, choices, timed signals and payouts use the real solo client.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['390x844', '1180x675', '568x320']) {
    const { p, tap, touch, snap, finish, errors } = await solo(browser, size, {
      name: process.env.PARADE_OUT || 'city-parade', seed: 112,
    })
    try {
      const reduced = size === '568x320'
      if (reduced) await p.emulateMedia({ reducedMotion: 'reduce' })
      const fair = await p.evaluate(async () => {
        const g = window.practiceRoom.game, t = g.street, w = t.w
        const drive = performance.getEntriesByType('resource').find(a => a.name.includes('/src/drive.ts'))
        const { Controls } = await import(drive?.name ?? '/src/drive.ts')
        const display = Controls.prototype.display
        Controls.prototype.display = function () {
          window.cam = this
          return display.call(this)
        }
        w.until = 0
        delete w.hunt
        delete w.chase
        w.join = true
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
        g.s.season = 3
        g.s.sus = 18
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        t.leave(0)
        t.commerce.tick(0)
        // Mid-shower. The front and the simulation keep advancing normally.
        w.city.clock.start = g.now - 49000
        w.city.clock.offset = 0
        return w.city.fair
      })
      await p.waitForFunction(() => window.cam?.state?.world?.step === 'road')
      const balance = () => p.evaluate(() => window.practiceRoom.game.s.players[0].cash)
      const start = await balance()
      const arrive = async (id, view = '') => {
        await p.evaluate(async ({ id, view }) => {
          const { place } = await import('/shared/city.ts')
          const { toward } = await import('/shared/sim.ts')
          const w = window.practiceRoom.game.street.w, me = w.people[0], q = place(id)
          const side = Math.sign(q.z - q.road)
          let x = q.x, z = q.z - side * 1.26
          let target = q
          if (view === 'street' || view === 'encore') {
            x = q.x + (view === 'street' ? 2.25 : 0)
            z = q.road - (view === 'street' ? 5.28 : 6.4)
            target = { x: q.x, z: q.z }
          }
          if (view === 'road') {
            x = w.city.fair.cross
            z = -45
            target = { x, z: -65 }
          }
          Object.assign(me, { x, z, speed: 0, seat: -1, stamp: 0 })
          me.yaw = window.cam.yaw = toward(me, target)
          me.pitch = window.cam.pitch = view ? 0.1 : 0
          window.cam.flush()
        }, { id, view })
        await p.waitForTimeout(420)
      }
      const use = async code => {
        await p.waitForFunction(key => window.cam.use === key, code)
        if (touch) await tap('#use')
        else await p.keyboard.press('e')
      }
      const buy = async command => {
        const select = p.locator('[data-buy="' + command + '"]')
        await select.waitFor()
        if (touch) await select.tap()
        else await p.keyboard.press((await select.locator('kbd').textContent()).trim())
      }
      const closed = () => p.locator('#streetDesk').waitFor({ state: 'detached' })
      if (touch) await tap('#map')
      else await p.keyboard.press('m')
      await tap('[data-tab="job"]')
      await tap('[data-venue="' + fair.site + '"]')
      assert.match(await p.locator('#atlas-detail').innerText(), /counter/i)
      assert.match(await p.locator('#atlas .atlas-top small').textContent(), /pm · /i)
      await snap('map')
      await tap('#atlas-set')
      await arrive(fair.site, 'road')
      await snap('slow')
      await arrive(fair.site, 'street')
      await snap('crowd')
      await arrive(fair.site)
      if (touch) await use('visit:enter')
      else {
        await p.keyboard.down('w')
        try {
          await p.waitForFunction(() => !!window.practiceRoom.game.street.w.city.guests?.[0])
        } finally {
          await p.keyboard.up('w')
        }
        await p.waitForTimeout(430)
        await snap('inside')
        await p.keyboard.down('w')
        try {
          await p.waitForFunction(() => window.cam.use === 'visit:counter')
        } finally {
          await p.keyboard.up('w')
        }
      }
      await use('visit:counter')
      await p.locator('[data-visit="desk:parade:encore"]').scrollIntoViewIfNeeded()
      await snap('counter')
      await tap('[data-visit="desk:parade:encore"]')
      await tap('#roomService [data-visit="visit:leave"]')
      await p.locator('#roomService').waitFor({ state: 'detached' })
      if (touch) await tap('#map')
      else await p.keyboard.press('m')
      const clock = p.locator('#atlas-votes')
      const initial = await clock.textContent()
      assert.match(initial, /Collect petal baskets.*s left/)
      await tap('[data-tab="job"]')
      await p.waitForFunction(old => document.getElementById('atlas-votes')?.textContent !== old, initial, { timeout: 5500 })
      assert.match(await clock.textContent(), /Collect petal baskets.*s left/)
      assert.match(await p.locator('#atlas-detail').textContent(), /Collect petal baskets/)
      assert.equal(await p.locator('#atlas-resume').getAttribute('aria-pressed'), 'true')
      const detailFits = await p.locator('#atlas-detail').evaluate(panel => {
        const icon = panel.querySelector('.pin')
        const distance = panel.querySelector('strong').getBoundingClientRect()
        const footer = panel.querySelector('footer').getBoundingClientRect()
        return icon.getBoundingClientRect().width > 20 &&
          (distance.right < footer.left || distance.bottom < footer.top)
      })
      assert.equal(detailFits, true)
      await snap('active')
      await tap('#atlas-resume')
      await p.locator('#atlas').waitFor({ state: 'detached' })
      assert.equal(await p.evaluate(() => window.cam.state.world.city.pin), fair.shop)
      await arrive(fair.shop)
      await use('local:finish')
      await snap('pickup')
      await buy('job:parade:0:0')
      await closed()
      await arrive(fair.site)
      await use('local:finish')
      await buy('job:parade:1:0')
      await p.locator('#paradeCue').waitFor()
      if (reduced) assert.equal(await p.locator('#paradeMeter').isVisible(), false)
      else await p.locator('#paradeMeter').waitFor()
      await snap('meter')
      for (let turns = 0; turns < 5; turns++) {
        await p.waitForFunction(() => !document.getElementById('streetDesk') ||
          document.getElementById('paradeCue')?.textContent === 'Now!')
        const button = p.locator('[data-buy^="job:parade:"]')
        if (!(await button.count())) break
        const prior = await button.getAttribute('data-buy')
        if (touch) await button.tap()
        else await p.keyboard.press('1')
        await p.waitForFunction(old => document.querySelector('[data-buy^="job:parade:"]')?.dataset.buy !== old, prior)
      }
      await closed()
      const result = await p.evaluate(() => window.practiceRoom.game.street.w.city.fair.result)
      assert.equal(result, 'encore')
      const earned = (await balance()) - start
      assert([36, 32, 28].includes(earned))
      await arrive(fair.site, 'encore')
      await snap('encore')
      await arrive(41)
      await use('local:job')
      await snap('kiosk')
      await buy('job:41:extra')
      await closed()
      const { stop, destination, choice, ribbon } = await p.evaluate(async () => {
        const { choiceFor } = await import('/shared/weddingExtras.ts')
        const j = window.practiceRoom.game.street.w.city.job
        return { ...j.request, choice: choiceFor(j.code, j.request), ribbon: j.code % 3 }
      })
      await arrive(stop)
      await use('local:finish')
      await snap('extra')
      await buy('job:extra:' + choice)
      await closed()
      await arrive(destination)
      await use('local:finish')
      await buy('job:finish:' + ribbon)
      await closed()
      await p.waitForFunction(total => window.practiceRoom.game.s.players[0].cash === total, start + earned + 35)
      if (touch) await tap('#map')
      else await p.keyboard.press('m')
      await tap('[data-tab="job"]')
      await tap('#atlas-list [data-find="People"]')
      const locals = p.locator('#atlas-list button')
      assert.equal(await locals.count(), 5)
      await tap('#atlas-list button:has-text("Nell")')
      await snap('people')
      await tap('#atlas-set')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.city.streetPins?.[0] === 0)
      await p.evaluate(async () => {
        const { streetTarget } = await import('/shared/streetActs.ts')
        const { place } = await import('/shared/city.ts')
        const { toward } = await import('/shared/sim.ts')
        const w = window.practiceRoom.game.street.w, me = w.people[0], q = streetTarget(w, 0)
        Object.assign(me, { x: q.x, z: q.z - 1.75 * Math.sign(q.z - place(q.venue).road), speed: 0, stamp: 0 })
        me.yaw = window.cam.yaw = toward(me, q)
        me.pitch = window.cam.pitch = 0
        window.cam.flush()
      })
      await use('local:chat')
      await p.locator('#deskPitch:has-text("parking meter")').waitFor()
      await p.waitForTimeout(600)
      await snap('nell')
      await buy('social:give:7100')
      await closed()
      await p.waitForFunction(() => window.practiceRoom.game.street.w.city.streetPins?.[0] === undefined)
      await use('local:chat')
      await p.locator('#deskPitch:has-text("soup")').waitFor()
      await snap('remember')
      assert.equal(await balance(), start + earned + 35 - 4)
      console.log(size, 'parade GPS, counter, real cues, $' + earned + ' encore, $35 kiosk order and Nell’s return visit')
    } catch (e) {
      await snap('failure')
      console.log(errors, await p.evaluate(() => ({
        action: window.cam?.use, body: document.body.innerText.slice(-630),
        job: window.practiceRoom?.game?.street?.w.city?.job,
      })))
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
