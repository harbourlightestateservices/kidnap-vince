import { it, expect, vi } from 'vitest'
import { setup } from './city-helper'
import { mixScene } from '../src/soundtrack'
import { SceneAudio, sceneSounds } from '../src/scene-audio'
import { readFileSync } from 'node:fs'

it('ships compact, separately decodable files in the web and download asset folder', () => {
  const sizes = ['cab', 'response', 'applause', 'waterline'].map(
    (id) => readFileSync('public/world/' + id + '.mp3').length,
  )
  expect(Math.min(...sizes)).toBeGreaterThan(22000)
  expect(sizes.reduce((a, b) => a + b, 0)).toBeLessThan(350000)
})
it('separates pedal, electric and combustion motors and follows the right car of a split crew', () => {
  const { s, w } = setup(3, 6)
  const make = () => sceneSounds(s, 2, 0, mixScene(s, 2))
  w.traffic = []
  w.fleet = [
    { ...w.van, speed: 0 },
    { ...w.van, speed: 0 },
    { ...w.van, speed: 0 },
    { ...w.van, speed: 0 },
    { ...w.van, speed: 0 },
    { ...w.van, speed: 0 },
  ]
  for (const id of [6, 7, 8]) {
    w.ride = id
    expect(make().cab).toBeUndefined()
  }
  w.ride = 2
  const idle = make().cab!
  expect(idle).toBeTruthy()
  w.fleet[0].speed = 11
  expect(make().cab).toEqual(idle)
  w.fleet[2].speed = 11
  expect(make().cab!.speed).toBeGreaterThan(idle.speed)
  expect(make().cab!.gain).toBeGreaterThan(idle.gain)
  w.people[2].seat = -1
  expect(make().cab).toBeUndefined()
})
it('pans a passing vehicle relative to the actual listener and stops it at a distance', () => {
  const { s, w } = setup()
  const p = w.people[0]
  Object.assign(p, { seat: -1, x: 210, z: -169, yaw: 0 })
  w.traffic = [{ ...w.van, id: 11, x: 216, z: -169, speed: 5 }] as NonNullable<typeof w.traffic>
  const hear = () => sceneSounds(s, 0, 0, mixScene(s, 0))
  const right = hear().cab!
  expect(right.pan).toBeGreaterThan(0.45)
  p.yaw = Math.PI
  expect(hear().cab!.pan).toBeLessThan(-0.45)
  w.traffic[0].x += 13
  expect(hear().cab!.gain).toBeLessThan(right.gain)
  w.traffic[0].x += 40
  expect(hear().cab).toBeUndefined()
  expect(hear().waterline).toBeUndefined()
  p.z = 0
  expect(hear().waterline!.gain).toBeGreaterThan(0)
  w.step = 'house'
  expect(hear()).toEqual({})
})
it('follows the SWAT approach, softens a call and fades beyond a hiding place', () => {
  const { s, t, w } = setup()
  w.people[0].seat = -1
  t.raid.begin()
  const r = w.raid!
  const p = w.people[0]
  r.mode = 'van'
  delete r.pursuit
  r.approach = [
    { x: p.x + 55, z: p.z },
    { x: p.x + 6, z: p.z },
  ]
  r.landing = r.approach[1]
  const hear = (t: number, duck = false) => sceneSounds(s, 0, t, { ...mixScene(s, 0), duck })
  const early = hear(r.started).response!
  const near = hear(r.started + 4800).response!
  expect(near.gain).toBeGreaterThan(early.gain)
  expect(hear(r.started + 4800, true).response!.gain).toBeLessThan(near.gain)
  expect(hear(r.searchAt + 6500).response).toBeUndefined()
  r.hidden[0] = true
  expect(hear(r.searchAt).response).toBeUndefined()
})
it('never plays a stale clip when decoding finishes after leaving a scene, mutes and releases sounds', async () => {
  const ctx = {
    currentTime: 0,
    createBufferSource: vi.fn(),
    createGain: vi.fn(),
    createStereoPanner: vi.fn(),
  }
  const param = () => ({ value: 0, setTargetAtTime: vi.fn() })
  const connect = vi.fn((x) => x)
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = []
  ctx.createGain.mockImplementation(() => ({ gain: param(), connect }))
  ctx.createStereoPanner.mockImplementation(() => ({ pan: param(), connect }))
  ctx.createBufferSource.mockImplementation(() => {
    const source = { start: vi.fn(), stop: vi.fn(), connect, playbackRate: param() }
    sources.push(source)
    return source
  })
  const load = vi.fn(async () => ({}) as AudioBuffer)
  const bus = new SceneAudio(ctx as unknown as AudioContext, {} as AudioNode, {} as AudioNode, load)
  const update = (active: boolean, episode = '') =>
    bus.update(active ? { waterline: { gain: 0.2, pan: 0, speed: 1 } } : {}, episode)
  update(true)
  update(false)
  await Promise.resolve()
  expect(sources.length).toBe(0)
  update(true)
  update(true)
  expect(sources.length).toBe(1)
  expect(sources[0].start).toHaveBeenCalledOnce()
  update(false, 'podium1')
  expect(sources[0].stop).toHaveBeenCalledOnce()
  await Promise.resolve()
  for (let i = 0; i < 150; i++) {
    ctx.currentTime += 0.055
    update(false, 'podium1')
  }
  expect(sources.length).toBe(2)
  bus.silence()
  update(false, 'podium1')
  expect(sources.length).toBe(2)
  expect(load).toHaveBeenCalledTimes(2)
  bus.update({}, 'podium2', false)
  bus.update({}, 'podium2')
  expect(sources.length).toBe(2)
  bus.update({}, 'wedding')
  expect(sources.length).toBe(3)
  bus.update({}, 'wedding', false)
  expect(sources[2].stop).toHaveBeenCalledOnce()
  bus.update({}, 'wedding')
  expect(sources.length).toBe(3)
  bus.dispose()
})

it('keeps the engine audible with a gain-only output when a stereo panner is unavailable', async () => {
  const param = () => ({ value: 0, setTargetAtTime: vi.fn() })
  const bus = {} as AudioNode
  const connect = vi.fn((node) => node)
  const source = { connect, start: vi.fn(), stop: vi.fn(), playbackRate: param() }
  const fader = { connect, gain: param() }
  const ctx = { currentTime: 0, createBufferSource: () => source, createGain: () => fader }
  const stage = new SceneAudio(ctx as unknown as AudioContext, bus, bus, async () => ({}) as AudioBuffer)
  const car = { cab: { gain: 0.3, pan: 0.5, speed: 1.04 } }
  stage.update(car, '')
  await Promise.resolve()
  stage.update(car, '')
  expect(source.start).toHaveBeenCalledOnce()
  expect(connect.mock.calls.map((a) => a[0])).toEqual([fader, bus])
  expect(fader.gain.setTargetAtTime).toHaveBeenCalledWith(0.3, 0, 0.086)
  stage.dispose()
  expect(source.stop).toHaveBeenCalledOnce()
})
