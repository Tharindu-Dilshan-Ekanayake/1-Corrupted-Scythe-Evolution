import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { DynamicDrawUsage, Matrix4 } from 'three'

import { SCYTHE_INDEX } from '@shared/balance'

import { onRemotePlayersChange, roster } from '../../net/remotePlayers'
import { MAX_PLAYERS, useGame } from '../../store/game'
import { useQuality } from '../../store/quality'
import { avatars, FIRST } from '../avatar/avatars'
import { createToyInstances } from '../blocks'
import { sharedMaterials } from '../materials'
import { runtime } from '../runtime'
import { handOf } from './hand'
import { BLADE, scytheGeometry } from './models'

const _hand = new Matrix4()

/** One frame: every scythe into the hand that holds it. */
function hold(meshes) {
  for (const mesh of meshes) mesh.count = 0
  for (const a of avatars) {
    if (!a.visible) continue
    for (const mesh of meshes) {
      if (mesh.userData.id !== a.scythe || mesh.count >= MAX_PLAYERS) continue
      mesh.setMatrixAt(mesh.count, handOf(a, _hand))
      a.blade.copy(BLADE).applyMatrix4(_hand)
      mesh.count += 1
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}

/**
 * The scythes in everybody's hands: one instanced mesh for each kind that's about, so a room
 * full of the same one is a single draw call.
 */
export function Scythes() {
  const mine = useGame((s) => s.profile.scythe)
  const players = useSyncExternalStore(onRemotePlayersChange, roster)
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const rough = useQuality((s) => s.settings.roughScythes)
  useEffect(() => {
    runtime.avatar.scythe = mine
  }, [mine])

  const kinds = [...new Set([mine, ...players.map((p) => p.scythe)])].sort().join()
  const meshes = useMemo(
    () =>
      kinds.split(',').map((id) => {
        const mesh = createToyInstances(scytheGeometry(SCYTHE_INDEX[id] ?? 0, rough && id !== mine), sharedMaterials().toy, MAX_PLAYERS)
        mesh.instanceMatrix.setUsage(DynamicDrawUsage)
        mesh.renderOrder = FIRST
        mesh.userData.id = id
        return mesh
      }),
    [kinds, mine, rough],
  )
  // (Their geometry is everybody's, and stays.)
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes])

  useFrame(() => hold(meshes))

  return meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} castShadow={shadows} />)
}

export default Scythes
