import { WALK_SPEED } from './balance.js'
import { groundAt, keepInside, SOLIDS } from './world.js'

/** Walking about: a circle among boxes, up and down the steps, and a jump. */

const RADIUS = 0.75
const GRAVITY = 36
const JUMP = 13
/** How quickly you get up to speed and stop (per second). */
const GRIP = 12

export const createMover = (x, y, z) => ({ x, y, z, vx: 0, vy: 0, vz: 0, yaw: Math.PI, speed: 0, air: false })

/** Out of every box in the way. */
function pushOut(m) {
  for (let i = 0; i < SOLIDS.length; i += 1) {
    const s = SOLIDS[i]
    if (m.x < s.minX - RADIUS || m.x > s.maxX + RADIUS || m.z < s.minZ - RADIUS || m.z > s.maxZ + RADIUS) continue
    const nx = Math.max(s.minX, Math.min(m.x, s.maxX))
    const nz = Math.max(s.minZ, Math.min(m.z, s.maxZ))
    const dx = m.x - nx
    const dz = m.z - nz
    const d = Math.hypot(dx, dz)
    if (d >= RADIUS) continue
    if (d > 1e-4) {
      m.x = nx + (dx / d) * RADIUS
      m.z = nz + (dz / d) * RADIUS
      continue
    }
    // Right inside: out by the nearest side.
    const west = m.x - s.minX
    const east = s.maxX - m.x
    const north = m.z - s.minZ
    const south = s.maxZ - m.z
    const least = Math.min(west, east, north, south)
    if (least === west) m.x = s.minX - RADIUS
    else if (least === east) m.x = s.maxX + RADIUS
    else if (least === north) m.z = s.minZ - RADIUS
    else m.z = s.maxZ + RADIUS
  }
}

/**
 * Moves `m` for `dt` seconds towards (ix, iz), a direction no longer than 1, with the first
 * `open` stages to walk through. Returns 'jump' or 'land' if that happened.
 */
export function stepMover(m, ix, iz, jump, dt, speed = WALK_SPEED, open = 0) {
  const k = 1 - Math.exp(-GRIP * dt)
  m.vx += (ix * speed - m.vx) * k
  m.vz += (iz * speed - m.vz) * k
  m.x += m.vx * dt
  m.z += m.vz * dt
  pushOut(m)
  keepInside(m, open, RADIUS)
  let event = null
  if (jump && !m.air) {
    m.vy = JUMP
    m.air = true
    event = 'jump'
  }
  const floor = groundAt(m.x, m.z)
  if (m.air) {
    m.vy -= GRAVITY * dt
    m.y += m.vy * dt
    if (m.y <= floor) {
      m.y = floor
      m.vy = 0
      m.air = false
      event = 'land'
    }
  } else m.y = floor
  m.speed = Math.hypot(m.vx, m.vz)
  if (ix * ix + iz * iz > 0.01) turnTo(m, Math.atan2(ix, iz), 11, dt)
  return event
}

/** Turns `m` towards `yaw`, the short way round. */
export function turnTo(m, yaw, rate, dt) {
  m.yaw += Math.atan2(Math.sin(yaw - m.yaw), Math.cos(yaw - m.yaw)) * (1 - Math.exp(-rate * dt))
}
