import { describe, expect, it } from 'vitest'
import { names } from '../shared/data'
import { place, precinct } from '../shared/city'
import { action, angle, canWalk, dist, toward, type Point } from '../shared/sim'
import { bayDoor, cellDoor, exitDoor, hatch, intercom, jailTarget } from '../shared/jail'
import { overlapsRide, rideOption, setupFleet } from '../shared/fleet'
import { bookmark, readable } from '../server/bookmark'
import { stateFor } from '../server/festival'
import { keys } from '../src/bindings'
import { jailHints } from '../src/jail-hints'
import { lockupPin, pickupHint } from '../src/jail-road'
import { setup } from './city-helper'

function rescue(crew = 6, captives = [4], seed?: number, ride?: number) {
  const { game, s, t, w } = setup(3, crew)
  const door = place(precinct)
  if (ride !== undefined) {
    s.ride = ride
    setupFleet(w, ride)
  }
  Object.assign(w.van, { x: door.x - 2, z: door.road + 2.5, yaw: Math.PI / 2, speed: 0 })
  t.syncSeats()
  for (const i of captives) {
    t.outing.lose(i, 'Road pursuit')
    Object.assign(w.people[i], { seat: -1, arrestedAt: game.now - 9000 })
  }
  function advance(ms: number) {
    for (let j = 0; j < ms; j += 50) game.advance(game.now + Math.min(50, ms - j))
  }
  function send(i: number, use: string, go = 0, yaw = 0, sprint = false, brake = false) {
    game.input(names[i], {
      type: 'control',
      epoch: s.epoch,
      value: { seq: t.pads[i].seq + 1, go, steer: 0, yaw, pitch: 0, sprint, use, brake },
    })
  }
  function view(i: number) {
    return stateFor(s, names[i], t).world!
  }
  function knock(i: number, epoch = s.epoch) {
    game.input(names[i], { type: 'jailKnock', epoch })
  }
  function enter(i: number) {
    if (w.people[i].seat >= 0) t.leave(i)
    Object.assign(w.people[i], { x: door.x, z: door.road - 8.3, seat: -1, stamp: 0 })
    send(i, 'jailEnter')
    return view(i)
  }
  if (seed !== undefined) game.seed = seed
  const floor = ride === undefined ? enter(0) : (send(0, 'jailEnter'), view(0))
  const j = floor.jail!
  function at(i: number, pt: Point, use: string) {
    Object.assign(floor.people[i], { x: pt.x, z: pt.z })
    send(i, use)
  }
  function open() {
    at(0, intercom, 'jailRadio')
    at(0, j.key, 'jailKey')
    at(0, cellDoor, 'jailOpen')
    expect(j.opened).toBe(true)
  }
  return { game, s, t, w, j, advance, send, knock, view, enter, floor, at, open, door }
}

