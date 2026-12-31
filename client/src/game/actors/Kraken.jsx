import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, CylinderGeometry, DynamicDrawUsage, Euler, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three'

import { ARENA } from '@shared/world'

import { useQuality } from '../../store/quality'
import { asToyInstance, createToyInstances, disposeBlocks, PropBuilder } from '../blocks'
import { sharedMaterials, STYLE } from '../materials'
import { runtime } from '../runtime'
import { ease, strikePose, thrown } from './bossPose'

/**
 * The Kraken, one of the room's bosses, in a pool in the middle of the arena: a head that sways
 * and breathes (one mesh), eight arms that wind about (balls strung along a bend and their
 * suckers, all in one draw call) and the water in its rim of foam. An arm at its side stretches out and comes down on
 * whom it's after; all eight beat the ground for a wave; it spits ink for the rain, hangs its head when it's dizzy, and
 * goes under when it's beaten. Only there while it's up.
 */

const ARMS = [
  // Which way (0 = towards you), and whether it stands up or lies on the water.
  { a: 0.5, up: false },
  { a: -0.5, up: false },
  { a: 1.2, up: true, slams: 1 },
  { a: -1.2, up: true, slams: -1 },
  { a: 1.95, up: false },
  { a: -1.95, up: false },
  { a: 2.6, up: true },
  { a: -2.6, up: true },
]
const LINKS = 14
/** Balls of ink with their tails, and the stars it sees. */
const INK_TAIL = 3
const STARS = 6
const MAX = ARMS.length * LINKS * 2 + 2 + 12 * INK_TAIL + STARS
/** How wide its pool is, and how big it is itself: all of it in view under its health. */
const POOL = 8.6
const SIZE = 0.86

const SKIN = ['#5a1cb4', '#7a30e0', '#9a4cff', '#c07aff'].map((c) => new Color(c))
const SUCKER = new Color('#ffb4ea')
const WHITE = new Color('#ffffff')
const LID = new Color('#5a1cb4')
const INK = [new Color('#ff5ad0'), new Color('#c93cff'), new Color('#8a2be8')]
const STAR = new Color('#ffe23a')
/** How far from the middle an arm reaches when it lies flat (m), and how far down it waits. */
const REACHES = 11.6
const DEEP = 14
const EYE = { x: 1.72, y: 5, z: 2.5 }

const UP = new Vector3(0, 1, 0)
const _root = new Matrix4()
const _m = new Matrix4()
const _q = new Quaternion()
const _e = new Euler()
const _p = new Vector3()
const _s = new Vector3()
const _dir = new Vector3()
const _under = new Vector3()
const _c = new Color()

const mix = (a, b, t) => a + (b - a) * t

