import { BufferAttribute, BufferGeometry, Euler, Quaternion, Vector3 } from 'three'

import { toColor } from '../blocks'
import { STYLE } from '../materials'
import { petBoxes, petSize } from './designs'

/**
 * The pets made solid: one geometry each, only of the faces you can see. Their legs, wings,
 * heads and tails turn in the vertex shader (`petHead` in materials.js), by `aJoint`.
 */

/** The six faces of a box: which way each looks, and the two ways it runs. */
const FACES = [
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
]
/** Down there it's a little darker, as if the blocks threw shade on each other. */
const FOOT_SHADE = 0.8

/** Sides narrower than this (blocks) are left off `rough` ones, but for what is thin all over. */
const THIN = 0.85

const axisOf = ([x, y]) => (x ? 0 : y ? 1 : 2)

/** Whether another box of the same part hides the face of `box` that looks along `out`. */
function hidden(box, out, boxes) {
  const a = axisOf(out)
  const at = box.at[a] + (out[a] * box.size[a]) / 2
  return boxes.some((other) => {
    if (other === box || other.turn || other.part !== box.part || Math.abs(at - other.at[a]) > other.size[a] / 2 + 0.01) return false
    // (Two faces in one plane: only one that looks the other way hides it.)
    if (Math.abs(at - (other.at[a] + (out[a] * other.size[a]) / 2)) < 0.01) return false
    return [0, 1, 2].every((b) => b === a || Math.abs(box.at[b] - other.at[b]) + box.size[b] / 2 <= other.size[b] / 2 + 0.01)
  })
}

const made = new Map()

/** Pet `id` as a geometry, made once; `rough` leaves out the details. */
export function petGeometry(id, rough = false) {
  const key = rough ? `${id}~` : id
  if (made.has(key)) return made.get(key)
  const scale = petSize(id)
  const boxes = petBoxes(id).filter((b) => !(rough && b.fine))
  const at = []
  const normals = []
  const colors = []
  const styles = []
  const joints = []
  const index = []
  const p = new Vector3()
  const n = new Vector3()
  const turned = new Quaternion()
  for (const box of boxes) {
    const { part, joint, at: middle, size, color, glow, turn } = box
    turned.identity()
    if (turn) turned.setFromEuler(new Euler(...turn))
    const c = toColor(color)
    const largest = Math.max(size[0] * size[1], size[1] * size[2], size[0] * size[2])
    for (const [out, along, up] of FACES) {
      // Nobody sees them from below.
      if (!turn && (out[1] < 0 || hidden(box, out, boxes))) continue
      const wide = size[axisOf(along)]
      const tall = size[axisOf(up)]
      if (rough && Math.min(wide, tall) < THIN && wide * tall < largest - 0.01) continue
      n.fromArray(out).applyQuaternion(turned)
      if (n.y < -0.6) continue
      const first = styles.length
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        p.set(
          ((out[0] + along[0] * s + up[0] * t) * size[0]) / 2,
          ((out[1] + along[1] * s + up[1] * t) * size[1]) / 2,
          ((out[2] + along[2] * s + up[2] * t) * size[2]) / 2,
        )
        const shade = !glow && p.y < 0 ? FOOT_SHADE : 1
        p.applyQuaternion(turned)
        at.push((p.x + middle[0]) * scale, (p.y + middle[1]) * scale, (p.z + middle[2]) * scale)
        normals.push(n.x, n.y, n.z)
        colors.push(c.r * shade, c.g * shade, c.b * shade)
        styles.push(glow ? STYLE.GLOW : STYLE.SMOOTH)
        joints.push(joint[0] * scale, joint[1] * scale, joint[2] * scale, part)
      }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  g.setAttribute('aStyle', new BufferAttribute(new Float32Array(styles), 1))
  g.setAttribute('aJoint', new BufferAttribute(new Float32Array(joints), 4))
  g.setIndex(index)
  g.computeBoundingSphere()
  made.set(key, g)
  return g
}