describe('Night shift', () => {
  it('changes guard starting positions as well as which of three racks holds the key', () => {
    const racks = new Set<number>(),
      shifts = new Set<number>()
    for (let n = 0; n < 16; n++) {
      const { j } = rescue(1, [4], n * 173)
      racks.add(j.key.x)
      shifts.add(j.guards[0].next!)
    }
    expect(racks.size).toBeGreaterThanOrEqual(3)
    expect(shifts.size).toBeGreaterThan(1)
  })

  it.each(['courier', 'dispatch'])(
    'guides one player and five captives through the %s route with real inputs',
    (route) => {
      const { s, floor, j, send, advance, w, game } = rescue(1, [1, 2, 3, 4, 5])
      if (route === 'courier') send(0, 'crouch')
      const used: string[] = []
      for (let frame = 0; frame < 750 && floor.jail; frame++) {
        const p = floor.people[0],
          a = action(floor, 0, s)
        if (a && a.id !== 'jailAbort') {
          used.push(a.id)
          // An assisted approach should show the face of each panel.
          if (a.id === 'jailCap' || a.id === 'jailRadio') expect(p.z).toBeLessThan(-135.5)
          if (a.id === 'jailOpen') {
            expect(p.z).toBeGreaterThan(-143.5)
            // A single captive must be in shot even on a narrow phone.
            const facing = toward(p,cellDoor)
            expect(Math.abs(angle(toward(p,floor.people[1])-facing))).toBeLessThan(.28)
          }
          if (a.id === 'jailExit') expect(p.z).toBeLessThan(-135.1)
          send(0, a.id)
        } else {
          const wait = j.opened && dist(p, exitDoor) < 1.35
          send(0, '', wait ? 0 : 1, toward(p, jailTarget(floor, 0)))
        }
        advance(50)
      }
      expect(used).toEqual([
        route === 'courier' ? 'jailCap' : 'jailRadio',
        'jailKey',
        'jailCut',
        'jailOpen',
        'jailExit',
      ])
      expect(game.live.length).toBe(6)
      expect(w.people[0].seat).toBe(-1)
      expect(w.city!.guests?.[0]).toBeUndefined()
    },
  )

  it('allows entry, return on foot and normal reboarding for every ride without leaking the private room into a save', () => {
    for (let ride = 0; ride < 10; ride++) {
      const { j, at, game, w, s, send, advance } = rescue(6, [4], 12, ride)
      expect(j?.members, 'ride ' + ride).toEqual([0])
      expect(bookmark(game)).toBeUndefined()
      at(0, intercom, 'jailRadio')
      at(0, exitDoor, 'jailAbort')
      expect(w.people[0].seat).toBe(-1)
      advance(240)
      for (let n = 0; n < 90 && !rideOption(w, 0); n++) {
        send(0, '', 1, toward(w.people[0], w.van))
        advance(50)
      }
      const option = rideOption(w, 0)
      expect(option?.id, 'ride ' + ride).toBe('board0')
      send(0, option!.id)
      expect(w.people[0].seat).toBe(0)
      expect(s.players[4].caught).toBeTruthy()
      const save = bookmark(game)
      expect(readable(save)).toBe(true)
      expect(save?.state.world?.jail).toBeUndefined()
      expect(save?.state.world?.jailVisited).toBe(w.city!.outing)
    }
  })

  it('completes a coordinated run with simultaneous courier, bell, three escapees and a driver', () => {
    const { j, t, game, floor, enter, w, s, send, advance, knock, door } = rescue(6, [3, 4, 5])
    enter(1)
    t.leave(2)
    t.sit(2, 0)
    Object.assign(w.van, { x: door.x + 13, z: door.road - 5, speed: 0 })
    t.syncSeats()
    send(0, 'crouch')
    send(1, 'crouch')
    const used: string[] = []
    for (let frame = 0; frame < 750 && floor.jail; frame++) {
      const helper = floor.people[1]
      if (dist(helper, hatch) > 1.35) send(1, '', 1, toward(helper, jailTarget(floor, 1)))
      else if (!j.call && j.cap === 0 && floor.people[0].z < -137) send(1, 'jailBell')
      else send(1, '')
      if (j.opened && !j.ducked) knock(3)
      const p = floor.people[0],
        a = action(floor, 0, s)
      if (a && ['jailCap', 'jailKey', 'jailCut', 'jailOpen', 'jailBay'].includes(a.id)) {
        used.push(a.id)
        send(0, a.id)
      } else send(0, '', j.opened && dist(p, bayDoor) < 1.3 ? 0 : 1, toward(p, jailTarget(floor, 0)))
      advance(50)
    }
    expect(used).toEqual(['jailCap', 'jailKey', 'jailCut', 'jailOpen', 'jailBay'])
    expect(j.bluff).toBe(true)
    expect(j.ducked).toEqual([3])
    expect(game.live).toHaveLength(6)
    expect(w.people[2].seat).toBe(0)
    expect(w.people[0].x).toBeGreaterThan(door.x + 9)
    expect(s.logs[0]).toMatch(/pickup/)
    expect(s.logs[0]).not.toMatch(/\+\d+ Sus/)
  })

  it.each(['courier', 'dispatch'])(
    'offers a walkable %s route on all 12 shifts without lucky guard timing',
    (route) => {
      const failures: unknown[] = []
      const tried = new Set<string>()
      for (let n = 0; n < 16; n++) {
        const { floor, j, game, s, t, send } = rescue(1, [1, 2, 3, 4, 5], n * 173)
        const id = [j.key.x, j.guards[0].next].join('/')
        if (tried.has(id)) continue
        tried.add(id)
        if (route === 'courier') send(0, 'crouch')
        const stages: string[] = []
        for (let frame = 0; frame < 680 && floor.jail; frame++) {
          const p = floor.people[0],
            a = action(floor, 0, s)
          if (a && a.id !== 'jailAbort') {
            stages.push(a.id)
            send(0, a.id)
          } else send(0, '', j.opened && dist(p, exitDoor) < 1.3 ? 0 : 1, toward(p, jailTarget(floor, 0)))
          // Isolate the floor to keep this matrix independent of world events.
          game.now += 50
          t.jail.tick(0.05)
        }
        if (game.live.length !== 6) failures.push({ id, stages, exposure: j.exposure, last: s.logs[0] })
      }
      expect(tried.size).toBe(12)
      expect(failures).toEqual([])
    },
  )

  it('offers a different path when a lone guest crouches at the entrance', () => {
    const { s, floor, j, send, at } = rescue(1)
    expect(jailTarget(floor, 0).x).toBeLessThan(floor.people[0].x)
    send(0, 'crouch')
    expect(jailTarget(floor, 0).x).toBeGreaterThan(floor.people[0].x)
    send(0, 'jailCap')
    at(0, j.key, 'jailKey')
    expect(j.carrier).toBe(-1)
    at(0, hatch, '')
    expect(action(floor, 0, s)?.id).toBe('jailCap')
    send(0, 'jailCap')
    at(0, j.key, 'jailKey')
    expect(j.carrier).toBe(0)
    expect(j.radioUntil).toBe(0)
  })

  it('lets only an accomplice ring for doughnuts and rewards a timed handoff once', () => {
    const { j, floor, game, send, at, enter, advance, s, view } = rescue()
    enter(1)
    at(0, hatch, 'jailCap')
    send(0, 'jailBell')
    send(2, 'jailBell')
    expect(j.radioUntil).toBe(0)
    expect(view(2).jail).toBeUndefined()
    at(1, hatch, '')
    expect(action(floor, 1, s)?.id).toBe('jailBell')
    send(1, 'jailBell')
    const until = j.radioUntil
    expect(until).toBe(game.now + 7000)
    send(1, 'jailBell')
    expect(j.radioUntil).toBe(until)
    advance(2900)
    expect(j.guards.every((g) => g.z > -140.6)).toBe(true)
    at(0, j.key, 'jailKey')
    expect(j.carrier).toBe(0)
    expect(j.radioUntil).toBe(until + 3000)
    send(0, 'jailKey')
    expect(j.radioUntil).toBe(until + 3000)
  })

  it('keeps contact instant in a disguise and does not accuse the other entrant', () => {
    const { j, at, s, enter, send, advance, view, w } = rescue()
    enter(1)
    at(0, hatch, 'jailCap')
    const guard = j.guards[0]
    const beam = { x: guard.x + 2 * Math.sin(guard.yaw), z: guard.z - 2 * Math.cos(guard.yaw) }
    at(0, beam, '')
    at(1, beam, '')
    advance(50)
    expect(j.exposure[1]).toBeGreaterThan(0)
    expect(j.exposure[0]).toBeLessThan(j.exposure[1] / 2)
    at(0, guard, '')
    send(0, 'crouch')
    advance(50)
    expect(view(1).jail).toBeUndefined()
    expect(s.players[0].caught).toBe('Jailbreak')
    expect(s.players[1].caught).toBe('')
    expect(w.people[0].ring).toBeUndefined()
  })

  it('does not let a key or the escort lead pass through a metal locker', () => {
    const { j, game, enter, at, send, advance } = rescue()
    enter(1)
    at(0, intercom, 'jailRadio')
    at(0, j.key, 'jailKey')
    at(0, { x: 12, z: -139.9 }, '')
    at(1, { x: 12, z: -138.1 }, '')
    game.drop(names[0])
    advance(50)
    expect(j.dropped).toBe(true)
    send(1, 'jailKey')
    expect(j.carrier).toBe(-1)
  })

  it.each([
    [12, -140.22],
    [16, -144],
    [21, -140.23],
    [19.42, -145.7],
  ])('guides a replacement from the entry to a dropped key at (%f, %f) and on to the cell', (x, z) => {
    const { j, floor, s, game, enter, at, send, advance } = rescue()
    enter(1)
    // Isolate the aisle geometry from the guards' clock.
    j.guards = []
    at(0, intercom, 'jailRadio')
    at(0, j.key, 'jailKey')
    at(0, { x, z }, '')
    game.drop(names[0])
    advance(50)
    let gap = 0
    for (let n = 0; n < 260 && floor.jail && !j.opened; n++) {
      const p = floor.people[1]
      const aim = jailTarget(floor, 1)
      const use = action(floor, 1, s)?.id
      if (use === 'jailKey' || use === 'jailOpen') send(1, use)
      else send(1, '', 1, toward(p, aim))
      const old = { ...p }
      advance(50)
      gap = !use && dist(p, old) < 0.01 ? gap + 1 : 0
      expect(gap, 'stuck ' + p.x + ' ' + p.z + ' aiming at ' + aim.x + ' ' + aim.z).toBeLessThan(15)
    }
    expect(j.carrier).toBe(1)
    expect(j.opened).toBe(true)
  })

  it('offers a genuine way back out before choosing a route, without aborting at spawn', () => {
    const { floor, s, view, send, at, w } = rescue(1)
    expect(action(floor, 0, s)?.id).not.toBe('jailAbort')
    at(0, { x: 16, z: -134.61 }, '')
    expect(action(floor, 0, s)?.id).toBe('jailAbort')
    send(0, 'jailAbort')
    expect(view(0).jail).toBeUndefined()
    expect(w.people[0].seat).toBe(-1)
    expect(w.city!.guests?.[0]).toBeUndefined()
  })

  it('makes a deliberate solo retreat reachable by walking to the threshold', () => {
    const {floor, s, send, advance} = rescue(1)
    for(let n=0;n<75;n++) {
      const p=floor.people[0]
      send(0,'',1,toward(p,exitDoor))
      advance(50)
    }
    expect(action(floor,0,s)?.id).toBe('jailAbort')
    expect(floor.people[0].z).toBeLessThan(-135.1)
  })

  it('keeps riders outside while their van is sliding sideways', () => {
    const { w, s, send, view, door } = rescue()
    Object.assign(w.van, { x: door.x, z: door.road, speed: 0, slide: 6 })
    expect(action(w, 1, s)?.id).not.toBe('jailEnter')
    send(1, 'jailEnter')
    expect(view(1).jail).toBeUndefined()
    expect(w.people[1].seat).toBe(1)
  })

  it('lets every arrival read the instructions on the marked visitor strip without being spotted', () => {
    const { floor,j,enter,t,game } = rescue(6,[4],93)
    for (const k of [1,2,3,5]) enter(k)
    let peak = 0
    for(let f=0;f<300 && floor.jail;f++){
      game.now += 50
      t.jail.tick(.05)
      peak = Math.max(peak,...j.exposure)
    }
    expect(peak).toBe(0)
    expect(j.members).toHaveLength(5)
  })

  it('returns the single disguise to the hatch when its wearer leaves or disconnects', () => {
    const { j, at, s, enter, send, advance, floor, game } = rescue()
    enter(1)
    enter(2)
    at(0, hatch, 'jailCap')
    expect(j.cap).toBe(0)
    at(1, hatch, 'jailCap')
    expect(j.cap).toBe(0)
    at(0, exitDoor, 'jailReturn')
    expect(action(floor, 1, s)?.id).toBe('jailCap')
    send(1, 'jailCap')
    expect(j.cap).toBe(1)
    game.drop(names[1])
    advance(50)
    at(2, hatch, 'jailCap')
    expect(j.cap).toBe(2)
  })

  it('blocks private actions during an emergency, including delayed client packets', () => {
    const { j, at, t, advance, view, game } = rescue()
    at(0, intercom, 'jailRadio')
    const left = j.radioUntil - game.now,
      remaining = j.deadline - game.now
    t.startSquad()
    expect(view(0).raid).toBeDefined()
    at(0, j.key, 'jailKey')
    expect(j.carrier).toBe(-1)
    advance(400)
    game.advance(game.now + 1800)
    expect(j.deadline - game.now).toBe(remaining)
    expect(j.radioUntil - game.now).toBe(left)
    t.raid.finish()
    advance(t.w.limit - game.now)
    expect(view(0).raid).toBeUndefined()
    expect(view(0).jail).toBe(j)
    expect(j.deadline - game.now).toBe(remaining)
    expect(j.radioUntil - game.now).toBe(left)
    at(0, j.key, 'jailKey')
    expect(j.carrier).toBe(0)
  })

  it('shows the actual binding for each role and never puts a keyboard shortcut on touch', () => {
    const { floor, j, game, s, at, knock } = rescue()
    const hints = (player = 0, touch = false) =>
      jailHints({ ...s, world: floor }, 0, game.now, 0, player, player !== 0, touch)
    try {
      keys.rebind('KeyE', 'KeyL')
      keys.rebind('KeyC', 'KeyX')
      keys.rebind('KeyW', 'KeyI')
      keys.rebind('KeyQ', 'KeyU')
      expect(hints().goal).toContain('X · Crouch')
      expect(hints().hint).toContain('Hold U + I')
      expect(hints().hint).toContain(hints().marker.slice(2))
      expect(hints(0, true).hint).toContain('Hold Aim + move')
      expect(hints(0, true).goal).not.toContain('X ·')
      expect(hints(4).hint).toContain('Press L · Rattle pipes')
      expect(hints(4, true).hint).toContain('Tap Rattle pipes')
      knock(4)
      expect(hints().goal).toContain('Pipes 7s')
      at(0, j.key, '')
      expect(hints().hint).toContain('Press L · Take cell key')
      expect(hints(0, true).hint).toContain('Tap Take cell key')
      at(0, j.key, 'jailKey')
      at(0, cellDoor, 'jailOpen')
      expect(hints(4).hint).toContain('Press L · Duck together')
      expect(hints(4, true).hint).toContain('Tap Duck together')
    } finally {
      keys.reset()
    }
  })

  it('keeps the lockup on the road chart at both scales and gives only the driver pickup instructions', () => {
    const { w, t, s, door, at } = rescue()
    t.leave(1)
    t.sit(1, 0)
    t.syncSeats()
    expect(pickupHint(s, 1)?.goal).toContain('teal bay')
    expect(pickupHint(s, 2)).toBeUndefined()
    Object.assign(w.van, { x: door.x + 13, z: door.road - 4.8, speed: 0 })
    t.syncSeats()
    const street = lockupPin(s, 1)
    expect(street.text).toBe('JAIL 1')
    expect(street.edge).toBe(1)
    expect(pickupHint(s, 1)?.task).toBe('Pickup ready')
    t.leave(2)
    for (const x of [-400, 700])
      for (const z of [-500, 800]) {
        Object.assign(w.people[2], { x, z })
        const corner = lockupPin(s, 2)
        expect(corner.edge).toBeGreaterThan(1)
        expect(Math.abs(corner.x - 150)).toBeLessThanOrEqual(101.001)
        expect(Math.abs(corner.y - 100)).toBeLessThanOrEqual(62.001)
      }
    at(0, exitDoor, 'jailAbort')
    expect(lockupPin(s, 1).text).toBe('JAIL ×')
    expect(pickupHint(s, 1)).toBeUndefined()
  })

  it('preserves the earned bluff when a helper recovers the key without promising a second bonus', () => {
    const { game, j, floor, enter, at, send, advance } = rescue()
    enter(1)
    at(0, hatch, 'jailCap')
    at(1, hatch, 'jailBell')
    at(0, j.key, 'jailKey')
    expect(floor.message).toContain('+3s')
    const until = j.radioUntil
    game.drop(names[0])
    advance(50)
    at(1, j.key, '')
    send(1, 'jailKey')
    expect(j.carrier).toBe(1)
    expect(j.bluff).toBe(true)
    expect(j.radioUntil).toBe(until)
    expect(floor.message).not.toContain('+3s')
  })

  it('lets each captive cue a low escort once without taking control or extending another call', () => {
    const { s, j, game, floor, advance, at, knock, send } = rescue(6, [4, 5])
    knock(4)
    expect(j.knocked).toBe(true)
    at(0, j.key, 'jailKey')
    at(0, cellDoor, 'jailOpen')
    knock(4, s.epoch - 1)
    knock(2)
    send(5, 'jailExit')
    expect(j.duckUntil).toBeUndefined()
    knock(4)
    advance(100)
    const until = j.duckUntil
    expect(until ?? 0).toBeGreaterThan(game.now)
    expect(floor.people[4].stance).toBe('crouch')
    expect(floor.people[5].stance).toBe('crouch')
    expect(floor.people[0].stance).toBeUndefined()
    knock(5)
    expect(j.duckUntil).toBe(until)
    advance(3800)
    expect(floor.people[4].stance).toBeUndefined()
    knock(4)
    expect(j.duckUntil).toBeFalsy()
    knock(5)
    expect(j.duckUntil).toBeGreaterThan(game.now)
    expect(s.players[4].caught).toBeTruthy()
  })

  it('mirrors the leader’s crouch until they stand, without spending an inmate’s own call', () => {
    const { floor, send, knock, advance, open, j } = rescue()
    open()
    send(0, 'crouch')
    advance(50)
    expect(floor.people[4].stance).toBe('crouch')
    send(0, 'crouch')
    advance(50)
    expect(floor.people[4].stance).toBeUndefined()
    knock(4)
    advance(50)
    expect(j.ducked).toEqual([4])
    expect(floor.people[4].stance).toBe('crouch')
  })

  it('lets a stopped outside driver open the east exit and keeps the driver in their seat', () => {
    const { j, t, w, door, s, floor, advance, open, at, send, view } = rescue()
    t.leave(1)
    t.sit(1, 0)
    Object.assign(w.van, { x: door.x + 13, z: door.road - 4.8, speed: 0 })
    t.syncSeats()
    advance(100)
    expect(j.pickup).toBe(1)
    expect(view(1).jail).toBeUndefined()
    open()
    at(0, { x: 25, z: -139.95 }, 'jailBay')
    expect(s.players[4].caught).toBeTruthy()
    advance(2700)
    expect(action(floor, 0, s)?.id).toBe('jailBay')
    const before = s.sus
    send(0, 'jailBay')
    expect(s.sus - before).toBe(2)
    expect(s.players[4].caught).toBe('')
    expect(view(0).jail).toBeUndefined()
    expect(w.people[1].seat).toBe(0)
    for (const i of [0, 4]) {
      expect(w.people[i].seat).toBe(-1)
      expect(w.people[i].x).toBeGreaterThan(door.x + 9)
      expect(canWalk(w.people[i], w.van, w)).toBe(true)
      expect(dist(w.people[i], w.van)).toBeLessThan(5)
    }
  })

  it('lets each of the ten rides drive into the pickup bay and brake there using road controls', () => {
    for (let ride = 0; ride < 10; ride++) {
      const { j, t, w, door, advance, send } = rescue(6, [4], 12, ride)
      t.leave(1)
      t.sit(1, 0)
      Object.assign(w.van, { x: door.x - 6, z: door.road - 4.4, speed: 0, yaw: Math.PI / 2 })
      t.syncSeats()
      for (let n = 0; n < 170 && !j.pickup; n++) {
        const stopping = w.van.x > door.x + 11
        send(1, '', stopping ? 0 : 0.42, 0, false, stopping)
        advance(50)
      }
      expect(j.pickup, 'ride ' + ride + ' at ' + JSON.stringify(w.van)).toBe(1)
      expect(w.people[1].seat).toBe(0)
    }
  })

  it('finds clear pavement for all five people even when a bus stops nose-in against the kerb', () => {
    const { j, t, w, door, advance, open, at, send, enter, s } = rescue(6, [3, 4, 5], 12, 4)
    enter(2)
    t.leave(1)
    t.sit(1, 0)
    Object.assign(w.van, { x: door.x + 13, z: door.road - 5.2, speed: 0, yaw: 0 })
    t.syncSeats()
    advance(100)
    expect(j.pickup).toBe(1)
    open()
    at(0, { x: 25, z: -139.95 }, '')
    advance(3150)
    expect(j.pickup).toBe(1)
    expect(w.van.yaw).toBeCloseTo(0, 1)
    send(0, 'jailBay')
    expect(s.players[3].caught).toBe('')
    const free = [0, 2, 3, 4, 5].map((n) => w.people[n])
    for (const p of free) {
      expect(overlapsRide(w, w.van, p)).toBe(false)
      expect(canWalk(p, w.van, w)).toBe(true)
      expect(free.every((other) => other === p || dist(other, p) > 0.6)).toBe(true)
    }
  })

  it('falls back to the front exit if the driver moves, even between receiving and using a prompt', () => {
    const { j, t, w, door, floor, s, advance, open, at, send, view } = rescue()
    t.leave(1)
    t.sit(1, 0)
    Object.assign(w.van, { x: door.x + 13, z: door.road - 4.8, speed: 3 })
    t.syncSeats()
    advance(50)
    expect(j.pickup).toBeUndefined()
    w.van.speed = 0
    advance(50)
    open()
    at(0, { x: 25, z: -139.95 }, '')
    advance(2600)
    expect(action(floor, 0, s)?.id).toBe('jailBay')
    w.van.speed = 5
    send(0, 'jailBay')
    expect(view(0).jail).toBe(j)
    expect(s.players[4].caught).toBeTruthy()
    advance(50)
    expect(j.pickup).toBeUndefined()
    expect(jailTarget(floor, 0).z).toBeGreaterThan(-137)
    at(0, { x: 24, z: -135.6 }, '')
    advance(550)
    at(0, exitDoor, '')
    advance(2600)
    send(0, 'jailExit')
    expect(s.players[4].caught).toBe('')
    expect(w.people[4].x).toBeLessThan(door.x + 4)
    expect(w.people[1].seat).toBe(0)
  })

  it('earns quieter release with a real two-person deception, independently of driver support', () => {
    const { j, s, enter, at, advance, send } = rescue()
    enter(1)
    at(0, hatch, 'jailCap')
    at(1, hatch, 'jailBell')
    at(0, j.key, 'jailKey')
    at(0, cellDoor, 'jailOpen')
    at(0, { x: 24, z: -135.6 }, '')
    advance(1600)
    at(0, exitDoor, '')
    advance(2900)
    const before = s.sus
    send(0, 'jailExit')
    expect(s.players[4].caught).toBe('')
    expect(s.sus - before).toBe(2)
  })
})
