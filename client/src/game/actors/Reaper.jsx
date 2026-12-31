import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, CylinderGeometry, DynamicDrawUsage, Euler, ExtrudeGeometry, Matrix4, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector3 } from 'three'

import { ARENA } from '@shared/world'

import { useQuality } from '../../store/quality'
import { asToyInstance, createToyInstances, disposeBlocks, PropBuilder } from '../blocks'
import { sharedMaterials, STYLE } from '../materials'
import { runtime } from '../runtime'
import { ease, strikePose, thrown } from './bossPose'

/**
 * The Grim Reaper, one of the room's bosses, afloat over a circle of dark light: a skull in a
 * hood on a torn robe (one mesh), the arm with the scythe and the one with the lantern (one
 * each), and the smoke under it and the souls round it, balls in one draw call. It flies at
 * whom it's after with its scythe, spins right round for a wave, throws up souls for the rain, hangs its head when it's
 * dizzy, and is whirled away when it's beaten. Only there while it's up.
 */

const { SMOOTH, GLOW } = STYLE
/** All of it has to be in view under its health. */
const SIZE = 0.81

const SMOKE = { trails: 9, long: 7 }
const SOULS = { count: 6, long: 5 }
/** The tail of a soul it has thrown, and the stars it sees. */
const THROWN_TAIL = 3
const STARS = 6
const MAX = SMOKE.trails * SMOKE.long + SOULS.count * SOULS.long + 12 * THROWN_TAIL + STARS
/** How near it flies to whom it strikes at (m), and how far down it waits. */
const NEAR = 6.5
const UNDER = 13
const STAR = new Color('#ffe23a')
const SMOKES = ['#3a1a66', '#4d2388', '#6a34b4', '#8f52e0'].map((c) => new Color(c))
const SOUL = [new Color('#e6fff8'), new Color('#7dffe0'), new Color('#35d8c0')]

const ROBE = '#33205a'
const DEEP = '#221340'
const FOLD = '#47307a'
const BLOOD = '#d01836'
const BONE = '#f4ecd8'
const SHADE = '#cbbf9e'
const BLACK = '#0c0516'

const SHOULDER = { x: 2.75, y: 7.5, z: 0.3 }

const _root = new Matrix4()
const _m = new Matrix4()
const _q = new Quaternion()
const _e = new Euler()
const _p = new Vector3()
const _s = new Vector3()
const _c = new Color()
const NONE = new Quaternion()

/** What every piece is made of, thrown away once they're built. */
const shapes = () => ({
  big: new SphereGeometry(1, 20, 14),
  small: new SphereGeometry(1, 10, 7),
  spike: new CylinderGeometry(0, 1, 1, 6),
  tube: new CylinderGeometry(1, 1, 1, 8),
  robe: new CylinderGeometry(0.52, 1, 1, 18),
  sleeve: new CylinderGeometry(0.62, 1, 1, 12),
  ring: new TorusGeometry(1, 0.11, 6, 22),
})

