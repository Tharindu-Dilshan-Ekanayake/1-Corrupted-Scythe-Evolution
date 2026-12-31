import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { BufferGeometry, DynamicDrawUsage, Euler, InstancedBufferAttribute, Matrix4, Quaternion, Vector3 } from 'three'

import { FOE, STAGES } from '@shared/balance'

import { useGame } from '../../store/game'
import { useQuality } from '../../store/quality'
import { FIRST } from '../avatar/avatars'
import { createToyInstances, disposeBlocks } from '../blocks'
import { sharedMaterials } from '../materials'
import { runtime } from '../runtime'
import { useCompiled } from '../useCompiled'
import { foeGeometry } from './foeLooks'
import { bossLook, lookOf, LOOKS } from './people'

/**
 * Those who stand in your way (fight.js): a draw call for the foes of the stage or the Rift, one for its golden
 * ones and one for its boss, each only while there are any. Their arms and legs turn in the
 * vertex shader the pets have too.
 */

const MOST = 9

const _m = new Matrix4()
const _q = new Quaternion()
const _e = new Euler(0, 0, 0, 'YXZ')
const _p = new Vector3()
const _s = new Vector3()

/** The meshes there are, for whom each is in its userData. */
const kinds = new Set()

function place(mesh, f, dt) {
  const { move, size: full } = mesh.userData
  const px = f.px ?? f.x
  const pz = f.pz ?? f.z
  const moved = Math.min(0.5, Math.hypot(f.x - px, f.z - pz))
  f.px = f.x
  f.pz = f.z
  f.phase += (moved * 2.6) / Math.sqrt(full)
  f.going = (f.going || 0) + ((moved > dt ? 1 : 0) - (f.going || 0)) * Math.min(1, dt * 10)
  // They swell up as they come, a little too much at first.
  const size = full * (0.3 + (0.7 * Math.sin(Math.min(1, f.pop) * 1.9)) / Math.sin(1.9))
  const step = Math.sin(f.phase) * 0.8 * f.going
  const breath = Math.sin(performance.now() * 0.003 + f.id * 1.7) * 0.05 * (1 - f.going)
  // The arm goes up as a blow comes, and down with it.
  const wind = f.wind > 0 ? Math.min(1, (1 - f.wind / FOE.wind) * 1.6) : 0
  const down = f.rest > FOE.rest - 0.22 && f.rest <= FOE.rest ? (f.rest - FOE.rest + 0.22) / 0.22 : 0
  // At rest it holds what it carries straight up in front.
  const armed = f.kind === 'monk' && !f.boss ? 0.15 : 1.42
  const arm = -armed - wind * (2.75 - armed) + down * (armed - 0.55) + step * 0.25 + breath
  _m.compose(
    _p.set(f.x, Math.abs(Math.cos(f.phase)) * 0.09 * f.going * size, f.z),
    _q.setFromEuler(_e.set(f.flash * -0.22 - wind * 0.12 + down * 0.3, f.yaw, 0)),
    _s.setScalar(size),
  )
  const at = mesh.count
  mesh.setMatrixAt(at, _m)
  move.setXYZW(at, step, arm, -step - wind * 0.5 + breath, 1 + Math.min(1, f.flash * 1.3))
  mesh.count += 1
  mesh.instanceMatrix.needsUpdate = move.needsUpdate = true
}

function frame(dt) {
  for (const mesh of kinds) mesh.count = 0
  const { wave } = runtime.fight
  if (!wave) return
  for (const f of wave.foes) {
    if (f.hp <= 0) continue
    const look = lookOf(f)
    for (const mesh of kinds) if (mesh.userData.look === look && mesh.userData.golden === f.golden && mesh.count < MOST) place(mesh, f, dt)
  }
}

function Kind({ look, golden = false }) {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const mesh = useMemo(() => {
    const shape = foeGeometry(look, golden)
    const geometry = new BufferGeometry()
    geometry.setIndex(shape.index)
    for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute)
    const move = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4)
    move.setUsage(DynamicDrawUsage)
    geometry.setAttribute('aMove', move)
    const made = createToyInstances(geometry, sharedMaterials().pets, MOST)
    made.instanceMatrix.setUsage(DynamicDrawUsage)
    made.renderOrder = FIRST
    made.userData = { look, golden, move, size: LOOKS[look].size }
    return made
  }, [look, golden])
  useEffect(() => {
    kinds.add(mesh)
    return () => {
      kinds.delete(mesh)
      disposeBlocks(mesh)
    }
  }, [mesh])
  return <primitive object={mesh} castShadow={shadows} />
}

const sample = () => foeGeometry('thug')

export function Foes() {
  const stage = useGame((s) => Math.min(s.fight.open, STAGES.length - 1))
  const rift = useGame((s) => s.rift)
  const compiled = useCompiled(sample)
  useFrame((_, dt) => frame(Math.min(dt, 0.05)))
  if (!compiled) return null
  const { kind, boss } = rift ?? STAGES[stage]
  const big = boss && (bossLook(boss) ?? kind)
  return (
    <>
      <Kind key={kind} look={kind} />
      <Kind key={`${kind}*`} look={kind} golden />
      {big && big !== kind && <Kind key={big} look={big} />}
    </>
  )
}

export default Foes
