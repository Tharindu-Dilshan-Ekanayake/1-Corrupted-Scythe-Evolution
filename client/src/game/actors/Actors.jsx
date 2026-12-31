import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { CircleGeometry, Color, CylinderGeometry, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, TorusGeometry, Vector3 } from 'three'

import { groundAt } from '@shared/world'

import { useQuality } from '../../store/quality'
import { avatars, FIRST } from '../avatar/avatars'
import { createBoxInstances, createToyInstances, disposeBlocks, PropBuilder, toColor } from '../blocks'
import { pieces, trophies } from '../fx/flying'
import { sharedMaterials, STYLE } from '../materials'
import { placeFoeTags } from '../remote/nameplates'
import { runtime } from '../runtime'
import { CHEST_BOXES, GOLD, LOOKS, lookOf } from './people'

/**
 * Everything small that moves: chests and the blocks that fly about, all of boxes in one draw
 * call; the trophies in a second; and in a third the soft shadows under all of it, foes
 * (Foes.jsx), players and pets (pets/Pets.jsx) too, where the sun casts none.
 */

const MAX_BOXES = 64
const MAX_SHADOWS = 64

const _root = new Matrix4()
const _m = new Matrix4()
const _q = new Quaternion()
const _e = new Euler()
const _p = new Vector3()
const _s = new Vector3()
const _c = new Color()
const WHITE = new Color('#ffffff')
/** Rare chests: their own colours by how light they are. */
const golden = GOLD.map((c) => new Color(c))
const inGold = (c) => golden[Math.min(3, Math.floor(Math.sqrt(c.r * 0.3 + c.g * 0.6 + c.b * 0.1) * 4))]

let boxes = null
let shadows = null
let cups = null
let soft = true
let n = 0
let discs = 0

/** A box on whatever `_root` is, tilted about its own middle. */
function box(x, y, z, w, h, d, color, tilt = 0, nod = 0, turn = 0) {
  if (n >= MAX_BOXES) return
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(nod, turn, tilt)), _s.set(w, h, d)).premultiply(_root)
  boxes.setMatrixAt(n, _m)
  boxes.setColorAt(n, color)
  n += 1
}

function root(x, y, z, yaw, size, lean = 0) {
  _root.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(lean, yaw, 0, 'YXZ')), _s.setScalar(size))
  _e.order = 'XYZ'
}

function disc(x, z, w, d, yaw = 0) {
  if (!soft || discs >= MAX_SHADOWS) return
  shadows.setMatrixAt(discs, _m.compose(_p.set(x, groundAt(x, z) + 0.09, z), _q.setFromEuler(_e.set(0, yaw, 0)), _s.set(w, 1, d)))
  discs += 1
}

/** What a stage leaves behind now and then; it jumps when it's hit. */
function drawChest(f) {
  root(f.x, f.flash * 0.25, f.z, f.yaw, 0.3 + (0.7 * Math.sin(Math.min(1, f.pop) * 1.9)) / Math.sin(1.9), f.flash * -0.22)
  for (const [x, y, z, w, h, d, hex] of CHEST_BOXES) {
    let color = toColor(hex)
    if (f.golden) color = inGold(color)
    if (f.flash > 0.02) color = _c.copy(color).lerp(WHITE, f.flash * 0.85)
    box(x, y, z, w, h, d, color)
  }
}

function draw(camera, size) {
  if (!boxes) return
  n = 0
  discs = 0
  const { fight } = runtime
  if (fight.wave) {
    for (const f of fight.wave.foes) {
      if (f.hp <= 0) continue
      if (f.kind === 'chest') drawChest(f)
      const { size } = LOOKS[lookOf(f)]
      disc(f.x, f.z, 0.95 * size, 0.8 * size)
    }
  }
  for (const b of pieces) {
    if (b.life <= 0) continue
    root(b.x, b.y, b.z, b.turn, Math.min(1, b.life * 3))
    box(0, 0, 0, b.size, b.size, b.size, toColor(b.color), b.turn)
  }
  for (const avatar of avatars) {
    if (!avatar.visible) continue
    disc(avatar.x, avatar.z, 0.95, 0.8)
    for (const pet of avatar.pets) if (pet.shown) disc(pet.x, pet.z, pet.shown * 0.8, pet.shown)
  }
  placeFoeTags(fight.wave?.foes, camera, size.width, size.height)

  boxes.count = n
  if (n) boxes.instanceMatrix.needsUpdate = boxes.instanceColor.needsUpdate = true
  shadows.count = discs
  if (discs) shadows.instanceMatrix.needsUpdate = true

  let c = 0
  for (const t of trophies) {
    if (t.life <= 0) continue
    cups.setMatrixAt(c, _m.compose(_p.set(t.x, t.y, t.z), _q.setFromEuler(_e.set(0, t.turn, 0.2)), _s.setScalar(Math.min(1, t.life * 4))))
    c += 1
  }
  cups.count = c
  if (c) cups.instanceMatrix.needsUpdate = true
}

/** A golden cup on a dark foot, 1.1 m tall. */
function trophyGeometry() {
  const p = new PropBuilder()
  p.add(new CylinderGeometry(0.42, 0.2, 0.55, 9), { position: [0, 0.2, 0], color: '#ffc21f' })
  p.add(new CylinderGeometry(0.46, 0.46, 0.09, 9), { position: [0, 0.48, 0], color: '#fff0a0' })
  p.add(new CylinderGeometry(0.07, 0.11, 0.26, 6), { position: [0, -0.18, 0], color: '#ff9f12' })
  p.box(0, -0.36, 0, 0.44, 0.16, 0.44, '#7a4a18', STYLE.SMOOTH)
  for (const s of [1, -1]) p.add(new TorusGeometry(0.2, 0.05, 3, 6), { position: [s * 0.42, 0.24, 0], color: '#ffb01f' })
  return p.build()
}

export function Actors() {
  const camera = useThree((s) => s.camera)
  const realtime = useQuality((s) => s.settings.shadows === 'realtime')

  const made = useMemo(() => {
    const all = createBoxInstances(MAX_BOXES, sharedMaterials().toy, STYLE.SMOOTH)
    all.instanceMatrix.setUsage(DynamicDrawUsage)
    all.instanceColor.setUsage(DynamicDrawUsage)
    all.renderOrder = FIRST
    const black = new MeshBasicMaterial({ color: 0x10081c, transparent: true, opacity: 0.3, depthWrite: false })
    const under = new InstancedMesh(new CircleGeometry(1, 14).rotateX(-Math.PI / 2), black, MAX_SHADOWS)
    under.count = 0
    under.frustumCulled = false
    under.renderOrder = 2
    const gold = createToyInstances(trophyGeometry(), sharedMaterials().toy, trophies.length)
    gold.instanceMatrix.setUsage(DynamicDrawUsage)
    return { boxes: all, shadows: under, cups: gold }
  }, [])
  useEffect(() => {
    boxes = made.boxes
    shadows = made.shadows
    cups = made.cups
    soft = !realtime
    return () => {
      boxes = null
      placeFoeTags(null)
      disposeBlocks(made.boxes)
      disposeBlocks(made.cups)
      made.shadows.geometry.dispose()
      made.shadows.material.dispose()
      made.shadows.dispose()
    }
  }, [made, realtime])

  useFrame((state) => draw(camera, state.size))

  return (
    <>
      <primitive object={made.boxes} castShadow={realtime} />
      <primitive object={made.cups} castShadow={realtime} />
      <primitive object={made.shadows} />
    </>
  )
}

export default Actors
