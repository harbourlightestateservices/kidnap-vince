import { expect, it } from 'vitest'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { pierRound } from './pier-fixture'
import { buildCharter } from '../src/charter'
import { deckFrame, stepAboard, voyageShot } from '../src/charter-motion'
import { stopX } from '../shared/sim'

it('walks all six from the stern around the pilothouse and into their casting lanes', () => {
  const { w } = pierRound(6, 6)
  const centre = stopX(w.trip)
  for (let ms = 0; ms < 7600; ms += 80) {
    const frame = deckFrame(w, w.goal + ms, false)
    const all = w.people.map((_, i) => stepAboard(w, i, frame))
    for (const [i, q] of all.entries()) {
      const side = Math.abs(q.x - centre)
      const dz = q.z - frame.z
      if (!ms) expect(dz).toBeLessThan(-5.5)
      if (dz < -1.73 && dz > -5.42) expect(side).toBeGreaterThan(1.9)
      expect(side).toBeLessThan(2.45)
      for (const other of all.slice(i + 1))
        expect(Math.hypot(q.x - other.x, q.z - other.z)).toBeGreaterThan(0.52)
      if (ms > 6800) {
        expect(q.x).toBeCloseTo(w.people[i].x, 2)
        expect(q.z).toBeCloseTo(frame.z, 2)
        expect(q.speed).toBe(0)
      }
    }
  }
})

it('spreads the crew along the travelling deck before they line up to cast', () => {
  const { w } = pierRound(6, 6)
  const deck = deckFrame(w, w.goal + 5200, false)
  const crew = w.people.map((_, i) => stepAboard(w, i, deck))
  expect(Math.abs(crew[1].z - crew[0].z)).toBeGreaterThan(0.38)
  expect(Math.abs(crew[1].yaw - crew[0].yaw)).toBeGreaterThan(0.18)
})

it('keeps both side decks passable when the crew check in at different times', () => {
  const { w } = pierRound(6, 6)
  for (const gaps of [[810, 405, 0, 390, 0, 410], [850, 0, 389, 450, 790, 800], [4000, 500, 0, 1000, 3300, 0]]) {
    w.people.forEach((p, i) => { p.firedAt = w.goal - gaps[i] })
    for (let ms = 0; ms < 4300; ms += 75) {
      const deck = deckFrame(w, w.goal + ms, false)
      const crew = w.people.map((_, i) => stepAboard(w, i, deck))
      for (const [i, q] of crew.entries()) {
        for (const other of crew.slice(i + 1))
          expect(Math.hypot(q.x - other.x, q.z - other.z)).toBeGreaterThan(0.52)
      }
    }
  }
})

it('keeps feet on the moving deck and turns bow first on the trip home', () => {
  const { w } = pierRound(6, 6)
  const boat = buildCharter(new Group())
  for (const age of [4300, 8300, 12100, 73900, 76200, 78800, 79990]) {
    const now = w.goal + age
    boat.update(w, now, false)
    const frame = deckFrame(w, now, false)
    if (age === 76200) expect(Math.cos(frame.yaw)).toBeLessThan(-0.99)
    if (age === 79990) expect(Math.cos(frame.yaw)).toBeGreaterThan(0.99)
    for (const [i, p] of w.people.entries()) {
      const q = stepAboard(w, i, frame)
      const local = boat.hull.worldToLocal(new Vector3(q.x - stopX(w.trip), q.y, q.z))
      expect(local.y).toBeCloseTo(0, 2)
      expect(local.x).toBeCloseTo(p.x - stopX(w.trip), 2)
      expect(Math.abs(local.z)).toBeLessThan(0.5)
    }
  }
  boat.dispose()
  expect(boat.hull.children).toHaveLength(0)
})

it('frames mast and keel on narrow phones and honours reduced motion', () => {
  const { w } = pierRound(6)
  for (const aspect of [0.45, 1, 1.72, 2.16]) {
    for (const age of [0, 1850, 4000, 5900, 72100, 74300, 77500, 79990]) {
      const now = w.goal + age
      const boat = deckFrame(w, now, false)
      const cam = new PerspectiveCamera(71, aspect, 0.025, 600)
      expect(boat.cinematic).toBe(true)
      voyageShot(cam, stopX(w.trip), boat)
      cam.updateMatrixWorld()
      for (const [x, y, z] of [[-2.65, -0.51, -7.12], [2.65, -0.51, -7.12], [0, 0, 3.08], [0, 4.55, -3.55]]) {
        const point = new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), boat.yaw)
        point.add(new Vector3(stopX(w.trip), boat.y, boat.z)).project(cam)
        expect(Math.abs(point.x)).toBeLessThan(0.98)
        expect(Math.abs(point.y)).toBeLessThan(0.85)
      }
      expect(deckFrame(w, now, true).cinematic).toBe(false)
    }
  }
  expect(deckFrame(w, w.goal + 9600, false).cinematic).toBe(false)
})
