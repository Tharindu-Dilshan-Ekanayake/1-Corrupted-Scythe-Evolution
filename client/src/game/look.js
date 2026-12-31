import { getBloxityState } from '../bloxity/store'
import { runtime } from './runtime'

/** Turning the camera by hand: a finger or the mouse on the game, or a finger on the swing button. */

// Pitch limits, in radians: never from under the floor.
const MIN_PITCH = -0.1
const MAX_PITCH = 1.25
/** How fast it goes on turning with the finger at the edge of the screen (radians per second). */
const EDGE_TURN = 2.4

/** By (dx, dy) CSS pixels, at `perPixel` radians each, times the player's own camera setting. */
export function turnCamera(dx, dy, perPixel) {
  const { camera } = runtime
  const k = perPixel * getBloxityState().cameraSensitivity
  camera.yaw -= dx * k
  camera.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, camera.pitch + dy * k))
  camera.touchedAt = performance.now()
}

/** One frame of `input.turn`, and of a finger resting on the swing button after a turn. */
export function keepTurning(dt) {
  const { camera, input } = runtime
  if (!input.aim) return
  camera.yaw -= input.turn * EDGE_TURN * getBloxityState().cameraSensitivity * dt
  // Your view until you let go: it doesn't swing round behind you meanwhile.
  camera.touchedAt = performance.now()
}
