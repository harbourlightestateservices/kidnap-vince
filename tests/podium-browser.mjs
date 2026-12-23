import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
try {
  const list = process.argv.slice(2).filter((s) => /^\d+x\d+$/.test(s))
  const arriving = process.argv.includes('--arrive')
  for (const size of list.length ? list : ['390x844', '568x320', '1180x675']) {
    const { p, snap, finish, errors, tap } = await solo(browser, size, { name: 'podium' })
    try {
      await p.evaluate(async (arriving) => {
        const src = performance.getEntriesByType('resource').find((a) => a.name.includes('/src/stage.ts'))
        const { Stage } = await import(src?.name ?? '/src/stage.ts')
        const draw = Stage.prototype.draw
        Stage.prototype.draw = function (...args) {
          window.prizeStage = this
          const before = performance.now()
          const out = draw.apply(this, args)
          if (this.s?.world?.step === 'places') window.firstPodium ??= Math.round(performance.now() - before)
          return out
        }
        const original = Stage.prototype.resize
        Stage.prototype.resize = function () {
          window.prizeStage = this
          return original.call(this)
        }
        window.dispatchEvent(new Event('resize'))
        Stage.prototype.resize = original
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w,
          s = g.s
        delete w.hunt
        delete w.chase
        w.join = true
        w.goal = 0
        w.stop = w.trip = 4
        w.sign = (await import('/shared/city.ts')).place(4).name
        if (arriving) t.outing.arrive()
      }, arriving)
      if (arriving) {
        await p.waitForFunction(() => window.prizeStage?.winners?.scene, null, { timeout: 6600 })
        await p.waitForTimeout(2800)
      }
      await p.evaluate(() => {
        const g = window.practiceRoom.game,
          t = g.street,
          w = t.w,
          s = g.s
        w.join = true
        s.order = ['Brandon', 'Vince', 'Dominic', 'Grant', 'Cameron', 'Brody']
        for (const [j, id] of s.order.entries()) {
          const i = s.players.findIndex((a) => a.id === id)
          Object.assign(w.people[i], { seat: -1, inside: true, tries: 9 })
          Object.assign(s.players[i], { score: 85 - 6 * j, secondary: -0.087 - j * 0.31 })
        }
        t.step('places', 6500)
      })
      await p.locator('#scores footer:has-text("Brandon picks first")').waitFor()
      await p.waitForFunction(() => window.prizeStage?.winners?.scene)
      await p.waitForFunction(
        () => window.practiceRoom.game.now - window.practiceRoom.game.street.w.since > 1500,
      )
      await snap('winners')
      const result = await p.evaluate(() => {
        const score = document.querySelector('#scores')
        const rect = score.getBoundingClientRect()
        const gl = window.prizeStage.gl
        return [
          score.scrollHeight - score.clientHeight,
          score.scrollWidth - score.clientWidth,
          score.querySelectorAll('div').length,
          rect.x >= 0 && rect.right <= innerWidth + 1 && rect.y >= 0 && rect.bottom <= innerHeight + 1,
          window.prizeStage.winners.pedestals.filter((x) => x.visible).length,
          gl.info.render.calls,
          gl.info.render.triangles,
        ]
      })
      console.log(size, result, 'first podium frame in ms', await p.evaluate(() => window.firstPodium))
      assert(
        result[0] < 2 &&
          result[1] < 2 &&
          result[2] === 6 &&
          result[3] &&
          result[4] === 3 &&
          result[6] > 10000,
      )
      await p.locator('.draft.myPick [aria-current=step]').waitFor()
      assert.equal(await p.evaluate(() => window.practiceRoom.game.s.turn), 'Brandon')
      await snap('draft')
      await tap('.draft.myPick button[data-wear]:not([disabled]) >> nth=0')
      await p.waitForFunction(() => window.practiceRoom.game.s.draftPicks?.Brandon !== undefined)
      await p.waitForFunction(
        () =>
          window.practiceRoom.game.s.phase === 'WORLD' && window.practiceRoom.game.street.w.step !== 'places',
      )
      await p.waitForTimeout(440)
      await snap('back')
      assert(
        await p.evaluate(() =>
          window.prizeStage.actors.every(
            (a) =>
              a.root.parent !== window.prizeStage.winners.scene &&
              a.root.matrixWorld.elements.every(isFinite),
          ),
        ),
      )
    } catch (e) {
      await snap('failure')
      console.log(size, errors, await p.evaluate(() => document.body.innerText.slice(0, 260)))
      throw e
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
