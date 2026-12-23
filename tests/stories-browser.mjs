import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'

const browser = await launch()
const list = process.argv.slice(2)
try {
  for (const size of list.length ? list : ['390x844', '1180x675', '667x375']) {
    const { p, tap, snap, finish, touch, errors } = await solo(browser, size, { name: 'stories', seed: 112 })
    p.setDefaultTimeout(24000)
    const clips = new Set()
    p.on('response', (r) => {
      if (r.ok() && r.url().includes('/voices/corner-')) clips.add(r.url().split('/').at(-1))
    })
    try {
      await p.evaluate(async () => {
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w
        const m = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/drive.ts'))
        const { Controls } = await import(m?.name ?? '/src/drive.ts')
        const fn = Controls.prototype.active
        Controls.prototype.active = function () {
          window.C = this
          return fn.call(this)
        }
        w.until = 0
        delete w.hunt
        delete w.chase
        w.join = true
        g.s.sus = 27
        w.people.forEach((p, i) => Object.assign(p, { seat: i, stamp: 0, inside: false }))
        Object.assign(w.van, { x: 886, z: -146.47, yaw: Math.PI / 2, speed: 0 })
        t.convoy.start()
        t.step('road')
        t.syncSeats()
      })
      await p.waitForFunction(() => window.C && window.practiceRoom.game.street.w.crossings?.length)
      if (touch) await tap('#pack')
      else await p.keyboard.press('i')
      await p.locator('[data-role="pizza:0"]').waitFor()
      await snap('pack')
      await tap('[data-role="pizza:0"]')
      await p.waitForFunction(() => window.practiceRoom.game.s.players[0].cash === 36)
      const npc = await p.evaluate(async () => {
        const { serviceAction, neighbour, citizen } = await import('/shared/commerce.ts')
        const { artist } = await import('/shared/streetActs.ts')
        const { storyFor } = await import('/shared/locals.ts')
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w,
          player = w.people[0]
        t.leave(0)
        for (const a of w.crossings) {
          if (artist(a.id) || !storyFor(w, a)) continue
          for (const yaw of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
            const pitch = -0.23
            Object.assign(player, {
              x: a.x - Math.sin(yaw) * 1.76,
              z: a.z + Math.cos(yaw) * 1.76,
              yaw,
              pitch,
              stamp: 0,
              seat: -1,
            })
            if (neighbour(w, player)?.id !== a.id || serviceAction(w, 0)?.id !== 'local:chat') continue
            Object.assign(a, { yaw: yaw + Math.PI, pause: g.now + 18000 })
            Object.assign(window.C, { yaw, pitch })
            Object.assign(t.pads[0], { yaw, pitch })
            return citizen(w, a).name
          }
        }
      })
      assert(npc, 'No ordinary locals on this block')
      await p.waitForFunction(() => window.C?.use === 'local:chat')
      const use = async () => (touch ? tap('#use') : p.keyboard.press('e'))
      await use()
      await p.locator('[data-buy="story"]').waitFor()
      assert.equal((await p.locator('#deskTitle').textContent()).trim(), npc)
      const front = await p
        .locator('#deskMenu button')
        .first()
        .evaluate((b) => {
          const r = b.getBoundingClientRect()
          return [b.dataset.buy, r.top >= 0 && r.top + 20 < innerHeight]
        })
      assert.deepEqual(front, ['story', true])
      const fits = () =>
        p.locator('#deskMenu').evaluate((menu) =>
          [...menu.querySelectorAll('button')].every((btn) => {
            const b = btn.getBoundingClientRect(),
              detail = btn.querySelector('div').getBoundingClientRect()
            return (
              detail.top + 1 >= b.top &&
              detail.bottom <= b.bottom + 1 &&
              detail.right <= b.right + 1 &&
              btn.scrollWidth < btn.clientWidth + 3
            )
          }),
        )
      assert(await fits(), 'Conversation actions must fit within their tap targets')
      const contrast = await p.locator('[data-buy="story"]').evaluate((btn) => {
        const lum = (s) =>
          s
            .match(/[0-9]+/g)
            .slice(0, 3)
            .map((v) => Number(v) / 255)
            .reduce(
              (y, x, i) =>
                y +
                (0.2126 * (i === 0) + 0.7152 * (i === 1) + 0.0722 * (i === 2)) *
                  (x < 0.04 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4),
              0,
            )
        const a = lum(getComputedStyle(btn).backgroundColor),
          b = lum(getComputedStyle(btn.querySelector('b')).color)
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      })
      assert(contrast >= 4.5, 'Story title needs more contrast')
      await p.waitForTimeout(690)
      await snap('conversation')
      if (touch) await tap('[data-buy="story"]')
      else {
        await p.keyboard.press('Tab')
        await p.keyboard.press('Enter')
      }
      await p.locator('[data-buy^="social:story:"]').waitFor()
      const title = await p.locator('#deskTitle').innerText()
      assert(await fits(), 'Clue actions must fit')
      await p.waitForTimeout(580)
      await snap('clue')
      if (touch) await tap('[data-buy^="social:story:"]')
      else await p.keyboard.press('1')
      await p.waitForFunction(() => window.practiceRoom.game.street.w.city.job?.kind === 6)
      const code = await p.evaluate(async () => {
        const { place } = await import('/shared/city.ts')
        const { sceneAnswer } = await import('/shared/stories.ts')
        const t = window.practiceRoom.game.street,
          w = t.w,
          j = w.city.job
        const q = place(j.to)
        Object.assign(w.people[0], { x: q.x, z: q.z, seat: -1, stamp: 0 })
        return sceneAnswer(j.code)
      })
      await p.waitForFunction(() => window.C.use === 'local:finish')
      await use()
      await p.locator('[data-buy^="job:finish:"]').first().waitFor()
      assert(await fits(), 'Memory choices must fit')
      await snap('handoff')
      if (touch) await tap('[data-buy="job:finish:' + code + '"]')
      else await p.keyboard.press(String(code + 1))
      await p.waitForFunction(() => !window.practiceRoom.game.street.w.city.job)
      const cash = await p.evaluate(() => window.practiceRoom.game.s.players[0].cash)
      assert.equal(cash, 54)
      assert(clips.size >= 2, 'Missing recorded dialogue ' + [...clips])
      console.log(size, npc, title, { cash, voices: [...clips] })
    } catch (e) {
      await snap('failed')
      console.log(
        errors,
        await p.evaluate(() => [
          window.C?.use,
          window.practiceRoom.game.street.w.people[0].seat,
          document.body.innerText.slice(-450),
        ]),
      )
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
