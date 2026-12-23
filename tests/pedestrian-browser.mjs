import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'

// Move a member of the original phone crowd to the pavement. All talking,
// shopping, keyboard shortcuts and picking a pocket use the public controls.
const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['390x844', '1180x675', '568x320']) {
    const { p, errors, snap, tap, touch, finish } = await solo(browser, size, { name: 'pedestrian' })
    try {
      p.setDefaultTimeout(22000)
      const hint = touch ? '#use' : '#action'
      const arrange = async (atShop) =>
        p.evaluate(async (atShop) => {
          const g = window.practiceRoom.game,
            t = g.street,
            w = t.w
          const { place } = await import('/shared/city.ts')
          const { neighbour, citizen } = await import('/shared/commerce.ts')
          const door = place(22)
          if (!atShop) {
            w.until = 0
            delete w.hunt
            delete w.chase
            w.join = true
            w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
            Object.assign(w.van, { x: door.x, z: door.road, speed: 0 })
            t.convoy.start()
            t.step('road')
            t.syncSeats()
            t.leave(0)
          }
          t.witnesses.tick(0.02)
          const p = w.people[0]
          const heading = p.yaw
          const x = atShop ? door.x : door.x + 15
          const z = door.z + Math.sign(door.road - door.z) * 1.35
          Object.assign(p, { x, z, stamp: 0, seat: -1, inside: false })
          const q = w.watch.crowd[0]
          Object.assign(q, {
            x: p.x + 1.53 * Math.sin(heading),
            z: p.z - 1.53 * Math.cos(heading),
            call: 0,
            dropped: 0,
            pause: g.now + 20000,
            yaw: -heading,
          })
          g.s.sus = 0
          const contact = neighbour(w, p)
          return { id: contact?.id, title: contact && citizen(w, contact).name, cash: g.s.players[0].cash }
        }, atShop)
      const contact = await arrange(false)
      assert(contact.id >= 8200)
      await p.locator(hint + ':has-text("Talk to")').waitFor()
      if (touch) await tap('#use')
      else await p.keyboard.press('e')
      const pick = '[data-buy="social:pick:' + contact.id + '"]'
      await p.locator(pick).waitFor()
      assert.equal((await p.locator('#deskTitle').textContent()).trim(), contact.title)
      await p.waitForTimeout(640)
      await snap('choices')
      if (touch) await tap('#deskClose')
      else await p.keyboard.press('Escape')
      await p.locator('#streetDesk').waitFor({ state: 'detached' })
      const second = await arrange(true)
      assert.equal(second.id, contact.id)
      await p.locator(hint + ':has-text("Enter Harbour Pharmacy")').waitFor()
      const alt = '[data-role="local:chat"]'
      await p.locator(alt).waitFor()
      await snap('door')
      if (touch) await tap(alt)
      else await p.keyboard.press('y')
      await p.locator(pick).waitFor()
      if (touch) await tap(pick)
      else await p.keyboard.press((await p.locator(pick + ' kbd').textContent()).trim())
      await p.waitForFunction((id) => window.practiceRoom.game.street.w.city.met?.includes(id), second.id)
      const outcome = await p.evaluate(() => {
        const g = window.practiceRoom.game
        return { cash: g.s.players[0].cash, raid: !!g.street.w.raid, sus: g.s.sus }
      })
      assert(outcome.raid || outcome.cash > second.cash)
      assert(outcome.sus >= 4 || outcome.raid)
      await snap('outcome')
      console.log(size, contact.title, 'E / Tap, alternative at pharmacy door, pocket result', outcome)
    } catch (e) {
      await snap('failed')
      console.log(errors, await p.evaluate(() => document.body.innerText.slice(-410)))
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
