import { it, expect } from 'vitest'
import * as T from 'three'
import { setup } from './city-helper'
import { TrafficView } from '../src/getaway'
import { chassis, slip } from '../src/road-motion'
import type { Body } from '../shared/sim'

const cruising: Body = { x: 330, z: -149, yaw: Math.PI / 2, speed: 8 }

it('loads the suspension on the struck side and settles after the bump without touching physics', () => {
  function impact(side: number) {
    const car = { ...cruising, slide: 3 * side, bumpAt: 1000, bump: 0.7 }
    const before = { ...car }
    const state = chassis(undefined, cruising, 0, 16, false, 10000)
    for (let age = 0; age < 72; age += 16) chassis(state, car, 0, 16, false, age)
    const roll = state.lean.position
    expect(state.heave.position).toBeGreaterThan(0)
    expect(car).toEqual(before)
    for (let age = 80; age < 1000; age += 16) chassis(state, cruising, 0, 16, false, age)
    expect(Math.abs(state.lean.position)).toBeLessThan(0.0002)
    expect(state.heave.position).toBeLessThan(0.0002)
    return roll
  }
  expect(impact(-1)).toBeLessThan(-0.001)
  expect(impact(1)).toBeGreaterThan(0.001)
})

it('keeps brake dive consistent when several frames share a server snapshot', () => {
  function braking(hz: number) {
    let state = chassis(undefined, cruising, 0, 1000 / hz, false, 10000)
    for (let j = 1; j <= hz / 2; j++) {
      const speed = 8 - 1.4 * Math.floor((j * 10) / hz)
      state = chassis(state, { ...cruising, speed, braking: true }, 0, 1000 / hz, false, 10000)
    }
    return state.pitch.position
  }
  expect(braking(120)).toBeLessThan(-0.02)
  expect(Math.abs(braking(120) - braking(30))).toBeLessThan(0.005)
})

it('banks bikes into the turn, rolls a loaded bus out, and neutralises both for reduced motion', () => {
  function corner(id: number) {
    const v = { ...cruising, steering: 1 }
    let state = chassis(undefined, v, id, 16, false, 10000)
    for (let j = 0; j < 40; j++) state = chassis(state, v, id, 16, false, 10000)
    const quiet = chassis(state, { ...v, bump: 1, bumpAt: 100 }, id, 16, true, 40)
    expect(quiet.lean.position).toBe(0)
    expect(quiet.heave.position).toBe(0)
    return state.lean.position
  }
  expect(corner(2)).toBeLessThan(-0.08)
  expect(corner(4)).toBeGreaterThan(corner(3) * 1.5)
})

it('makes a sideways skid count in reverse without painting tyre marks at rest', () => {
  expect(slip({ ...cruising, speed: -3.5, slide: 2 })).toBeGreaterThan(0.5)
  expect(slip({ ...cruising, speed: 0, braking: true })).toBe(0)
})

it('shows the brake and correct turn lamp on a civilian, then clears both when the model is reused', () => {
  const { w } = setup()
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera()
  const view = new TrafficView(scene)
  const rearLights = () => {
    view.update(w, camera, 1)
    const lit: number[] = []
    scene.traverseVisible((obj) => {
      if (!(obj instanceof T.Mesh) || !(obj.material instanceof T.MeshBasicMaterial)) return
      const pos = obj.getWorldPosition(new T.Vector3())
      if (pos.z > 2 && pos.y > 0.5) lit.push(Math.sign(pos.x))
    })
    return lit.sort()
  }
  const car = { id: 7, x: 0, z: 0, dir: 1, speed: 1, yaw: 0 }
  w.traffic = [{ ...car, braking: true, steering: -1 }]
  expect(rearLights()).toEqual([-1, 0])
  w.traffic = [{ ...car, steering: 1 }]
  expect(rearLights()).toEqual([1])
  w.traffic = [{ ...car, id: 8 }]
  expect(rearLights()).toEqual([])
  expect(scene.children).toHaveLength(1)
})
