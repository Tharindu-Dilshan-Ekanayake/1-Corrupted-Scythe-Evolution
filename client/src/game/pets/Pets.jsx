import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { BufferGeometry, DynamicDrawUsage, Euler, InstancedBufferAttribute, Matrix4, Quaternion, Vector3 } from 'three'

import { groundAt } from '@shared/world'

import { onRemotePlayersChange, roster } from '../../net/remotePlayers'
import { MAX_PLAYERS, useGame } from '../../store/game'
import { getQuality, useQuality } from '../../store/quality'
import { avatars, FIRST } from '../avatar/avatars'
import { createToyInstances, disposeBlocks } from '../blocks'
import { sharedMaterials } from '../materials'
import { useCompiled } from '../useCompiled'
import { petHover, petSize } from './designs'
import { petGeometry } from './models'

/** How the three pets walk: this far behind you and to the side. */
const PLACES = [[-1.9, 2], [-1.9, -2], [-3.5, 0]]
/** Further off than this (m) a pet is put in its place rather than running there. */
const LOST = 14

const _m = new Matrix4()
const _q = new Quaternion()
const _e = new Euler(0, 0, 0, 'YXZ')
const _p = new Vector3()
const _s = new Vector3()

/** The meshes on screen: one for each kind of pet that's about. */
const kinds = new Set()

/** Pet `i` of `avatar` runs to its place behind them. */
function follow(avatar, i, dt) {
  const pet = avatar.pets[i]
  const [back, side] = PLACES[i]
  const sin = Math.sin(avatar.yaw)
  const cos = Math.cos(avatar.yaw)
  const dx = avatar.x + sin * back + cos * side - pet.x
  const dz = avatar.z + cos * back - sin * side - pet.z
  const far = Math.hypot(dx, dz)
  const runs = pet.placed && far > 0.35 && far <= LOST
  if (!pet.placed || far > LOST) {
    pet.x += dx
    pet.z += dz
    pet.yaw = avatar.yaw
    pet.placed = true
  } else if (runs) {
    const k = 1 - Math.exp(-4.5 * dt)
    pet.x += dx * k
    pet.z += dz * k
    pet.phase += Math.min(17, 7 + far * 4) * dt
  }
  // The way it runs, and once there the way you look.
  const turn = (runs ? Math.atan2(dx, dz) : avatar.yaw) - pet.yaw
  pet.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp((runs ? -9 : -4) * dt))
  pet.pace += ((runs ? 1 : 0) - pet.pace) * (1 - Math.exp(-10 * dt))
  return pet
}

/** Puts `pet` into `mesh`, in the middle of whatever it's doing. */
function place(mesh, pet, i, time) {
  const { hover, size, move } = mesh.userData
  const { pace } = pet
  const beat = time + i * 1.7 + pet.x * 0.05
  const step = Math.sin(pet.phase)
  // Those that fly hang in the air and lean into it; the others bound along, and breathe.
  const lift = hover ? hover + Math.sin(beat * 2.3) * 0.12 : Math.abs(Math.cos(pet.phase)) * 0.3 * pace
  const breath = hover ? 0 : Math.sin(beat * 3) * 0.018 * (1 - pace)
  _m.compose(
    _p.set(pet.x, groundAt(pet.x, pet.z) + lift, pet.z),
    _q.setFromEuler(_e.set(hover ? pace * 0.2 : step * 0.07 * pace, pet.yaw, 0)),
    _s.set(1 - breath, 1 + breath, 1 - breath),
  )
  const at = mesh.count
  mesh.setMatrixAt(at, _m)
  move.setXYZ(at, step * 0.75 * pace, hover ? Math.sin(beat * (8 + pace * 5)) * 0.5 : 0.12 + Math.sin(beat * 2.6) * 0.18, Math.sin(beat * (3 + pace * 6)) * 0.34)
  mesh.count += 1
  mesh.instanceMatrix.needsUpdate = move.needsUpdate = true
  pet.shown = size
}

function frame(camera, time, dt) {
  for (const mesh of kinds) mesh.count = 0
  const to = getQuality().petsDistance
  for (const avatar of avatars) {
    const { team, pets } = avatar
    for (const pet of pets) pet.shown = 0
    if (!avatar.visible) continue
    const near = Math.hypot(camera.position.x - avatar.x, camera.position.z - avatar.z) < to
    for (let i = 0; i < team.length && i < pets.length; i += 1) {
      const pet = follow(avatar, i, dt)
      if (!near) continue
      for (const mesh of kinds) {
        const { id, whose } = mesh.userData
        if (id === team[i] && (!whose || (whose === 'mine') === avatar.local) && mesh.count < MAX_PLAYERS) place(mesh, pet, i, time)
      }
    }
  }
}

/** Every pet `id` about, in one draw call: everybody's, or only your own or only the others' (`whose`). */
function Kind({ id, whose }) {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const mesh = useMemo(() => {
    // Its own geometry, for its own `aMove`, on the buffers of every one like it.
    const shape = petGeometry(id, whose === 'theirs')
    const geometry = new BufferGeometry()
    geometry.setIndex(shape.index)
    for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute)
    const move = new InstancedBufferAttribute(new Float32Array(MAX_PLAYERS * 3), 3)
    move.setUsage(DynamicDrawUsage)
    geometry.setAttribute('aMove', move)
    const made = createToyInstances(geometry, sharedMaterials().pets, MAX_PLAYERS)
    made.instanceMatrix.setUsage(DynamicDrawUsage)
    made.renderOrder = FIRST
    made.userData = { id, whose, move, hover: petHover(id), size: petSize(id) * 7 }
    return made
  }, [id, whose])
  useEffect(() => {
    kinds.add(mesh)
    return () => {
      kinds.delete(mesh)
      disposeBlocks(mesh)
    }
  }, [mesh])
  return <primitive object={mesh} castShadow={shadows} />
}

const sample = () => petGeometry('bat', true)

/**
 * The pets behind everybody: a draw call for each kind that's about. With rough ones for the
 * others (LOW), yours are a kind of their own.
 */
export function Pets() {
  const camera = useThree((s) => s.camera)
  const team = useGame((s) => s.profile.team)
  const players = useSyncExternalStore(onRemotePlayersChange, roster)
  const rough = useQuality((s) => s.settings.roughPets)
  const compiled = useCompiled(sample)

  useFrame((state, dt) => frame(camera, state.clock.elapsedTime, Math.min(dt, 0.05)))
  // Nobody has a shadow without a pet once this is gone.
  useEffect(
    () => () => {
      for (const { pets } of avatars) for (const pet of pets) pet.shown = 0
    },
    [],
  )

  if (!compiled) return null
  const theirs = [...new Set(players.flatMap((p) => p.team))]
  if (rough) {
    return [...team.map((id) => <Kind key={id} id={id} whose="mine" />), ...theirs.map((id) => <Kind key={`${id}~`} id={id} whose="theirs" />)]
  }
  return [...new Set([...team, ...theirs])].map((id) => <Kind key={id} id={id} />)
}

export default Pets
