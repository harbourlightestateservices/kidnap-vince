import { it, expect } from 'vitest'
import { Game, ballot, ending, standout } from '../server/game'
import { names, wear } from '../shared/data'
it('six seats, bot fill, no stealing, preserved reconnect and transferred host', () => {
  for (let n = 1; n <= 6; n++) {
    const g = new Game(42)
    for (let j = 0; j < n; j++) g.join('k' + j, 'Player ' + j)
    expect(g.s.players.filter((p) => p.online).length).toBe(n)
    expect(new Set(g.s.players.map((p) => p.id)).size).toBe(6)
    if (n > 1) {
      g.input('k1', { type: 'claim', value: names[0] })
      expect(g.seat('k1')?.id).toBe(names[1])
    }
    g.drop('k0')
    if (n > 1) expect(g.s.host).toBe(names[1])
    g.join('k0', 'Return')
    expect(g.seat('k0')?.id).toBe(names[0])
  }
})
it('vote contract', () => {
  const r = () => 0.31
  expect(ballot([[1], [1]], 2, 3, false, r).cost).toBe(0)
  expect(ballot([[1], []], 2, 3, false, r, true).cost).toBe(15)
  expect(ballot([[1], [2]], 2, 3, false, r)).toEqual(ballot([[1], [2]], 2, 3, false, r))
  expect(ballot([[-1], [-1], [2]], 3, 30, true, r).picks).toEqual([])
  expect(ballot([[2, 4, 5]], 1, 30, true, r).picks).toEqual([2, 4, 5])
})
it('caps without hiding items and computes wins', () => {
  expect(standout(Array(5).fill(wear.findIndex((x) => x.rating === 3)))).toBe(8)
  expect(ending(['Vince'])).toBe(false)
  expect(ending(['Dominic'])).toBe(false)
  expect(ending(['Vince', 'Cameron'])).toBe(true)
  expect(ending([])).toBe(false)
})
it('classic regression only • solo short route reaches real recap with one legal input per cue', () => {
  const g = new Game(4, true)
  g.join('a', 'A')
  g.input('a', { type: 'ready' })
  g.input('a', { type: 'start' })
  const phases = new Set<string>()
  for (let t = 0; t < 360000 && g.s.phase !== 'RECAP'; t += 80) {
    g.advance(t)
    const s = g.s
    phases.add(s.phase)
    if (s.phase === 'VOTE') g.input('a', { type: 'vote', value: [1], epoch: s.epoch })
    if (s.cue && t >= s.cue.at)
      g.input('a', { type: 'hit', epoch: s.epoch, id: s.cue.id, value: s.cue.key, at: t })
  }
  expect([...phases]).toEqual(
    expect.arrayContaining([
      'VOTE',
      'REVEAL',
      'EVENT',
      'RESULTS',
      'DRAFT',
      'TRAVEL',
      'SNACK',
      'ENCOUNTER',
      'HOME',
      'BEDROOM',
    ]),
  )
  expect(g.s.phase).toBe('RECAP')
  expect(g.s.players[0].passed).toBe(true)
  expect(g.s.players[0].gear.length).toBe(1)
})
import { rides, props, events, costumes, scenes, seasons, active, timeWindow } from '../shared/data'
it('ships the complete separate catalogs', () => {
  expect([rides, costumes, props, wear, events, scenes, seasons].map((a) => a.length)).toEqual([
    10, 10, 36, 40, 11, 5, 4,
  ])
  expect(new Set(wear.map((w) => w.name)).size).toEqual(40)
})
function friends(n = 6, seed = 175) {
  const g = new Game(seed, true)
  for (let i = 0; i < n; i++) {
    g.join(names[i], names[i])
    g.input(names[i], { type: 'ready' })
  }
  g.input(names[0], { type: 'option', value: 'full' })
  g.input(names[0], { type: 'start' })
  return g
}
it('classic regression only • five event route, first to last pick, five unique layers, all human wedding and rematch', () => {
  const g = friends()
  let last = '',
    draftCount = 0
  const seen = new Set<string>(),
    visits = new Set<number>()
  for (let t = 0; t < 1800000 && g.s.phase !== 'RECAP'; t += 90) {
    g.advance(t)
    const s = g.s
    seen.add(s.phase)
    const send = (id: string, type: string, value: any) =>
      g.input(id, { type, value, epoch: s.epoch, id: s.cue?.id, at: t })
    if (s.phase === 'VOTE') {
      send('Vince', 'setup', { scene: 4, season: 3, pool: [1, 2] })
      for (const p of s.players) send(p.id, 'vote', [s.round === 2 ? -1 : 0])
    }
    if (s.phase === 'EVENT') visits.add(s.event)
    if (s.cue && t >= s.cue.at) for (const p of s.players) send(p.id, 'hit', s.cue.key)
    if (s.phase === 'DRAFT' && last !== s.epoch + '') {
      last = '' + s.epoch
      expect(s.turn).toBe(s.order[draftCount % 6])
      const item = s.hand[0]
      send(s.turn === 'Vince' ? 'Brandon' : 'Vince', 'draft', item)
      expect(s.hand).toContain(item)
      send(s.turn, 'draft', item)
      draftCount++
    }
  }
  expect(g.s.props).toEqual([])
  expect(g.s.season).toBe(3)
  expect(g.s.group).toBe(true)
  expect(visits.size).toBe(5)
  expect(draftCount).toBe(30)
  expect(new Set(g.s.players.flatMap((p) => p.gear)).size).toBe(30)
  expect(seen.has('WEDDING')).toBe(true)
  for (const p of g.s.players) {
    expect(p.passed).toBeTruthy()
    expect(p.history.length).toBe(5)
  }
  g.input('Brandon', { type: 'rematch', epoch: g.s.epoch })
  expect(g.s.phase).toBe('LOBBY')
  expect(g.s.players.every((p) => !p.gear.length && p.online)).toBeTruthy()
})
it('resumes paused event without overwriting scores, recovery always reachable, no post-capture play', () => {
  const g = friends()
  g.play('EVENT', 14)
  g.beat = 4
  g.s.players[0].score = 32
  g.interrupt()
  const before = g.saved
  g.interrupt()
  expect(g.saved).toBe(before)
  for (let i = 0; i < 1000 && g.s.phase !== 'EVENT'; i++) {
    g.advance(i * 100)
    const c = g.s.cue
    if (c && g.now >= c.at)
      for (const p of g.live.slice()) {
        expect(c.choices[c.key]).toBeTruthy()
        expect(timeWindow(g.s, p)).toBeGreaterThanOrEqual(350)
        if (p.id !== 'Vince')
          g.input(p.id, { type: 'hit', epoch: g.s.epoch, id: c.id, value: c.key, at: g.now })
      }
  }
  expect(g.s.phase).toBe('EVENT')
  expect(g.s.players[0].score).toBe(32)
  expect(g.beat).toBe(4)
  g.drop('Vince')
  g.join('Vince', 'Other')
  expect(active(g.s.players[5])).toBe(false)
  expect(g.join('late', 'late')).toBe('')
  g.makeCue()
  const c = g.s.cue!
  g.now = c.at
  for (const n of ['Vince', 'Brandon', 'Brandon'])
    g.input(n, { type: 'hit', value: c.key, epoch: g.s.epoch, id: c.id, at: g.now })
  expect(g.actions.size).toBe(1)
  expect(g.actions.has('Vince')).toBe(false)
})
it('bedroom resolves any combination of individual outcomes including everyone caught', () => {
  for (let mask = 0; mask < 64; mask++) {
    const g = friends()
    g.play('BEDROOM', 3)
    for (let t = 0; t < 40000 && g.s.phase !== 'RECAP'; t += 125) {
      g.advance(t)
      const s = g.s,
        c = s.cue
      if (c && t >= c.at)
        for (let i = 0; i < 6; i++)
          if (mask & (1 << i))
            g.input(names[i], { type: 'hit', id: c.id, epoch: s.epoch, value: c.key, at: t })
    }
    expect(g.s.phase).toBe('RECAP')
    expect(g.s.group).toBe(mask > 32)
    expect(g.s.players.map((p) => p.passed)).toEqual(names.map((_, i) => !!(mask & (1 << i))))
  }
})

