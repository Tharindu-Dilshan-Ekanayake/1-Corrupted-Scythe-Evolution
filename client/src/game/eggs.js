import { BufferAttribute, BufferGeometry } from 'three'

import { toColor } from './blocks'
import { STYLE } from './materials'

/**
 * The eggs, as flat faces: rock broken into plates over a glowing core, or scales. The lobby's
 * eggs are made of these faces and so are their icons (ui/eggIcon.js): change one, both follow.
 *
 * An egg is about 2 wide and 2.6 high, its middle at 0. A face: { points, normal, color, glow, side }, turned
 * outwards; `side` ones are the walls of a crack.
 */

/** `plates` light and dark, `core` what shows in the cracks, dim and bright. */
const LOOKS = {
  grave: { seed: 5, plates: ['#a9b6c6', '#8593a8'], low: '#7d8aa2', side: '#4c566c', core: ['#262c3c', '#323a4e'], moss: '#6ee01e' },
  shadow: { seed: 11, plates: ['#5a3cf0', '#4526cc'], low: '#2a1490', side: '#25107a', core: ['#8a2cff', '#f08cff'], glow: true },
  crimson: { seed: 23, plates: ['#d0202c', '#98141f'], low: '#380a14', side: '#30060c', core: ['#ff2a1a', '#ffb03a'], glow: true },
  void: { scales: true, plates: ['#6a22b8', '#4a1690'], low: '#1a0a34', core: ['#12061e', '#12061e'], edge: ['#ff6cf4', '#c026e0'] },
}

const { cos, sin, PI, sqrt } = Math
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => a.map((k) => k / Math.hypot(...a))
const mix = (a, b, t) => a.map((k, i) => k + (b[i] - k) * t)
const middleOf = (points) => [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length)
const hex = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
const blend = (a, b, t) => `#${mix(hex(a), hex(b), Math.min(1, Math.max(0, t))).map((k) => Math.round(k).toString(16).padStart(2, '0')).join('')}`

/** The same numbers every time for the same egg. */
function dice(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

/** Where direction `d` comes out of the egg, `out` off its shell: narrower towards the top. */
const onEgg = (d, out = 0) => [d[0] * (1 - 0.24 * d[1]) * (1 + out), d[1] * 1.3 * (1 + out * 0.8), d[2] * (1 - 0.24 * d[1]) * (1 + out)]
const facing = (angle, y) => [cos(angle) * sqrt(1 - y * y), y, sin(angle) * sqrt(1 - y * y)]

/** The way `points` face, away from `from`; the points put in order for it. */
function turned(points, from) {
  const n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])))
  return dot(n, sub(middleOf(points), from)) < 0 ? { points: [...points].reverse(), normal: n.map((k) => -k) } : { points, normal: n }
}

/** The shell under it all, brighter here and there. */
function core(add, [dim, bright], glow, seed) {
  const [around, rows] = [10, 7]
  const at = (i, k) => facing((i / around) * PI * 2, cos((k / rows) * PI))
  for (let k = 0; k < rows; k += 1) {
    for (let i = 0; i < around; i += 1) {
      const corners = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)].filter((_, c) => !(k === 0 && c === 1) && !(k === rows - 1 && c === 3))
      add(corners.map((d) => onEgg(d, 0.01)), blend(dim, bright, 0.5 + 0.7 * sin(i * 2.1 + seed) * cos(k * 1.7 + i)), { glow })
    }
  }
}

/** Seeds spread over a ball, and round each the corners of the plate it gets (a Voronoi diagram). */
function plates(count, random) {
  const seeds = Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count
    return unit(facing(i * 2.39996 + random() * 0.5, y).map((k) => k + (random() - 0.5) * 0.34))
  })
  const cells = seeds.map(() => [])
  for (let a = 0; a < count; a += 1) {
    for (let b = a + 1; b < count; b += 1) {
      for (let c = b + 1; c < count; c += 1) {
        const n = unit(cross(sub(seeds[b], seeds[a]), sub(seeds[c], seeds[a])))
        for (const v of [n, n.map((k) => -k)]) {
          const reach = dot(v, seeds[a]) + 1e-9
          if (seeds.every((s) => dot(v, s) <= reach)) [a, b, c].forEach((i) => cells[i].push(v))
        }
      }
    }
  }
  return cells.map((corners, i) => {
    const side = unit(cross(seeds[i], [0.3, 1, 0.2]))
    const up = cross(side, seeds[i])
    return corners.sort((p, q) => Math.atan2(dot(p, up), dot(p, side)) - Math.atan2(dot(q, up), dot(q, side)))
  })
}

