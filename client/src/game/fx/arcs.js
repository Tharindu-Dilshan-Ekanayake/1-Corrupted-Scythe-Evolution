import { Color } from 'three'

import { SPECIAL } from '@shared/balance'

/**
 * Light that sweeps, rings and bursts: the arc behind a swinging scythe, a whirl's rings, the
 * burst when somebody goes down. A fixed pool, the oldest used again; Slashes.jsx draws them.
 */

export const KIND = { ARC: 0, AURA: 1, BLAST: 2, SPIKES: 3, BAR: 4, RUNES: 5, WISP: 6, FLAME: 7, WAVE: 8 }

const POOL = 28
export const arcs = Array.from({ length: POOL }, () => ({
  kind: KIND.ARC,
  /** Moves along with this one, if any. */
  who: null,
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  /** How far it leans to the side, and how far forward (rad). */
  tilt: 0,
  /** From this angle on (0 = ahead), this far round. */
  from: 0,
  sweep: 0,
  inner: 0,
  outer: 0,
  color: new Color(),
  age: 1,
  life: 1,
}))
let next = 0

function arc(kind, color, life) {
  const a = arcs[next]
  next = (next + 1) % POOL
  a.kind = kind
  a.who = null
  a.color.set(color).convertLinearToSRGB()
  a.age = 0
  a.life = life
  a.tilt = 0
  a.yaw = 0
  return a
}

/** `avatar` swings: an arc in the scythe's colour, wider the better it is (`index`, 0-18). */
export function slash(avatar, color, index = 0) {
  const { side } = avatar
  const a = arc(KIND.ARC, color, 0.36)
  a.who = avatar
  a.y = 1.25
  a.yaw = avatar.yaw
  a.tilt = side * 0.16
  a.from = side * -1.9
  a.sweep = side * 3.7
  a.inner = 2
  a.outer = 4.1 + index * 0.11
}

/** `avatar` whirls: rings going out as far as it reaches. */
export function whirl(avatar, color) {
  for (let i = 0; i < 3; i += 1) {
    const a = arc(KIND.ARC, i === 1 ? '#ffffff' : color, 0.55 + i * 0.12)
    a.who = avatar
    a.y = 0.5 + i * 0.75
    a.yaw = avatar.yaw + i * 2.1
    a.tilt = (i - 1) * 0.12
    a.from = 0
    a.sweep = 9
    a.inner = SPECIAL.reach * (0.36 + i * 0.1)
    a.outer = SPECIAL.reach * (0.72 + i * 0.14)
  }
}

/** Something heavy comes down at (x, z), `r` wide: rings running outwards, and light flung up. */
export function impact(x, z, r, color) {
  for (let i = 0; i < 2; i += 1) {
    const a = arc(KIND.ARC, i ? '#ffffff' : color, 0.5 + i * 0.12)
    a.x = x
    a.y = 0.25 + i * 0.5
    a.z = z
    a.yaw = Math.random() * 6
    a.from = 0
    a.sweep = 9
    a.inner = r * (0.45 + i * 0.15)
    a.outer = r * (1.15 + i * 0.35)
  }
  spikes(x, 1.4, z, color, r * 1.25)
}

/** Petals of light out of (x, y, z), facing you. */
export function spikes(x, y, z, color, size) {
  const a = arc(KIND.SPIKES, color, 0.38)
  a.from = 0
  a.sweep = 0
  a.x = x
  a.y = y
  a.z = z
  a.yaw = Math.random() * 6
  a.outer = size
}
