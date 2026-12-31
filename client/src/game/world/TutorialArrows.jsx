import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { ExtrudeGeometry, Matrix4, Quaternion, Shape, Vector3 } from 'three'

import { canRebirth } from '@shared/logic'
import { beforeZone, groundAt, inArena, LOBBY, PAD, padZ, SCYTHE_STANDS, wallZ, zoneAt } from '@shared/world'

import { getGame, guideStep } from '../../store/game'
import { createToyInstances, PropBuilder } from '../blocks'
import { sharedMaterials, STYLE } from '../materials'
import { runtime } from '../runtime'
import { PALETTE } from '../sceneStyle'

const MAX_ARROWS = 6
const GAP = 2.4
/** Off the floor. */
const LIFT = 0.35

/** Out of the stages first, through the gate. */
const home = (p, goal) => (p.z < LOBBY.minZ ? { x: 0, z: LOBBY.minZ + 4 } : goal)
const toTrain = (p) => (zoneAt(p.x, p.z) === 0 ? null : home(p, beforeZone(0, 3)))
/** Where each step of the guide sends you, as { x, z }; null once you're there. */
const GOALS = {
  stage: () => ({ x: 0, z: wallZ(0) + 13 }),
  pad: () => ({ x: PAD.x, z: padZ(0) }),
  buy: (p) => home(p, SCYTHE_STANDS[0]),
  train: toTrain,
  rebirth: (p) => (canRebirth(getGame().profile) ? null : toTrain(p)),
}

const _m = new Matrix4()
const _p = new Vector3()
const _q = new Quaternion()
const _s = new Vector3()
const UP = new Vector3(0, 1, 0)

/** An arrowhead lying flat, pointing along +Z. */
function arrowGeometry() {
  const shape = new Shape()
  const outline = [[0, 1], [0.95, -0.7], [0, -0.25], [-0.95, -0.7]]
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  const flat = new ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false }).rotateX(Math.PI / 2)
  const p = new PropBuilder()
  p.add(flat, { color: PALETTE.arrow, style: STYLE.GLOW })
  flat.dispose()
  return p.build()
}

/** Blue arrows from you to where the guide wants you, marching on, gone once you're there. */
export function TutorialArrows() {
  const ref = useRef(null)
  const mesh = useMemo(() => createToyInstances(arrowGeometry(), sharedMaterials().toy, MAX_ARROWS), [])
  useEffect(
    () => () => {
      mesh.geometry.dispose()
      mesh.dispose()
    },
    [mesh],
  )

  useFrame((state) => {
    const instanced = ref.current
    if (!instanced) return
    const { position: p, frozen } = runtime.player
    const goal = frozen || inArena(p.x) ? null : GOALS[guideStep(getGame())?.id]?.(p)
    let count = 0
    if (goal) {
      const dx = goal.x - p.x
      const dz = goal.z - p.z
      const length = Math.hypot(dx, dz)
      _q.setFromAxisAngle(UP, Math.atan2(dx, dz))
      // Every arrow a step on, the first one fading in and the last one out.
      for (let d = 2.2 + ((state.clock.elapsedTime * 3.4) % GAP); d < length - 0.8 && count < MAX_ARROWS; d += GAP) {
        const size = Math.max(0.01, Math.min(1, (d - 2) / 1.5, (length - d) / 2))
        const x = p.x + (dx / length) * d
        const z = p.z + (dz / length) * d
        _m.compose(_p.set(x, groundAt(x, z) + LIFT, z), _q, _s.setScalar(size))
        instanced.setMatrixAt(count, _m)
        count += 1
      }
    }
    instanced.count = count
    if (count) instanced.instanceMatrix.needsUpdate = true
  })

  return <primitive ref={ref} object={mesh} />
}

export default TutorialArrows