it('each sport uses a unique scoring loop, recharges stay local, finish is capped', () => {
  for (let event = 0; event < 5; event++) {
    const g = friends()
    const s = g.s
    s.event = event
    g.play('EVENT', 14)
    const p = s.players[0]
    function tick(error = 0) {
      g.makeCue()
      const c = s.cue!
      g.now = c.at + error
      g.input(p.id, { type: 'hit', value: c.key, id: c.id, at: g.now, epoch: s.epoch })
      g.resolve()
    }
    if (event === 0) {
      tick()
      tick(690)
      tick(1300)
      expect(p.score).toBe(15)
    }
    if (event === 1) {
      tick()
      expect(p.score).toBe(3)
      expect(g.live.map((p) => p.tagged).reduce((a, b) => a + b)).toBe(1)
      p.tagged = 1
      g.makeCue()
      s.cue!.extra = 0
      g.actions.set('Vince', { value: s.cue!.key, at: s.cue!.at })
      g.resolve()
      expect(p.out).toBe(true)
      tick()
      expect(p.out).toBe(false)
      expect(active(p)).toBe(true)
    }
    if (event === 2) {
      tick()
      expect(p.hook).toBe(true)
      tick()
      expect(p.score).toBe(1)
      expect(p.secondary).toBeGreaterThanOrEqual(2)
      tick(800)
      tick()
      expect(p.score).toBe(1)
    }
    if (event === 3) {
      for (let j = 0; j < 10; j++) tick()
      expect(p.score).toBe(18)
      expect(p.finish).toBe(9)
    }
    if (event === 4) {
      tick(800)
      expect(p.strikes).toBe(1)
      tick()
      expect(p.strikes).toBe(0)
      tick(800)
      tick(800)
      expect(s.phase).toBe('RESULTS')
      expect(p.score).toBe(3)
      expect(p.caught).toBe('')
    }
  }
})
it('expired votes and stale commands cannot be replayed, missing ballot costs are bounded', () => {
  const g = friends(3)
  const epoch = g.s.epoch
  g.input('Brandon', { type: 'vote', value: [1], epoch })
  g.input('Brandon', { type: 'vote', value: [2], epoch })
  expect(g.s.locked.length).toBe(1)
  g.advance(60001)
  expect(g.s.round).toBe(1)
  expect(g.s.sus).toBe(15)
  g.input('Brandon', { type: 'vote', epoch, value: [4] })
  expect(g.s.locked).toEqual([])
  const partial = ballot([[1], [1]], 3, 10, false, () => 0.6, true)
  expect(partial.cost).toBeGreaterThan(0)
  expect(partial.cost).toBeLessThan(15)
  expect(ballot([[3], [4]], 2, 10, false, () => 0.8).picks).toEqual([8])
})
it('same cue budget, bounded latency compensation, tie seed, powers and bot cover', () => {
  const g = friends(2)
  g.play('TRAVEL', 3)
  g.trigger = -1
  g.s.pool = [1, 2]
  g.makeCue()
  const s = g.s,
    c = s.cue!
  g.now = c.at + 540
  const msg = { type: 'hit', value: c.key, epoch: s.epoch, id: c.id, at: c.at }
  g.input('Brandon', msg, 125)
  g.input('Brandon', { ...msg, value: 50 })
  expect(g.actions.get('Brandon')?.at).toEqual(c.at + 415)
  g.input('Dominic', { ...msg, type: 'power', value: 2 })
  g.input('Dominic', { ...msg, type: 'power', value: 1 })
  expect(s.players[1].power).toBe(2)
  g.resolve()
  expect(s.players[0].last).toBe('Nice!')
  expect(s.players[1].last).toBe('Chicken save!')
  g.drop('Brandon')
  g.makeCue()
  expect(g.bots.has('Brandon')).toBe(true)
  expect(new Game(8).shuffle(names)).toEqual(new Game(8).shuffle(names))
})
it('prevent duplicate or malformed claims, keep solo private, block all caught inputs', () => {
  const g = new Game(449)
  g.s.solo = true
  g.join('solo', 'Me')
  expect(g.join('extra', 'Me')).toBe('')
  g.input('solo', { type: 'claim', value: [] })
  expect(g.seat('solo')?.id).toBe('Brandon')
  g.s.players[0].caught = 'Bedroom'
  g.play('SNACK', 0)
  g.s.end = 300
  g.input('solo', { type: 'treat', value: 2, epoch: g.s.epoch })
  expect(g.votes.size).toBe(0)
})

