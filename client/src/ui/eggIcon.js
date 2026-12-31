import { eggFaces } from '../game/eggs'

/** An egg's icon, 100 by 100: the faces of the one in the lobby that look at you, over one thick dark line. */

const OUT = '#1b1b1f'
const TILT = 0.12
/** Which side of each is the good one. */
const YAW = 0.5
const LIGHT = [-0.5, 0.62, 0.6]
const [cy, sy, ct, st] = [Math.cos(YAW), Math.sin(YAW), Math.cos(TILT), Math.sin(TILT)]
const turn = ([x, y, z]) => {
  const depth = z * cy - x * sy
  return [x * cy + z * sy, y * ct - depth * st, depth * ct + y * st]
}
const lit = (color, k) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(color.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`

export function eggArt(id) {
  let line = ''
  let art = ''
  const faces = eggFaces(id)
  // Small as it is, light in the cracks shows better without their walls.
  const lava = faces[0].glow
  for (const { points, normal, color, glow, side } of faces) {
    const n = turn(normal)
    if (n[2] < 0.01 || (lava && side)) continue
    const d = `M${points.map((p) => turn(p)).map(([x, y]) => `${(50 + x * 33).toFixed(1)} ${(49 - y * 33).toFixed(1)}`).join('L')}z`
    const fill = lit(color, glow ? 1.05 : 0.66 + 0.62 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]))
    line += d
    // (A hair of its own colour round each, or the background shows between them.)
    art += `<path d="${d}" fill="${fill}" stroke="${fill}" stroke-width=".5"/>`
  }
  return `<path d="${line}" fill="${OUT}" stroke="${OUT}" stroke-width="7" stroke-linejoin="round"/>${art}`
}
