import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three'

import { SCYTHES } from '@shared/balance'
import { SCYTHE_STANDS } from '@shared/world'

import { toColor } from '../blocks'
import { STYLE } from '../materials'
import { BANDS, drawScythe, HEAD } from './designs'

/**
 * The scythes made solid, each one geometry in its own colours. Written straight into one set of
 * buffers instead of merging sixty shapes each: they're made while the game starts.
 */

const TURN = Math.PI * 2

/** A pen for designs.js. The blade lies in the YZ plane; X is through it. `rough` takes fewer triangles. */
function solidPen(rough) {
  const at = []
  const colors = []
  const styles = []
  const index = []

  /** One corner; its number. */
  const corner = (x, y, z, color, glow) => {
    const c = toColor(color)
    at.push(x, y, z)
    colors.push(c.r, c.g, c.b)
    styles.push(glow ? STYLE.GLOW : STYLE.SMOOTH)
    return styles.length - 1
  }
  const quad = (a, b, c, d, over) => (over ? index.push(a, b, c, a, c, d) : index.push(a, c, b, a, d, c))

  return {
    /** A round bar through `points` [z, y, how thick, colour]: each piece in the colour of its start. */
    tube(points, { glow = false, sides = 6 } = {}) {
      if (rough) sides = Math.min(4, sides)
      const last = points.length - 1
      const across = points.map((_, i) => {
        const [az, ay] = points[Math.max(0, i - 1)]
        const [bz, by] = points[Math.min(last, i + 1)]
        const long = Math.hypot(bz - az, by - ay) || 1
        return [(by - ay) / long, -(bz - az) / long]
      })
      for (let i = 0; i < last; i += 1) {
        const first = styles.length
        for (const end of [i, i + 1]) {
          const [z, y, r] = points[end]
          for (let k = 0; k < sides; k += 1) {
            const a = (k / sides) * TURN
            corner(Math.sin(a) * r, y + across[end][1] * Math.cos(a) * r, z + across[end][0] * Math.cos(a) * r, points[i][3], glow)
          }
        }
        for (let k = 0; k < sides; k += 1) {
          const n = (k + 1) % sides
          quad(first + k, first + n, first + sides + n, first + sides + k, true)
        }
      }
    },

    /** A blade along `c`, in bands from its `rim` to its `edge`; `flip` when it runs to -z. */
    blade(c, { rim, body, lit, edge, deep = body, steps = 12, jag = 0, dull = false, flip = false }) {
      if (rough) steps = Math.ceil(steps * 0.65)
      const across = (s) => (flip ? 1 - s : s)
      const bands = [[rim, rim], [deep, body], [body, lit], [edge, edge]]
      const thick = (k, s) => c.at(k, s)[2]
      const put = (k, i, s, side, color, glow) => {
        const [z, y] = c.at(k, across(s === 0 && i % 2 && k < 0.95 ? -jag : s))
        return corner(side * thick(k, s), y, z, color, glow)
      }
      for (const side of [-1, 1]) {
        bands.forEach(([from, to], b) => {
          const glow = b === 3 && !dull
          const first = styles.length
          for (let i = 0; i <= steps; i += 1) {
            put(i / steps, i, BANDS[b], side, from, glow)
            put(i / steps, i, BANDS[b + 1], side, to, glow)
          }
          for (let i = 0; i < steps; i += 1) quad(first + i * 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2, side > 0 === flip)
        })
      }
      // The back, between both sides.
      const first = styles.length
      for (let i = 0; i <= steps; i += 1) for (const side of [-1, 1]) put(i / steps, i, 0, side, rim, false)
      for (let i = 0; i < steps; i += 1) quad(first + i * 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2, !flip)
    },

    /** A long crystal from [z, y] out along `angle`, from `color` to `tip` at its end. */
    shard(z, y, angle, long, wide, color, tip, { glow = false, thick = 0.08 } = {}) {
      const uz = Math.cos(angle)
      const uy = Math.sin(angle)
      const belly = long * 0.3
      const round = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, w]) => [x * thick, y + uy * belly + uz * w * wide * 0.5, z + uz * belly - uy * w * wide * 0.5])
      for (let i = 0; i < 4; i += 1) {
        const a = round[i]
        const b = round[(i + 1) % 4]
        index.push(corner(...a, color, glow), corner(...b, color, glow), corner(0, y + uy * long, z + uz * long, tip, glow))
        index.push(corner(...b, color, glow), corner(...a, color, glow), corner(0, y, z, color, glow))
      }
    },

    /** A ball, `sz` by `sy` seen from the side and `sx` through. */
    orb(z, y, sz, sy, sx, color, { glow = false, small = false } = {}) {
      const rows = small || rough ? 4 : 6
      const sides = rough ? (small ? 5 : 7) : small ? 6 : 9
      const first = styles.length
      // Its poles are at the sides, where you look at it: round from there.
      for (let i = 0; i <= rows; i += 1) {
        const a = (i / rows) * Math.PI
        for (let k = 0; k < sides; k += 1) {
          const b = (k / sides) * TURN
          corner(Math.cos(a) * sx, y + Math.sin(a) * Math.cos(b) * sy, z + Math.sin(a) * Math.sin(b) * sz, color, glow)
        }
      }
      for (let i = 0; i < rows; i += 1) {
        for (let k = 0; k < sides; k += 1) {
          const n = (k + 1) % sides
          const [p, q, r, s] = [first + i * sides + k, first + i * sides + n, first + (i + 1) * sides + n, first + (i + 1) * sides + k]
          if (i > 0) index.push(p, r, q)
          if (i < rows - 1) index.push(p, s, r)
        }
      }
    },

    /** A line of light on both faces, through [z, y, how far from the middle] points. */
    vein(points, wide, color) {
      for (const side of [-1, 1]) {
        const first = styles.length
        points.forEach(([z, y, x], i) => {
          const [az, ay] = points[Math.max(0, i - 1)]
          const [bz, by] = points[Math.min(points.length - 1, i + 1)]
          const long = Math.hypot(bz - az, by - ay) || 1
          const w = (wide / 2) * (i === points.length - 1 ? 0.2 : 1)
          const nz = ((by - ay) / long) * w
          const ny = (-(bz - az) / long) * w
          corner(side * (x + 0.02), y - ny, z - nz, color, true)
          corner(side * (x + 0.02), y + ny, z + nz, color, true)
        })
        for (let i = 0; i < points.length - 1; i += 1) quad(first + i * 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2, side < 0)
      }
    },

    done() {
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
      g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
      g.setAttribute('aStyle', new BufferAttribute(new Float32Array(styles), 1))
      g.setIndex(index)
      g.computeVertexNormals()
      g.computeBoundingSphere()
      return g
    },
  }
}

const made = new Map()
/** Scythe `i`, `rough` or not: made once, for as long as the game runs. */
export function scytheGeometry(i, rough = false) {
  const key = rough ? -1 - i : i
  if (!made.has(key)) {
    const pen = solidPen(rough)
    drawScythe(pen, SCYTHES[i])
    made.set(key, pen.done())
  }
  return made.get(key)
}

/** The middle of a blade. */
export const BLADE = new Vector3(0, HEAD - 0.05, 1)

const SHOWN = new Vector3(1.02, 1.02, 1.02)
const LEANING = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.16)
/** The ones for sale, floating behind their pads: which, how it stands and the middle of its blade. */
export const FOR_SALE = SCYTHE_STANDS.map(({ x, z, h }, i) => {
  const place = new Matrix4().compose(new Vector3(x - 1.1, h + 1.7, z - 0.7), LEANING, SHOWN)
  return { index: i + 1, place, blade: BLADE.clone().applyMatrix4(place) }
})
