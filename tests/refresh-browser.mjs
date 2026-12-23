// Vite-only. Play all ten rounds on the real Street clock. The browser
// provides the last inputs with keyboard or touch. Earlier orders use
// the same individual commands without the wall wait between them.
import assert from 'node:assert/strict'
import { launch, solo } from './solo-lab.mjs'
const browser = await launch()
try {
  for (const size of process.argv.slice(2).length ? process.argv.slice(2) : ['390x844', '1180x675']) {
    const { p, touch, tap, errors, snap, finish } = await solo(browser, size, { name: 'tasting' })
    try {
      await p.evaluate(async () => {
        let room = window.practiceRoom
        clearInterval(room.timer)
        const { Game } = await import('/server/game.ts')
        const { startActivity } = await import('/src/quick-activity.ts')
        const { batch } = await import('/shared/festival/counter.ts')
        const { countFor, table, nextBeat, pose, ticket, slide, spaTarget } =
          await import('/shared/festival/break.ts')
        window.paint = () => {
          room.paused = true
          room.dirty = true
          room.tick()
          room.paused = false
        }
        window.begin = (k, practice) => {
          const restart = room !== window.practiceRoom
          room = window.practiceRoom
          clearInterval(room.timer)
          const g = restart ? room.game : (room.game = new Game(137))
          if (!restart) {
            g.s.solo = true
            g.s.night = 11
            g.join('local', 'Harbour')
            g.advance(500)
            if (!startActivity(g, k)) throw Error('No round ' + k)
          }
          room.training = practice ? k : undefined
          const street = g.street
          g.s.practicing = !!practice
          g.s.sus = 35
          const f = (window.f = street.side.view(g.s, 0).world.festival)
          if (!f)
            throw Error(JSON.stringify([k, street.w.step, street.w.city?.guests[0], street.w.city?.sessions]))
          const d = f.data,
            a = d.crew[0]
          window.before = g.s.players[0].cash
          window.lastResult = () => street.w.city.guests[0]?.result
          window.step = () => {
            if (window.lastResult()) return 'end'
            g.advance(g.now + 40)
            const t = f.elapsed
            if (t < 0 || window.lastResult()) return
            if (k < 10) {
              const cue = batch(d, 0, t, 0)
              if (t < a.next || a.n >= 9) return
              if (k === 1 && !a.pour && cue.t > 0.22) return 'pour'
              if (cue.timed ? Math.abs(cue.level - cue.aim) < cue.tolerance * 0.36 : cue.t >= 0.75)
                return k === 1 ? 'stop' : k === 7 ? String(cue.recipe) : 'take'
            } else {
              const n = a.step,
                mode = d.mode
              if (n >= countFor(mode)) return
              let k = d.pattern[n]
              if (mode === 0) {
                const pos = ticket(0, n, t)
                if (
                  a.selected < 0
                    ? t - pos.start > 661
                    : Math.abs(pos.fraction - slide(d, n, t).target) < 0.018
                )
                  return String(k)
              } else if (mode === 1) {
                const gap = spaTarget(k, t + 160) - a.level - a.rate * 0.15
                if (t - a.at > 185) return String(Math.abs(gap) < 0.046 ? 1 : gap < 0 ? 0 : 2)
              } else if (mode === 2) {
                if (t - a.at > 430 && t > nextBeat(2, n) + 380) return String(k)
              } else if (mode === 3) {
                if (t < a.next + 120 || t - a.at < 285) return
                const cards = d.cards[table(n).group]
                return String(
                  cards.findIndex(
                    (v, j) =>
                      !(a.cleared & (1 << j)) &&
                      j !== a.selected &&
                      (a.selected < 0 || v === cards[a.selected]),
                  ),
                )
              } else if (mode === 4) {
                if (Math.abs(t - nextBeat(4, n)) < 70) return String(k)
              } else {
                const state = pose(d, n, t)
                if (state.fraction >= 0.71 && state.shown !== a.selected) return String(state.shown)
              }
            }
          }
          window.next = (at = 0) => {
            for (let n = 0; n < 1500; n++) {
              const command = window.step()
              if (!command) continue
              if (command === 'end' || (a.n ?? a.step) >= at) {
                window.paint()
                return {
                  command,
                  n: a.n ?? a.step,
                  part: a.part,
                  miss: a.misses,
                  mode: d.mode,
                  cols: k === 19 ? table(a.step).size / 2 : 3,
                  bell: k === 17 && a.step === 9,
                }
              }
              street.side.control(0, 'fest:' + command)
            }
            throw Error('Round did not finish')
          }
          window.paint()
        }
      })
      const rendered = () =>
        p.evaluate(
          () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
        )
      for (const k of (process.env.VISITS ?? '1 3 5 7 16 17 18 19 20 21').split(' ').map(Number)) {
        const practice = process.env.PRACTICE === '1'
        if (practice && (await p.locator('.soloReport').count())) {
          await tap('[data-act=moreActivities]')
          await tap('[data-activities="2"]')
          await tap('[data-try="' + k + '"]')
          await p.waitForFunction((k) => window.practiceRoom.training === k, k)
        }
        await p.evaluate(([k, practice]) => window.begin(k, practice), [k, practice])
        await p.waitForSelector('#festival')
        await rendered()
        if (k === 1 || k === 19) await snap(k + '-instructions')
        const target = k < 10 ? 8 : [11, 9, 20, 15, 29, 13][k - 16]
        const canvas = await p.locator('#festival canvas').boundingBox()
        const cdp = touch ? await p.context().newCDPSession(p) : null
        let count = 0
        for (let j = 0; j < 40; j++) {
          const { command, cols, n, miss } = await p.evaluate((t) => window.next(t), target)
          if (command === 'end') break
          if (miss) throw Error(k + ' got ' + miss + ' misses on step ' + n)
          await rendered()
          if (count === 0 || (count === 1 && [1, 3, 5, 7, 16, 19].includes(k)))
            await snap(k + '-cue-' + count)
          count++
          if (!touch) {
            if (command === 'pour') await p.keyboard.down('Space')
            else if (command === 'stop') await p.keyboard.up('Space')
            else await p.keyboard.press(command === 'take' ? 'Space' : 'Digit' + ((Number(command) + 1) % 10))
          } else {
            const { x, y, width: w, height: h } = canvas
            if (command === 'pour' || command === 'stop') {
              const start = command === 'pour'
              await cdp.send('Input.dispatchTouchEvent', {
                type: start ? 'touchStart' : 'touchEnd',
                touchPoints: start ? [{ x: x + w * 0.5, y: y + h - 34 }] : [],
              })
            } else if (command === 'take') await p.touchscreen.tap(x + w * 0.5, y + h - 36)
            else {
              const pad = Math.max(7, Math.min(22, w * 0.023)),
                b = Math.min(k === 7 ? 516 : 660, w - (k === 7 ? 20 : pad * 2)),
                num = Number(command),
                xx = x + w / 2 + b * (((num % cols) + 0.5) / cols - 0.5),
                yy =
                  k === 19
                    ? y +
                      h -
                      pad -
                      Math.min(h * (h < 395 ? 0.47 : 0.515), 305) *
                        (Math.floor(num / cols) === 0 ? 0.75 : 0.25)
                    : y + h - 40
              await p.touchscreen.tap(xx, yy)
            }
          }
        }

        if (cdp) await cdp.detach()
        const a = await p.evaluate(() => ({
          r: window.lastResult(),
          delta: window.practiceRoom.game.s.players[0].cash - window.before,
        }))
        assert.ok(count > 0)
        assert.equal(a.r?.rows[0].score, 100, JSON.stringify([k, a]))
        assert.equal(a.delta, k === 3 || k === 19 ? 21 : 7)
        const report = p.locator(practice ? '.soloReport' : '#roomService')
        await report.waitFor({ timeout: 5100 })
        await snap(k + '-earned')
        const msg = await report.innerText()
        assert.match(msg, /Group Sus/i)
        if (practice) assert.match(msg, /practice leaves/i)
        else {
          assert.ok(msg.includes('+$' + a.delta), msg)
          assert.ok(msg.includes('43s'), msg)
          assert.ok(msg.includes('−9 '), msg)
        }
        assert.equal(await report.evaluate((el) => el.scrollWidth > el.clientWidth + 1), false)
        assert.deepEqual(errors, [])
        console.log(size, k, count, 'final controls', a.r.benefit, a.r.text)
      }
    } catch (error) {
      await snap('error')
      console.log(errors.slice(0, 2))
      throw error
    } finally {
      await finish()
    }
  }
} finally {
  await browser.close()
}
