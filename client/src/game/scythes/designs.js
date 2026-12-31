/**
 * What the nineteen scythes look like, as strokes of a pen: tubes, blades, shards, balls and
 * veins, all seen from the side as [along the reach, up]. `models.js` has a pen that makes them
 * solid, `ui/scytheIcon.js` one that draws the same thing flat, so an icon always matches.
 *
 * The hand is at [0, 0], the shaft goes up from FOOT to HEAD, and the blade reaches out along +z.
 */

export const FOOT = -1.15
export const HEAD = 2.05

const { PI, sin, cos, atan2, sqrt, min, max, floor, hypot } = Math

const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
/** `a` with `k` of `b` in it. */
export const mix = (a, b, k) => `#${[0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * k).toString(16).padStart(2, '0')).join('')}`
const darker = (c, k = 0.5) => mix(c, '#000000', k)
const lighter = (c, k = 0.4) => mix(c, '#ffffff', k)

/** Across a blade from its back (0) to its edge (1): where the bands meet, and how thick it is there. */
export const BANDS = [0, 0.15, 0.6, 0.82, 1]
const THICK = [0.4, 1, 0.85, 0.4, 0]

/**
 * A blade's course through `points` [z, y, how wide]. `at(k, s)` is the point `k` of the way
 * along and `s` of the way across, as [z, y, half its thickness, which way the blade runs].
 */
export function course(points, thick = 0.12) {
  const last = points.length - 1
  const widest = max(...points.map((p) => p[2]))
  const spot = (u, axis) => {
    const i = min(last - 1, floor(u))
    const t = u - i
    const a = points[max(0, i - 1)][axis]
    const b = points[i][axis]
    const c = points[i + 1][axis]
    const d = points[min(last, i + 2)][axis]
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  }
  return {
    at(k, s) {
      const u = k * last
      const from = max(0, u - 0.05)
      const to = min(last, u + 0.05)
      const dz = spot(to, 0) - spot(from, 0)
      const dy = spot(to, 1) - spot(from, 1)
      const long = hypot(dz, dy) || 1
      const w = max(0, spot(u, 2))
      const off = w * (s - 0.5)
      let band = 0
      while (band < BANDS.length - 2 && s > BANDS[band + 1]) band += 1
      const t = min(1, max(0, (s - BANDS[band]) / (BANDS[band + 1] - BANDS[band])))
      const x = (THICK[band] + (THICK[band + 1] - THICK[band]) * t) * thick * sqrt(w / widest)
      return [spot(u, 0) + (dy / long) * off, spot(u, 1) - (dz / long) * off, x, atan2(dy, dz)]
    },
  }
}

/** The usual crescent, `reach` long and `wide` at its widest; `lift` raises its back. */
const crescent = (reach, wide, drop = 1.15, lift = 0.35, thick) =>
  course(
    [
      [-0.12, HEAD + 0.05, wide * 0.7],
      [reach * 0.3, HEAD + lift * 0.85, wide],
      [reach * 0.65, HEAD + lift * 0.4, wide * 0.9],
      [reach * 0.9, HEAD - drop * 0.42, wide * 0.55],
      [reach, HEAD - drop, 0.02],
    ],
    thick,
  )

/** The shaft: pieces in two colours with rings between them, a foot and a collar under the blade. */
function shaft(pen, foot, { a, b = darker(a, 0.35), ring, r = 0.1, wrap = darker(a), collar = 1.7 }) {
  const lit = lighter(ring)
  const points = [
    [0, foot - 0.16, 0.01, ring],
    [0, foot - 0.02, r * 1.55, lit],
    [0, foot + 0.09, r * 1.35, ring],
    [0, foot + 0.13, r * 0.95, a],
  ]
  const rings = [-0.72, -0.32, 0.32, 0.86, 1.36].filter((y) => y > foot + 0.25)
  rings.forEach((y, i) => {
    points.push([0, y - 0.06, r, ring], [0, y - 0.03, r * 1.4, lit], [0, y + 0.03, r * 1.4, ring], [0, y + 0.06, r * 0.95, y === -0.32 ? wrap : i % 2 ? a : b])
  })
  points.push([0, 1.62, r * 1.05, ring], [0, 1.72, r * collar, lit], [0, 1.8, r * collar, ring], [0, 1.88, r * 1.25, darker(a)], [0, HEAD + 0.12, r * 1.2, a])
  pen.tube(points)
}

/** An eye that looks both ways, with a slit in it. */
function eye(pen, z, y, size, iris, socket) {
  pen.orb(z, y, size * 1.35, size * 0.98, 0.17, socket)
  pen.orb(z, y, size, size * 0.72, 0.215, iris, { glow: true })
  pen.orb(z, y, size * 0.2, size * 0.6, 0.24, '#14060c', { small: true })
  pen.orb(z - size * 0.38, y + size * 0.26, size * 0.16, size * 0.16, 0.235, '#ffffff', { glow: true, small: true })
}

/** `n` shards along a blade from `from` to `to`, out of its back (`s` 0) or its edge (1), leaning to the tip by `lean`. */
function row(pen, c, { n, s = 0, from = 0.1, to = 0.85, long, wide = 0.36, lean = 0.5, color, tip = color, glow = false, thick = 0.07, fade = 0.45 }) {
  for (let i = 0; i < n; i += 1) {
    const f = n > 1 ? i / (n - 1) : 0
    const [z, y, , run] = c.at(from + (to - from) * f, s ? 0.93 : 0.1)
    const size = long * (1 - f * fade)
    pen.shard(z, y, run + (s ? -1 : 1) * (PI / 2 - lean), size, size * wide, color, tip, { glow, thick })
  }
}