function bodyGeometry(g) {
  const p = new PropBuilder()
  const put = (geometry, position, scale, color, rotation, style) => p.add(geometry, { position, scale, color, rotation, style })
  // The robe, with folds down it and its hem in rags.
  put(g.robe, [0, 4, 0], [3.4, 5, 3], ROBE)
  for (let i = 0; i < 14; i += 1) {
    const a = ((i + 0.5) / 14) * Math.PI * 2
    const sin = Math.sin(a)
    const cos = Math.cos(a)
    put(g.spike, [sin * 3.05, 0.95, cos * 2.7], [0.78, 1.5 + (i % 3) * 0.45, 0.5], i % 2 ? ROBE : DEEP, [Math.PI, a, 0])
    if (Math.abs(a - Math.PI) > 2.5) continue
    put(g.spike, [sin * 2.72, 3.3, cos * 2.42], [0.3, 4.8, 0.3], i % 2 ? FOLD : DEEP, [-cos * 0.28, 0, sin * 0.28])
  }
  // Open at the front, with a lining the colour of blood.
  put(g.spike, [0, 3.4, 2.34], [1.15, 5.4, 0.4], BLACK, [-0.27, 0, 0])
  for (const s of [1, -1]) p.box(s * 0.62, 3.2, 2.5, 0.24, 4.9, 0.3, BLOOD, SMOOTH, [-0.27, 0, s * 0.13])
  put(g.big, [0, 6.7, 0], [2.5, 1.9, 1.75], ROBE)
  // Ribs.
  put(g.big, [0, 6.35, 0.75], [1.3, 1.45, 1.2], BLACK)
  p.box(0, 6.5, 2, 0.26, 1.7, 0.2, BONE, SMOOTH)
  for (let i = 0; i < 3; i += 1) {
    for (const s of [1, -1]) p.box(s * (0.62 - i * 0.05), 7.05 - i * 0.5, 1.88 - i * 0.02, 1.05 - i * 0.14, 0.22, 0.22, BONE, SMOOTH, [0, s * 0.42, s * 0.2])
  }
  put(g.ring, [0, 5, 0.05], [2, 1.75, 2.2], '#ffc62e', [Math.PI / 2, 0, 0])
  put(g.big, [0, 4.95, 2.05], [0.42, 0.46, 0.26], BONE)
  for (const s of [1, -1]) put(g.small, [s * 0.16, 5, 2.28], 0.1, BLACK)
  // A cape over the shoulders, torn too, and horns of bone on them.
  put(g.robe, [0, 8.05, -0.1], [3.15, 1.3, 2.35], BLOOD)
  for (let i = 0; i < 12; i += 1) {
    const a = ((i + 0.5) / 12) * Math.PI * 2
    put(g.spike, [Math.sin(a) * 2.75, 7.15, -0.1 + Math.cos(a) * 2.05], [0.7, 0.95 + (i % 2) * 0.4, 0.4], i % 2 ? BLOOD : '#a30f28', [Math.PI, a, 0])
  }
  for (const s of [1, -1]) {
    put(g.small, [s * 2.75, 8, 0], [1.05, 0.8, 1.1], '#5a5478')
    for (const [x, y, r, long] of [[2.75, 9, 0, 1.5], [3.4, 8.65, 0.7, 1.2]]) put(g.spike, [s * x, y, 0], [0.3, long, 0.3], BONE, [0, 0, -s * (0.25 + r)])
  }
  // The hood, its edge in red, and nothing but dark in it round the skull.
  put(g.big, [0, 10, -0.45], [2.25, 2.3, 2.15], ROBE)
  put(g.spike, [0, 12, -1.75], [1.25, 2.3, 1.25], ROBE, [-0.75, 0, 0])
  put(g.big, [0, 9.85, 0.4], [1.8, 1.95, 1.5], BLACK)
  put(g.ring, [0, 9.9, 1], [1.85, 2, 1.8], BLOOD, [-0.06, 0, 0])
  put(g.big, [0, 10.2, 0.9], [1.4, 1.3, 1.25], BONE)
  put(g.big, [0, 9.15, 1.15], [0.95, 0.72, 0.95], BONE)
  put(g.small, [0, 8.86, 1.62], [0.72, 0.32, 0.5], BLACK)
  for (const x of [-0.45, -0.15, 0.15, 0.45]) {
    p.box(x, 9.02, 2.12 - Math.abs(x) * 0.25, 0.23, 0.32, 0.16, '#fffdf0', SMOOTH)
    p.box(x, 8.68, 2.06 - Math.abs(x) * 0.25, 0.21, 0.22, 0.16, SHADE, SMOOTH)
  }
  for (const s of [1, -1]) {
    put(g.big, [s * 0.58, 10.15, 1.78], [0.5, 0.52, 0.42], BLACK, [0, 0, s * 0.3])
    put(g.small, [s * 0.55, 10.12, 2.14], [0.25, 0.28, 0.14], '#ff2038', undefined, GLOW)
    put(g.small, [s * 0.52, 10.17, 2.25], [0.1, 0.12, 0.06], '#ffd9d0', undefined, GLOW)
    p.box(s * 0.62, 10.68, 2, 1, 0.26, 0.42, SHADE, SMOOTH, [0.2, s * 0.35, s * 0.42])
    put(g.small, [s * 0.14, 9.6, 2.08], [0.1, 0.22, 0.12], BLACK, [0, 0, s * 0.35])
  }
  // A crack across its forehead.
  for (const [x, y, r] of [[0.5, 11.12, 0.5], [0.3, 10.95, -0.6]]) p.box(x, y, 1.75 + (11.1 - y) * 0.6, 0.07, 0.42, 0.1, '#5a4c3c', SMOOTH, [-0.7, 0, r])
  return p.build()
}

