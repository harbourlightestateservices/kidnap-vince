import { describe, expect, it } from 'vitest'
import { practice } from '../shared/festival'
import workout, {
  bell,
  rowRest,
  setTime,
  throwCycle,
  type Exercise,
  type Workout,
} from '../shared/festival/workout'
import type { ViewFrame } from '../src/festival/view'
import { GymInput, stationTime } from '../src/festival/workout-input'

function game(plan: Exercise) {
  const m = practice(52, workout.duration)
  m.people[0].bot = false
  const data = workout.init(m)
  workout.act(data, m, 0, 'pick:' + plan)
  workout.tick(data, m, 0.04)
  const sent: string[] = []
  const controls = new GymInput()
  const frame: Pick<ViewFrame<Workout>, 'event' | 'time' | 'me' | 'send' | 'interrupted'> = {
    me: 0,
    time: bell(data),
    event: { kind: 'workout', duration: m.duration, elapsed: bell(data), data, edges: [] },
    send(cmd) {
      sent.push(cmd)
      workout.act(data, m, 0, cmd)
    },
  }
  const f = frame as ViewFrame<Workout>
  const tick = (t: number) => {
    m.elapsed = f.event.elapsed = t + bell(data)
    f.time = m.elapsed + 85
    workout.tick(data, m, 0.04)
    controls.update(f)
  }
  tick(100)
  return { f, controls, tick, sent, p: data.players[0] }
}
describe('Gym timing and gestures', () => {
  it('allows players to read the next instruction before punching', () => {
    const { controls, f, tick, sent } = game('box')
    tick(2050)
    controls.punch(f, 'A')
    expect(sent).toEqual(['box:0:A'])
  })
  it('buffers one punch late in the previous recovery and never sends on the display clock alone', () => {
    const { controls, f, tick, sent, p } = game('box')
    controls.punch(f, 'A')
    tick(235)
    controls.punch(f, 'D')
    controls.punch(f, 'S')
    expect(sent).toEqual(['box:0:A'])
    expect(stationTime(f)).toBeLessThan(275)
    tick(275)
    tick(301)
    expect(sent).toEqual(['box:0:A', 'box:0:D'])
    expect(p.station).toMatchObject({ step: 2, move: 'D' })
  })
  it.each(['cancel', 'lock', 'next set'])('drops an early punch on %s', (reason) => {
    const { controls, f, tick, sent, p } = game('box')
    controls.punch(f, 'A')
    tick(235)
    controls.punch(f, 'D')
    if (reason === 'cancel') controls.cancel(f)
    if (reason === 'lock') {
      p.locked = true
      controls.update(f)
      p.locked = false
    }
    tick(reason === 'next set' ? setTime + 300 : 300)
    expect(sent).toEqual(['box:0:A'])
  })
  it('holds through the catch exactly once, with no auto-repetition on a missed release', () => {
    const { controls, f, tick, sent, p } = game('row')
    controls.startRow(f)
    tick(932)
    controls.endRow(f, 'release')
    tick(1132)
    controls.startRow(f)
    expect(controls.queued).toBe(true)
    tick(932 + rowRest - 35)
    expect(stationTime(f)).toBeLessThan(932 + rowRest)
    expect(sent).toEqual(['row:0:pull', 'row:0:release'])
    tick(932 + rowRest)
    expect(controls.queued).toBe(false)
    expect(p.station).toMatchObject({ held: 932 + rowRest })
    tick(3550)
    tick(4990)
    expect(sent).toEqual(['row:0:pull', 'row:0:release', 'row:0:pull'])
  })
  it('lets the player change their mind before the row starts', () => {
    const { controls, f, tick, sent } = game('row')
    controls.startRow(f)
    tick(945)
    controls.endRow(f, 'release')
    tick(1070)
    controls.startRow(f)
    tick(1460)
    controls.endRow(f, 'release')
    tick(1800)
    expect(sent).toEqual(['row:0:pull', 'row:0:release'])
  })
  it('waits for room confirmation of the returned wall ball while leading aim during normal play', () => {
    const { f, tick, p } = game('wall')
    f.send('wall:0:34:102')
    tick(100 + throwCycle - 5)
    expect(stationTime(f)).toBeLessThan(100 + throwCycle)
    tick(100 + throwCycle)
    expect(stationTime(f)).toBe(100 + throwCycle + 85)
    expect(p.station).toMatchObject({ throws: 1 })
  })
})
