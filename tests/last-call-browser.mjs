import assert from 'node:assert/strict'
import { launch } from './solo-lab.mjs'
import { mkdir } from 'node:fs/promises'
const out = '.tmp/last-call/'
await mkdir(out, { recursive: true })
const browser = await launch(),
  errors = []
try {
  for (const size of process.argv.slice(2).length
    ? process.argv.slice(2)
    : ['1280x800', '390x844', '844x390']) {
    const [width, height] = size.split('x').map(Number),
      phone = width < 1000
    const p = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone })
    p.setDefaultTimeout(35000)
    p.on('pageerror', (e) => {
      if (e.stack?.includes('/@vite/client')) return
      errors.push(e.message)
      if (errors.length < 3) console.log(e.stack?.slice(0, 440))
    })
    const tap = (s) => (phone ? p.tap(s) : p.click(s))
    const snap = (s) => p.screenshot({ path: out + size + '-' + s + '.jpg', quality: 93 })
    try {
      await p.goto(process.env.BASE || 'http://127.0.0.1:4765/')
      await p.waitForFunction(() => document.body.dataset.models === '6')
      await p.evaluate(async () => {
        const { LocalRoom } = await import(
          performance.getEntriesByType('resource').find((a) => a.name.includes('/src/localRoom.ts'))?.name ??
            '/src/localRoom.ts'
        )
        const init = LocalRoom.prototype.onMessage
        LocalRoom.prototype.onMessage = function (type, f) {
          window.pr = this
          return init.call(this, type, f)
        }
      })
      await tap('[data-go="solo"]')
      await p.fill('#nick', 'Ref')
      await tap('[data-act="enter"]')
      await p.waitForSelector('#roomcode')
      assert.equal(await p.locator('#paintSize').count(), 1, 'Missing play for fun selector')
      await p.selectOption('#paintSize', '3')
      await p.waitForFunction(() => window.pr.game.s.paintSize === 3)
      await snap('lobby')
      await tap('[data-act=ready]')
      await tap('[data-act=start]')
      await p.waitForSelector('#lastCall')
      await p.waitForTimeout(970)
      await snap('brief')
      await tap('#lastCall [data-act=skip]')
      await p.waitForSelector('#lastCall .pbCount')
      await snap('five')
      await p.waitForFunction(() => window.pr.game.now > window.pr.game.s.paint.go)
      await snap('spawn')
      const read = () =>
        p.evaluate(() => {
          let m = pr.game.s.paint,
            u = m.players.find((p) => p.seat === 0)
          return { ...u, serial: m.serial, score: m.score }
        })
      const initial = await read()
      if (phone) {
        await tap('[data-pb=fire]')
        await tap('[data-pb=crouch]')
      } else {
        await p.keyboard.down('KeyW')
        await p.keyboard.press('KeyC')
        await p.mouse.click(width * 0.44, height * 0.42)
        await p.waitForTimeout(420)
        await p.keyboard.up('KeyW')
      }
      await p.waitForTimeout(200)
      const after = await read()
      assert.ok(after.crouch, 'Crouch was lost')
      assert.ok(after.ammo < 24, 'Missing shot')
      if (!phone) assert.ok(Math.hypot(after.x - initial.x, after.z - initial.z) > 0.2)
      await snap('fire')
      if (phone) await tap('[data-pb=reload]')
      else await p.keyboard.press('KeyR')
      await p.waitForTimeout(560)
      await snap('reload')
      await p.waitForTimeout(1300)
      assert.equal((await read()).ammo, 24)
      if (phone) await tap('[data-pb=aim]')
      else await p.mouse.down({ button: 'right' })
      await p.waitForFunction(() => pr.game.s.paint.players.find((p) => p.seat === 0)?.aim)
      await p.waitForTimeout(230)
      await snap('aim')
      if (phone) await tap('[data-pb=fire]')
      else {
        await p.mouse.down({ button: 'left' })
        await p.waitForTimeout(180)
        await p.mouse.up({ button: 'left' })
      }
      await p.waitForFunction(() => pr.game.s.paint.players.find((p) => p.seat === 0)?.ammo < 24)
      assert.ok((await read()).aim, 'Lost aim while firing')
      if (phone) await tap('[data-pb=aim]')
      else await p.mouse.up({ button: 'right' })
      await p.waitForFunction(() => !pr.game.s.paint.players.find((p) => p.seat === 0)?.aim)
      await p.evaluate(() => {
        const p = pr.game.s.paint.players.find((p) => p.seat === 0)
        p.stock = 0
        p.ammo = 0
      })
      await p.waitForSelector('#lastCall.pbLow')
      assert.match(await p.textContent('.pbTip'), /Paint.*m/i)
      await snap('empty')
      await p.evaluate(() => {
        let g = pr.game
        g.s.paint.score = [23, 19]
        g.s.paint.end = g.now + 250
      })
      await p.waitForSelector('.pbFinal')
      await snap('result')
      await p.evaluate(() => (pr.game.s.paint.finish = pr.game.now + 100))
      await p.waitForSelector('#roomcode')
      console.log(size, 'lobby, intro, first person, shot, crouch, reload and result OK')
    } catch (e) {
      await snap('error')
      throw e
    } finally {
      await p.close()
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
