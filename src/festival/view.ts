import type { WebGLRenderer } from 'three'
import type { RoomState } from '../../shared/data'
import type { Festival } from '../../shared/festival'

/** CSS pixels on the playable canvas. The shell supplies a fixed top bar (name,
 * time left, Group Sus, phone and bag), countdown, help, and result screen.
 * w × h is everything BELOW the bar after safe insets. Use the entire rectangle.
 * ctx is pre-scaled for DPR, saved and restored between draws. A 3D view may
 * render to gl (sized to the same rectangle) and draw its HUD in 2D on top. */
export interface ViewFrame<T> {
  w: number
  h: number
  ctx: CanvasRenderingContext2D
  gl: WebGLRenderer
  actors?: readonly import('../actors').Actor[]
  s: RoomState
  event: Festival<T>
  me: number // -1 if spectator
  follow?: number // public camera only, never grants control or private data
  time: number // interpolated event clock in milliseconds, negative in countdown
  reduced: boolean
  firstPerson?: boolean
  low: boolean
  touch: boolean
  /** An overlay owns the controls, such as Settings, phone or inventory. */
  interrupted?: boolean
  /** Draws the cast portrait or an initial at centre x,y with radius r. */
  face: (i: number, x: number, y: number, r: number) => void
  /** One-shot game input. Short string, max 90 characters. */
  send: (command: string) => void
  /** Continuous input normalised to [-1,1]. Up is positive go and right is positive steer.
   * WASD/Arrow keys are handled by the shell as well. */
  axis: (steer: number, go: number, hold?: boolean, brake?: boolean) => void
  /** 'tap', 'good', 'bad', 'win', 'hit', 'go'. The shell honours audio settings. */
  sound: (cue: 'tap' | 'good' | 'bad' | 'win' | 'hit' | 'go') => void
}
export interface TouchPoint {
  type: 'down' | 'move' | 'up' | 'cancel'
  id: number
  x: number
  y: number
}
export interface GameView<T> {
  /** Two very short instructional strings, shown during countdown. */
  how: [string, string]
  /** A local practice round can stop the simulation while a move list is open. */
  readonly readingGuide?: boolean
  /** Shorter in-play clock when a vote or a choice ended early. Milliseconds. */
  remaining?(f: ViewFrame<T>): number
  draw(f: ViewFrame<T>): void
  pointer?(f: ViewFrame<T>, p: TouchPoint): void
  /** Event.code for both keydown and keyup, no repeats. P reserved for phone. */
  key?(f: ViewFrame<T>, code: string, down: boolean): void
  /** Drop gestures without turning a synthetic keyup into an action. */
  cancelInputs?(f: ViewFrame<T>): void
  dispose?(): void
}
