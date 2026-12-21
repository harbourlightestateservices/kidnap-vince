import { expect, it } from 'vitest'
import { Game } from '../server/game'
import { names } from '../shared/data'
import { action, stopX, type Input } from '../shared/sim'

function home(seed = 12) {
  const game = new Game(seed)
  for (const id of names) {
    game.join(id, id)
    game.input(id, { type: 'ready' })
  }
  game.input(names[0], { type: 'option', value: 'quick' })
  game.input(names[0], { type: 'start' })
  const street = game.street!,
    w = street.w,
    s = game.s
  game.now = 1500
  s.sus = 0
  w.stop = 9
  w.trip = 2
  const x = stopX(w.trip)
  Object.assign(w.van, { x: x - 2, z: -31.4, yaw: Math.PI / 2 })
  street.outing.arrive()
  let seq = 0
  const control = (u: Partial<Input>, i = 0) =>
    street.control(s.players[i], {
      type: 'control',
      value: { seq: ++seq, yaw: Math.PI, pitch: -0.28, go: 0, steer: 0, ...u },
    })
  const advance = (ms = 50) => {
    for (let j = 0; j < ms; j += 50) game.advance(game.now + 50)
  }
  for (const p of w.people) Object.assign(p, { x, z: -22.9, seat: -1, yaw: Math.PI, stamp: 0 })
  advance()
  return { game, street, s, w, p: w.people[0], me: s.players[0], x, control, advance }
}

it('assigns distinct private chore sets and shuffled obstacle positions each run', () => {
  const { w } = home()
  expect(w.people.every((p) => p.inside)).toBe(true)
  const rooms = w.bedrooms!
  expect(rooms).toHaveLength(6)
  expect(
    new Set(
      rooms.map((r) =>
        r.tasks
          .map((t) => t.kind)
          .sort()
          .join(),
      ),
    ),
  ).toHaveLength(6)
  expect(new Set(rooms.map((r) => JSON.stringify(r.hazards)))).toHaveLength(6)
  const other = home(22).w.bedrooms!
  expect(other[0].tasks).not.toEqual(rooms[0].tasks)
  expect(other[0].hazards).not.toEqual(rooms[0].hazards)
})

it('will not accept sleep early or a remote task', () => {
  const { w, s, p, x, control, advance, me } = home()
  w.bedrooms![0].tasks[0].kind = 'lamp'
  Object.assign(p, { x, z: -12 })
  expect(action(w, 0, s)).toBeUndefined()
  control({ use: 'sleep' })
  control({ use: 'quiet', hold: true })
  advance()
  expect(me.passed).toBe(false)
  expect(w.bedrooms![0].done).toBe(0)
  expect(w.bedrooms![0].charge).toBe(0)
})

it.each(['wife', 'baby'] as const)('an awake %s causes an immediate, personal SWAT arrest', (sleeper) => {
  const { w, me, s, game, control, advance } = home()
  const r = w.bedrooms![0]
  r[sleeper] = 99.99
  control({ go: 1 })
  advance()
  expect(r[sleeper]).toBe(100)
  expect(me.caught).toBe('Bedroom')
  expect(me.passed).toBe(false)
  expect(w.people[0].arrestedAt).toBeGreaterThanOrEqual(game.now - 50)
  expect(game.live).toHaveLength(5)
  expect(s.players[1].caught).toBeFalsy()
  expect(w.bedrooms![1].baby).toBe(0)
  expect(w.bedrooms![1].wife).toBe(0)
  expect(w.step).toBe('house')
})

it('visibility raises both wake rates, tiptoeing helps, and stopping lets both settle', () => {
  function move(visibility: number, brake: boolean) {
    const { control, advance, w, p } = home()
    p.visibility = visibility
    control({ go: 1, brake })
    advance(250)
    const { wife, baby } = w.bedrooms![0]
    control({})
    advance(1200)
    expect(w.bedrooms![0].wife).toBeLessThan(wife)
    expect(w.bedrooms![0].baby).toBeLessThan(baby)
    return { wife, baby }
  }
  const quiet = move(0, true),
    loud = move(0, false),
    visible = move(10, false)
  for (const k of ['wife', 'baby'] as const) {
    expect(quiet[k]).toBeLessThan(loud[k])
    expect(visible[k]).toBeGreaterThan(loud[k])
  }
})

