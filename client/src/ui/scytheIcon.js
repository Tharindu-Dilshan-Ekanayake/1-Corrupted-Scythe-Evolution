import { scytheById } from '@shared/balance'

import { BANDS, drawScythe } from '../game/scythes/designs'

/**
 * A scythe's icon, drawn from the same design as the one in your hand: every shape flat, over
 * one thick dark line round the lot.
 */

const OUT = '#1b1b1f'
/** How far it leans, and where its shaft is cut: the head is what you know it by. */
const LEAN = 0.5
const CUT = -0.3

function flatPen() {
  const shapes = []
  const add = (points, fill) => shapes.push({ points, fill })
  /** A strip `half(i)` to both sides of a line. */
  const strip = (points, half, fill) => {
    const left = []
    const right = []
    points.forEach(([z, y], i) => {
      const [az, ay] = points[Math.max(0, i - 1)]
      const [bz, by] = points[Math.min(points.length - 1, i + 1)]
      const long = Math.hypot(bz - az, by - ay) || 1
      const nz = ((by - ay) / long) * half(i)
      const ny = (-(bz - az) / long) * half(i)
      left.push([z - nz, y - ny])
      right.push([z + nz, y + ny])
    })
    add([...left, ...right.reverse()], fill)
  }
  return {
    shapes,
    tube(points) {
      for (let i = 0; i < points.length - 1; i += 1) if (Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]) > 0.02) strip([points[i], points[i + 1]], (k) => points[i + k][2], points[i][3])
    },
    blade(c, { rim, body, lit, edge, steps = 12, jag = 0, flip = false }) {
      const across = (s) => (flip ? 1 - s : s)
      const line = (s) => Array.from({ length: steps + 1 }, (_, i) => c.at(i / steps, across(s === 0 && i % 2 && i / steps < 0.95 ? -jag : s)))
      const to = line(1).reverse()
      ;[rim, body, lit, edge].forEach((fill, b) => add([...line(BANDS[b]), ...to], fill))
    },
    shard(z, y, angle, long, wide, color, tip) {
      const [uz, uy] = [Math.cos(angle), Math.sin(angle)]
      const spot = (l, w) => [z + uz * long * l - uy * w * wide, y + uy * long * l + uz * w * wide]
      add([spot(0, 0), spot(0.3, 0.5), spot(1, 0), spot(0.3, -0.5)], color)
      add([spot(0.45, 0.39), spot(1, 0), spot(0.45, -0.39)], tip)
    },
    orb(z, y, sz, sy, sx, color) {
      add(Array.from({ length: 12 }, (_, i) => [z + Math.sin((i / 6) * Math.PI) * sz, y + Math.cos((i / 6) * Math.PI) * sy]), color)
    },
    vein(points, wide, color) {
      strip(points, (i) => (i === points.length - 1 ? wide * 0.12 : wide * 0.62), color)
    },
  }
}

/** Scythe `id` as what goes inside an svg of 100 by 100. */
export function scytheArt(id) {
  const pen = flatPen()
  drawScythe(pen, scytheById(id), CUT)
  const [c, s] = [Math.cos(LEAN), Math.sin(LEAN)]
  // Its blade to the left, leaning over.
  let [x0, x1, y0, y1] = [9, -9, 9, -9]
  for (const { points } of pen.shapes) {
    points.forEach(([z, y], i) => {
      const x = -z * c + y * s
      const down = -y * c - z * s
      points[i] = [x, down]
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, down)
      y1 = Math.max(y1, down)
    })
  }
  const size = 91 / Math.max(x1 - x0, y1 - y0)
  const spot = ([x, y]) => `${(50 + (x - (x0 + x1) / 2) * size).toFixed(1)} ${(50 + (y - (y0 + y1) / 2) * size).toFixed(1)}`
  const drawn = pen.shapes.map(({ points, fill }) => ({ fill, d: `M${points.map(spot).join('L')}z` }))
  return `<path d="${drawn.map((p) => p.d).join('')}" fill="${OUT}" stroke="${OUT}" stroke-width="7" stroke-linejoin="round"/>${drawn.map((p) => `<path d="${p.d}" fill="${p.fill}"/>`).join('')}`
}