it('admits waiting spectators only after rematch and releases a spectator who leaves', () => {
  const g = friends(1)
  expect(g.join('watch', 'Late friend')).toBe('')
  expect(g.join('gone', 'Gone')).toBe('')
  g.drop('gone')
  g.input('watch', { type: 'claim', value: 'Cameron' })
  expect(g.seat('watch')).toBeUndefined()
  g.recap()
  g.input('Brandon', { type: 'rematch', epoch: g.s.epoch })
  expect(g.seat('watch')?.nick).toBe('Late friend')
  expect(g.seat('gone')).toBeUndefined()
  g.input('watch', { type: 'claim', value: 'Cameron' })
  expect(g.seat('watch')?.id).toBe('Cameron')
})

import { morningSubject, beatHint } from '../shared/data'
it('selects just the local morning survivor and matches NOW to adjusted window edges', () => {
  const g = friends()
  const s = g.s,
    p = s.players[3]
  p.passed = s.players[0].passed = true
  expect(morningSubject(s, p.id)).toBe('Cameron')
  expect(morningSubject(s, 'Vince')).toBe('Brandon')
  p.gear = [1, 3, 4]
  g.play('ENCOUNTER', 3)
  g.makeCue()
  const span = timeWindow(s, p)
  expect(beatHint(s, p, span)).toBe('NOW')
  expect(beatHint(s, p, span + 1)).not.toBe('NOW')
  p.last = 'Warmed up'
  expect(beatHint(s, p, -span - 299)).toBe('NOW')
  expect(beatHint(s, p, -span - 301)).not.toBe('NOW')
})
