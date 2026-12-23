import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { action, dist, type Input } from '../shared/sim'
import { bedroomTarget, chores } from '../shared/bedrooms'
import { play } from './route'
import { homes, frontZ } from '../shared/homes'

function atHome(seed = 37, humans = 6) {
  const game = new Game(seed)
  game.s.night = 3
  for (const id of names.slice(0, humans)) {
    game.join(id, id)
    game.input(id, { type: 'ready' })
  }
  game.input(names[0], { type: 'option', value: 'quick' })
  game.input(names[0], { type: 'start' })
  const street = game.street!,
    { w, s } = street
  game.now = 1500
  s.paintWon = true // This fixture starts at the front door, after Last Call.
  s.sus = 0
  w.stop = w.trip = 9
  delete w.hunt
  w.city!.done = [0, 2, 4]
  w.city!.pin = 9
  street.enterVenue()
  let seq = 0
  const send = (i: number, input: Partial<Input>) =>
    street.control(s.players[i], {
      type: 'control',
      value: { yaw: w.people[i].yaw, pitch: -0.28, go: 0, steer: 0, ...input, seq: ++seq },
    })
  const advance = () => game.advance(game.now + 50)
  return { game, street, w, s, rooms: w.bedrooms!, send, advance }
}

it('drops each player at their own front walk with different chores, all three controls and a moving obstacle', () => {
  const { w, rooms } = atHome()
  expect(w.people.every((p) => p.inside && p.seat < 0 && p.z > 300)).toBe(true)
  expect(new Set(rooms.map((r) => r.tasks[0].x))).toHaveLength(6)
  expect(new Set(rooms.map((r) => r.tasks.map((t) => t.kind).join()))).toHaveLength(6)
  for (const [i, r] of rooms.entries()) {
    expect(new Set(r.tasks.map((t) => chores[t.kind].mode))).toEqual(new Set(['tap', 'hold', 'release']))
    expect(dist(w.people[i], r.tasks[0])).toBeGreaterThan(4)
    expect(r.hazards.some((h) => h.kind === 'train')).toBe(true)
  }
})

it('blocks a locked door even with repeated forward movement and rejects a remote command', () => {
  const { advance, send, w, rooms } = atHome()
  const p = w.people[0],
    r = rooms[0]
  send(0, { use: 'sleep' })
  send(0, { use: 'quiet', hold: true })
  for (let j = 0; j < 95; j++) {
    send(0, { go: 1, yaw: Math.PI, brake: true })
    advance()
  }
  expect(p.z).toBeLessThanOrEqual(r.tasks[0].z + 0.1)
  expect(r.done).toBe(0)
  expect(p.speed).toBeLessThan(0.1)
})

it.each([17, 39, 46, 89])('all six homes are completable with ordinary player inputs on seed %i', (seed) => {
  const { w, rooms, s, send, advance } = atHome(seed)
  const slept = new Set<number>()
  for (let step = 1; step < 1600 && w.step === 'house'; step++) {
    for (const [i, person] of s.players.entries()) {
      if (person.passed || person.caught) continue
      const u = play(s, i, step)
      if (u.use === 'sleep') slept.add(i)
      send(i, u)
    }
    advance()
  }
  expect(
    s.players.map(
      (a, i) =>
        a.passed || {
          caught: a.caught,
          task: rooms[i].done,
          pos: [w.people[i].x, w.people[i].z],
          goal: bedroomTarget(w, i),
        },
    ),
  ).toEqual(names.map(() => true))
  expect(slept).toHaveLength(6)
})

it.each([0, 1, 2])('bots get through offset doorways on skill %i without waking either sleeper', (skill) => {
  const { w, s, advance } = atHome(47 + skill, 1)
  s.skill = skill
  for (let i = 0; i < 1200 && w.step === 'house' && s.players.slice(1).some((a) => !a.passed); i++) advance()
  expect(s.players.slice(1).every((a) => a.passed)).toBe(true)
  expect(s.players[0].passed).toBe(false)
})

