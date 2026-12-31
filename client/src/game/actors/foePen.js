import { BufferAttribute, BufferGeometry, ExtrudeGeometry, LatheGeometry, Matrix4, Euler, Shape, ShapeUtils, SphereGeometry, Vector2, Vector3 } from 'three'

import { toColor } from '../blocks'
import { STYLE } from '../materials'

/**
 * The pen the foes are drawn with (foeLooks.js): flat bricks, round shapes, bent horns and cut
 * plates, all written into one geometry. Arms and legs turn in the vertex shader (`petHead` in
 * materials.js), by `aJoint`. Metres, feet at 0, facing +Z, the right side at -x.
 */

/** What turns: its number in the shader, and where it turns. An arm or a leg is drawn from there. */
const PARTS = {
  body: [0, 0, 0, 0],
  legL: [4, 0.25, 0.96, 0],
  legR: [5, -0.25, 0.96, 0],
  armR: [7, -0.74, 1.68, 0],
  armL: [8, 0.74, 1.68, 0],
}
/** The head: how wide, and where it stands. Faces are drawn round it. */
export const HEAD = { r: 0.31, y: 1.92 }
/** What golden ones are made of, but for what they keep. */
const GOLD = '#ffd034'
/** Bricks are a little darker below. */
const FOOT_SHADE = 0.82

const _m = new Matrix4()
const _e = new Euler()
const _a = new Vector3()
const _b = new Vector3()
const _side = new Vector3()
const _up = new Vector3()

/** A brick with its edges cut off. */
function brickGeometry(w, h, d, cut) {
  const at = []
  const normals = []
  const half = [w / 2, h / 2, d / 2]
  const corner = (sx, sy, sz, axis) => [sx, sy, sz].map((s, i) => s * (half[i] - (i === axis ? 0 : cut)))
  const n = new Vector3()
  // Three corners at a time, turned the right way round.
  const face = (points, out) => {
    n.set(...out).normalize()
    _a.set(...points[1]).sub(_b.set(...points[0]))
    _side.set(...points[2]).sub(_b)
    const list = _a.cross(_side).dot(n) > 0 ? points : [...points].reverse()
    for (let i = 1; i < list.length - 1; i += 1) {
      for (const p of [list[0], list[i], list[i + 1]]) {
        at.push(...p)
        normals.push(n.x, n.y, n.z)
      }
    }
  }
  const S = [-1, 1]
  for (let a = 0; a < 3; a += 1) {
    const b = (a + 1) % 3
    const c = (a + 2) % 3
    const sign = (sa, sb, sc) => {
      const v = []
      v[a] = sa
      v[b] = sb
      v[c] = sc
      return v
    }
    for (const s of S) face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => corner(...sign(s, p, q), a)), sign(s, 0, 0))
    // The four edges along c, between the sides of a and of b.
    for (const s of S) for (const t of S) face([[a, -1], [b, -1], [b, 1], [a, 1]].map(([axis, q]) => corner(...sign(s, t, q), axis)), sign(s, t, 0))
  }
  for (const x of S) for (const y of S) for (const z of S) face([0, 1, 2].map((axis) => corner(x, y, z, axis)), [x, y, z])
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  return g
}

