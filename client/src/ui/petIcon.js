import { petBoxes } from '../game/pets/designs'

/**
 * A pet's icon, drawn from the same blocks as the one behind you: turned a little to the side,
 * seen from a little above, over one thick dark line round the lot.
 */

const OUT = '#1b1b1f'
const YAW = -0.55
const PITCH = 0.36
const [cy, sy, cp, sp] = [Math.cos(YAW), Math.sin(YAW), Math.cos(PITCH), Math.sin(PITCH)]
/** Where a point of the pet is on the picture (y down), and which way the one looking is. */
const flat = ([x, y, z]) => [x * cy + z * sy, -(y * cp - (z * cy - x * sy) * sp)]
const TO_EYE = [-sy * cp, sp, cy * cp]

const FACES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
]

/** `v` tilted by `turn`, as three's Euler XYZ does it. */
function tilt([x, y, z], [a, b, c]) {
  ;[x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)]
  ;[x, z] = [x * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - x * Math.sin(b)]
  ;[y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)]
  return [x, y, z]
}

/** '#rrggbb' made `k` times as light. */
const shaded = (color, k) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(color.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`

/** A box's corners, the room it takes, and its faces turned to the eye. */
function solid({ at, size, color, glow, turn }) {
  const place = (v) => {
    const p = v.map((k, i) => (k * size[i]) / 2)
    return (turn ? tilt(p, turn) : p).map((k, i) => k + at[i])
  }
  const min = [99, 99, 99]
  const max = [-99, -99, -99]
  for (let i = 0; i < 8; i += 1) {
    place([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]).forEach((k, a) => {
      min[a] = Math.min(min[a], k)
      max[a] = Math.max(max[a], k)
    })
  }
  const faces = []
  for (const out of FACES) {
    const n = turn ? tilt(out, turn) : out
    if (n[0] * TO_EYE[0] + n[1] * TO_EYE[1] + n[2] * TO_EYE[2] < 0.02) continue
    const a = out.findIndex(Boolean)
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => {
      const v = [...out]
      v[(a + 1) % 3] = s
      v[(a + 2) % 3] = t
      return flat(place(v))
    })
    const light = glow ? 1.04 + n[1] * 0.1 : 0.9 + n[1] * 0.28 + n[2] * 0.12 - Math.abs(n[0]) * 0.18
    faces.push({ corners, middle: place(out), fill: shaded(color, light) })
  }
  return { min, max, faces, turned: Boolean(turn), bulk: size[0] * size[1] * size[2] }
}

/** Whether `b` has to be painted after `a`: by the axis they're furthest apart on. */
function covers(b, a) {
  let gap = -99
  let after = false
  for (let k = 0; k < 3; k += 1) {
    const ahead = TO_EYE[k] > 0
    if (b.min[k] - a.max[k] > gap) [gap, after] = [b.min[k] - a.max[k], ahead]
    if (a.min[k] - b.max[k] > gap) [gap, after] = [a.min[k] - b.max[k], !ahead]
  }
  // One in the other, like a stripe round a body: the smaller is what shows.
  return gap > -0.75 ? after : b.bulk < a.bulk
}

/** Back to front. */
function sorted(boxes) {
  const left = new Set(boxes)
  const out = []
  while (left.size) {
    let next = null
    for (const a of left) {
      let free = true
      for (const b of left) if (a !== b && covers(a, b)) free = false
      if (free) {
        next = a
        break
      }
    }
    // Three that each cover the next: the one furthest back.
    if (!next) for (const a of left) if (!next || depth(a) < depth(next)) next = a
    left.delete(next)
    out.push(next)
  }
  return out
}
const depth = ({ min, max }) => TO_EYE.reduce((sum, t, k) => sum + (t * (min[k] + max[k])) / 2, 0)

/** Pet `id` as what goes inside an svg of 100 by 100. */
export function petArt(id) {
  const boxes = petBoxes(id).map(solid)
  // (A stripe's ends are inside the body it goes round.)
  const inside = (p, box) => !box.turned && p.every((k, a) => k > box.min[a] + 0.02 && k < box.max[a] - 0.02)
  const faces = sorted(boxes).flatMap((box) => box.faces.filter(({ middle }) => !boxes.some((other) => other.bulk > box.bulk && inside(middle, other))))
  const xs = faces.flatMap((f) => f.corners.map((c) => c[0]))
  const ys = faces.flatMap((f) => f.corners.map((c) => c[1]))
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const size = 91 / Math.max(x1 - x0, y1 - y0)
  const spot = ([x, y]) => `${(50 + (x - (x0 + x1) / 2) * size).toFixed(1)} ${(50 + (y - (y0 + y1) / 2) * size).toFixed(1)}`
  const drawn = faces.map(({ corners, fill }) => ({ fill, d: `M${corners.map(spot).join('L')}z` }))
  // (A hair of its own colour round each, or the dark shows between them.)
  return `<path d="${drawn.map((p) => p.d).join('')}" fill="${OUT}" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>${drawn.map((p) => `<path d="${p.d}" fill="${p.fill}" stroke="${p.fill}" stroke-width=".5"/>`).join('')}`
}