it('does not accept the bedside action until the last chore, even from the room itself', () => {
  const { w, rooms, s } = atHome()
  const p = w.people[0]
  Object.assign(p, { x: rooms[0].tasks[4].x, z: rooms[0].tasks[4].z })
  expect(action(w, 0, s)).toBeUndefined()
})

it.each(['wife', 'baby'] as const)('waking just the %s ends only that player’s run', (sleeper) => {
  const { w, rooms, s, advance, send } = atHome()
  rooms[0][sleeper] = 99.99
  send(0, { go: 1 })
  advance()
  expect(rooms[0][sleeper]).toBe(100)
  expect(s.players[0]).toMatchObject({ caught: 'Bedroom', passed: false })
  expect(s.players[1].caught).toBeFalsy()
  expect(rooms[1]).toMatchObject({ wife: 0, baby: 0 })
  expect(w.step).toBe('house')
})

it('a quiet entry has to clear a physical doorway, then a real room, before reaching a bed', () => {
  const { w, rooms, send, advance, s } = atHome()
  const p = w.people[0],
    r = rooms[0]
  const z: number[] = []
  for (let j = 1; j < 1200 && !r.home?.tuck; j++) {
    const before = r.done
    send(0, play(s, 0, j))
    advance()
    if (r.done !== before) z.push(p.z)
  }
  expect(z).toHaveLength(5)
  expect(z[1]).toBeGreaterThan(z[0] + 2)
  expect(z[4]).toBeGreaterThan(z[3] + 2)
  expect(r.home).toMatchObject({ frontOpen: 1, bedroomOpen: 1 })
  expect(r.home!.tuck).toBeGreaterThan(0)
  expect(s.players[0].passed).toBe(false)
  const end = [p.x, p.z]
  for (let j = 0; j < 42; j++) {
    send(0, { go: 1, steer: 1, use: 'sleep' })
    advance()
  }
  expect([p.x, p.z]).toEqual(end)
  expect(s.players[0].passed).toBe(true)
})

it('the toy train crosses the lounge, only rattles on movement, and can be waited out', () => {
  const { w, rooms, s, advance, send } = atHome()
  const r = rooms[0],
    train = r.hazards[0],
    p = w.people[0]
  Object.assign(r, { done: 2 })
  r.home!.frontOpen = 1
  r.home!.listenAt = 4
  Object.assign(p, { x: train.x, z: train.z })
  const start = train.x
  advance()
  expect(train.x).not.toEqual(start)
  expect(s.players[0].noise).toBe(0)
  // Step off it, let the train pass and try crossing again.
  for (let j = 0; j < 50; j++) advance()
  Object.assign(p, { x: train.x, z: train.z - 0.24 })
  send(0, { go: 1, brake: true, yaw: Math.PI })
  advance()
  expect(r.baby).toBeGreaterThan(20)
  expect(r.warning).toContain('Train')
})

it('closed bedroom door blocks the next room and tap misses add risk', () => {
  const { w, rooms, send, advance, s } = atHome()
  const p = w.people[0],
    r = rooms[0],
    door = r.tasks[3]
  r.done = 3
  Object.assign(p, { x: door.x, z: door.z - 0.9 })
  for (let k = 0; k < 30; k++) {
    send(0, { go: 1, brake: true, yaw: Math.PI })
    advance()
  }
  expect(p.z).toBeLessThan(door.z + 0.1)
  expect(r.home!.bedroomOpen).toBe(0)
  const target = r.tasks[1]
  r.done = 1
  r.charge = 0
  Object.assign(p, { x: target.x, z: target.z - 1, speed: 0, yaw: Math.PI })
  send(0, { yaw: Math.PI, use: 'quiet' })
  expect(r.done).toBe(1)
  expect(s.players[0].noise).toBeGreaterThan(20)
})

