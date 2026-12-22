import { describe, it, expect } from 'vitest'
import { names } from '../shared/data'
import { action } from '../shared/sim'
import { place, precinct } from '../shared/city'
import { cellDoor, exitDoor, intercom } from '../shared/jail'
import { stateFor } from '../server/festival'
import { setup } from './city-helper'

function scenario(online = 6) {
  const base = setup(3, online),
    { s, t, w, use, game } = base
  const q = place(precinct)
  t.outing.lose(4, 'Road pursuit')
  Object.assign(w.people[4], { seat: -1, arrestedAt: t.now - 9000 })
  Object.assign(w.van, { x: q.x - 2, z: q.road + 2.5, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  function gate(i: number) {
    if (w.people[i].seat >= 0) t.leave(i)
    Object.assign(w.people[i], { seat: -1, x: q.x + i * 0.33, z: q.road - 8.4, stamp: 0 })
  }
  function run(ms: number) {
    for (let j = 0; j < ms; j += 40) game.advance(game.now + 40)
  }
  function enter(i: number) {
    gate(i)
    expect(action(w, i, s)?.id).toBe('jailEnter')
    use('jailEnter', i)
    return view(i)
  }
  function view(i: number) {
    return stateFor(s, names[i], t).world!
  }
  function radio(i: number) {
    Object.assign(view(i).people[i], intercom)
    use('jailRadio', i)
  }
  function key(i: number) {
    const room = view(i)
    radio(i)
    Object.assign(room.people[i], room.jail!.key)
    use('jailKey', i)
    expect(room.jail!.carrier).toBe(i)
  }
  function knock(i: number) {
    game.input(names[i], { type: 'jailKnock', epoch: s.epoch })
  }
  return { ...base, q, run, enter, gate, view, radio, key, knock }
}

describe('city lockup', () => {
  it('projects the floor only to its rescuers and eligible prisoners', () => {
    const { s, t, w, enter, view, gate, knock, use } = scenario()
    const epoch = s.epoch
    const jail = enter(1).jail!
    expect(w.jail).toBeUndefined()
    expect(jail.members).toEqual([1])
    expect(view(4).jail).toBe(jail)
    expect(view(0).jail).toBeUndefined()
    expect(stateFor(s, '', t).world?.jail).toBeUndefined()
    expect(w.city?.guests?.[1]?.place).toBe(precinct)
    expect(w.people[1].x).toBeGreaterThan(420)
    expect(s.epoch).toBe(epoch)
    expect(view(1).people[1].x).toBeLessThan(25)
    knock(0)
    expect(jail.knocked).toBe(false)
    knock(4)
    expect(jail.knocked).toBe(true)
    expect(jail.radioUntil).toBeGreaterThan(t.now)
    const at = jail.started
    t.leave(3)
    Object.assign(w.people[3], { x: 961, z: -267, stamp: 0 })
    use('jailEnter', 3)
    expect(view(3).jail).toBeUndefined()
    gate(3)
    expect(action(w, 3, s)?.label).toMatch(/join/i)
    use('jailEnter', 3)
    expect(view(3).jail).toBe(jail)
    expect(jail.members).toEqual([1, 3])
    expect(jail.started).toBe(at)
    expect(jail.knocked).toBe(true)
    use('visit:door', 1)
    use('visit:solo', 3)
    expect(view(1).jail?.members).toEqual([1, 3])
  })
  it('lets a driver keep moving and a separate venue keep playing through a rescue', () => {
    const { s, t, w, view, use, run, enter } = scenario()
    const venue = place(51)
    t.leave(2)
    Object.assign(w.people[2], { x: venue.x, z: venue.z, seat: -1, stamp: 0 })
    use('visit:enter', 2)
    use('visit:counter', 2)
    use('visit:solo', 2)
    const side = view(2).festival!
    expect(side.kind).toBe('court')
    const start = side.elapsed
    const x = w.van.x
    t.pads[0].go = 1
    const room = enter(1)
    expect(t.pads[0].go).toBe(1)
    const position = room.people[1].x
    for (let j = 0; j < 30; j++) {
      Object.assign(t.pads[0], { go: 1, time: t.now })
      Object.assign(t.pads[1], { go: 1, time: t.now })
      run(40)
    }
    expect(w.van.x).toBeGreaterThan(x + 0.44)
    expect(w.people[0].seat).toBe(0)
    expect(room.people[1].x).toBeLessThan(position - 0.5)
    expect(w.people[1].x).toBeGreaterThan(420)
    expect(view(2).festival?.elapsed).toBeGreaterThan(start + 500)
    expect(view(2).jail).toBeUndefined()
    expect(s.players[2].caught).toBeFalsy()
    expect(s.world).toBe(w)
  })
  it('does not transfer the outside driver or their passengers into a passenger’s rescue', () => {
    const { w, s, t, use, view } = scenario()
    const previous = w.people.map((p) => p.seat)
    use('jailEnter', 1)
    expect(view(1).jail).toBeDefined()
    expect(w.people[1].seat).toBe(-1)
    expect(w.people.map((p) => p.seat)).toEqual(previous.map((s, i) => (i === 1 ? -1 : s)))
    expect(w.people[0].seat).toBe(0)
    expect(s.players[0].caught).toBeFalsy()
    expect(t.w.jail).toBeUndefined()
  })
  it('books only the identified entrant, consumes one attempt and preserves city clocks and inputs', () => {
    const { s, t, w, enter, view, run, gate } = scenario()
    const room = enter(1),
      j = room.jail!
    enter(3)
    const { since, limit } = w,
      { epoch, start } = s
    Object.assign(t.pads[0], { go: 0.42, time: t.now })
    Object.assign(room.people[1], j.guards[0])
    run(40)
    expect(s.players[1].caught).toBe('Jailbreak')
    expect(s.players[0].caught).toBeFalsy()
    expect(s.players[3].caught).toBeFalsy()
    expect(s.players[4].caught).toBe('Road pursuit')
    expect(w.city?.guests?.[1]).toBeUndefined()
    expect(w.city?.guests?.[3]).toBeUndefined()
    expect(view(3).jail).toBeUndefined()
    expect(view(4).jail).toBeUndefined()
    expect(w.jailVisited).toBe(w.city!.outing)
    expect(s.start).toBe(start)
    expect(s.epoch).toBe(epoch)
    expect(w.since).toBe(since)
    expect(w.limit).toBe(limit)
    expect(t.pads[0].go).toBe(0.42)
    gate(3)
    expect(action(w, 3, s)?.id).not.toBe('jailEnter')
  })
  it('returns released captives to the precinct pavement, never into moving vehicles elsewhere', () => {
    const { q, s, t, w, enter, key, view, use, run } = scenario()
    const room = enter(1),
      j = room.jail!
    key(1)
    Object.assign(room.people[1], cellDoor)
    use('jailOpen', 1)
    expect(j.opened).toBe(true)
    Object.assign(room.people[1], exitDoor)
    Object.assign(w.van, { x: 840, speed: 0 })
    t.syncSeats()
    run(3900)
    expect(view(1).jail).toBeDefined()
    use('jailExit', 1)
    expect(s.players[4].caught).toBeFalsy()
    expect(w.city?.guests?.[1]).toBeUndefined()
    expect(view(1).jail).toBeUndefined()
    for (const i of [1, 4]) {
      const p = w.people[i]
      expect(p.seat).toBe(-1)
      expect(Math.abs(p.x - q.x)).toBeLessThan(5)
      expect(Math.abs(p.z - q.road)).toBeLessThanOrEqual(9)
    }
    expect(w.people[0].seat).toBe(0)
    expect(w.van.x).toBeGreaterThan(832)
  })
  it('drops a disconnected leader’s key for a present teammate and closes an empty rescue', () => {
    const { s, t, w, enter, key, view, run, use } = scenario()
    const room = enter(1),
      j = room.jail!
    enter(3)
    key(1)
    s.players[1].online = false
    t.drop(1)
    run(80)
    expect(j.leader).toBe(3)
    expect(j.members).toEqual([3])
    expect(j.dropped).toBe(true)
    expect(w.city?.guests?.[1]).toBeUndefined()
    Object.assign(view(3).people[3], j.key)
    use('jailKey', 3)
    expect(j.carrier).toBe(3)
    s.players[3].online = false
    t.drop(3)
    run(80)
    expect(view(4).jail).toBeUndefined()
    expect(w.city?.guests?.[3]).toBeUndefined()
    expect(w.jailVisited).toBe(w.city!.outing)
  })
  it('keeps the one-person rescue possible without arresting or moving the helper on the road', () => {
    const { w, s, enter, run, view, use } = scenario(1)
    const room = enter(0),
      j = room.jail!
    const bot = j.radioBot
    expect(bot).toBeGreaterThan(0)
    const seat = w.people[bot].seat
    run(3100)
    Object.assign(room.people[0], j.key)
    expect(action(room, 0, s)?.id).toBe('jailCall')
    use('jailCall', 0)
    expect(j.radioUntil).toBeGreaterThan(0)
    expect(w.people[bot].seat).toBe(seat)
    expect(view(bot).jail).toBeUndefined()
    expect(s.players[bot].caught).toBeFalsy()
  })

  it('checks each entrant at a stopped vehicle and rejects attempts to steer via venue commands', () => {
    const { s, w, use, enter, view, t } = scenario()
    w.van.speed = 13
    use('jailEnter', 1)
    expect(view(1).jail).toBeUndefined()
    w.van.speed = 0
    const room = enter(1)
    const marker = w.city!.guests![1]
    for (const cmd of ['visit:enter', 'visit:invite', 'visit:leave', 'route:51', 'jailEnter', 'visit:quit'])
      use(cmd, 1)
    expect(w.city!.guests![1]).toBe(marker)
    expect(view(1)).toBe(room)
    expect(action(room, 0, s)).toBeUndefined()
    expect(room.jail?.members).toEqual([1])
    expect(t.pads[0].go).toBe(0)
  })

  it('pauses the floor during a street-wide emergency and keeps the private diversion time', () => {
    const { w, t, enter, view, radio, run, knock } = scenario()
    const room = enter(1)
    radio(1)
    const j = room.jail!,
      guard = { ...j.guards[0] }
    const { deadline, radioUntil } = j
    t.startSquad()
    expect(w.raid).toBeDefined()
    expect(view(1).jail).toBeUndefined()
    run(400)
    expect(j.deadline - deadline).toBeCloseTo(400)
    expect(j.radioUntil - radioUntil).toBeCloseTo(400)
    expect(j.guards[0]).toEqual(guard)
    expect(view(1).raid).toBe(w.raid)
    expect(view(4).jail).toBeUndefined()
    knock(4)
    expect(j.knocked).toBe(false)
  })

  it('lets a rescuer step back outside without aborting a teammate’s attempt', () => {
    const { s, w, view, enter, use, radio } = scenario()
    const room = enter(2)
    enter(1)
    radio(2)
    const j = room.jail!,
      deadline = j.deadline
    Object.assign(room.people[2], exitDoor)
    const retreat = action(room, 2, s)
    expect(retreat?.label).toBe('Step back outside')
    use(retreat!.id, 2)
    expect(view(2).jail).toBeUndefined()
    expect(w.city?.guests?.[2]).toBeUndefined()
    expect(view(1).jail).toBe(j)
    expect(view(4).jail?.leader).toBe(1)
    expect(j.members).toEqual([1])
    expect(j.deadline).toBe(deadline)
    expect(w.jailVisited).not.toBe(w.city!.outing)
    enter(2)
    expect(view(2).jail?.deadline).toBe(deadline)
  })
  it.each(['abort', 'deadline'])(
    'clears every reservation on %s without sending unrelated drivers to jail',
    (kind) => {
      const { w, s, t, use, run, radio, enter, view } = scenario()
      const room = enter(2)
      if (kind === 'deadline') enter(1)
      if (kind === 'abort') {
        radio(2)
        Object.assign(room.people[2], exitDoor)
        expect(action(room, 2, s)?.id).toBe('jailAbort')
        use('jailAbort', 2)
      } else {
        room.jail!.deadline = t.now + 25
        run(80)
      }
      expect(view(1).jail).toBeUndefined()
      expect(view(2).jail).toBeUndefined()
      expect(view(4).jail).toBeUndefined()
      expect(w.city?.guests?.[1]).toBeUndefined()
      expect(w.city?.guests?.[2]).toBeUndefined()
      expect(w.people[0].seat).toBe(0)
      expect(s.players.filter((a) => a.caught).map((a) => a.id)).toEqual([names[4]])
      expect(w.jailVisited).toEqual(w.city!.outing)
    },
  )
})