/** A wide sleeve and a hand of bone, hanging from (0, 0, 0). */
function arm(p, g, s) {
  p.add(g.small, { scale: [0.95, 0.95, 0.95], color: ROBE })
  p.add(g.sleeve, { position: [0, -1.6, 0], scale: [1.25, 3.1, 1.25], color: ROBE })
  p.add(g.tube, { position: [0, -3.1, 0], scale: [1.12, 0.14, 1.12], color: BLACK })
  p.add(g.ring, { position: [0, -3.08, 0], rotation: [Math.PI / 2, 0, 0], scale: [1.2, 1.2, 1.6], color: BLOOD })
  for (const [x, r] of [[0.16, 0.17], [-0.16, 0.14]]) p.add(g.tube, { position: [x, -3.5, 0], scale: [r, 1.1, r], color: BONE })
  p.add(g.small, { position: [0, -4.15, 0], scale: [0.5, 0.42, 0.42], color: BONE })
  for (let i = 0; i < 4; i += 1) {
    p.box((i - 1.5) * 0.26, -4.55, 0.3, 0.18, 0.62, 0.2, BONE, SMOOTH, [-0.5, 0, 0])
    p.box((i - 1.5) * 0.26, -4.72, 0.02, 0.17, 0.2, 0.62, SHADE, SMOOTH)
  }
  p.box(s * 0.52, -4.25, 0.24, 0.2, 0.62, 0.22, BONE, SMOOTH, [-0.4, 0, s * 0.5])
}

/** Half a moon, drawn from the shaft out to its point and back. */
function crescent(inner, thick) {
  const shape = new Shape()
  shape.moveTo(-0.7, 0.55)
  shape.quadraticCurveTo(3.4, 1.3, 5.9, -2.5)
  shape.quadraticCurveTo(3.4, inner, -0.5, -0.95)
  shape.closePath()
  const g = new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 9 })
  g.translate(0, 0, -thick / 2)
  // Out from the shaft is down the arm (-y), and along the shaft is z.
  return g.applyMatrix4(new Matrix4().set(0, 0, -1, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1))
}

function scytheArmGeometry(g) {
  const p = new PropBuilder()
  arm(p, g, 1)
  const y = -4.45
  p.add(g.tube, { position: [0, y, 0.6], rotation: [Math.PI / 2, 0, 0], scale: [0.21, 11.2, 0.21], color: '#6a4030' })
  for (const z of [-4.6, -1.4, 1.4, 4.2]) p.add(g.tube, { position: [0, y, z], rotation: [Math.PI / 2, 0, 0], scale: [0.3, 0.34, 0.3], color: '#ffc62e' })
  p.add(g.spike, { position: [0, y, -5.5], rotation: [-Math.PI / 2, 0, 0], scale: [0.3, 1.1, 0.3], color: BONE })
  const edge = crescent(-1.7, 0.26)
  const back = crescent(0.35, 0.42)
  p.add(edge, { position: [0, y, 5.7], color: '#ff3d58', style: GLOW })
  p.add(back, { position: [0, y, 5.76], color: '#4a3580' })
  edge.dispose()
  back.dispose()
  // A little skull where blade and shaft meet, and a spike behind.
  p.add(g.big, { position: [0, y, 5.7], scale: [0.62, 0.62, 0.66], color: BONE })
  for (const s of [1, -1]) p.add(g.small, { position: [s * 0.5, y - 0.2, 5.8], scale: [0.2, 0.19, 0.2], color: '#ff2038', style: GLOW })
  p.add(g.spike, { position: [0, y + 1.1, 5.7], scale: [0.3, 1.5, 0.4], color: BONE })
  return p.build()
}

function lanternArmGeometry(g) {
  const p = new PropBuilder()
  arm(p, g, -1)
  // Drawn along +z and turned round: -z is down once the arm is raised.
  p.transform = new Matrix4().makeRotationY(Math.PI)
  const y = -4.5
  for (let i = 0; i < 3; i += 1) p.add(g.ring, { position: [0, y, 0.35 + i * 0.34], rotation: [i % 2 ? Math.PI / 2 : 0, Math.PI / 2, 0], scale: 0.2, color: '#ffc62e' })
  p.add(g.spike, { position: [0, y, 1.6], rotation: [-Math.PI / 2, 0, 0], scale: [0.8, 0.7, 0.8], color: '#3b2a5c' })
  p.add(g.big, { position: [0, y, 2.6], scale: [0.55, 0.55, 0.75], color: '#5cffe0', style: GLOW })
  p.add(g.small, { position: [0, y, 2.7], scale: [0.62, 0.3, 0.42], color: '#e6fff8', style: GLOW })
  for (let i = 0; i < 4; i += 1) p.box(Math.cos((i * Math.PI) / 2 + 0.78) * 0.7, y + Math.sin((i * Math.PI) / 2 + 0.78) * 0.7, 2.6, 0.14, 0.14, 1.5, '#3b2a5c', SMOOTH)
  p.add(g.tube, { position: [0, y, 3.4], rotation: [Math.PI / 2, 0, 0], scale: [0.85, 0.26, 0.85], color: '#3b2a5c' })
  return p.build()
}