it('loose boards produce a local noise spike even while tiptoeing', () => {
  const { w, p, control, advance } = home()
  const r = w.bedrooms![0]
  const board = r.hazards.find((h) => h.kind === 'board')!
  Object.assign(p, { x: board.x, z: board.z })
  control({ go: 1, brake: true })
  advance()
  expect(r.wife).toBeGreaterThan(20)
  expect(r.baby).toBeGreaterThan(5)
  expect(w.bedrooms![1].wife).toBe(0)
})

it('freezes and restores progress, position, remaining time and both sleepers across a search', () => {
  const { game, street, p, w, advance } = home()
  const r = w.bedrooms![0]
  Object.assign(r, { done: 1, baby: 18, wife: 42 })
  const snapshot = structuredClone(r)
  const remaining = w.limit - game.now
  p.hiddenUntil = game.now + 30000
  street.startSquad()
  expect(w.step).toBe('squad')
  for (let j = 0; j < 500 && w.step === 'squad'; j++) advance()
  expect(w.step).toBe('house')
  expect(p.inside).toBe(true)
  expect(p.z).toBeCloseTo(-22.9)
  expect(w.bedrooms![0]).toEqual(snapshot)
  expect(w.limit - game.now).toBeCloseTo(remaining, -2)
})
import { play } from './route'
import { chores } from '../shared/bedrooms'

it.each([3, 11, 24, 41])('can sneak through layout %i with real movement and contextual actions', (seed) => {
  const { w, s, me, control, advance } = home(seed)
  const r = w.bedrooms![0]
  const solved: string[] = []
  for (let j = 1; j < 1600 && !me.passed && !me.caught; j++) {
    const before = r.done
    control(play(s, 0, j))
    advance()
    if (before !== r.done) solved.push(chores[r.tasks[before].kind].mode)
  }
  expect(solved.sort()).toEqual(['hold', 'release', 'tap'])
  expect(me.passed).toBe(true)
  expect(w.bedrooms![1].done).toBe(0)
})

it('renders only the current room and hides its obstacles during a search', async () => {
  const { BedroomScene } = await import('../src/bedroom-scene')
  const { w, street } = home()
  const scene = new BedroomScene()
  scene.update(w, 0, 1000)
  expect(scene.root.visible).toBe(true)
  expect(scene.root.getObjectByName('wife')).toBeTruthy()
  expect(scene.root.getObjectByName('baby')).toBeTruthy()
  const target = scene.root.getObjectByName('task')!
  const location = target.position.clone()
  scene.update(w, 1, 1200)
  expect(target.position.distanceTo(location)).toBeGreaterThan(0)
  street.startSquad()
  scene.update(w, 1, 1400)
  expect(scene.root.visible).toBe(false)
})

it('a search interrupting a release does not count as a missed input', () => {
  const { w, street, game, p, control, advance } = home()
  const r = w.bedrooms![0]
  r.tasks[0].kind = 'music'
  const first = r.tasks[0]
  Object.assign(p, { x: first.x, z: first.z - 1 })
  control({ use: 'quiet', hold: true })
  advance(200)
  const charge = r.charge
  expect(charge).toBeGreaterThan(0)
  p.hiddenUntil = game.now + 30000
  street.startSquad()
  for (let j = 0; j < 500 && w.step === 'squad'; j++) advance()
  advance(150)
  expect(r.baby).toBe(0)
  expect(r.charge).toBeCloseTo(charge)
  control({ use: 'quiet', hold: true })
  advance(100)
  expect(r.charge).toBeGreaterThan(charge)
  control({ hold: false })
  advance()
  expect(r.done).toBe(0)
  expect(r.baby).toBeGreaterThan(15)
})

it('staying in motion cannot charge a task within reach', () => {
  const { w, p, control, advance } = home()
  const r = w.bedrooms![0]
  r.tasks[0].kind = 'bear'
  const first = r.tasks[0]
  Object.assign(p, { x: first.x, z: first.z - 1 })
  control({ use: 'quiet', hold: true, go: 1, brake: true })
  advance(300)
  expect(r.charge).toBe(0)
  expect(r.done).toBe(0)
})