function headGeometry() {
  const p = new PropBuilder()
  const big = new SphereGeometry(1, 20, 14)
  const small = new SphereGeometry(1, 10, 7)
  const spike = new CylinderGeometry(0, 1, 1, 6)
  const ball = (geometry, position, scale, color, rotation, style) => p.add(geometry, { position, scale, color, rotation, style })
  // From the water up: where the arms begin, the face, and the long hood leaning back.
  ball(big, [0, 1.3, 0], [3.5, 2.3, 3.5], '#5a1cb4')
  ball(big, [0, 4.1, 0.2], [3, 2.9, 2.9], '#7a30e0')
  ball(big, [0, 7.4, -1], [3.7, 3.7, 3.5], '#8a3cf4', [-0.24, 0, 0])
  ball(big, [0, 10.2, -1.8], [1.9, 1.7, 1.8], '#a45cff', [-0.3, 0, 0])
  for (const s of [1, -1]) {
    // Fins on the hood.
    ball(small, [s * 3.4, 9.1, -1.7], [2.1, 1.25, 0.35], '#c07aff', [0, s * 0.35, s * 0.55])
    // Eyes under angry brows.
    ball(big, [s * EYE.x, EYE.y, EYE.z - 0.25], [1.32, 1.38, 0.8], '#3c0f7c')
    ball(big, [s * EYE.x, EYE.y, EYE.z], [1.08, 1.14, 0.8], '#ffe83a', undefined, STYLE.GLOW)
    ball(small, [s * (EYE.x - 0.2), EYE.y - 0.08, EYE.z + 0.7], [0.3, 0.8, 0.2], '#17081f')
    ball(small, [s * (EYE.x - 0.2) + 0.2, EYE.y + 0.42, EYE.z + 0.84], 0.17, '#ffffff', undefined, STYLE.GLOW)
    p.box(s * (EYE.x - 0.05), EYE.y + 1.12, EYE.z + 0.45, 2.5, 0.62, 0.9, '#3c0f7c', STYLE.SMOOTH, [0.15, s * 0.2, s * 0.4])
    // Teeth, down and up.
    for (const x of [0.32, 0.9]) p.add(spike, { position: [s * x, 2.95 - x * 0.1, 3.16 - x * 0.12], rotation: [Math.PI, 0, 0], scale: [0.22, 0.62, 0.16], color: '#fffbe8' })
    p.add(spike, { position: [s * 0.6, 2.05, 3.12], scale: [0.2, 0.5, 0.15], color: '#fffbe8' })
  }
  ball(small, [0, 2.5, 2.62], [1.45, 0.8, 0.5], '#22063f')
  // Spots that glow, scattered over the front of the hood.
  for (const [x, y, z, r] of [[1.9, 7.6, 1.95, 0.48], [-1.4, 8.4, 1.75, 0.6], [0.6, 9.5, 1.15, 0.42], [-2.6, 7.2, 1.4, 0.36], [2.7, 8.7, 0.6, 0.34], [0.2, 7.5, 2.44, 0.32]]) {
    ball(small, [x, y, z], [r, r, r * 0.45], '#4dffe0', [-0.3, x * 0.28, 0], STYLE.GLOW)
  }
  // A ridge of spikes down the back of the hood.
  for (let i = 0; i < 4; i += 1) p.add(spike, { position: [0, 11.8 - i * 1.45, -2.9 - i * 0.65], rotation: [-0.6 - i * 0.3, 0, 0], scale: [0.42, 1.7, 0.42], color: '#ff5ad0' })
  for (const g of [big, small, spike]) g.dispose()
  return p.build()
}

function createKraken() {
  const { toy, moving } = sharedMaterials()
  const head = createToyInstances(headGeometry(), toy, 1)
  head.count = 1
  head.instanceMatrix.setUsage(DynamicDrawUsage)
  const bead = new SphereGeometry(1, 8, 6)
  const beads = createToyInstances(new PropBuilder().add(bead).build(), toy, MAX)
  bead.dispose()
  beads.instanceMatrix.setUsage(DynamicDrawUsage)
  beads.instanceColor.setUsage(DynamicDrawUsage)
  const disc = new CylinderGeometry(POOL, POOL, 0.12, 40)
  const pool = asToyInstance(new PropBuilder().add(disc, { position: [ARENA.x, 0.16, ARENA.z], color: '#1fa8ff', style: STYLE.WATER }).build(), moving)
  const rim = asToyInstance(new PropBuilder().add(disc, { position: [ARENA.x, 0.12, ARENA.z], scale: [1.05, 1, 1.05], color: '#e8fbff', style: STYLE.GLOW }).build(), toy)
  disc.dispose()
  return { head, beads, pool, rim }
}

let n = 0

/** A ball on `_root`, `long` along `dir` and `r` thick. */
function bead(beads, x, y, z, dir, r, long, flat, color, flash) {
  _m.compose(_p.set(x, y, z), _q.setFromUnitVectors(UP, dir), _s.set(r, long, flat)).premultiply(_root)
  beads.setMatrixAt(n, _m)
  beads.setColorAt(n, flash > 0.02 ? _c.copy(color).lerp(WHITE, flash * 0.6) : color)
  n += 1
}

