// Arrange a curbside arrival, then enter, pay, take a pill and leave using real inputs.
import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['390x844', '667x375', '1180x675']) {
    const { p, errors, snap, tap, touch, finish } = await solo(browser, size, { name: 'store', seed: 112 })
    try {
      p.setDefaultTimeout(21000)
      const interact = async () => (touch ? tap('#use') : p.keyboard.press('e'))
      const pack = async () => (touch ? tap('#pack') : p.keyboard.press('i'))
      const arrive = async (k, search) =>
        p.evaluate(
          async ({ k, search }) => {
            const g = window.practiceRoom.game,
              t = g.street,
              w = t.w
            const { place } = await import('/shared/city.ts'),
              q = place(k)
            const { landmarks, doorway } = await import('/shared/hiding.ts')
            w.until = 0
            delete w.hunt
            delete w.chase
            w.join = true
            w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
            Object.assign(w.van, { x: q.x - 5, z: q.road + 2.45, yaw: Math.PI / 2, speed: 0 })
            t.convoy.start()
            t.step('road')
            t.syncSeats()
            g.s.sus = 0
            if (search) {
              const spot = landmarks().find(
                (a) => a.kind === 'Dumpster' && a.x > 265 && a.x < 900 && !w.searches?.[a.x + ',' + a.z],
              )
              const p = w.people[0]
              t.leave(0)
              Object.assign(p, doorway(spot), {
                seat: -1,
                stamp: 0,
                held: -1,
                buzz: { units: 8, spores: 6, doses: 1, vision: 'props', shift: 9 },
              })
              const pick = g.pick.bind(g)
              g.pick = (n) => (n === 8 ? 0 : pick(n))
            }
          },
          { k, search },
        )
      const hint = touch ? '#use' : '#action'
      const store = async (k, key, price) => {
        const name = k === 22 ? 'Harbour Pharmacy' : 'Bottle Stop'
        await p.locator(hint + ':has-text("Enter ' + name + '")').waitFor()
        await snap(k + '-entry')
        await interact()
        await p.locator('#fp.inVenue ' + hint + ':has-text("Shop")').waitFor()
        await p.waitForTimeout(300)
        await snap(k + '-inside')
        await interact()
        const choice = '[data-visit="desk:buy:p' + key + '"]'
        await p.locator(choice).waitFor()
        await snap(k + '-counter')
        if (touch) await tap(choice)
        else {
          const focus = () => p.evaluate(() => document.activeElement?.dataset.visit)
          const items = await p.locator('#roomService .roomOptions button:enabled').evaluateAll(list=>list.map(b=>b.dataset.visit))
          assert.ok(items.length >= 2,'Expected at least two in-stock choices')
          assert.equal(await focus(),items[0], 'Start at the first available item')
          await p.keyboard.press('Shift+Tab')
          assert.ok(await p.locator('#roomService .closeRoom').evaluate(el=>document.activeElement===el))
          await p.keyboard.press('Shift+Tab')
          assert.equal(await focus(),items.at(-1),'Wrap within the store, away from the controls behind it')
          await p.keyboard.press('ArrowDown')
          assert.equal(await focus(),items[0])
          for(let j=0;j<items.indexOf('desk:buy:p'+key);j++)await p.keyboard.press('ArrowDown')
          assert.equal(await focus(),'desk:buy:p'+key)
          await p.keyboard.press(k===22?'Enter':'e')
        }
        await p.waitForFunction((price) => window.practiceRoom.game.s.players[0].cash === price, price)
        if (touch) await tap('#roomService .closeRoom')
        else {
          await p.waitForFunction(()=>document.querySelector('#roomService')?.contains(document.activeElement))
          await p.keyboard.press('Escape')
        }
        await p.locator('[data-visit="visit:leave"]').waitFor()
      }
      await arrive(22, true)
      await p.locator('#searchSpot:enabled').waitFor()
      if (touch) await tap('#searchSpot')
      else await p.keyboard.press('r')
      await p.locator('#pocket [data-role="item"]:has-text("Sober pill")').waitFor()
      await snap('found')
      await p.evaluate(async () => {
        const g = window.practiceRoom.game,
          t = g.street,
          q = (await import('/shared/city.ts')).place(22)
        Object.assign(t.w.people[0], { x: q.x, z: q.z - 1.75, stamp: 0 })
      })
      await store(22, 32, 42)
      await pack()
      await p.locator('#inHand [data-role="item"]:has-text("Sober pill")').waitFor()
      await snap('in-hand')
      if (touch) await tap('#inHand [data-role="item"]')
      else {
        await p.keyboard.press('i')
        await p.keyboard.press('g')
      }
      await p.waitForFunction(() => {
        const c = window.practiceRoom.game.street.w.people[0]
        return !c.buzz && c.held === -1
      })
      await p.locator('#buzz[aria-valuenow="0"]').waitFor()
      await snap('sober')
      await tap('[data-visit="visit:leave"]')
      await p.waitForFunction(() => !window.practiceRoom.game.street.w.city.guests?.[0])
      await arrive(23, false)
      await store(23, 30, 36)
      await pack()
      await tap('#satchel [data-role="bag:1:30"]')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.people[0].buzz?.units === 2)
      await tap('[data-visit="visit:leave"]')
      await p.waitForFunction(() => !window.practiceRoom.game.street.w.city.guests?.[0])
      await arrive(22, false)
      await pack()
      await tap('#curbside')
      await p.locator('[data-buy="shop:22:p32"]').waitFor()
      await tap('[data-buy="shop:22:p32"]')
      await p.waitForFunction(() => window.practiceRoom.game.s.players[0].cash === 33)
      assert.deepEqual(await p.evaluate(() => window.practiceRoom.game.s.players[0].bag), [32, 32])
      console.log(size, 'walked in, drove up, checked out, used hand and bag, left and ordered curbside')
    } catch (e) {
      await snap('error')
      console.log(
        size,
        errors,
        await p.evaluate(() => {
          const g = window.practiceRoom.game,
            w = g.street.w,
            p = w.people[0]
          return [
            p.x,
            p.z,
            p.held,
            p.buzz?.units,
            g.s.players[0].cash,
            w.city.guests?.[0]?.menu,
            document.querySelector('#use')?.textContent,
          ]
        }),
      )
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
