// Three seeded stops, through the map, on-foot HUD and recap download.
// Travel is staged in the dev game. Earnings and all photos use ordinary controls.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'
const browser = await launch()
const sizes = process.argv.slice(2)
try {
  for (const size of sizes.length ? sizes : ['390x844', '568x320', '1180x675', '320x568']) {
    const { p, finish, tap, touch, snap, errors } = await solo(browser, size, { name: 'album', seed: 112 })
    try {
      const requests = await p.evaluate(async () => {
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w
        const drive = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/drive.ts'))
        const { Controls } = await import(drive?.name ?? '/src/drive.ts')
        const { photoStops } = await import('/shared/album.ts')
        const draw = Controls.prototype.display
        Controls.prototype.display = function () {
          window.cam = this
          return draw.call(this)
        }
        w.until = 0
        delete w.hunt
        delete w.chase
        w.join = true
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
        t.convoy.start()
        t.step('road')
        t.syncSeats()
        t.leave(0)
        g.s.sus = 12
        return photoStops(w)
      })
      await p.waitForFunction(() => window.cam?.state?.world?.step === 'road')
      assert.equal(requests.length, 3)
      const initial = await p.evaluate(() => window.practiceRoom.game.s.players[0].cash)
      for (const [i, id] of requests.entries()) {
        await p.evaluate(async (id) => {
          const { place } = await import('/shared/city.ts')
          const { toward } = await import('/shared/sim.ts')
          const q = place(id)
          const w = window.practiceRoom.game.street.w,
            p = w.people[0]
          Object.assign(p, { x: q.x, z: q.road + Math.sign(q.road - q.z) * 5.1, seat: -1, stamp: 0 })
          p.yaw = window.cam.yaw = toward(p, q) + 0.55
          p.pitch = window.cam.pitch = 0.11
          window.cam.flush()
        }, id)
        if (touch) await tap('#map')
        else await p.keyboard.press('m')
        await tap('[data-tab="job"]')
        assert.equal(await p.locator('[data-album]').count(), 3)
        await tap('[data-album="' + id + '"]')
        assert.match(await p.locator('#atlas-set').innerText(), /photo/i)
        if (!i) await snap('map')
        await tap('#atlas-set')
        await p.locator('#shutter:disabled').waitFor()
        assert.match(await p.locator('#shutter').innerText(), /Turn/i)
        if (touch) await tap('[data-role="centre"]')
        else await p.keyboard.press('q')
        await p.locator('#shutter:enabled').waitFor()
        await p.locator('#navpoint').waitFor({ state: 'hidden' })
        await p.waitForTimeout(330)
        await snap('target' + i)
        if (touch) await tap('#shutter')
        else await p.keyboard.press('n')
        await p.waitForFunction((id) => window.practiceRoom.game.s.world.city.album?.[id] === 0, id)
        await p.locator('#shutter').waitFor({ state: 'hidden' })
      }
      assert.equal(await p.evaluate(() => window.practiceRoom.game.s.players[0].cash), initial + 24)
      await p.evaluate(async () => {
        const r = window.practiceRoom,
          g = r.game
        if (innerWidth !== 320) {
          const { completeEvent } = await import('/server/city.ts')
          g.s.order = g.s.players.map((a) => a.id)
          for (const q of [0, 4, 10]) {
            g.street.w.stop = q
            completeEvent(g.street)
          }
          g.s.world.city.target = 3
          for (const a of g.s.players) a.passed = true
          g.s.group = true
        }
        g.recap()
        r.dirty = true
        r.tick()
      })
      await tap('[data-report="album"]')
      await p.waitForFunction(
        () =>
          Array.from(document.querySelectorAll('#report-album img')).filter((i) => i.naturalWidth > 90)
            .length === 3,
      )
      await p.locator('#report-album').scrollIntoViewIfNeeded()
      assert(
        await p.locator('.reportSwitch button').evaluateAll((buttons) =>
          buttons.every((b) => {
            const s = getComputedStyle(b)
            const brightness = (color) =>
              color
                .match(/\d+/g)
                .slice(0, 3)
                .map((n) => +n / 255)
                .reduce(
                  (v, n, i) =>
                    v +
                    [0.2126, 0.7152, 0.0722][i] * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4),
                  0,
                )
            const a = brightness(s.backgroundColor),
              f = brightness(s.color)
            return (Math.max(a, f) + 0.05) / (Math.min(a, f) + 0.05) >= 4.5
          }),
        ),
      )
      await snap('album')
      const open = p.locator('#report-album button').first()
      if (touch) await open.tap()
      else await open.click()
      await p.locator('.photoControls a').waitFor()
      await snap('save')
      const download = p.waitForEvent('download')
      await tap('.photoControls a')
      const image = await download
      assert.match(image.suggestedFilename(), /Bachelor-Party-.*\.jpeg$/)
      assert.equal(await image.failure(), null)
      await tap('.photoControls button')
      assert.equal(await p.locator('.photoView').count(), 0)
      console.log('PASS', size, requests, 'three shots, $24, credits and download')
    } catch (err) {
      console.log(
        errors,
        await p.evaluate(() => [
          document.querySelector('#goal')?.textContent,
          document.querySelector('#atlas')?.innerText.slice(-200),
          document.querySelector('#streetCamera')?.outerHTML,
          window.practiceRoom?.game.s.phase,
        ]),
      )
      await snap('failed')
      throw err
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
