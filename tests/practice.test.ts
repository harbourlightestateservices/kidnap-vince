import { it, expect } from 'vitest'
import { Practice, finishPage } from '../src/practice'
import { action } from '../shared/sim'
import { ringInput } from '../shared/struggle'

function practice() {
  const run = new Practice()
  let seq = 0
  const game = () => run.game
  function send(use = '', hold = false, go = 0) {
    const g = game(),
      p = g.s.world!.people[0]
    g.input('local', {
      type: 'control',
      epoch: g.s.epoch,
      value: { use, hold, go, steer: 0, seq: seq++, yaw: p.yaw, pitch: p.pitch },
    })
  }
  function tick(ms = 40, held = false, go = 0) {
    const page = run.page
    for (let j = 0; j < ms && run.page === page; j += 40) {
      const g = game()
      if (held || go) send('', held, go)
      g.advance(g.now + 40)
      run.update(0.04)
    }
  }
  const act = () => {
    const s = game().s
    return action(s.world!, 0, s)?.id
  }
  return { run, game, send, tick, act }
}
it('can finish practice with actual driving, navigation, purchases, phone, stealth and timing inputs', () => {
  const { run, game, send, tick, act } = practice()
  expect(act()).toBe('guide')
  tick(25000, true)
  expect(run.page).toBe(1)
  expect(act()).toBe('dismount')
  send('exit')
  tick()
  expect(run.page).toBe(2)
  tick(530, false, 1)
  tick(3300, true)
  expect(run.page).toBe(3)
  send('route:10')
  tick()
  expect(run.page).toBe(4)
  expect(act()).toBe('enterVenue')
  send('enterVenue')
  tick()
  expect(run.page).toBe(5)
  expect(act()).toBe('visit:enter')
  send('visit:enter')
  tick()
  expect(act()).toBe('visit:counter')
  send('visit:counter')
  send('desk:buy:p32')
  tick()
  expect(run.page).toBe(6)
  send('bag:0:32')
  tick()
  expect(run.page).toBe(7)
  send('text0')
  tick()
  expect(run.page).toBe(8)
  send('search')
  tick()
  expect(run.page).toBe(9)
  tick(600)
  expect(act()).toBe('shelter')
  send('shelter')
  tick(3900)
  expect(run.page).toBe(10)
  const g = game()
  const r = g.s.world!.people[0].ring!
  tick(r.center - g.now - 20)
  send(ringInput(r))
  tick()
  expect(run.page).toBe(finishPage)
})
it('allows retrying any chapter or skipping to the end without carrying over input or rewards', () => {
  const { run, tick } = practice()
  for (let page = 0; page <= finishPage; page++) {
    run.go(page)
    const g = run.game
    tick(200)
    expect(g.s.lesson?.page).toBe(page)
    expect(g.s.players[0].cash).toBe(45)
    expect(g.s.phase).toBe('WORLD')
  }
})