function rock(add, look) {
  const random = dice(look.seed)
  const corners = []
  for (const cell of plates(20, random)) {
    const middle = unit(middleOf(cell))
    const high = 0.075 + random() * 0.035
    const shade = blend(look.plates[0], look.plates[1], random())
    const color = blend(look.low, shade, 0.62 + middle[1] * 0.75)
    // Towards the middle by as much all round, so the cracks are as wide everywhere.
    const inwards = (d, by) => unit(mix(d, middle, Math.min(0.5, by / Math.hypot(...sub(d, middle)))))
    const top = cell.map((d) => onEgg(inwards(d, 0.082), high))
    const foot = cell.map((d) => onEgg(inwards(d, 0.03), 0))
    const peak = onEgg(middle, high + 0.03)
    cell.forEach((d, i) => {
      const next = (i + 1) % cell.length
      add([foot[i], foot[next], top[next], top[i]], look.side, { from: peak, side: true })
    })
    cell.forEach((d, i) => add([peak, top[i], top[(i + 1) % cell.length]], blend(color, '#ffffff', random() * 0.09)))
    corners.push(...cell)
  }
  if (!look.moss) return
  // Moss in some of the cracks, hanging down in points.
  const spots = []
  for (const d of corners) if (d[1] > -0.55 && d[1] < 0.75 && spots.every((s) => dot(s, d) < 0.45)) spots.push(d)
  for (const d of spots) {
    const angle = Math.atan2(d[2], d[0])
    const p = (a, y, out) => onEgg(facing(angle + a, Math.max(-0.98, Math.min(0.98, d[1] + y))), out)
    for (const [a, w, long] of [[-0.17, 0.1, 0.16], [0, 0.12, 0.27], [0.17, 0.1, 0.13]]) add([p(a - w, 0.05, 0.13), p(a + w, 0.05, 0.13), p(a, -long, 0.12)], look.moss, {})
    add([p(-0.27, 0.05, 0.13), p(0, 0.14, 0.11), p(0.27, 0.05, 0.13)], blend(look.moss, '#ffffff', 0.25), {})
  }
}

/** Rows of scales from the bottom up, each over the one below, their edges alight. */
function scales(add, look) {
  const rows = 8
  for (let r = 0; r < rows; r += 1) {
    const lat = (t) => cos(PI * (1 - Math.min(0.995, Math.max(0.02, (r + t) / rows))))
    const count = Math.max(4, Math.round(10 * sqrt(1 - lat(0.5) ** 2)))
    const wide = PI / count
    for (let i = 0; i < count; i += 1) {
      const angle = ((i + (r % 2) / 2) / count) * PI * 2
      const p = (a, t, out) => onEgg(facing(angle + a * wide, lat(t)), out)
      const [left, right, tip] = [p(-1, 0.42, 0.07), p(1, 0.42, 0.07), p(0, -0.24, 0.14)]
      const [topL, topR, ridge] = [p(-0.8, 1.25, 0), p(0.8, 1.25, 0), p(0, 0.55, 0.13)]
      const color = blend(look.low, look.plates[i % 2], -0.05 + (r / rows) * 1.1)
      const edge = blend(look.edge[1], look.edge[0], r / rows)
      // The light runs along underneath, a little further down than the scale.
      add([left, tip, p(0, -0.42, 0.06), p(-1, 0.24, 0.02)], edge, { glow: true })
      add([tip, right, p(1, 0.24, 0.02), p(0, -0.42, 0.06)], edge, { glow: true })
      add([topL, ridge, left], blend(color, '#ffffff', 0.05))
      add([topL, topR, ridge], blend(color, '#ffffff', 0.1))
      add([left, ridge, tip], color)
      add([ridge, right, tip], blend(color, '#000000', 0.18))
      add([topR, right, ridge], color)
    }
  }
}

const made = new Map()
/** Every face of egg `id`, the ones underneath first. */
export function eggFaces(id) {
  if (made.has(id)) return made.get(id)
  const look = LOOKS[id]
  const faces = []
  const add = (points, color, { glow = false, from = [0, 0, 0], side = false } = {}) => faces.push({ ...turned(points, from), color, glow, side })
  core(add, look.core, look.glow, look.seed ?? 0)
  if (look.scales) scales(add, look)
  else rock(add, look)
  made.set(id, faces)
  return faces
}

/** Egg `id` for a PropBuilder's addPainted. */
export function eggGeometry(id) {
  const position = []
  const normal = []
  const color = []
  const style = []
  const index = []
  for (const { points, normal: n, color: value, glow } of eggFaces(id)) {
    // (Nobody sees what it stands on.)
    if (n[1] < -0.86) continue
    const first = style.length
    const c = toColor(value)
    for (const p of points) {
      position.push(...p)
      normal.push(...n)
      color.push(c.r, c.g, c.b)
      style.push(glow ? STYLE.GLOW : STYLE.SMOOTH)
    }
    for (let i = 2; i < points.length; i += 1) index.push(first, first + i - 1, first + i)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(color), 3))
  g.setAttribute('aStyle', new BufferAttribute(new Float32Array(style), 1))
  g.setIndex(index)
  return g
}
