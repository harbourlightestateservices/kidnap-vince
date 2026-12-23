// The same test can target a dev URL, a production build or the downloaded file.
import { launch } from './solo-lab.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await launch()
const root = process.env.BASE || 'http://127.0.0.1:4726/'
const out = '.tmp/try'
await mkdir(out, { recursive: true })
try {
  for (const size of (process.argv[2] || '1360x810,390x844').split(',')) {
    const [width, height] = size.split('x').map(Number),
      touch = width < 1000
    const p = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
    await p.addInitScript(()=>performance.setResourceTimingBufferSize(3000))
    const errors = []
    p.on('pageerror', (e) => {
      if (!e.stack?.includes('/@vite/client')) errors.push(e.stack)
    })
    const snap = (name) => p.screenshot({ path: out + '/' + size + '-' + name + '.jpg', quality: 93 })
    const tap = (selector) => (touch ? p.tap(selector) : p.click(selector))
    const click = (key) => tap('[data-act="' + key + '"]:visible')
    const expectSaved = async () =>
      assert.equal(await p.evaluate(() => localStorage.getItem('kvs.night.solo')), saved)
    const saved = JSON.stringify({
      events: 2,
      total: 3,
      savedAt: Date.now(),
      room: 'test',
      data: { test: 1 },
    })
    p.setDefaultTimeout(10500)
    try {
      await p.goto(root, { waitUntil: 'domcontentloaded', timeout: 30000 })
      await p.waitForFunction(() => document.body.dataset.models === '6', null, { timeout: 30000 })
      await p.evaluate((test) => localStorage.setItem('kvs.night.solo', test), saved)
      await tap('[data-go=solo]')
      await p.fill('#nick', 'Skater')
      await click('enter')
      await tap('[data-claim=Brandon]')
      await p.waitForSelector('[data-claim=Brandon].selected')
      await snap('lobby')
      await click('activities')
      let total = 0
      for (const tab of [0, 2, 3, 1]) {
        await tap('[data-activities="' + tab + '"]')
        const count = await p.locator('button[data-try]').count()
        total += count
        assert.equal(count, [11, 12, 10, 2][tab])
        const dims = await p
          .locator('.practiceCards')
          .evaluate((o) => [o.clientWidth, o.scrollWidth, o.clientHeight, o.getBoundingClientRect().bottom])
        assert(dims[1] <= dims[0] + 1 && dims[2] >= 77 && dims[3] <= height, JSON.stringify(dims))
        await snap('tab' + tab)
      }
      assert.equal(total, 35)
      await tap('[data-try="63"]')
      await p.locator('.sportCamera').waitFor()
      await p.waitForTimeout(5100)
      await snap('skate')
      await expectSaved()
      if (process.env.GUIDES === '1') {
        for (const id of [63, 55, 56]) {
          if (id !== 63) {
            await click('settings')
            await click('moreActivities')
            await tap('[data-activities="1"]')
            await tap('[data-try="' + id + '"]')
            await p.locator('.sportCamera').waitFor()
            await p.waitForTimeout(5300)
          }
          const guide = async (open) => {
            if (!touch) return p.keyboard.press('h')
            const point = await p.evaluate(
              async ({ id, open }) => {
                const r = document.querySelector('#festival canvas').getBoundingClientRect()
                const f = { touch: true, w: r.width, h: r.height }
                let q = { x: f.w / 2, y: f.h / 2 }
                if (id === 63) {
                  const { buttons, book } = await import('/src/festival/skate-book.ts')
                  q = open ? buttons(f).top[0] : book(f, 'book', false).find((b) => b.key === 'close')
                } else if (open) {
                  const { layout } = await import('/src/festival/alpine-hud.ts')
                  const { action: a } = layout(f)
                  q = { x: a.x, y: a.y - a.r - 32 }
                }
                return { x: q.x + r.x, y: q.y + r.y }
              },
              { id, open },
            )
            return p.touchscreen.tap(point.x, point.y)
          }
          await guide(true)
          const clock = p.locator('#festival time')
          await p.waitForTimeout(400)
          await snap('guide-' + id)
          const held = await clock.innerText()
          await p.waitForTimeout(1850)
          assert.equal(await clock.innerText(), held, 'practice guide must pause ' + id)
          await guide(false)
          await p.waitForFunction(
            (value) => document.querySelector('#festival time').textContent !== value,
            held,
          )
          console.log(size, 'Practice guide paused then resumed', id)
        }
      }
      await click('settings')
      await snap('pause')
      await click('moreActivities')
      await tap('[data-try="13"]')
      await p.waitForSelector('#festival header strong')
      await p.waitForTimeout(800)
      await snap('golf')
      assert.match(await p.locator('#festival header strong').innerText(), /golf|putt/i)
      if (process.env.FINISH === '1') {
        // Vite-only. Shorten the waiting time, without changing the final score.
        await p.evaluate(async () => {
          const url = performance
            .getEntriesByType('resource')
            .find((a) => a.name.includes('/src/localRoom.ts'))
          const { LocalRoom } = await import(url?.name??'/src/localRoom.ts')
          const method = LocalRoom.prototype.send
          LocalRoom.prototype.send = function (...args) {
            window.live = this
            return method.apply(this, args)
          }
        })
        await p.waitForFunction(() => !!window.live)
        await p.evaluate(() => {
          const g = window.live.game
          for (let j = 0; j < 6000 && g.s.world.step !== 'places'; j++) g.advance(g.now + 75)
        })
        await p.waitForSelector('.soloReport')
        await snap('scores')
        assert.match(await p.locator('.soloReport li.mine').innerText(), /Brandon/)
        await click('replayActivity')
        await p.waitForSelector('#festival header strong')
        assert.match(await p.locator('#festival header strong').innerText(), /golf|putt/i)
      }
      await click('settings')
      await click('leave')
      await p.waitForSelector('[data-go=solo]')
      await expectSaved()
      assert.deepEqual(errors, [])
      console.log(size, total, 'activities, skate -> golf, prior save retained')
    } catch (e) {
      await snap('failure')
      console.log(errors.slice(0, 2))
      throw e
    } finally {
      await p.close()
    }
  }
} finally {
  await browser.close()
}