it('a disconnected player can recover if they went behind an open door, a table or the cot', () => {
  const { w, s, rooms, advance } = atHome(303, 1)
  for (const i of [1, 2, 3, 4, 5]) {
    const room = rooms[i],
      p = w.people[i],
      step = i < 3 ? 1 : i === 3 ? 2 : 5
    const h = homes[i]
    room.done = step
    Object.assign(room.home!, { frontOpen: 1, bedroomOpen: step >= 4 ? 1 : 0 })
    if (step === 1) Object.assign(p, { x: h.x + h.front - h.side * 1.63, z: h.z + frontZ + 1.06 })
    if (step === 2) Object.assign(p, { x: h.x + h.side * 3.81, z: h.z - 19.99 })
    if (step === 5) Object.assign(p, { x: h.x - h.side * 4.73, z: h.z - 14.51 })
  }
  for (let i = 0; i < 1200 && s.players.slice(1).some((a) => !a.passed); i++) advance()
  expect(
    s.players.slice(1).map(
      (a, k) =>
        a.passed || {
          player: a.id,
          caught: a.caught,
          stage: rooms[k + 1].done,
          pos: [w.people[k + 1].x, w.people[k + 1].z],
          goal: bedroomTarget(w, k + 1),
        },
    ),
  ).toEqual([true, true, true, true, true])
})

it('builds only the local address and reuses it when switching who is watched', async () => {
  const { BedroomScene, homeCamera } = await import('../src/bedroom-scene')
  const { PerspectiveCamera } = await import('three')
  const scene = new BedroomScene()
  const { w, rooms } = atHome()
  scene.update(w, 0, 600)
  const first = scene.root.getObjectByName(homes[0].address)!
  expect(first.visible).toBe(true)
  const dog = first.getObjectByName('Biscuit')!
  const screen = first.getObjectByName('hall-screen')!
  expect(dog.visible).toBe(true)
  expect(Math.sign(screen.position.x - homes[0].arch)).toBe(rooms[0].home!.screen)
  const y = dog.children[1].position.y
  rooms[0].home!.pet!.ears = 1
  scene.update(w, 0, 700)
  expect(dog.children[1].position.y).toBeGreaterThan(y + 0.1)
  expect(scene.root.getObjectByName(homes[1].address)).toBeUndefined()
  scene.update(w, 1, 800)
  expect(first.visible).toBe(false)
  expect(scene.root.getObjectByName(homes[1].address)?.visible).toBe(true)
  Object.assign(rooms[0].home!, { frontOpen: 1, bedroomOpen: 1, tuck: 1 })
  rooms[0].done = 5
  scene.update(w, 0, 1500)
  expect(first.visible).toBe(true)
  expect(Math.abs(first.getObjectByName('front-door')!.rotation.y)).toBeGreaterThan(1.5)
  expect(scene.root.getObjectByName('task')!.visible).toBe(false)
  const cam = new PerspectiveCamera()
  homeCamera(cam, w, 0, false)
  expect(cam.position.z).toBeCloseTo(homes[0].z - 9.37)
  const fixed = cam.position.clone()
  homeCamera(cam, w, 1, false)
  expect(cam.position).toEqual(fixed)
})

it('a stirring sleeper requires an uninterrupted pause, even on a quiet route', () => {
  const { rooms, w, send, advance, s } = atHome(81)
  const r = rooms[0],
    p = w.people[0]
  for (let j = 1; j <= 900 && r.home!.hush < 0; j++) {
    send(0, play(s, 0, j))
    advance()
  }
  expect(r.warning).toBe('Freeze!')
  const remaining = r.home!.hush
  expect(remaining).toBeGreaterThan(1)
  for (let j = 0; j < 10; j++) {
    send(0, {})
    advance()
  }
  expect(r.home!.hush).toBeLessThan(remaining)
  send(0, { brake: true, go: -1, yaw: Math.PI })
  advance()
  expect(p.speed).toBeGreaterThan(0)
  expect(r.home!.hush).toBeCloseTo(remaining)
  expect(action(w, 0, s)).toBeUndefined()
  for (let j = 0; j < 28; j++) {
    send(0, {})
    advance()
  }
  expect(r.warning).toBe('All clear')
  expect(r.home!.hush).toBe(0)
})

