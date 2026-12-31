/**
 * Hand-off from network events to the frame loop. Events arrive on timers and sockets;
 * the effects they trigger need the renderer's clock and camera, so they are queued
 * here and drained by the effect systems inside useFrame. Plain arrays, never state.
 */

const MAX_QUEUED = 14
const texts = []

/**
 * A number to float up.
 *
 * @param {{ text: string, kind: 'gain' | 'bigGain' | 'hit' | 'bigHit' | 'hurt', x?: number, y?: number, z?: number }} text
 *   what you gain rises beside you; a hit where (x, y, z) says
 */
export function queueText(text) {
  texts.push(text)
  if (texts.length > MAX_QUEUED) texts.shift()
}

export function drainTexts(handle) {
  while (texts.length) handle(texts.shift())
}

const MAX_BURSTS = 8
const bursts = []

/**
 * Queues a confetti burst at (x, y, z). Dropped by the particle system on presets
 * without particles.
 *
 * @param {{ x: number, y: number, z: number, count?: number, speed?: number,
 *           palette?: 'confetti' | 'gold' | 'power' }} burst
 */
export function burst({ x, y, z, count = 30, speed = 7, palette = 'confetti' }) {
  bursts.push({ x, y, z, count, speed, palette })
  if (bursts.length > MAX_BURSTS) bursts.shift()
}

export function drainBursts(handle) {
  while (bursts.length) handle(bursts.shift())
}
