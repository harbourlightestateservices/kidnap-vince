// Run with BASE set to the local Vite game. The second player is driven by
// the fixture. The driver, join prompt and serving bell use the real HUD.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'

const browser = await launch()
try {
  for (const size of process.argv.length > 2 ? process.argv.slice(2) : ['1280x798', '390x844']) {
    const { p, snap, finish, touch, tap, errors } = await solo(browser, size, {
      name: 'jail-support',
      seed: 8123,
    })
    const use = () => (touch ? tap('#use') : p.keyboard.press('e'))
    try {
      await p.evaluate(async () => {
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w
        const { place, precinct } = await import('/shared/city.ts')
        const { stateFor } = await import('/server/festival/index.ts')
        const { hatch } = await import('/shared/jail.ts')
        const { encodeStyle } = await import('/shared/style.ts')
        const path = performance
          .getEntriesByType('resource')
          .find((a) => a.name.includes('/src/stage.ts')).name
        const { Stage } = await import(path)
        const resize = Stage.prototype.resize
        Stage.prototype.resize = function () {
          window.rig = this
          return resize.call(this)
        }
        window.dispatchEvent(new Event('resize'))
        Stage.prototype.resize = resize
        const q = place(precinct)
        delete w.hunt
        delete w.chase
        w.join = true
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false, speed: 0 }))
        Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        g.s.players[4].online = true
        t.outing.lose(4, 'Road pursuit')
        Object.assign(w.people[4], { seat: -1, arrestedAt: g.now - 9000 })
        const next = g.s.players[1]
        next.online = true
        next.style = encodeStyle({ cut: 7, hat: 8 })
        const command = (use) =>
          t.control(next, {
            type: 'control',
            value: { seq: t.pads[1].seq + 1, use, yaw: Math.PI / 2, pitch: 0, steer: 0, go: 0 },
          })
        command('jailEnter')
        const floor = stateFor(g.s, next.id, t).world
        Object.assign(floor.people[1], { x: hatch.x, z: hatch.z - 1 })
        command('jailCap')
        Object.assign(floor.people[1], { x: 15.82, z: -135.15, yaw: Math.PI / 2 })
        Object.assign(w.van, { x: q.x + 13, z: q.road - 4.4, yaw: 0, speed: 0 })
        t.syncSeats()
        window.shiftTest = { g, t, w, q, floor, command }
      })
      await p.waitForSelector('#task:has-text("Pickup ready")')
      await p.waitForFunction(() => shiftTest.floor.jail?.pickup === 0)
      assert.equal(await p.isVisible('#fp.jail'), false)
      await snap('driver')
      await p.evaluate(() => {
        const { t, w, q } = shiftTest
        Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
        t.syncSeats()
      })
      await p.waitForSelector('#use:has-text("Join jailbreak")')
      await use()
      await p.waitForSelector('#fp.jail #task:has-text("Cover")')
      await p.waitForFunction(() => window.rig?.first?.scene.getObjectByName('Doughnut cap')?.visible)
      for (const [clothes, pose] of [
        [0, undefined],
        [6, 'crouch'],
        [7, undefined],
      ]) {
        await p.evaluate(
          ([outfit, stance]) => {
            const { g, floor } = shiftTest
            g.s.outfit = outfit
            floor.people[1].stance = stance
          },
          [clothes, pose],
        )
        await p.waitForTimeout(750)
        const placement = await p.evaluate(() => {
          const { scene, people } = rig.first
          const cap = scene.getObjectByName('Doughnut cap')
          const head = people[1].getObjectByName('head')
          const pos = cap.getWorldPosition(cap.position.clone())
          return {
            visible: cap.visible,
            local: head.worldToLocal(pos).toArray(),
            style: shiftTest.g.s.players[1].style,
          }
        })
        assert.ok(placement.visible)
        const [x, y, z] = placement.local
        assert.ok(Math.hypot(x, y - 0.175, z) < 0.025, JSON.stringify(placement))
        await snap('courier-' + clothes)
      }
      // The first-person camera hides nearby actors. Their headwear
      // must disappear too, without changing their saved wardrobe.
      await p.evaluate(() => {
        const {people} = shiftTest.floor
        Object.assign(people[1], {x:people[0].x,z:people[0].z})
      })
      await p.waitForFunction(()=>!rig.first.scene.getObjectByName('Doughnut cap')?.visible)
      await p.evaluate(() => Object.assign(shiftTest.floor.people[0], { x: 21.4, z: -135.46 }))
      await p.waitForFunction(()=>rig.first.scene.getObjectByName('Doughnut cap')?.visible)
      await p.waitForSelector('#use:has-text("Ring pastry bell")')
      await use()
      await p.waitForFunction(() => shiftTest.floor.jail?.call === 'bell')
      await snap('bell')
      await p.evaluate(() => {
        const { command, floor } = shiftTest
        Object.assign(floor.people[1], floor.jail.key)
        command('jailKey')
      })
      await p.waitForFunction(() => shiftTest.floor.jail?.bluff)
      await snap('bluff')
      console.log(size, 'driver, join, headwear, bell and team bonus passed')
    } catch (e) {
      console.log(errors, await p.evaluate(() => document.body.innerText.slice(0, 490)))
      await snap('failure')
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