function createReaper() {
  const { toy } = sharedMaterials()
  const g = shapes()
  const one = (geometry) => {
    const mesh = createToyInstances(geometry, toy, 1)
    mesh.count = 1
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    return mesh
  }
  const body = one(bodyGeometry(g))
  const scythe = one(scytheArmGeometry(g))
  const lantern = one(lanternArmGeometry(g))
  for (const shape of Object.values(g)) shape.dispose()

  const ball = new SphereGeometry(1, 8, 6)
  const puffs = createToyInstances(new PropBuilder().add(ball, { style: GLOW }).build(), toy, MAX)
  ball.dispose()
  puffs.instanceMatrix.setUsage(DynamicDrawUsage)
  puffs.instanceColor.setUsage(DynamicDrawUsage)

  // The circle under it: rings of light on the dark, and points all round.
  const disc = new CylinderGeometry(1, 1, 0.1, 40)
  const spike = new CylinderGeometry(0, 1, 1, 3)
  const rings = new PropBuilder()
  for (const [r, y, color] of [[8.6, 0.12, '#ff2f4a'], [8.15, 0.16, '#1c0f36'], [5.7, 0.2, '#ff2f4a'], [5.4, 0.24, '#2b1652']]) rings.add(disc, { position: [ARENA.x, y, ARENA.z], scale: [r, 1, r], color, style: GLOW })
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2
    rings.add(spike, { position: [ARENA.x + Math.sin(a) * 6.9, 0.22, ARENA.z + Math.cos(a) * 6.9], rotation: [Math.PI / 2, 0, -a], scale: [0.5, 1.7, 0.05], color: '#ff5a70', style: GLOW })
  }
  disc.dispose()
  spike.dispose()
  return { body, scythe, lantern, puffs, circle: asToyInstance(rings.build(), toy) }
}

let n = 0

function puff(puffs, x, y, z, w, h, color) {
  puffs.setMatrixAt(n, _m.compose(_p.set(x, y, z), NONE, _s.set(w, h, w)).premultiply(_root))
  puffs.setColorAt(n, color)
  n += 1
}

/** `mesh` on the body, from the shoulder on side `s`: `lift` forward and up, `out` to the side. */
function hang(mesh, s, lift, out, twist, flash) {
  _m.compose(_p.set(s * SHOULDER.x, SHOULDER.y, SHOULDER.z), _q.setFromEuler(_e.set(-lift, twist, s * out, 'YXZ')), _s.setScalar(1)).premultiply(_root)
  _e.order = 'XYZ'
  show(mesh, _m, flash)
}

function show(mesh, matrix, flash) {
  mesh.setMatrixAt(0, matrix)
  mesh.setColorAt(0, _c.setScalar(1 + flash * 0.8))
  mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
}