/** One arm: every link turns a little from the one before. `back` is how far it's drawn back, `strike` how far down on the ground, `long` how stretched. */
function drawArm(beads, arm, i, time, back, strike, aimed, long, limp, flash) {
  let out = 2.3
  let side = 0
  let y = 1.5
  const base = arm.a * (1 - aimed * Math.max(strike, back * 0.6))
  const still = (1 - strike) * (1 - limp * 0.7)
  for (let k = 0; k < LINKS; k += 1) {
    const t = k / (LINKS - 1)
    const r = mix(1.12, 0.24, t ** 0.85)
    const step = mix(1.12, 0.62, t) * mix(1, long, Math.max(strike, back * 0.35))
    // How steeply this link goes up (0 = straight out, more than a quarter turn = back in).
    let rise
    if (arm.up) {
      rise = t < 0.35 ? mix(0.1, 1.5, ease(t / 0.35)) : t < 0.62 ? 1.5 : mix(1.5, -1.1, ease((t - 0.62) / 0.38))
      if (limp) rise = mix(rise, t < 0.2 ? 0.1 : -0.3, limp)
    } else rise = t < 0.3 ? -0.45 : mix(0, 3.3, ease((t - 0.5) / 0.5))
    // Right up over its head, and flat down on the ground.
    rise = mix(rise, 0.7 + 1.15 * t, back)
    rise = mix(rise, t < 0.25 ? 0.4 : -0.4, strike)
    rise += Math.sin(time * 1.2 + i * 2.1 - t * 3.2) * 0.22 * t * still
    const turn = Math.sin(time * 1.5 + i * 1.7 - t * 3) * 0.5 * t * still * (1 - back * 0.6)
    const flat = Math.cos(rise)
    const high = Math.sin(rise)
    // In the arm's own plane first (out, side), then round to where it is.
    const goOut = flat * Math.cos(turn)
    const goSide = Math.sin(turn) * (0.35 + 0.65 * Math.abs(flat))
    const sin = Math.sin(base)
    const cos = Math.cos(base)
    _dir.set(sin * goOut + cos * goSide, high, cos * goOut - sin * goSide).normalize()
    const x = sin * out + cos * side
    const z = cos * out - sin * side
    bead(beads, x, y, z, _dir, r, step * 0.95, r, SKIN[Math.min(3, Math.floor(t * 4))], flash)
    // Suckers on the underside, the outside of an arm that stands.
    if (k > 1) {
      _under.set(sin * high, -flat, cos * high).normalize()
      bead(beads, x + _under.x * r * 0.88, y + _under.y * r * 0.88, z + _under.z * r * 0.88, _under, r * 0.55, r * 0.24, r * 0.55, SUCKER, flash)
    }
    out += goOut * step
    side += goSide * step
    y = Math.max(r * 0.7 + 0.1, y + high * step)
  }
}