it('keeps the screen, route cue and physical arch in agreement on either side', async () => {
  const { archZ, walkHome, archPassage } = await import('../shared/homes')
  const { rooms, w } = atHome(),
    h = homes[0],
    p = w.people[0],
    r = rooms[0]
  r.done = 2
  r.home!.frontOpen = 1
  for (const side of [-1, 1] as const) {
    r.home!.screen = side
    const gap = archPassage(h, r.home)
    expect(Math.sign(gap.x - h.arch)).toBe(-side)
    Object.assign(p, { x: h.x + h.arch, z: h.z + archZ - 0.8, yaw: Math.PI })
    expect(bedroomTarget(w, 0).x).toBeCloseTo(h.x + gap.x)
    p.x = h.x + h.arch + side * 1.08
    expect(Math.sign(bedroomTarget(w, 0).x - p.x)).toBe(-side)
    walkHome(p, h, r, 1, 0, false, 0.65)
    expect(p.z).toBeLessThan(h.z + archZ - 0.3)
    p.x = h.x + gap.x
    walkHome(p, h, r, 1, 0, false, 0.65)
    expect(p.z).toBeGreaterThan(h.z + archZ + 0.3)
  }
  delete r.home!.screen
  expect(archPassage(h, r.home)).toMatchObject({ x: h.arch, width: 3.4 })
})

it('uses the real dose for the visible quiet zone and honours a sober legacy room', async () => {
  const { quietZone, isQuiet } = await import('../shared/bedrooms')
  const { w, rooms, advance } = atHome()
  const r = rooms[1],
    p = w.people[1]
  advance()
  const normal = quietZone(r)
  p.buzz = { units: 12, spores: 0 }
  advance()
  expect(quietZone(r)).toBeLessThan(normal)
  r.charge = r.tasks[0].mark + normal - 0.004
  expect(isQuiet(r)).toBe(false)
  p.buzz = { units: 6, spores: 6 }
  advance()
  expect(quietZone(r)).toBeLessThan(normal)
  delete r.home
  expect(quietZone(r)).toBe(normal)
})

it('settles a pet once on a quiet visit but a noisy phone can wake it', () => {
  const { rooms, w, send, advance, game } = atHome()
  const r = rooms[0],
    p = w.people[0],
    pet = r.home!.pet!,
    h = homes[0]
  expect(pet).toBeDefined()
  r.done = 2
  Object.assign(r.home!, { frontOpen: 1, listenAt: 4 })
  Object.assign(p, { x: h.x + 3.5 * h.side, z: h.z - 20.73, noisyUntil: game.now + 750 })
  for (let k = 0; k < 14; k++) {
    send(0, {})
    advance()
  }
  expect(pet.called).toBe(true)
  expect(r.baby).toBeGreaterThan(40)
  delete p.noisyUntil
  for (let k = 0; k < 28; k++) {
    send(0, {})
    advance()
  }
  expect(pet.settled).toBe(true)
  expect(r.baby).toBeLessThan(36)
  r.baby = 60
  for (let k = 0; k < 28; k++) {
    send(0, {})
    advance()
  }
  expect(r.baby).toBeCloseTo(32)
})

it('restarts a freeze and wakes the selected sleeper faster when someone ignores it', () => {
  const { rooms, w, send, advance } = atHome()
  const r = rooms[0],
    p = w.people[0],
    h = homes[0]
  r.done = 4
  Object.assign(r.home!, { frontOpen: 1, bedroomOpen: 1, listenAt: 4 })
  Object.assign(p, { x: h.x + h.door, z: h.z - 17.2 })
  for (let k = 0; k < 14; k++) {
    send(0, { go: 1, brake: true, yaw: Math.PI })
    advance()
  }
  expect(r.warning).toBe('Freeze!')
  expect(r.baby).toBeGreaterThan(r.wife + 5)
})

it('records what was left undone when the front walk times out', () => {
  const { game, w, advance, s } = atHome()
  game.now = w.limit
  advance()
  expect(s.players[0].last).toContain('Out of time')
  expect(s.players[0].last).toMatch(/key|latch/)
})
