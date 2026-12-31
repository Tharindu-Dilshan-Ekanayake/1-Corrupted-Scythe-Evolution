import { Vector3 } from 'three'

import { ARENA, inArena } from '@shared/world'

import { runtime } from '../runtime'

/**
 * What both bosses of the arena go by, worked out once a frame from what the server says they do
 * (`runtime.boss.act`, shared/boss.js). Everything is 0-1 unless it says otherwise:
 * - `back` drawing back for a blow, `strike` the blow itself; with `all` it's a wave, with everything it has
 * - `far` how far off the blow lands (m), `side` which arm it is (1 or -1)
 * - `rain` throwing things up, `dizzy` worn out, `rise` how far it has come up, `sink` how far it's gone down again
 * - `flash` how white a hit makes it, `jolt` how it shakes from one
 */
export const pose = { there: false, yaw: 0, back: 0, strike: 0, all: false, far: 10, side: 1, rain: 0, dizzy: 0, rise: 0, sink: 0, flash: 0, jolt: 0 }

/** How long it takes to come up, and the blow's own part of a warning. */
const RISE_MS = 1300
const BLOW = 0.17
/** How long what it throws is in the air (ms). */
const FLIGHT = 1150

export const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
let since = 0
let turns = 0

export function strikePose(dt) {
  const { boss, player } = runtime
  const { act } = boss
  const { x, z } = player.position
  const there = boss.up && inArena(x)
  const now = performance.now()
  if (there && !pose.there) {
    since = now
    pose.yaw = Math.atan2(x - ARENA.x, z - ARENA.z)
  }
  pose.there = there
  if (!there) return pose

  const past = now - act.from
  const t = past / act.ms
  const over = past - act.ms
  const blow = act.name === 'slam' || act.name === 'wave'
  if (blow && turns !== act.from) {
    turns = act.from
    pose.side = -pose.side
  }
  const let1 = ease(1 - (over - 260) / 520)
  pose.all = act.name === 'wave'
  pose.strike = blow ? ease((t - 1 + BLOW) / BLOW) * let1 : 0
  pose.back = blow && t < 1 ? ease(t / 0.45) * (1 - pose.strike) : 0
  pose.far = Math.hypot(act.x - ARENA.x, act.z - ARENA.z)
  pose.rain = act.name === 'rain' ? ease(t / 0.4) * ease(1 - (over - 900) / 500) : 0
  pose.dizzy = act.name === 'dizzy' ? ease(past / 400) * ease(1 - (over + 200) / 500) : 0
  pose.sink = act.name === 'dying' ? Math.min(1, t) : 0
  pose.rise = ease((now - since) / RISE_MS)
  const hit = now - boss.hitAt
  pose.flash = Math.max(0, 1 - hit / 140)
  pose.jolt = hit < 420 ? Math.sin(hit * 0.032) * (1 - hit / 420) : 0

  // It turns to whom it's after: where the blow goes, or you. Not while it's dizzy.
  const aims = act.name === 'slam' && over < 300
  const want = aims ? Math.atan2(act.x - ARENA.x, act.z - ARENA.z) : Math.atan2(x - ARENA.x, z - ARENA.z)
  const off = Math.atan2(Math.sin(want - pose.yaw), Math.cos(want - pose.yaw))
  if (!pose.dizzy && !pose.sink) pose.yaw += off * (1 - Math.exp((aims ? -9 : -4) * dt))
  return pose
}

/** Where something it threw is now, on its way from `y` over its head to the circle of `blast`; null if it isn't in the air. `lag` ms behind. */
export function thrown(blast, y, lag) {
  if (blast.how !== 'rain') return null
  const k = 1 - (blast.at - performance.now() + lag) / FLIGHT
  if (k <= 0 || k > 1) return null
  return _at.set(ARENA.x + (blast.x - ARENA.x) * k, y * (1 - k) + 0.4 + k * (1 - k) * 34, ARENA.z + (blast.z - ARENA.z) * k)
}
const _at = new Vector3()