function draw({ head, beads, pool, rim }, time, dt) {
  const p = strikePose(dt)
  const { there, flash, back, strike, all, dizzy, rain, sink } = p
  head.visible = beads.visible = pool.visible = rim.visible = there
  if (!there) return

  n = 0
  // Up out of its pool when you come, and under again, round and round, when it's beaten.
  const under = (1 - p.rise) * -DEEP - ease((sink - 0.25) / 0.75) * DEEP
  const yaw = p.yaw + sink * sink * 9
  const shiver = sink ? Math.sin(time * 60) * 0.25 * (1 - sink) : 0
  const x = ARENA.x + shiver + p.jolt * 0.16
  _root.compose(_p.set(x, 0.1 + under, ARENA.z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.setScalar(SIZE))
  for (let i = 0; i < ARMS.length; i += 1) {
    const arm = ARMS[i]
    const mine = !all && arm.slams === p.side
    const share = all || mine ? 1 : 0
    // (The other arm at its side goes up too, but stays there.)
    const drawn = share || (arm.slams ? 0.4 : 0)
    const long = mine ? Math.min(2.2, Math.max(0.75, p.far / REACHES)) : 1
    drawArm(beads, arm, i, time * (1 + sink * 3), back * drawn + rain * (arm.up ? 0.55 : 0), strike * share, mine ? 1 : 0, long, dizzy, flash)
  }

  const breath = Math.sin(time * 1.7) * 0.018 + rain * (0.05 + 0.03 * Math.sin(time * 24)) - all * strike * 0.09 + p.jolt * 0.03
  _root.compose(
    _p.set(x, 0.1 + under + Math.sin(time * 1.3) * 0.16 - dizzy * 0.9, ARENA.z),
    _q.setFromEuler(
      _e.set(
        Math.sin(time * 0.9) * 0.035 - back * 0.16 + strike * 0.24 - rain * 0.34 + dizzy * (0.24 + Math.sin(time * 1.9) * 0.08) - flash * 0.06,
        yaw + dizzy * Math.sin(time * 1.4) * 0.3,
        Math.sin(time * 0.7) * 0.04 + dizzy * Math.sin(time * 2.4) * 0.17,
        'YXZ',
      ),
    ),
    _s.set(SIZE * (1 + breath), SIZE * (1 - breath), SIZE * (1 + breath)),
  )
  _e.order = 'XYZ'
  // It blinks now and then, and can't keep its eyes open when it's dizzy.
  if (dizzy > 0.3) for (const s of [1, -1]) bead(beads, s * EYE.x, EYE.y + 0.62, EYE.z + 0.05, UP, 1.24, 0.86, 1, LID, flash)
  else if (time % 3.7 < 0.13 || sink) for (const s of [1, -1]) bead(beads, s * EYE.x, EYE.y, EYE.z + 0.05, UP, 1.2, 1.24, 0.95, LID, flash)
  head.setMatrixAt(0, _root)
  head.setColorAt(0, _c.setScalar(1 + flash * 0.8))
  head.instanceMatrix.needsUpdate = head.instanceColor.needsUpdate = true

  // What isn't on it: ink in the air, and stars round its head.
  _root.identity()
  for (const blast of runtime.blasts) {
    for (let k = 0; k < INK_TAIL && n < MAX; k += 1) {
      const at = thrown(blast, 9, k * 60)
      if (at) bead(beads, at.x, at.y, at.z, UP, 0.95 - k * 0.24, 0.95 - k * 0.24, 0.95 - k * 0.24, INK[k], 0)
    }
  }
  if (dizzy > 0.05) {
    for (let i = 0; i < STARS && n < MAX; i += 1) {
      const a = time * 3.4 + (i / STARS) * Math.PI * 2
      const size = (0.34 + 0.1 * Math.sin(time * 9 + i * 2)) * dizzy
      bead(beads, ARENA.x + Math.sin(a) * 3.9, 10.4 + Math.sin(a * 2) * 0.4, ARENA.z + Math.cos(a) * 3.9, UP, size, size, size, STAR, 0)
    }
  }
  beads.count = n
  beads.instanceMatrix.needsUpdate = beads.instanceColor.needsUpdate = true
}

export function Kraken() {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const made = useMemo(() => createKraken(), [])
  const ref = useRef(null)
  useEffect(() => {
    ref.current = made
    return () => {
      ref.current = null
      disposeBlocks(made.head)
      disposeBlocks(made.beads)
      disposeBlocks(made.pool)
      disposeBlocks(made.rim)
    }
  }, [made])
  useFrame((state, dt) => ref.current && draw(ref.current, state.clock.elapsedTime, Math.min(dt, 0.05)))
  return (
    <>
      <primitive object={made.head} castShadow={shadows} />
      <primitive object={made.beads} castShadow={shadows} />
      <primitive object={made.pool} receiveShadow={shadows} />
      <primitive object={made.rim} />
    </>
  )
}

export default Kraken