/** `golden` ones are all gold but for what's drawn with `keep`. */
export function foePen(golden) {
  const at = []
  const normals = []
  const colors = []
  const styles = []
  const joints = []
  const index = []

  /** A corner of `part`; its number. `shade` darkens it. */
  const corner = (part, p, n, color, { glow = false, keep = false } = {}, shade = 1) => {
    const [id, x, y, z] = PARTS[part]
    const c = toColor(golden && !keep ? GOLD : color)
    at.push(p.x + x, p.y + y, p.z + z)
    normals.push(n.x, n.y, n.z)
    colors.push(c.r * shade, c.g * shade, c.b * shade)
    styles.push(glow ? STYLE.GLOW : STYLE.SMOOTH)
    joints.push(x, y, z, id)
    return styles.length - 1
  }

  /** Any geometry, moved to `x, y, z`, turned and stretched. */
  const put = (part, g, x, y, z, color, { turn, size, foot, ...look } = {}) => {
    _m.makeRotationFromEuler(turn ? _e.set(...turn) : _e.set(0, 0, 0))
    if (size) _m.scale(_a.set(...size))
    _m.setPosition(x, y, z)
    g.applyMatrix4(_m)
    const p = g.getAttribute('position')
    const n = g.getAttribute('normal')
    const first = styles.length
    for (let i = 0; i < p.count; i += 1) {
      corner(part, _a.fromBufferAttribute(p, i), _b.fromBufferAttribute(n, i), color, look, foot && _a.y < y ? FOOT_SHADE : 1)
    }
    if (g.index) for (const i of g.index.array) index.push(first + i)
    else for (let i = 0; i < p.count; i += 1) index.push(first + i)
    g.dispose()
  }

  const pen = {
    /** A brick, by its middle. */
    brick(part, x, y, z, w, h, d, color, look) {
      put(part, brickGeometry(w, h, d, Math.min(0.035, Math.min(w, h, d) * 0.3)), x, y, z, color, { foot: true, ...look })
    },

    /** Round about the upright: `profile` [how wide, how high][] from the bottom up. `open` leaves so much out in front (radians). */
    round(part, x, y, z, profile, color, { sides = 10, open = 0, ...look } = {}) {
      put(part, new LatheGeometry(profile.map(([r, h]) => new Vector2(r, h)), sides, open / 2, Math.PI * 2 - open), x, y, z, color, look)
    },

    ball(part, x, y, z, w, h, d, color, { sides = 8, ...look } = {}) {
      put(part, new SphereGeometry(1, sides, Math.ceil(sides * 0.65)), x, y, z, color, { ...look, size: [w, h, d] })
    },

    /** A bar through `points` [x, y, z, how thick][], from `color` to `tip`: staffs, horns, tails. */
    bar(part, points, color, { sides = 5, tip = color, ...look } = {}) {
      const last = points.length - 1
      const [first, end] = [points[0], points[last]]
      // Any way that's across all of it.
      const along = [0, 1, 2].map((i) => Math.abs(end[i] - first[i]))
      const across = along[2] > along[0] + along[1] ? [1, 0, 0] : [0, 0, 1]
      const start = styles.length
      const from = toColor(color)
      const to = toColor(tip)
      const mixed = from.clone()
      points.forEach(([x, y, z, r], i) => {
        const p = points[Math.max(0, i - 1)]
        const q = points[Math.min(last, i + 1)]
        _a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize()
        _side.set(...across).cross(_a).normalize()
        _up.copy(_a).cross(_side)
        mixed.copy(from).lerp(to, i / last)
        for (let k = 0; k < sides; k += 1) {
          const t = (k / sides) * Math.PI * 2
          _b.set(0, 0, 0).addScaledVector(_side, Math.cos(t)).addScaledVector(_up, Math.sin(t))
          _a.set(x, y, z).addScaledVector(_b, r)
          corner(part, _a, _b, mixed, look)
        }
      })
      for (let i = 0; i < last; i += 1) {
        for (let k = 0; k < sides; k += 1) {
          const a = start + i * sides
          const n = (k + 1) % sides
          index.push(a + k, a + n, a + sides + n, a + k, a + sides + n, a + sides + k)
        }
      }
    },

    /** Cut out of a sheet `thick`: `points` [across, up][]. `held` ones lie along +Z, as what's in a hand does. */
    plate(part, x, y, z, points, thick, color, { held = false, turn, ...look } = {}) {
      const list = points.map(([u, v]) => new Vector2(u, v))
      const g = new ExtrudeGeometry(new Shape(list), { depth: thick, bevelEnabled: false, steps: 1 }).translate(0, 0, -thick / 2)
      if (held) g.rotateX(Math.PI / 2)
      put(part, g, x, y, z, color, { turn, ...look })
    },

    /** Painted on the head, `points` [across, up][] from the middle of its foot; `lift` off it. */
    mark(points, color, { lift = 0.018, r = HEAD.r, ...look } = {}) {
      const list = points.map(([u, v]) => new Vector2(u, v))
      if (ShapeUtils.area(list) < 0) list.reverse()
      const first = styles.length
      for (const { x, y } of list) {
        const a = x / r
        _b.set(Math.sin(a), 0, Math.cos(a))
        _a.set(_b.x * (r + lift), HEAD.y + y, _b.z * (r + lift))
        corner('body', _a, _b, color, { keep: true, ...look })
      }
      for (const [a, b, c] of ShapeUtils.triangulateShape(list, [])) index.push(first + a, first + b, first + c)
    },

    /** A strip round the front of the head, from `y0` to `y1`. */
    band(y0, y1, half, color, look) {
      for (let i = 0; i < 6; i += 1) {
        const a = -half + (i * half) / 3
        const b = a + half / 3
        pen.mark([[a, y0], [b, y0], [b, y1], [a, y1]], color, look)
      }
    },

    done() {
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
      g.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
      g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
      g.setAttribute('aStyle', new BufferAttribute(new Float32Array(styles), 1))
      g.setAttribute('aJoint', new BufferAttribute(new Float32Array(joints), 4))
      g.setIndex(index)
      g.computeBoundingSphere()
      return g
    },
  }
  return pen
}
