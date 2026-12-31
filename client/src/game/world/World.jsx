import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'

import { inArena } from '@shared/world'

import { useGame } from '../../store/game'
import { useQuality } from '../../store/quality'
import { asToyInstance, BlockSet, disposeBlocks, PropBuilder } from '../blocks'
import { sharedMaterials, toyTime } from '../materials'
import { declutter } from '../text/declutter'
import { glyphsReady, textMaterial } from '../text/glyphs'
import { TextBuilder } from '../text/TextBuilder'
import { buildLobby, buildPads, buildZoneSigns, HALVES, padKey } from './lobby'

/** Beyond the gate the lobby is only drawn while you look back at it, and from here on not at all (z). */
const LOBBY_BEHIND = -72
const LOBBY_GONE = -190

const disposeText = (meshes) => {
  for (const mesh of meshes) mesh.geometry.dispose()
}

/** Room for something in one half that reaches over into the other (m). */
const OVER = 2

/** Whether the camera sees anything north, and anything south, of HALVES: the furthest its corners look either way. */
function halvesSeen(camera, seen) {
  const { elements: e } = camera.matrixWorld
  const up = Math.tan((camera.fov * Math.PI) / 360)
  const reach = Math.abs(e[2]) * up * camera.aspect + Math.abs(e[6]) * up
  const { z } = camera.position
  seen[0] = z < HALVES + OVER * 2 || -e[10] - reach < 0
  seen[1] = z > HALVES - OVER || reach - e[10] > 0
}
const _seen = [true, true]

/**
 * The lobby in two halves, north and south, so that the one behind you isn't drawn: each has every
 * box in one InstancedMesh and every round thing merged into one mesh. Then the portals' light,
 * the ground, and the lettering as two on the shared glyph texture. What changes with what you own is apart, so that little is built again: the pads
 * under the scythes and the signs over the training zones.
 */
export function World() {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const labelDistance = useQuality((s) => s.settings.labelDistance)
  const camera = useThree((s) => s.camera)
  const pads = useGame((s) => padKey(s.profile))
  const zones = useGame((s) => s.profile.zones.join())
  const rebirths = useGame((s) => s.profile.rebirths)
  const groupRef = useRef(null)
  const halfRefs = useRef([])
  const [lettered, setLettered] = useState(false)

  useFrame((state, dt) => {
    declutter(camera, labelDistance, dt)
    // The clock of every animated pattern in the game.
    toyTime.value = state.clock.elapsedTime
    const { x, z } = camera.position
    // (The third column of its matrix is where its back is.)
    const looksBack = camera.matrixWorld.elements[10] < 0.25
    if (groupRef.current) groupRef.current.visible = !inArena(x) && (z > LOBBY_BEHIND || (looksBack && z > LOBBY_GONE))
    halvesSeen(camera, _seen)
    for (let i = 0; i < 2; i += 1) if (halfRefs.current[i]) halfRefs.current[i].visible = _seen[i]
  })

  useEffect(() => {
    let cancelled = false
    glyphsReady().then(() => !cancelled && setLettered(true))
    return () => {
      cancelled = true
    }
  }, [])
  useEffect(() => {
    textMaterial('billboard').uniforms.uMaxDistance.value = labelDistance
  }, [labelDistance])

  const { halves, props, words } = useMemo(() => {
    performance.mark('pp:world-start')
    const set = new BlockSet()
    const round = new PropBuilder()
    const swirl = new PropBuilder()
    const text = new TextBuilder()
    const ground = buildLobby(set, round, swirl, text)
    const { toy, moving } = sharedMaterials()
    const floor = asToyInstance(ground, toy)
    // After all that stands on it: what is hidden is never painted.
    floor.renderOrder = 0.5
    const rounds = round.split(HALVES)
    const out = {
      halves: set.split(HALVES).map((boxes, i) => [...boxes.buildAll(), asToyInstance(rounds[i].build(), toy), ...(i ? [asToyInstance(swirl.build(), moving)] : [])]),
      props: [floor],
      words: text,
    }
    performance.mark('pp:world-end')
    return out
  }, [])
  useEffect(() => () => [...halves.flat(), ...props].forEach(disposeBlocks), [halves, props])

  const lettering = useMemo(() => (lettered ? words.build() : []), [lettered, words])
  useEffect(() => () => disposeText(lettering), [lettering])

  const [padBlocks, padWords] = useMemo(() => {
    const set = new BlockSet()
    const text = new TextBuilder()
    buildPads(set, text, pads)
    return [set.build(sharedMaterials().toy), lettered ? text.build() : []]
  }, [lettered, pads])
  useEffect(
    () => () => {
      disposeBlocks(padBlocks)
      disposeText(padWords)
    },
    [padBlocks, padWords],
  )

  const signs = useMemo(() => {
    if (!lettered) return []
    const text = new TextBuilder()
    buildZoneSigns(text, { zones: zones.split(','), rebirths })
    return text.build()
  }, [lettered, zones, rebirths])
  useEffect(() => () => disposeText(signs), [signs])

  return (
    <group ref={groupRef}>
      {halves.map((meshes, i) => (
        <group
          key={meshes[0].uuid}
          ref={(group) => {
            halfRefs.current[i] = group
          }}
        >
          {meshes.map((mesh) => (
            <primitive key={mesh.uuid} object={mesh} castShadow={shadows} receiveShadow={shadows} />
          ))}
        </group>
      ))}
      {[...props, padBlocks].map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} castShadow={shadows} receiveShadow={shadows} />
      ))}
      {[...lettering, ...padWords, ...signs].map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </group>
  )
}

export default World
