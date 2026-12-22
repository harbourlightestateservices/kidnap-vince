import { solo, launch } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['320x568', '390x844', '667x375', '844x390', '1360x820']) {
    const { p, tap, touch, finish, snap, errors } = await solo(browser, size, { name: 'camera' })
    const view = () => (touch ? tap('[data-role=camera]') : p.keyboard.press('c'))
    const pack = () => (touch ? tap('#pack') : p.keyboard.press('i'))
    const stow = () => p.waitForSelector('#satchel [data-role^="stow:"]')
    const check = async () => {
      if (!touch) return
      const miss = await p.evaluate(() => {
        const buttons = [
          ...document.querySelectorAll('#aux button,#use,#pedals button,#joystick,#rideToggle'),
        ]
        return buttons.flatMap((el) => {
          const b = el.getBoundingClientRect()
          if (!b.width || !b.height) return []
          const x = b.left + b.width * 0.5,
            y = b.top + b.height * 0.5
          return el.contains(document.elementFromPoint(x, y))
            ? []
            : [
                el.id +
                  ':' +
                  el.dataset.role +
                  ' blocked by ' +
                  document.elementFromPoint(x, y)?.outerHTML.slice(0, 105),
              ]
        })
      })
      if (miss.length) console.warn(size, miss)
      assert.deepEqual(miss, [])
    }
    try {
      await p.waitForTimeout(925)
      await snap('driver')
      await check()
      await view()
      await p.waitForFunction(() => localStorage['kvs.mirrorOn'] === '1')
      await p.waitForTimeout(370)
      await snap('mirror')
      await p.evaluate(() => {
        const room = window.practiceRoom,
          t = room.game.street,
          w = t.w
        delete w.hunt
        w.join = true
        w.people.forEach((p, i) => {
          p.seat = i
          p.inside = false
          p.stamp = 0
          p.held = -1
        })
        Object.assign(w.van, { x: 326, z: -146.48, speed: 0, yaw: Math.PI / 2 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        room.game.s.players[0].bag = [30, 19, 28]
        w.people[0].held = 34
        w.loot.push({ who: 0, id: 34, x: 0, z: 0, ground: true })
      })
      await p.waitForTimeout(1400)
      await snap('street')
      await check()
      await pack()
      await stow()
      await snap('pack')
      await tap('#satchel [data-role="stow:34"]')
      await p.waitForFunction(() => window.practiceRoom.game.s.players[0].bag.length === 4)
      const state = await p.evaluate(() => {
        const g = window.practiceRoom.game
        return [g.s.world.people[0].held, g.s.players[0].kitUsed, g.s.players[0].outfitUsed]
      })
      assert.ok(state[0] === -1 && !state[1] && !state[2])
      await pack()
      await p.waitForSelector('[data-role="bag:3:34"]')
      await p.waitForTimeout(170)
      if (touch) await tap('[data-role="bag:3:34"]')
      else await p.keyboard.press('4')
      await p.waitForFunction(() => window.practiceRoom.game.s.players[0].bag.length === 3)
      await view()
      await p.waitForFunction(() => localStorage['kvs.mirrorOn'] === '0')
      await snap('return')
      console.log('PASS', size)
    } catch (e) {
      console.error('FAIL', size, e.stack.slice(0, 640), errors)
      process.exitCode = 1
      await snap('failure')
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