/** A glowing crack along a blade, through [how far along, how far across] points. */
const crack = (pen, c, points, wide, color) =>
  pen.vein(points.flatMap(([k, s], i) => (i ? [c.at((k + points[i - 1][0]) / 2, (s + points[i - 1][1]) / 2), c.at(k, s)] : [c.at(k, s)])), wide, color)

const ring = (pen, z, y, size, r, color, glow = true) =>
  pen.tube(Array.from({ length: 15 }, (_, i) => [z + sin((i / 14) * PI * 2) * size, y + cos((i / 14) * PI * 2) * size, r, color]), { glow, sides: 4 })

/** In the order of `SCYTHES` (balance.js); `s` is the scythe there. */
const DESIGNS = {
  /** A branch with a leaf for a blade. */
  farm(pen, foot, s) {
    const bark = '#9a6234'
    const pale = lighter(bark, 0.25)
    const dark = darker(bark, 0.3)
    const wood = [
      [0.05, foot - 0.1, 0.05, dark],
      [0.02, foot + 0.05, 0.13, bark],
      [0.09, -0.66, 0.11, pale],
      [-0.02, -0.25, 0.1, bark],
      [0.02, 0.3, 0.13, dark],
      [0.08, 0.62, 0.1, pale],
      [-0.06, 1.1, 0.11, bark],
      [-0.02, 1.5, 0.14, dark],
      [0.02, 1.85, 0.12, bark],
      [0.2, 2.16, 0.11, pale],
      [0.55, 2.36, 0.07, bark],
      [0.95, 2.38, 0.02, bark],
    ].filter(([, y]) => y > foot + 0.1 || y <= foot + 0.06)
    pen.tube([[-0.04, 1.35, 0.06, dark], [-0.3, 1.62, 0.05, bark], [-0.42, 1.95, 0.01, bark]])
    pen.tube([[0.04, 0.6, 0.05, dark], [0.28, 0.8, 0.04, bark], [0.34, 1, 0.01, bark]])
    const c = course([[0.05, 2.12, 0.12], [0.5, 2.36, 0.6], [1.1, 2.24, 0.74], [1.7, 1.78, 0.46], [2.05, 1.12, 0.01]], 0.09)
    pen.blade(c, { rim: darker(s.blade, 0.3), body: s.blade, lit: lighter(s.blade, 0.25), edge: s.edge })
    crack(pen, c, [[0.05, 0.45], [0.35, 0.42], [0.65, 0.42], [0.93, 0.45]], 0.05, s.edge)
    for (const k of [0.25, 0.42, 0.58, 0.74]) {
      crack(pen, c, [[k, 0.42], [k + 0.1, 0.8]], 0.03, s.edge)
      crack(pen, c, [[k, 0.42], [k + 0.08, 0.14]], 0.03, s.edge)
    }
    pen.tube(wood)
    pen.orb(0.01, 0.98, 0.1, 0.14, 0.13, dark, { small: true })
    pen.orb(0.01, 0.98, 0.05, 0.08, 0.145, pale, { small: true })
    pen.shard(-0.42, 1.9, 2.2, 0.5, 0.26, s.blade, s.edge, { thick: 0.03 })
    pen.shard(-0.3, 1.62, 3, 0.36, 0.2, darker(s.blade, 0.2), s.edge, { thick: 0.03 })
    pen.shard(0.34, 0.98, 0.7, 0.42, 0.22, s.blade, s.edge, { thick: 0.03 })
  },

  /** Horn, leather and a blade still hot from the fire. */
  ember(pen, foot, s) {
    shaft(pen, foot, { a: '#d9a866', b: '#b67c42', ring: '#6b3a1e', wrap: '#5a2c18' })
    const c = crescent(2.1, 0.62, 1.25)
    row(pen, c, { n: 6, from: 0.06, to: 0.8, long: 0.62, lean: 0.95, color: '#ff5a1a', tip: '#ffe45c', glow: true })
    pen.blade(c, { rim: '#8c2410', body: s.blade, lit: '#ffb04a', edge: s.edge, deep: '#d9441a' })
    for (const [k, w] of [[0.2, 0.42], [0.34, 0.3], [0.44, 0.52], [0.57, 0.34], [0.7, 0.46]]) {
      const [z, y, x] = c.at(k, w)
      pen.orb(z, y, 0.07, 0.055, x + 0.02, '#a02c10', { small: true })
    }
    pen.shard(0, HEAD + 0.05, 2.75, 0.75, 0.3, '#d9a866', '#fff0cc', { thick: 0.12 })
    pen.orb(0, HEAD + 0.06, 0.2, 0.22, 0.19, '#6b3a1e')
    pen.orb(0, HEAD + 0.06, 0.11, 0.12, 0.215, '#ffd23a', { glow: true, small: true })
  },

  /** Torn black iron. */
  shadow(pen, foot, s) {
    shaft(pen, foot, { a: '#3a374a', b: '#25232f', ring: '#6f6a88', wrap: '#17151f' })
    for (const y of [0.6, 1.1, 1.52]) pen.shard(-0.06, y, 2.5, 0.34, 0.14, '#25232f', '#8f8aa8', { thick: 0.06 })
    const c = crescent(2.2, 0.66, 1.4, 0.4)
    pen.shard(0.05, HEAD + 0.12, 2.6, 0.95, 0.3, '#25232f', '#8f8aa8', { thick: 0.1 })
    pen.shard(0.05, HEAD - 0.02, 3.5, 0.6, 0.24, '#25232f', '#8f8aa8', { thick: 0.09 })
    pen.blade(c, { rim: '#17151f', body: s.blade, lit: '#77728e', edge: s.edge, deep: '#2b2936', jag: 0.24, steps: 16 })
    crack(pen, c, [[0.08, 0.5], [0.2, 0.35], [0.33, 0.5], [0.46, 0.36], [0.6, 0.48], [0.78, 0.4]], 0.045, s.edge)
    pen.orb(0.02, HEAD + 0.06, 0.2, 0.24, 0.18, '#17151f')
    pen.orb(0.02, HEAD + 0.06, 0.09, 0.13, 0.205, s.edge, { glow: true, small: true })
  },

  /** A wing of ice with a fang at its end. */
  fang(pen, foot, s) {
    shaft(pen, foot, { a: '#bfe6ff', b: '#7db9ee', ring: '#3f74c8', wrap: '#28508f' })
    const c = course([[-0.1, 2.1, 0.5], [0.55, 2.5, 0.85], [1.2, 2.32, 0.85], [1.8, 1.7, 0.5], [2.12, 0.85, 0.01]])
    pen.shard(0.25, HEAD + 0.38, 2.45, 1.05, 0.26, '#7db9ee', '#ffffff', { thick: 0.09 })
    pen.shard(0.1, HEAD + 0.2, 2.85, 0.85, 0.24, '#7db9ee', '#ffffff', { thick: 0.09 })
    pen.shard(0.05, HEAD, 3.3, 0.55, 0.2, '#7db9ee', '#ffffff', { thick: 0.09 })
    row(pen, c, { n: 4, s: 1, from: 0.2, to: 0.62, long: 0.52, wide: 0.42, lean: 0.35, color: s.blade, tip: '#ffffff', glow: true, thick: 0.05 })
    pen.blade(c, { rim: '#3f74c8', body: s.blade, lit: '#c4eaff', edge: s.edge, deep: '#5aa2ec' })
    for (const k of [0.18, 0.36, 0.54]) crack(pen, c, [[k, 0.16], [k + 0.05, 0.5], [k + 0.04, 0.8]], 0.05, '#ffffff')
    pen.orb(0.04, HEAD + 0.12, 0.21, 0.26, 0.19, '#3f74c8')
    pen.orb(0.04, HEAD + 0.12, 0.11, 0.16, 0.215, '#ffffff', { glow: true, small: true })
  },

  /** An eye in a star of gold. */
  watcher(pen, foot, s) {
    const gold = '#f2c074'
    shaft(pen, foot, { a: '#6a2bc0', b: '#4a1a92', ring: gold, wrap: '#2d1260', r: 0.11 })
    const c = crescent(2.25, 0.8, 1.35, 0.4)
    row(pen, c, { n: 3, from: 0.28, to: 0.62, long: 0.55, lean: 0.8, color: '#4a1a92', tip: gold })
    pen.blade(c, { rim: gold, body: s.blade, lit: '#c77dff', edge: s.edge, deep: '#5a1cb0' })
    crack(pen, c, [[0.2, 0.4], [0.32, 0.56], [0.45, 0.32], [0.6, 0.54], [0.72, 0.36], [0.88, 0.5]], 0.06, '#ff9cf4')
    crack(pen, c, [[0.32, 0.56], [0.4, 0.7]], 0.045, '#ff9cf4')
    crack(pen, c, [[0.6, 0.54], [0.67, 0.7]], 0.045, '#ff9cf4')
    pen.shard(0, HEAD + 0.12, PI / 2, 0.82, 0.34, gold, '#fff0d0', { thick: 0.13 })
    pen.shard(0, HEAD + 0.12, PI, 0.85, 0.36, gold, '#fff0d0', { thick: 0.13 })
    pen.shard(0, HEAD + 0.12, -0.5, 0.62, 0.26, gold, '#fff0d0', { thick: 0.13 })
    pen.shard(0, HEAD + 0.12, -2.4, 0.5, 0.24, gold, '#fff0d0', { thick: 0.13 })
    eye(pen, 0, HEAD + 0.12, 0.25, '#e05cff', gold)
  },

  /** It curls up at the end, grinning all along. */
  grin(pen, foot, s) {
    shaft(pen, foot, { a: '#c4182e', b: '#8f1022', ring: '#ffe9dc', wrap: '#4c0a16', r: 0.11 })
    const c = course(
      [[-0.15, 2.05, 0.5], [0.45, 2.45, 0.78], [1.15, 2.5, 0.8], [1.85, 2.08, 0.66], [2.1, 1.42, 0.48], [1.72, 0.98, 0.34], [1.3, 1.16, 0.24], [1.36, 1.52, 0.14], [1.6, 1.5, 0.01]],
      0.15,
    )
    row(pen, c, { n: 7, from: 0.04, to: 0.62, long: 0.42, wide: 0.5, lean: 0.7, color: '#8f1022', tip: '#ff8a7a' })
    row(pen, c, { n: 8, s: 1, from: 0.12, to: 0.62, long: 0.36, wide: 0.5, lean: 0.05, color: '#ffffff', tip: '#fff0dc', thick: 0.06 })
    pen.blade(c, { rim: '#8f1022', body: s.blade, lit: '#ff6a5e', edge: '#6a0818', deep: '#b8142a', steps: 20, dull: true })
    crack(pen, c, [[0.16, 0.34], [0.3, 0.28], [0.44, 0.32], [0.58, 0.3], [0.74, 0.36]], 0.05, '#ffb0a0')
    pen.shard(0, HEAD + 0.1, 2.6, 0.7, 0.32, '#8f1022', '#ff8a7a', { thick: 0.12 })
    eye(pen, 0.3, HEAD + 0.42, 0.17, '#ffe45c', '#6a0818')
  },

  /** Two jaws, open. */
  venom(pen, foot, s) {
    const dark = '#1f4a1a'
    shaft(pen, foot, { a: '#3f8a24', b: dark, ring: '#c8f03a', wrap: '#143010', r: 0.11 })
    for (let y = max(foot + 0.35, 0.45), i = 0; y < 1.6; y += 0.24, i += 1) pen.shard(i % 2 ? 0.07 : -0.07, y, i % 2 ? 0.7 : 2.44, 0.28, 0.14, dark, '#c8f03a', { thick: 0.07 })
    const upper = crescent(2.2, 0.72, 1.1, 0.5, 0.15)
    const lower = course([[-0.05, 1.85, 0.3], [0.5, 1.62, 0.34], [1.05, 1.42, 0.26], [1.42, 1.08, 0.01]], 0.12)
    row(pen, upper, { n: 7, from: 0.04, to: 0.86, long: 0.5, lean: 0.75, color: dark, tip: '#a8e82a' })
    row(pen, upper, { n: 7, s: 1, from: 0.14, to: 0.8, long: 0.44, wide: 0.4, lean: -0.1, color: '#ffffff', tip: '#f4ffc8', thick: 0.06 })
    row(pen, lower, { n: 4, from: 0.3, to: 0.85, long: 0.3, wide: 0.45, lean: 0.1, color: '#ffffff', tip: '#f4ffc8', thick: 0.05 })
    pen.blade(lower, { rim: '#c8f03a', body: '#3f8a24', lit: '#2c6a1c', edge: dark, steps: 6, dull: true })
    pen.blade(upper, { rim: dark, body: s.blade, lit: '#8dea3a', edge: s.edge, deep: '#256a1c' })
    crack(pen, upper, [[0.34, 0.36], [0.46, 0.52], [0.58, 0.34], [0.72, 0.5], [0.86, 0.4]], 0.055, '#eaff6a')
    pen.shard(0, HEAD + 0.25, 2.5, 0.8, 0.28, dark, '#a8e82a', { thick: 0.12 })
    eye(pen, 0.34, HEAD + 0.36, 0.19, '#f4ff3a', dark)
  },

  /** A fan of ice. */
  glacier(pen, foot, s) {
    shaft(pen, foot, { a: '#2f6ed0', b: '#1f4c9c', ring: '#9fe8ff', wrap: '#143468', r: 0.11 })
    pen.shard(0, foot + 0.05, -PI / 2, 0.62, 0.3, '#5cc8ff', '#ffffff', { glow: true, thick: 0.13 })
    const c = crescent(2.3, 0.6, 1.5, 0.55)
    // Feathers, the longest in the middle.
    for (let i = 0; i < 8; i += 1) {
      const k = 0.08 + i * 0.105
      const [z, y, , run] = c.at(k, 0.2)
      const long = 0.55 + sin((i / 7) * PI) * 0.5
      pen.shard(z, y, run + 1.15 - i * 0.06, long, 0.24, i % 2 ? '#4fb4ff' : '#8adcff', '#ffffff', { glow: i % 2 === 0, thick: 0.07 })
    }
    row(pen, c, { n: 5, s: 1, from: 0.22, to: 0.74, long: 0.4, wide: 0.4, lean: 0.4, color: '#8adcff', tip: '#ffffff', glow: true, thick: 0.05 })
    pen.blade(c, { rim: '#2f8ae8', body: s.blade, lit: '#c8f4ff', edge: s.edge, deep: '#3fa4f4' })
    crack(pen, c, [[0.15, 0.4], [0.4, 0.36], [0.65, 0.4], [0.9, 0.46]], 0.06, '#ffffff')
    pen.shard(0, HEAD, 2.3, 1, 0.3, '#4fb4ff', '#ffffff', { glow: true, thick: 0.12 })
    pen.shard(0, HEAD, 2.95, 0.7, 0.26, '#8adcff', '#ffffff', { glow: true, thick: 0.12 })
    pen.orb(0, HEAD + 0.05, 0.22, 0.26, 0.19, '#1f4c9c')
    pen.shard(0, HEAD - 0.16, PI / 2, 0.42, 0.24, '#ffffff', '#c8f4ff', { glow: true, thick: 0.225 })
  },

  /** A furnace with teeth. */
  inferno(pen, foot, s) {
    const coal = '#3a120a'
    shaft(pen, foot, { a: '#5c1c0c', b: coal, ring: '#ff9a2a', wrap: '#200a06', r: 0.115 })
    const c = crescent(2.35, 0.86, 1.4, 0.45, 0.15)
    row(pen, c, { n: 8, from: 0.03, to: 0.86, long: 0.98, wide: 0.32, lean: 1, color: '#ff4a12', tip: '#ffd23a', glow: true })
    row(pen, c, { n: 7, from: 0.08, to: 0.8, long: 0.6, wide: 0.36, lean: 0.75, color: '#ffa52a', tip: '#fff6b0', glow: true, thick: 0.1 })
    row(pen, c, { n: 7, s: 1, from: 0.14, to: 0.78, long: 0.42, wide: 0.42, lean: 0, color: '#fff2d0', tip: '#ffffff', thick: 0.06 })
    pen.blade(c, { rim: '#ff7a1f', body: '#8c2410', lit: s.blade, edge: s.edge, deep: coal })
    crack(pen, c, [[0.12, 0.3], [0.24, 0.52], [0.36, 0.3], [0.5, 0.54], [0.64, 0.3], [0.78, 0.5], [0.9, 0.4]], 0.075, '#ffc23a')
    crack(pen, c, [[0.24, 0.52], [0.3, 0.72]], 0.05, '#ffc23a')
    crack(pen, c, [[0.5, 0.54], [0.56, 0.72]], 0.05, '#ffc23a')
    pen.shard(0, HEAD + 0.15, 2.5, 0.95, 0.34, coal, '#ff7a1f', { thick: 0.14 })
    pen.shard(0, HEAD, 3.3, 0.6, 0.28, coal, '#ff7a1f', { thick: 0.13 })
    eye(pen, 0.1, HEAD + 0.18, 0.22, '#ffe45c', coal)
  },

  /** A golden claw that holds the lightning. */
  storm(pen, foot, s) {
    const rock = '#6a5a4a'
    shaft(pen, foot, { a: '#c98a1c', b: '#8f5a14', ring: '#ffe88a', wrap: '#4a3318', r: 0.115 })
    const c = crescent(2.35, 0.66, 1.4, 0.45)
    for (let i = 0; i < 7; i += 1) {
      const [z, y, , run] = c.at(0.12 + i * 0.115, 0.85)
      pen.shard(z, y, run - 1.05, 0.72 - i * 0.05, 0.24, i % 2 ? '#ffb52a' : '#ffd84a', '#fffbe0', { glow: true, thick: 0.06 })
    }
    pen.blade(c, { rim: '#a86a14', body: s.blade, lit: '#fff08a', edge: s.edge, deep: '#e09a1c' })
    crack(pen, c, [[0.06, 0.34], [0.2, 0.5], [0.24, 0.26], [0.42, 0.52], [0.46, 0.26], [0.64, 0.52], [0.68, 0.28], [0.9, 0.46]], 0.075, '#ffffff')
    // Three prongs of rock round it.
    for (const [z, y, tilt, long] of [[-0.12, HEAD + 0.1, 1.95, 1.05], [0.12, HEAD + 0.2, 1.35, 0.95], [-0.15, HEAD - 0.02, 2.75, 0.85]]) {
      pen.shard(z, y, tilt, long, 0.34, rock, '#ffe88a', { thick: 0.15 })
      pen.shard(z, y, tilt, long * 0.72, 0.13, '#ffc62a', '#ffffff', { glow: true, thick: 0.165 })
    }
    pen.orb(0, HEAD + 0.08, 0.24, 0.24, 0.21, '#fff7c4', { glow: true })
  },

  /** A round hook about a trapped soul. */
  soul(pen, foot, s) {
    shaft(pen, foot, { a: '#4a1a86', b: '#2e0f5c', ring: '#c98aff', wrap: '#1c0838', r: 0.12 })
    const cy = HEAD + 0.62
    const c = course([[-0.35, 2.05, 0.3], [-0.72, 2.6, 0.5], [-0.35, 3.18, 0.56], [0.4, 3.3, 0.6], [1.15, 2.95, 0.62], [1.75, 2.2, 0.46], [2, 1.3, 0.01]], 0.15)
    row(pen, c, { n: 7, from: 0.12, to: 0.85, long: 0.5, lean: 0.75, color: '#2e0f5c', tip: '#e0a8ff' })
    pen.blade(c, { rim: '#2e0f5c', body: s.blade, lit: '#b06cff', edge: s.edge, deep: '#5a22b0', steps: 18 })
    crack(pen, c, [[0.36, 0.36], [0.46, 0.54], [0.56, 0.34], [0.68, 0.52], [0.84, 0.42]], 0.06, '#f0c4ff')
    pen.shard(0.12, HEAD + 0.02, 0.5, 0.62, 0.26, '#2e0f5c', '#e0a8ff', { thick: 0.12 })
    pen.orb(0.02, cy, 0.42, 0.42, 0.4, '#a03cff', { glow: true })
    pen.orb(0.02, cy, 0.3, 0.27, 0.48, '#f4d8ff', { glow: true })
    // Its face.
    for (const d of [-0.1, 0.1]) pen.orb(0.02 + d, cy + 0.05, 0.05, 0.085, 0.5, '#2a0a50', { small: true })
    pen.orb(0.02, cy - 0.11, 0.05, 0.06, 0.5, '#2a0a50', { small: true })
  },

  /** White feathers and a red moon. */
  blood(pen, foot, s) {
    const white = '#fff0ee'
    shaft(pen, foot, { a: '#7a0c1e', b: '#3c0812', ring: '#ff9aa4', wrap: '#1c0a10', r: 0.12 })
    ring(pen, 0, HEAD + 0.42, 0.6, 0.09, '#ff3a52')
    const c = crescent(2.4, 0.78, 1.5, 0.45)
    const back = course([[0.1, 2.1, 0.4], [-0.45, 2.25, 0.52], [-1, 1.98, 0.36], [-1.3, 1.45, 0.01]])
    for (let i = 0; i < 9; i += 1) {
      const [z, y, , run] = c.at(0.1 + i * 0.092, 0.15)
      pen.shard(z, y, run + 0.95, 0.86 - i * 0.045, 0.22, i % 2 ? '#ff5a6c' : white, white, { thick: 0.06 })
    }
    pen.blade(back, { rim: s.edge, body: '#7a0c1e', lit: s.blade, edge: white, steps: 7, flip: true })
    pen.blade(c, { rim: white, body: s.blade, lit: '#ff4a5e', edge: s.edge, deep: '#7a0c1e', jag: 0.1, steps: 14 })
    crack(pen, c, [[0.16, 0.32], [0.3, 0.52], [0.44, 0.32], [0.58, 0.52], [0.74, 0.36], [0.9, 0.48]], 0.06, '#ffd0d4')
    pen.orb(0, HEAD + 0.42, 0.34, 0.34, 0.24, '#ff2f4a', { glow: true })
    pen.orb(-0.08, HEAD + 0.5, 0.18, 0.18, 0.26, '#ffb0b8', { glow: true, small: true })
  },

  /** A crown on it, and a blade for either hand. */
  royal(pen, foot, s) {
    const violet = '#7a2bd8'
    shaft(pen, foot, { a: violet, b: '#54189c', ring: '#ffd23a', wrap: '#34106a', r: 0.12, collar: 2 })
    const c = crescent(2.45, 0.86, 1.4, 0.35, 0.15)
    const back = course([[0.1, 2.05, 0.5], [-0.55, 2.3, 0.72], [-1.2, 2, 0.5], [-1.55, 1.35, 0.01]], 0.15)
    row(pen, c, { n: 4, from: 0.3, to: 0.76, long: 0.52, lean: 0.7, color: '#d98a10', tip: s.edge })
    pen.blade(back, { rim: '#c47a0c', body: s.blade, lit: '#ffe27a', edge: s.edge, deep: '#e8a01c', steps: 8, flip: true })
    pen.blade(c, { rim: '#c47a0c', body: s.blade, lit: '#ffe27a', edge: s.edge, deep: '#e8a01c' })
    for (const [k, size] of [[0.3, 0.17], [0.48, 0.14], [0.64, 0.11]]) {
      const [z, y, x] = c.at(k, 0.4)
      pen.orb(z, y, size * 1.2, size, x + 0.02, '#8a4a08', { small: true })
      pen.orb(z, y, size * 0.85, size * 0.7, x + 0.06, k === 0.48 ? '#ff4fb8' : '#a04cff', { glow: true, small: true })
    }
    // The crown.
    pen.tube([[0, HEAD + 0.38, 0.2, '#d98a10'], [0, HEAD + 0.42, 0.33, '#ffe27a'], [0, HEAD + 0.52, 0.33, s.blade], [0, HEAD + 0.62, 0.29, '#c47a0c'], [0, HEAD + 0.64, 0.05, '#c47a0c']], { sides: 8 })
    for (const [d, tilt, long] of [[-0.27, 1.9, 0.5], [0, PI / 2, 0.66], [0.27, 1.24, 0.5]]) {
      pen.shard(d, HEAD + 0.55, tilt, long, 0.24, s.blade, '#fff7c4', { thick: 0.12 })
      pen.orb(d + cos(tilt) * long, HEAD + 0.55 + sin(tilt) * long, 0.07, 0.07, 0.07, '#ff4fb8', { glow: true, small: true })
    }
    pen.orb(0, HEAD + 0.12, 0.27, 0.3, 0.22, '#d98a10')
    pen.orb(0, HEAD + 0.12, 0.18, 0.21, 0.25, '#a04cff', { glow: true })
    pen.orb(-0.06, HEAD + 0.2, 0.05, 0.05, 0.255, '#ffffff', { glow: true, small: true })
  },

  /** Breaking up, and held together by nothing. */
  void(pen, foot, s) {
    const night = '#1c0f3c'
    shaft(pen, foot, { a: '#34206c', b: night, ring: '#5cf0ff', wrap: '#0c0618', r: 0.115 })
    const c = crescent(2.5, 0.92, 1.55, 0.5, 0.14)
    // Pieces that came off, still along.
    for (const [k, off, long] of [[0.2, 0.42, 0.42], [0.36, 0.55, 0.52], [0.52, 0.48, 0.42], [0.68, 0.42, 0.34]]) {
      const [z, y, , run] = c.at(k, 0)
      const out = run + PI / 2
      pen.shard(z + cos(out) * off * 0.5, y + sin(out) * off * 0.5, out - 0.5, long, 0.24, s.blade, s.edge, { glow: true, thick: 0.08 })
    }
    row(pen, c, { n: 4, s: 1, from: 0.24, to: 0.7, long: 0.46, wide: 0.36, lean: 0.55, color: night, tip: '#5cf0ff', thick: 0.06 })
    pen.blade(c, { rim: s.edge, body: '#2c1668', lit: s.blade, edge: '#5cf0ff', deep: '#0c0618', jag: 0.12, steps: 14 })
    crack(pen, c, [[0.14, 0.3], [0.26, 0.54], [0.38, 0.34], [0.5, 0.56], [0.64, 0.32], [0.76, 0.52], [0.9, 0.4]], 0.07, s.edge)
    for (const [k, w] of [[0.22, 0.28], [0.33, 0.6], [0.46, 0.28], [0.58, 0.62], [0.72, 0.28]]) {
      const [z, y, x] = c.at(k, w)
      pen.orb(z, y, 0.035, 0.035, x + 0.03, '#ffffff', { glow: true, small: true })
    }
    pen.shard(0, HEAD + 0.1, 2.35, 1.15, 0.32, night, s.edge, { thick: 0.13 })
    pen.shard(0, HEAD + 0.02, 3.05, 0.8, 0.28, night, s.edge, { thick: 0.13 })
    ring(pen, 0, HEAD + 0.14, 0.4, 0.05, '#5cf0ff')
    pen.orb(0, HEAD + 0.14, 0.27, 0.27, 0.25, '#0c0618')
    pen.orb(0, HEAD + 0.14, 0.12, 0.12, 0.27, s.edge, { glow: true, small: true })
  },

  /** A white wing, a halo, and the black feathers it fell with. */
  angel(pen, foot, s) {
    const gold = '#ffc84a'
    shaft(pen, foot, { a: '#fff6e8', b: '#e8d8c4', ring: gold, wrap: '#c08a2c', r: 0.11, collar: 1.9 })
    const c = crescent(2.4, 0.62, 1.5, 0.6)
    for (let i = 0; i < 10; i += 1) {
      const [z, y, , run] = c.at(0.03 + i * 0.09, 0.3)
      pen.shard(z, y, run + 1.3 - i * 0.05, 1.2 - i * 0.07, 0.26, i % 3 === 2 ? '#4a3a5c' : '#e8e4f8', i % 3 === 2 ? '#1c1428' : '#ffffff', { thick: 0.05 })
    }
    for (let i = 0; i < 7; i += 1) {
      const [z, y, , run] = c.at(0.08 + i * 0.11, 0.3)
      pen.shard(z, y, run + 1.05, 0.66 - i * 0.04, 0.24, '#ffffff', s.edge, { glow: true, thick: 0.09 })
    }
    pen.blade(c, { rim: gold, body: '#f4f0ff', lit: '#ffffff', edge: s.edge, deep: '#d8d0f0' })
    crack(pen, c, [[0.16, 0.42], [0.4, 0.4], [0.64, 0.42], [0.88, 0.46]], 0.05, gold)
    pen.shard(-0.05, HEAD + 0.05, 2.6, 0.85, 0.28, '#ffffff', s.edge, { thick: 0.1 })
    pen.shard(-0.05, HEAD - 0.02, 3.15, 0.62, 0.24, '#4a3a5c', '#1c1428', { thick: 0.1 })
    ring(pen, -0.05, HEAD + 0.98, 0.32, 0.05, '#fff0a0')
    pen.orb(0, HEAD + 0.08, 0.22, 0.26, 0.19, gold)
    pen.orb(0, HEAD + 0.08, 0.12, 0.17, 0.215, '#ff8ae0', { glow: true, small: true })
  },

  /** The one on the poster: black blood, burning cracks and an eye that never shuts. */
  corrupted(pen, foot, s) {
    const black = '#2a0612'
    shaft(pen, foot, { a: '#4c0a1e', b: black, ring: '#c4183a', wrap: '#14030a', r: 0.13 })
    const c = course([[-0.35, 2.12, 0.6], [0.35, 2.5, 1.02], [1.15, 2.46, 0.92], [1.95, 1.95, 0.58], [2.6, 1, 0.01]], 0.18)
    pen.shard(-0.1, HEAD + 0.3, 2.35, 1.1, 0.36, black, s.edge, { thick: 0.16 })
    pen.shard(-0.15, HEAD + 0.1, 2.95, 0.98, 0.36, black, s.edge, { thick: 0.16 })
    pen.shard(-0.12, HEAD - 0.12, 3.75, 0.9, 0.32, black, s.edge, { thick: 0.15 })
    row(pen, c, { n: 5, from: 0.3, to: 0.82, long: 0.52, lean: 0.85, color: black, tip: s.edge, thick: 0.1 })
    pen.blade(c, { rim: '#a01230', body: '#4c0a1e', lit: '#8c1230', edge: s.edge, deep: black, steps: 16 })
    crack(pen, c, [[0.34, 0.26], [0.42, 0.5], [0.52, 0.28], [0.62, 0.52], [0.74, 0.3], [0.86, 0.5], [0.96, 0.45]], 0.075, '#ff6a7a')
    crack(pen, c, [[0.42, 0.5], [0.46, 0.72]], 0.05, '#ff6a7a')
    crack(pen, c, [[0.62, 0.52], [0.66, 0.72]], 0.05, '#ff6a7a')
    crack(pen, c, [[0.3, 0.7], [0.34, 0.26], [0.26, 0.14]], 0.05, '#ff6a7a')
    // The socket's lids, then the eye.
    pen.shard(-0.32, HEAD + 0.22, 0.42, 0.95, 0.3, '#14030a', '#c4183a', { thick: 0.215 })
    pen.shard(0.62, HEAD + 0.2, 3.5, 0.95, 0.28, '#14030a', '#c4183a', { thick: 0.2 })
    eye(pen, 0.14, HEAD + 0.26, 0.29, '#ff2a40', '#14030a')
  },

  /** The sun coming up behind a blade of white gold. */
  dawn(pen, foot, s) {
    shaft(pen, foot, { a: '#fff3d8', b: '#ffcf6a', ring: '#ff9a2e', wrap: '#c4182e', r: 0.12, collar: 2 })
    const c = crescent(2.5, 0.9, 1.45, 0.5, 0.15)
    const cy = HEAD + 0.5
    // Its rays, long and short.
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * PI * 2 + 0.2
      pen.shard(cos(a) * 0.36, cy + sin(a) * 0.36, a, i % 2 ? 0.42 : 0.72, 0.24, '#ff9a2e', '#fff2a8', { glow: true, thick: 0.06 })
    }
    row(pen, c, { n: 5, from: 0.26, to: 0.84, long: 0.5, lean: 0.75, color: '#ff9a2e', tip: '#fff7d0' })
    pen.blade(c, { rim: '#e8881c', body: s.blade, lit: '#fff0b8', edge: s.edge, deep: '#ffb43a', steps: 16 })
    crack(pen, c, [[0.24, 0.4], [0.4, 0.46], [0.56, 0.4], [0.72, 0.46], [0.9, 0.44]], 0.06, '#ff7a2e')
    pen.orb(0, cy, 0.42, 0.42, 0.26, '#ff9a2e')
    pen.orb(0, cy, 0.33, 0.33, 0.3, '#fff2a8', { glow: true })
    pen.orb(-0.09, cy + 0.1, 0.09, 0.09, 0.31, '#ffffff', { glow: true, small: true })
  },

  /** A black moon before a burning ring. */
  eclipse(pen, foot, s) {
    const night = '#140c24'
    shaft(pen, foot, { a: s.blade, b: night, ring: '#ffb03a', wrap: '#5a1a0c', r: 0.12, collar: 1.9 })
    const c = course([[-0.4, 2.1, 0.45], [-0.5, 2.75, 0.62], [0.05, 3.3, 0.72], [0.9, 3.3, 0.78], [1.7, 2.7, 0.7], [2.2, 1.8, 0.4], [2.35, 0.95, 0.01]], 0.15)
    row(pen, c, { n: 8, from: 0.14, to: 0.86, long: 0.46, wide: 0.4, lean: 0.6, color: '#ff7a1f', tip: '#fff0a0', glow: true })
    pen.blade(c, { rim: '#ff8a2a', body: s.blade, lit: '#4a3470', edge: s.edge, deep: night, steps: 18 })
    crack(pen, c, [[0.2, 0.34], [0.32, 0.54], [0.44, 0.34], [0.58, 0.54], [0.72, 0.36], [0.88, 0.48]], 0.055, '#ffb03a')
    const [z, y] = [0.42, HEAD + 0.42]
    ring(pen, z, y, 0.5, 0.085, '#ffd86a')
    ring(pen, z, y, 0.62, 0.035, '#ff7a1f')
    pen.orb(z, y, 0.46, 0.46, 0.22, night)
    pen.orb(z + 0.32, y + 0.32, 0.12, 0.12, 0.2, '#ffffff', { glow: true, small: true })
    pen.shard(0, HEAD + 0.06, 2.8, 0.9, 0.3, night, '#ff9a2e', { thick: 0.13 })
  },

  /** Two blades of broken sky, and a world breaking up between them. */
  worldend(pen, foot, s) {
    const deep = '#0a2c4c'
    shaft(pen, foot, { a: '#1a5c8c', b: deep, ring: '#ff5af0', wrap: '#3a0c4a', r: 0.13, collar: 2 })
    const c = crescent(2.7, 1.02, 1.6, 0.55, 0.16)
    const back = course([[0, 2.1, 0.5], [-0.6, 2.5, 0.72], [-1.25, 2.4, 0.56], [-1.7, 1.8, 0.01]], 0.14)
    for (const [k, off, long] of [[0.22, 0.52, 0.5], [0.4, 0.62, 0.6], [0.58, 0.56, 0.48], [0.76, 0.46, 0.36]]) {
      const [z, y, , run] = c.at(k, 0)
      const out = run + PI / 2
      pen.shard(z + cos(out) * off * 0.5, y + sin(out) * off * 0.5, out - 0.45, long, 0.3, '#5cf0ff', '#ffffff', { glow: true, thick: 0.08 })
    }
    pen.blade(back, { rim: deep, body: '#8a1fb8', lit: '#d04cf0', edge: '#ffc4fa', deep: '#4a0c70', steps: 8, flip: true, jag: 0.08 })
    pen.blade(c, { rim: deep, body: s.blade, lit: '#7af4ff', edge: s.edge, deep: '#0c6a9c', jag: 0.12, steps: 16 })
    crack(pen, c, [[0.12, 0.34], [0.24, 0.56], [0.36, 0.32], [0.5, 0.56], [0.64, 0.34], [0.78, 0.54], [0.92, 0.42]], 0.075, '#ffffff')
    crack(pen, back, [[0.15, 0.45], [0.5, 0.5], [0.85, 0.45]], 0.06, '#ffc4fa')
    // The world.
    const y = HEAD + 0.5
    pen.orb(0, y, 0.44, 0.44, 0.34, '#1f7ae8')
    pen.orb(-0.14, y + 0.12, 0.2, 0.15, 0.37, '#4fdc5a', { small: true })
    pen.orb(0.17, y - 0.12, 0.16, 0.13, 0.37, '#4fdc5a', { small: true })
    ring(pen, 0, y, 0.6, 0.045, '#ff5af0')
    pen.shard(0.05, y + 0.45, PI / 2, 0.6, 0.3, '#ff5af0', '#ffffff', { glow: true, thick: 0.1 })
  },
}

/** Draws scythe `s` (balance.js) with `pen`; `foot` is how far down the shaft goes. */
export function drawScythe(pen, s, foot = FOOT) {
  DESIGNS[s.id](pen, foot, s)
}
