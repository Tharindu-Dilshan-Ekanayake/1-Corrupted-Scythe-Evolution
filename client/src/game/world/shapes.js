import { CylinderGeometry, OctahedronGeometry, SphereGeometry } from 'three'

import { STYLE } from '../materials'
import { PALETTE } from '../sceneStyle'

/** Little things the lobby and the stages are dressed with. */

const { SMOOTH, STUDS, GLOW } = STYLE

/** Templates: shared by every prop made from them, never drawn themselves. */
export const BALL = new SphereGeometry(1, 10, 7)
export const DISC = new CylinderGeometry(1, 1, 1, 14)
export const PLATE = new CylinderGeometry(1, 1, 1, 24)
export const WIDE_DISC = new CylinderGeometry(1, 1, 1, 40)
export const SHARD = new OctahedronGeometry(1, 0)
export const SPIKE = new CylinderGeometry(0, 1, 1, 4)

/** A tree of blocks, `s` times as big: [leaf, darker leaf, trunk]. */
export const GREEN = [PALETTE.leaf, PALETTE.leafDark, PALETTE.trunk]
export const VIOLET = [PALETTE.violet, PALETTE.violetDark, PALETTE.trunk]
export function tree(set, x, base, z, s = 1, [leaf, dark, trunk] = GREEN) {
  set.addOn(x, base, z, 1.3 * s, 3 * s, 1.3 * s, trunk)
  set.addOn(x, base + 2.6 * s, z, 4.8 * s, 2.7 * s, 4.8 * s, leaf)
  set.addOn(x + 0.3 * s, base + 5.3 * s, z, 3.3 * s, 1.7 * s, 3.3 * s, dark)
  set.addOn(x - 1.6 * s, base + 1.9 * s, z + 1.5 * s, 2.6 * s, 2.1 * s, 2.6 * s, dark)
}

/** A tree with a bent trunk and flat crowns, one over the other: the purple ones up on the hills. */
export function parasol(set, x, base, z, s = 1, [leaf, dark, trunk] = VIOLET) {
  set.add(x + 0.3 * s, base + 2.2 * s, z, 1 * s, 4.6 * s, 1 * s, trunk, SMOOTH, 0, 0, -0.14)
  set.addOn(x + 0.6 * s, base + 4.2 * s, z, 6 * s, 1.2 * s, 5 * s, dark)
  set.addOn(x + 0.3 * s, base + 5.4 * s, z, 4 * s, 1.1 * s, 3.6 * s, leaf)
  set.addOn(x - 2.6 * s, base + 3.2 * s, z + 0.8 * s, 3 * s, 0.9 * s, 2.8 * s, leaf)
}

/** A lamp on a post. */
export function lamp(set, x, z, { base = 0, post = PALETTE.dark, light = PALETTE.lamp, tall = 4.4, thick = 0.5 } = {}) {
  set.addOn(x, base, z, thick * 2, 0.4, thick * 2, post)
  set.addOn(x, base + 0.4, z, thick, tall, thick, post, SMOOTH)
  set.addOn(x, base + 0.4 + tall, z, thick * 2.5, thick * 2.5, thick * 2.5, light, GLOW)
}

/** A timber house `w` wide with its front to `face` (1 = south, -1 = north), or turned a quarter for a side wall; an `open` one is a forge. */
export function house(set, x, base, z, { w = 9, d = 8, h = 7, roof = PALETTE.roofRed, side = false, face = 1, open = false }) {
  const put = (a, y, b, sa, sy, sb, color, style = SMOOTH, tilt = 0) => {
    if (side) set.add(x + b, base + y, z + a, sb, sy, sa, color, style, 0, -tilt)
    else set.add(x + a, base + y, z + b, sa, sy, sb, color, style, 0, 0, tilt)
  }
  put(0, h / 2, 0, w, h, d, PALETTE.plaster, STUDS)
  // The roof: two slopes along the front.
  const slope = 0.72
  const long = (w / 2 + 1) / Math.cos(slope)
  const rise = Math.tan(slope) * (w / 2 + 1)
  for (const s of [-1, 1]) put((s * (w / 2 + 1)) / 2, h + rise / 2 - 0.7, 0, long, 0.7, d + 1.4, roof, STUDS, -s * slope)
  put(0, h + rise * 0.3 - 0.4, 0, w * 0.5, rise * 0.62, d - 0.4, PALETTE.plaster)
  const front = face * (d / 2 + 0.08)
  // Beams, and four windows.
  for (const a of [-w / 2 + 0.3, 0, w / 2 - 0.3]) put(a, h / 2, front, 0.6, h, 0.3, PALETTE.timber)
  for (const y of [0.3, h / 2, h - 0.3]) put(0, y, front, w, 0.5, 0.26, PALETTE.timber)
  if (open) {
    // A wide way in, the fire inside it.
    put(0, h * 0.4, front, w * 0.52, h * 0.8, 0.36, '#2a1c28')
    put(0, h * 0.2, front, w * 0.2, h * 0.34, 0.5, '#ff9a1f', GLOW)
    return
  }
  for (const a of [-w / 4, w / 4]) for (const y of [h * 0.27, h * 0.75]) put(a, y, front, w * 0.22, h * 0.22, 0.2, PALETTE.glass, GLOW)
}

/** Shards of glowing crystal growing out of (x, base, z). */
export function crystals(props, x, base, z, s = 1, color = PALETTE.crystal) {
  for (const [dx, dz, h, r, lean] of [[0, 0, 3.4, 0.9, 0], [1.1, 0.5, 2.1, 0.6, -0.35], [-1, 0.3, 2.4, 0.65, 0.3], [0.2, -0.9, 1.8, 0.55, 0.1]]) {
    props.add(SHARD, { position: [x + dx * s, base + h * 0.42 * s, z + dz * s], rotation: [0.15, dx, lean], scale: [r * s, h * 0.62 * s, r * s], color, style: GLOW })
  }
}
