// Use real touch or keyboard controls on a quiet street, then inspect the
// small-screen HUD after returning to the fishing boat.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

const browser = await launch()
try {
  for (const size of process.argv.length > 2
    ? process.argv.slice(2)
    : ['390x844', '568x320', '1280x720', '320x568']) {
    const { p, finish, tap, snap, touch } = await solo(browser, size, { name: 'aid' })
    const open = async () => {
      if (touch) await tap('#pack')
      else await p.keyboard.press('i')
      await p.waitForSelector('#contents:not([hidden])')
    }
    const hit = async (selector) => {
      const b = p.locator(selector)
      await b.scrollIntoViewIfNeeded()
      assert.ok(
        await b.evaluate((el) => {
          const r = el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
        }),
        selector + ' out of reach at ' + size,
      )
      await tap(selector)
    }
    try {
      await p.evaluate(() => {
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w
        delete w.hunt
        delete w.chase
        w.join = true
        w.until = 0
        w.people.forEach((q, i) => Object.assign(q, { seat: i, stamp: 0, inside: false }))
        Object.assign(w.van, { x: 886, z: -146.47, yaw: Math.PI / 2, speed: 0 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        w.people[0].buzz = { units: 5, spores: 0 }
        g.s.sus = 34
        g.s.players[0].bag = [32, 33, 1, 28]
      })
      await p.waitForFunction(() => document.querySelector('#satchel')?.textContent.includes('Mint gum'))
      await open()
      await p.waitForSelector('#pairHelp.ready')
      await snap('ready')
      await hit('[data-role="bag:0:32"]')
      await p.waitForFunction(() => window.practiceRoom.game.s.players[0].bag.length === 3)
      await open()
      assert.match(await p.locator('#pairHelp').innerText(), /mint gum/i)
      await p.waitForFunction(
        () => window.practiceRoom.game.now >= window.practiceRoom.game.s.world.people[0].itemAt + 50,
      )
      await hit('[data-role="bag:0:33"]')
      await p.waitForFunction(() => window.practiceRoom.game.s.players[0].bag.length === 2)
      await open()
      await p.waitForSelector('#activeBenefits')
      assert.match(await p.innerText('#activeBenefits'), /focus 8|focus 90/i)
      await snap('used')
      await hit('[data-role="pizza:0:diner"]')
      await p.waitForFunction(() => window.practiceRoom.game.s.players[0].cash === 28)
      const result = await p.evaluate(() => {
        const g = window.practiceRoom.game
        const q = g.s.world.people[0]
        return { focus: q.focusUntil - g.now, units: q.buzz.units }
      })
      assert.equal(result.units, 2)
      assert.ok(result.focus > 60000)
      await tap('#inspectMeters')
      await p.waitForSelector('#npcBrief summary')
      await hit('#npcBrief summary')
      assert.match(await p.innerText('#npcBrief'), /Grant.*Wingman/i)
      await snap('team')
      await tap('#closePack')
      // Deliberate reset of practice only. Leave the game UI in normal mode.
      await p.evaluate(async () => {
        const room = window.practiceRoom
        clearInterval(room.timer)
        const { Game } = await import('/server/game.ts')
        const { startActivity } = await import('/src/quick-activity.ts')
        const g = (room.game = new Game(613))
        g.s.solo = true
        g.s.night = 11
        g.join('local', 'Captain')
        g.input('local', { type: 'claim', value: 'Brandon' })
        g.advance(600)
        if (!startActivity(g, 6)) throw Error('charter')
        g.advance(g.now + 40)
        g.street.party.feed(0, 'Clean getaway · −10 group Sus')
        room.setPaused(true)
        room.dirty = true
        room.tick()
        room.setPaused(false)
      })
      await p.waitForSelector('#fp[data-activity="6"] #pocket > small',{timeout:4500})
      await snap('getaway')
      const overlaps = await p.evaluate(() => {
        const r = document.querySelector('#pocket small').getBoundingClientRect()
        return [
          '#checkin',
          '#pack',
          '#journey',
          '#stats',
          '#activity',
          '#settings',
          '#gear',
          '#crewStrip',
        ].filter((s) => {
          const b = document.querySelector(s)?.getBoundingClientRect()
          return (
            b &&
            b.width &&
            b.height &&
            Math.min(b.right, r.right) > Math.max(b.left, r.left) + 1 &&
            Math.min(b.bottom, r.bottom) > Math.max(b.top, r.top) + 1
          )
        })
      })
      assert.deepEqual(overlaps, [])
      console.log('PASS', size, 'water/gum pair, diner, AI role info and unobstructed boat HUD')
    } catch (e) {
      await snap('fail')
      console.log((await p.innerText('#fp')).slice(0, 630))
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
