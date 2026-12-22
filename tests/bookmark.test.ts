import { describe, it, expect } from 'vitest'
import { setup } from './city-helper'
import { Game } from '../server/game'
import { Autosave, bookmark, prepareResume, metadata, readable } from '../server/bookmark'
import { seal, unseal } from '../server/privateSave'
import { streetLane } from '../shared/city'
import { names } from '../shared/data'

describe('night rest points', () => {
  it('migrates an eleven-event run to a fresh private lobby without any connection keys or nicknames', () => {
    const { w, t, s, game } = setup(11, 2)
    Object.assign(w.van, { x: 711, z: streetLane(711, 1, 1), speed: 6, yaw: Math.PI / 2 })
    t.syncSeats()
    w.city!.done = [0, 10, 13, 6]
    w.city!.visited = [7, 18]
    w.city!.outing = 4
    s.listed = true
    s.sus = 69
    Object.assign(s.players[1], { gear: [7, 9, 11, 18], cash: 94, bag: [30, 32], nick: 'Obscure nickname' })
    s.players[2].caught = 'SWAT'
    w.people[2].seat = -1
    game.used = new Set([7, 9, 11, 18])
    t.raid.tick(0.04)
    const previous = t.raid.clockState()
    const b = bookmark(game)!
    expect(JSON.stringify(b)).not.toContain('Obscure nickname')
    expect(b.state.players.every((p) => !p.nick && !p.online)).toBe(true)
    expect(b.state.world?.traffic).toEqual([])
    expect(metadata(b)).toMatchObject({ total: 11, events: 4 })
    const packed = seal(b)
    expect(packed.length).toBeLessThan(12000)
    s.players[1].cash = 0
    const loaded = unseal(packed)!
    expect(readable(loaded)).toBe(true)
    const next = new Game(131)
    next.s.listed = true
    expect(prepareResume(next, loaded)).toBe(true)
    expect(next.s.listed).toBe(false)
    next.join('new', 'Owner')
    next.join('new2', 'Player2')
    expect(next.s.players[1].nick).toBe('Player2')
    next.input('new', { type: 'option', value: { night: 3 } })
    expect(next.s.night).toBe(11)
    next.input('new', { type: 'ready' })
    next.input('new2', { type: 'ready' })
    next.input('new', { type: 'start' })
    const a = next.s
    expect(a.phase).toBe('WORLD')
    expect(next.s.resume).toBeUndefined()
    expect(a.players[1]).toMatchObject({
      gear: [7, 9, 11, 18],
      cash: 94,
      bag: [30, 32],
      nick: 'Player2',
      online: true,
    })
    expect(a.players[2].caught).toBe('SWAT')
    expect(a.world!.van).toBe(a.world!.fleet![0])
    expect(a.world!.van.x).toBeCloseTo(711)
    expect(next.street?.w).toBe(a.world)
    expect(next.street!.raid.clockState()).toEqual(previous)
    expect([...next.used]).toEqual([7, 9, 11, 18])
    expect(next.seed).toBe(game.seed)
    for (let j = 0; j < 100; j++) next.advance(next.now + 40)
    expect(next.s.world?.step).toBe('road')
    expect(next.s.sus).toBeGreaterThanOrEqual(69)
    expect(next.s.world?.city?.done).toEqual([0, 10, 13, 6])
    expect(next.s.world?.city?.visited).toEqual([7, 18])
    expect(next.s.world?.watch).toBeTruthy()
    expect(next.s.players[1].cash).toBe(94)
    expect(next.tokens.has('Brandon')).toBe(false)
  })
  it('resumes solo as the last chosen character, selecting a free crew member when that person was caught', () => {
    for (const busted of [false, true]) {
      const { s, game } = setup()
      s.host = names[4]
      s.solo = true
      if (busted) s.players[4].caught = 'SWAT'
      const b = bookmark(game)!
      const next = new Game(540)
      next.s.solo = true
      expect(prepareResume(next, b)).toBe(true)
      next.join('solo', 'Local')
      expect(next.seat('solo')?.id).toBe(names[busted ? 0 : 4])
    }
  })
  it('checks the saved data before allowing a hosted resume and rejects an altered save', () => {
    const b = bookmark(setup(6).game)!
    const s = seal(b)
    expect(unseal('')).toBeUndefined()
    expect(unseal('X'.repeat(50000))).toBeUndefined()
    expect(unseal(s.slice(0, 60) + (s[60] === 'A' ? 'B' : 'A') + s.slice(61))).toBeUndefined()
    expect(unseal(JSON.stringify(b))).toBeUndefined()
    expect(unseal(s)?.state.night).toEqual(6)
  })
  it('does not save poker hands, cutscenes, busts or partially resolved decisions', () => {
    const { game, w, t, use } = setup()
    const autosave = new Autosave()
    expect(autosave.take(game)).toBeTruthy()
    expect(autosave.take(game)).toBeUndefined()
    game.now += 20400
    expect(autosave.take(game)).toBeTruthy()
    t.startSquad()
    expect(bookmark(game)).toBeUndefined()
    t.raid.finish()
    for (let j = 0; j < 45; j++) game.advance(game.now + 40)
    Object.assign(w.van, { x: 361, z: -267 })
    t.syncSeats()
    use('enterVenue')
    expect(w.festival?.kind).toBe('poker')
    expect(bookmark(game)).toBeUndefined()
  })
})
