import { launch, solo } from './solo-lab.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const { p, errors, snap, tap, finish } = await solo(b, process.argv[2] || '1200x740', {
    name: 'last-call',
    who: 'Vince',
    ride: Number(process.argv[3] || 0),
  })
  await p.evaluate(
    async (ride) => {
      const pr = window.practiceRoom,
        g = pr.game,
        t = g.street,
        w = t.w
      if (g.s.ride !== ride || w.ride !== ride) throw Error('Vehicle selection failed')
      if (ride === 2) g.s.players[5].caught = 'Jail'
      delete w.chase
      delete w.hunt
      w.city.done = [0, 2, 4, 6, 8, 10, 11, 12, 13, 14, 15]
      w.stop = w.trip = w.city.pin = 9
      t.step('road')
      t.enterVenue()
    },
    Number(process.argv[3] || 0),
  )
  await p.waitForSelector('.pbMode-film')
  try {
    const shots = [
      ['phone', 1600],
      ['share', 3500],
      ['answer', 8300],
      ['look', 12100],
      ['lights', 16200],
      ['swarm', 18400],
      ['air', 21300],
      ['loadvan', 23100],
      ['cuffs', 25500],
      ['bench', 28700],
      ['van', 33200],
      ['driver', 38000],
      ['turn', 41100],
      ['fade', 44800],
      ['yard', 49900],
      ['board', 54400],
    ]
    for (const [name, at] of shots) {
      await p.evaluate((at) => {
        const r = window.practiceRoom,
          g = r.game
        g.now = g.s.paint.start + at
      }, at)
      if (name === 'bench') {
        await p.mouse.move(260, 250)
        await p.mouse.down()
        await p.mouse.move(700, 315, { steps: 5 })
        await p.mouse.up()
      }
      if (name === 'van') {
        await p.mouse.move(850, 250)
        await p.mouse.down()
        await p.mouse.move(40, 250, { steps: 5 })
        await p.mouse.up()
      }
      await p.waitForTimeout(380)
      await snap(name)
      if (errors.length) throw Error(errors[0])
    }
    if (Number(process.argv[3]) === 2) {
      assert.equal(await p.locator('.pbSkip').count(), 0)
      assert.equal(await p.evaluate(() => window.practiceRoom.game.s.paint.recipient !== 5), true)
      await p.evaluate(() => {
        const g = window.practiceRoom.game
        g.now = g.s.paint.go - 780
      })
      await p.waitForSelector('.pbWatching.pbMode-live')
    } else await tap('.pbSkip')
    await p.waitForFunction(() => window.practiceRoom.game.now > window.practiceRoom.game.s.paint.go)
    await p.evaluate(() => {
      const r = window.practiceRoom,
        g = r.game
      g.s.paint.score = [29, 25]
      g.s.paint.end = g.now + 100
    })
    await p.waitForSelector('.pbFinal')
    await p.evaluate(() => {
      const r = window.practiceRoom,
        g = r.game
      g.s.paint.finish = g.now + 100
    })
    await p.waitForSelector('#fp')
    await p.waitForTimeout(700)
    assert.equal(await p.evaluate(() => window.practiceRoom.game.s.paintWon), true)
    await snap('return')
    console.log('film + city resume OK')
  } finally {
    await finish()
  }
} finally {
  await b.close()
}
