import { ARENA, inArena } from '@shared/world'

import { runtime } from '../runtime'

/**
 * What both bosses of the arena go by, worked out once a frame: whether it's there to be seen,
 * which way it turns (to you), how white a hit makes it, and `slam`, from -1 (drawn back while
 * a blast is coming) to 1 (down as it lands).
 */
export const pose = { there: false, yaw: 0, flash: 0, slam: 0 }

export function strikePose(dt) {
  const { boss, player, blasts } = runtime
  const { x, z } = player.position
  pose.there = boss.up && inArena(x)
  if (!pose.there) return pose
  const now = performance.now()
  pose.yaw = Math.atan2(x - ARENA.x, z - ARENA.z)
  pose.flash = Math.max(0, 1 - (now - boss.hitAt) / 140)
  let goal = 0
  if (blasts.length) goal = (now - blasts[0].from) / (blasts[0].at - blasts[0].from) < 0.68 ? -1 : 1
  pose.slam += (goal - pose.slam) * (1 - Math.exp((goal > 0 ? -14 : -5) * dt))
  return pose
}