function draw({ body, scythe, lantern, puffs, circle }, time, dt) {
  const p = strikePose(dt)
  const { there, flash, back, strike, all, dizzy, rain, sink } = p
  body.visible = scythe.visible = lantern.visible = puffs.visible = circle.visible = there
  if (!there) return
  // Towards whoever it strikes at, and right round for a wave.
  const fly = all ? 0 : Math.max(0, p.far - NEAR) * strike - back * 1.5
  const spin = all ? strike * Math.PI * 2 : 0
  const yaw = p.yaw + spin + sink * sink * 22
  const x = ARENA.x + Math.sin(p.yaw) * fly + p.jolt * 0.16
  const z = ARENA.z + Math.cos(p.yaw) * fly
  const low = (1 - p.rise) * -UNDER
  const size = SIZE * (1 - ease((sink - 0.35) / 0.65) * 0.98)

  n = 0
  _root.compose(_p.set(x, 0.1, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.setScalar(SIZE * (0.35 + 0.65 * p.rise) * (1 - ease((sink - 0.6) / 0.4))))
  // Smoke curls out from under the robe and thins as it goes.
  for (let i = 0; i < SMOKE.trails; i += 1) {
    for (let k = 0; k < SMOKE.long; k += 1) {
      const t = (k + ((time * 0.9 + i * 0.37) % 1)) / SMOKE.long
      const a = (i / SMOKE.trails) * Math.PI * 2 + t * 1.5 + time * 0.12
      const r = 1.2 + t * (4.6 + all * strike * 3)
      const wide = 1.15 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.8 + 0.05
      puff(puffs, Math.sin(a) * r, 0.35 + wide * 0.35 + Math.sin(time * 1.6 + i + t * 5) * 0.12, Math.cos(a) * r, wide, wide * 0.62, SMOKES[Math.min(3, Math.floor(t * 4))])
    }
  }
  // Souls go round it, each with a tail: closer and higher as it gathers them to throw.
  for (let i = 0; i < SOULS.count; i += 1) {
    for (let k = 0; k < SOULS.long; k += 1) {
      const a = time * (0.8 + rain * 3) + (i / SOULS.count) * Math.PI * 2 - k * 0.1
      const r = (5 + Math.sin(time * 0.6 + i * 1.9) * 0.6) * (1 - rain * 0.55)
      const dot = 0.42 - k * 0.075
      puff(puffs, Math.sin(a) * r, 4.6 + rain * 6 + Math.sin(a * 2 + i * 2.2) * 2.2 * (1 - rain * 0.7) + k * 0.05, Math.cos(a) * r, dot, dot, SOUL[Math.min(2, k)])
    }
  }
  _root.identity()
  for (const blast of runtime.blasts) {
    for (let k = 0; k < THROWN_TAIL && n < MAX; k += 1) {
      const at = thrown(blast, 9, k * 60)
      if (at) puff(puffs, at.x, at.y, at.z, 0.85 - k * 0.22, 0.85 - k * 0.22, SOUL[k])
    }
  }
  if (dizzy > 0.05) {
    for (let i = 0; i < STARS && n < MAX; i += 1) {
      const a = time * 3.4 + (i / STARS) * Math.PI * 2
      const dot = (0.34 + 0.1 * Math.sin(time * 9 + i * 2)) * dizzy
      puff(puffs, ARENA.x + Math.sin(a) * 3.2, 10 + Math.sin(a * 2) * 0.4, ARENA.z + Math.cos(a) * 3.2, dot, dot, STAR)
    }
  }
  puffs.count = n
  puffs.instanceMatrix.needsUpdate = puffs.instanceColor.needsUpdate = true

  // Afloat, leaning back as it draws the scythe and into the blow.
  _root.compose(
    _p.set(x, 0.55 + low + Math.sin(time * 1.5) * 0.28 - dizzy * 0.4 + ease(sink) * 7 + back * 0.8, z),
    _q.setFromEuler(
      _e.set(
        strike * (all ? 0.1 : 0.34) - back * 0.18 - rain * 0.14 + dizzy * (0.28 + Math.sin(time * 1.9) * 0.08) - flash * 0.06,
        yaw + dizzy * Math.sin(time * 1.4) * 0.35,
        Math.sin(time * 0.8) * 0.03 + dizzy * Math.sin(time * 2.4) * 0.18,
        'YXZ',
      ),
    ),
    _s.setScalar(size * (1 + p.jolt * 0.03)),
  )
  _e.order = 'XYZ'
  show(body, _root, flash)
  // (It holds the scythe in the hand on its right: -x. For a wave it's held straight out.)
  const out = all ? back + strike : 0
  hang(scythe, -1, 1.2 + Math.sin(time * 1.5 + 0.6) * 0.04 + (all ? out * 0.3 : back * 1.15 - strike * 0.95) - dizzy * 0.75, 0.35 + out * 1.0 - (all ? 0 : strike * 0.3), all ? 0 : -strike * 0.45, flash)
  hang(lantern, 1, 1.35 + Math.sin(time * 1.1) * 0.08 + back * 0.3 + rain * 1.35 - dizzy * 0.9, 0.5 + Math.sin(time * 0.9) * 0.05 + out * 0.8, 0.25, flash)
}

export function Reaper() {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const made = useMemo(() => createReaper(), [])
  const ref = useRef(null)
  useEffect(() => {
    ref.current = made
    return () => {
      ref.current = null
      Object.values(made).forEach(disposeBlocks)
    }
  }, [made])
  useFrame((state, dt) => ref.current && draw(ref.current, state.clock.elapsedTime, Math.min(dt, 0.05)))
  return (
    <>
      <primitive object={made.body} castShadow={shadows} />
      <primitive object={made.scythe} castShadow={shadows} />
      <primitive object={made.lantern} castShadow={shadows} />
      <primitive object={made.puffs} />
      <primitive object={made.circle} />
    </>
  )
}

export default Reaper
