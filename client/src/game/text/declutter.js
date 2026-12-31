import { Vector3 } from 'three'

/**
 * Floating signs never lie over each other: where two would, the nearer one is shown and the
 * other goes until there's room again. Every billboard mesh joins when it's built
 * (TextBuilder.js) and leaves when it's thrown away. The signs that are never to go (a `fade`
 * of 0) neither hide nor are hidden.
 */

/** How often it looks (s), how long a sign takes to come or go (s), and the closest one still in the way (m). */
const LOOK = 0.12
const EASE = 0.18
const CLOSE = 3
const MOST = 80

const meshes = new Set()
/** Those in view, nearest first. */
const seen = new Array(MOST).fill(null)
let wait = 0
const _v = new Vector3()

/**
 * @param {import('three').Mesh} mesh
 * @param {Array<{ at: number[], w: number, h: number, fade: number, from: number, to: number }>} signs
 *   half its width and height in metres, and the vertices it's made of
 */
export function joinSigns(mesh, signs) {
  mesh.userData.signs = signs.map((s) => ({ ...s, wanted: true, level: 1, d: 0, x: 0, y: 0, sw: 0, sh: 0 }))
  meshes.add(mesh)
  mesh.geometry.addEventListener('dispose', () => meshes.delete(mesh))
}

/** On screen, that is: with everything it's part of. */
function onScreen(mesh) {
  let o = mesh
  while (o) {
    if (!o.visible) return false
    if (o.isScene) return true
    o = o.parent
  }
  return false
}

const covers = (a, b, room) => Math.abs(a.x - b.x) < (a.sw + b.sw) * room && Math.abs(a.y - b.y) < (a.sh + b.sh) * room

function look(camera, furthest) {
  let n = 0
  const wide = 1 / camera.projectionMatrix.elements[0]
  for (const mesh of meshes) {
    if (!onScreen(mesh)) continue
    for (const s of mesh.userData.signs) {
      if (!s.fade) continue
      _v.fromArray(s.at).applyMatrix4(camera.matrixWorldInverse)
      const d = -_v.z
      s.d = d
      if (d < CLOSE || d > Math.min(s.fade, furthest) || n >= MOST) continue
      // The same size as in the shader (glyphs.js).
      const k = Math.min(1, Math.max(0.42, d / 16)) / d
      s.x = _v.x / d
      s.y = _v.y / d
      s.sw = s.w * k
      s.sh = s.h * k
      if (Math.abs(s.x) - s.sw > wide) continue
      let i = n
      while (i > 0 && seen[i - 1].d > d) {
        seen[i] = seen[i - 1]
        i -= 1
      }
      seen[i] = s
      n += 1
    }
  }
  for (let i = 0; i < n; i += 1) {
    const s = seen[i]
    // (A little more room to come back than to stay, or it would flicker.)
    const room = s.wanted ? 0.94 : 1.06
    let free = true
    for (let k = 0; k < i && free; k += 1) free = !seen[k].wanted || !covers(seen[k], s, room)
    s.wanted = free
  }
}

/** Once a frame, after the camera has moved. `furthest` is where every sign is gone (m). */
export function declutter(camera, furthest, dt) {
  wait -= dt
  if (wait <= 0) {
    wait = LOOK
    look(camera, furthest)
  }
  for (const mesh of meshes) {
    let fades = null
    for (const s of mesh.userData.signs) {
      const goal = s.wanted ? 1 : 0
      if (s.level === goal) continue
      s.level = Math.min(1, Math.max(0, s.level + (goal ? dt : -dt) / EASE))
      // The shader lets a sign go at the end of its fade: that end is brought to where it is.
      const end = s.level === 1 ? s.fade : s.level === 0 ? 0.01 : Math.min(s.fade, Math.max(0.01, s.d / (1 - 0.2 * s.level)))
      fades ??= mesh.geometry.getAttribute('aFade')
      fades.array.fill(end, s.from, s.to)
    }
    if (fades) fades.needsUpdate = true
  }
}
