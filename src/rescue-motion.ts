import { dist, type Point } from '../shared/sim'

// The responder, their hands and the pedestrian share a single compression
// cycle. Time is in room milliseconds and all distances are in metres.
export const pressDepth = (now: number) => 0.047 * (0.5 - 0.5 * Math.cos(now * 0.011)) ** 0.68
export const distanceToIncident = (from: Point, to: Point) =>
  Math.hypot(Math.min(0.68, dist(from, to)), 0.76)

export const carryStep = (speed: number, now: number, reduced: boolean) =>
  reduced ? 0 : Math.min(1, speed / 2) * Math.sin(now * 0.012)
export const carryHeight = (step: number) => -0.421 + 0.014 * step
