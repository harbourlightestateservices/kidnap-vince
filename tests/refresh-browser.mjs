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
        const { countFor, table, nextBeat, pose, ticket, slide, spaTarget, noteLength } =
          await import('/shared/festival/break.ts')
        window.paint = () => {
          room.paused = true
          room.dirty = true
          room.tick()
          room.paused = false
        }
        window.begin = (k, practice, crew) => {
          const restart = room !== window.practiceRoom
          room = window.practiceRoom
          clearInterval(room.timer)
          const g = restart ? room.game : (room.game = new Game(137))
          if (!restart) {
            g.s.night = 11
            g.join('local', 'Harbour')
            if (crew) for (let i = 1; i < 6; i++) g.join('pal' + i, 'Mate ' + i)
            g.s.solo = true
            g.advance(500)
            if (!startActivity(g, k)) throw Error('No round ' + k)
          }
          room.training = practice ? k : undefined
          const street = g.street
          if (crew) {
            // Six real simulation seats in one tab. Other hands follow
            // the same visible cues, each through its own side controls.
            street.side.control(0, 'visit:quit')
            for (let i = 0; i < 6; i++) {
              if (i) street.side.open(i)
              const guest = street.w.city.guests[i]
              if (!guest) throw new Error('Could not check in player ' + i)
              guest.menu = 'counter'
              street.side.control(i, i ? 'visit:join:' + street.w.city.guests[0].session : 'visit:invite')
            }
            street.side.control(0, 'visit:start')
          }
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
              if (cue.kind === 'stir' || cue.kind === 'season')
                return cue.t >= 0.42 ? String(cue.recipe) : undefined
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
                if (a.noteEnd) return t >= a.noteEnd ? 'lift' : undefined
                if (Math.abs(t - nextBeat(4, n)) < 70) return String(k)
              } else {
                const state = pose(d, n, t)
                if (state.fraction >= (state.double ? 0.36 : 0.71) && state.shown !== a.selected)
                  return String(state.shown)
              }
            }
          }
          window.next = (at = 0) => {
            for (let n = 0; n < 1500; n++) {
              const command = window.step()
              if (!command) continue
              if (crew && command !== 'end')
                for (let i = 1; i < 6; i++) street.side.control(i, 'fest:' + command)
              if (command === 'end' || (a.n ?? a.step) >= at) {
                window.paint()
                return {
                  command,
                  n: a.n ?? a.step,
                  part: a.part,
                  miss: a.misses,
                  mode: d.mode,
                  kind: k < 10 ? batch(d, 0, window.f.elapsed, 0).kind : '',
                  hold: k === 20 && noteLength(a.step) > 0,
                  cols: k === 19 ? table(a.step).size / 2 : k === 1 ? 2 : 3,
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
        const crew = process.env.REFRESH_CREW === '1'
        if (practice && (await p.locator('.soloReport').count())) {
          const more = '.soloReport [data-act=moreActivities]'
          if (touch && k === 5) {
            // A scroll that starts over a button must not start another round.
            const r = await p.locator(more).boundingBox()
            const driver = await p.context().newCDPSession(p)
            const point = { x: r.x + r.width / 2, y: r.y + r.height / 2 }
            await driver.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
            point.y -= 65
            await driver.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
            await driver.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
            await driver.detach()
            await rendered()
            assert(await p.locator(more).isVisible())
          }
          await p.evaluate(() => {
            window.choicesMade = 0
            document.querySelector('.soloReport').addEventListener('click', () => window.choicesMade++)
          })
          await tap(more)
          await p.locator('.soloReport').waitFor({ state: 'hidden', timeout: 3400 })
          assert.equal(await p.evaluate(() => window.choicesMade), 1)
          await tap('[data-activities="2"]')
          await tap('[data-try="' + k + '"]')
          await p.waitForFunction((k) => window.practiceRoom.training === k, k)
        }
        await p.evaluate(([k, practice, crew]) => window.begin(k, practice, crew), [k, practice, crew])
        await p.waitForSelector('#festival')
        await rendered()
        if (k === 1 || k === 19) await snap(k + '-instructions')
        const target = k < 10 ? 8 : [11, 9, 20, 15, 29, 13][k - 16]
        const canvas = await p.locator('#festival canvas').boundingBox()
        const cdp = touch ? await p.context().newCDPSession(p) : null
        if (k === 1 && !touch && !crew) {
          assert.equal((await p.evaluate(() => window.next())).command, 'pour')
          await rendered()
          await p.keyboard.down('Space')
          const held = await p.evaluate(() => {
            for (let j = 0; j < 10; j++) window.step()
            window.paint()
            return window.f.data.crew[0].level
          })
          assert.ok(held > 0.08)
          await tap('#festival [data-act=settings]')
          await p.waitForSelector('.settings')
          await rendered()
          await p.keyboard.up('Space')
          await tap('.settings [data-act=close]')
          await p.waitForSelector('.settings', { state: 'hidden' })
          await rendered()
          assert.deepEqual(
            await p.evaluate(() => {
              const { n, level, pour } = window.f.data.crew[0]
              return [n, level, pour]
            }),
            [0, held, false],
          )
          await p.keyboard.down('Space')
          assert.equal((await p.evaluate(() => window.next())).command, 'stop')
          await p.keyboard.up('Space')
          assert.equal(await p.evaluate(() => window.f.data.crew[0].hits), 1)
        }
        let count = 0
        let heldKey
        for (let j = 0; j < 40; j++) {
          const { command, cols, n, miss, kind, hold } = await p.evaluate((t) => window.next(t), target)
          if (command === 'end') break
          if (miss) throw Error(k + ' got ' + miss + ' misses on step ' + n)
          await rendered()
          if (
            count === 0 ||
            (count === 1 && [1, 3, 5, 7, 16, 19, 21].includes(k)) ||
            (count === 4 && k === 1) ||
            command === 'lift'
          )
            await snap(k + '-cue-' + count)
          count++
          if (!touch) {
            if (command === 'pour') await p.keyboard.down('Space')
            else if (command === 'stop') await p.keyboard.up('Space')
            else if (command === 'lift') await p.keyboard.up(heldKey)
            else if (hold) await p.keyboard.down((heldKey = 'Digit' + (Number(command) + 1)))
            else if (kind === 'stir') await p.keyboard.press(command === '0' ? 'KeyA' : 'KeyD')
            else await p.keyboard.press(command === 'take' ? 'Space' : 'Digit' + ((Number(command) + 1) % 10))
          } else {
            const { x, y, width: w, height: h } = canvas
            if (command === 'pour' || command === 'stop') {
              const start = command === 'pour'
              await cdp.send('Input.dispatchTouchEvent', {
                type: start ? 'touchStart' : 'touchEnd',
                touchPoints: start ? [{ x: x + w * 0.5, y: y + h - 34 }] : [],
              })
            } else if (command === 'lift')
              await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
            else if (kind === 'stir' || kind === 'toss' || (k === 16 && count === 2)) {
              const point = { x: x + w / 2, y: y + h * 0.61 }
              await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
              if (kind === 'stir') point.x += command === '0' ? -75 : 75
              else point.y -= 70
              await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
              await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
            } else if (command === 'take') await p.touchscreen.tap(x + w * 0.5, y + h - 36)
            else {
              const pad = Math.max(7, Math.min(22, w * 0.023)),
                b = Math.min(k < 10 ? 516 : 660, w - (k < 10 ? 20 : pad * 2)),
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
              if (hold)
                await cdp.send('Input.dispatchTouchEvent', {
                  type: 'touchStart',
                  touchPoints: [{ x: xx, y: yy }],
                })
              else await p.touchscreen.tap(xx, yy)
            }
          }
          if (count === 1 && [1, 7, 16, 19, 21].includes(k)) {
            await p.evaluate(() => {
              for (let n = 0; n < 3; n++) window.step()
              window.paint()
            })
            await rendered()
            await snap(k + '-contact')
          }
        }

        if (cdp) await cdp.detach()
        const a = await p.evaluate(() => ({
          r: window.lastResult(),
          delta: window.practiceRoom.game.s.players[0].cash - window.before,
        }))
        assert.ok(count > 0)
        assert.equal(a.r?.rows[0].score, 100, JSON.stringify([k, a]))
        if (crew)
          assert.deepEqual(
            a.r.rows.map((row) => row.score),
            [100, 100, 100, 100, 100, 100],
          )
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
          assert.ok(msg.includes(crew ? '6 GOLD' : '−9 ') || (crew && msg.includes('6 gold')), msg)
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
