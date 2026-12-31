import { LOOKS, lookOf, topOf } from '../actors/people'
import { runtime } from '../runtime'

/**
 * What flies about when somebody goes down: the blocks they were made of, and trophies that hop
 * out and then come to you. Fixed pools, the oldest used again; Actors.jsx draws them.
 */

const GRAVITY = 30
const PIECES = 48
const TROPHIES = 20

export const pieces = Array.from({ length: PIECES }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, spin: 0, size: 0.4, color: '#ffffff' }))
export const trophies = Array.from({ length: TROPHIES }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0 }))
let piece = 0
let trophy = 0

const jitter = (n) => (Math.random() - 0.5) * n

/** Foe `f` falls apart. */
export function shatter(f, force) {
  const { pieces: own, size } = LOOKS[lookOf(f)]
  const colors = f.golden ? ['#ffd23a', '#ffb01f', '#fff0a0'] : own
  const n = f.boss ? 16 : 9
  const p = runtime.player.position
  const away = Math.atan2(f.x - p.x, f.z - p.z)
  for (let i = 0; i < n; i += 1) {
    const b = pieces[piece]
    piece = (piece + 1) % PIECES
    const a = away + jitter(2.6)
    const v = (3 + Math.random() * 7) * force
    b.life = 1.1 + Math.random() * 0.5
    b.x = f.x + jitter(0.8)
    b.y = 0.5 + Math.random() * topOf(f) * 0.75
    b.z = f.z + jitter(0.8)
    b.vx = Math.sin(a) * v
    b.vy = 4 + Math.random() * 8 * force
    b.vz = Math.cos(a) * v
    b.turn = Math.random() * 6
    b.spin = jitter(16)
    b.size = (0.3 + Math.random() * 0.35) * Math.sqrt(size)
    b.color = colors[i % colors.length]
  }
}

/** `n` trophies out of (x, z). */
export function spill(x, z, n) {
  for (let i = 0; i < n; i += 1) {
    const t = trophies[trophy]
    trophy = (trophy + 1) % TROPHIES
    const a = Math.random() * Math.PI * 2
    const v = 2.5 + Math.random() * 4
    t.life = 2 + i * 0.05
    t.x = x
    t.y = 1
    t.z = z
    t.vx = Math.sin(a) * v
    t.vy = 9 + Math.random() * 4
    t.vz = Math.cos(a) * v
    t.turn = a
  }
}

function fall(b, dt, floor) {
  b.vy -= GRAVITY * dt
  b.x += b.vx * dt
  b.y += b.vy * dt
  b.z += b.vz * dt
  if (b.y >= floor || b.vy > 0) return
  b.y = floor
  b.vy *= -0.35
  b.vx *= 0.7
  b.vz *= 0.7
  if (b.spin) b.spin *= 0.6
}

export function stepFlying(dt) {
  for (const b of pieces) {
    if (b.life <= 0) continue
    b.life -= dt
    b.turn += b.spin * dt
    fall(b, dt, b.size / 2)
  }
  const { x, y, z } = runtime.player.position
  for (const t of trophies) {
    if (t.life <= 0) continue
    t.life -= dt
    t.turn += dt * 5
    if (t.life > 1.1) {
      fall(t, dt, 0.6)
      continue
    }
    // To you.
    const k = 1 - Math.exp(-dt * (4 + (1.1 - t.life) * 22))
    t.x += (x - t.x) * k
    t.y += (y + 1.4 - t.y) * k
    t.z += (z - t.z) * k
    if (Math.abs(t.x - x) + Math.abs(t.z - z) < 0.5) t.life = 0
  }
}
