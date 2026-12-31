import { useEffect, useMemo } from 'react'

import { useQuality } from '../../store/quality'
import { asToyInstance, BlockSet, disposeBlocks, PropBuilder } from '../blocks'
import { sharedMaterials } from '../materials'
import { TextBuilder } from '../text/TextBuilder'

/** Puts boxes, round things and words on screen, and clears them away with the piece they're of. */
export function Piece({ build }) {
  const shadows = useQuality((s) => s.settings.shadows === 'realtime')
  const meshes = useMemo(() => {
    const set = new BlockSet()
    const round = new PropBuilder()
    const text = new TextBuilder()
    build(set, round, text)
    const { toy } = sharedMaterials()
    const props = round.build()
    return { solid: [...set.buildAll(), ...(props ? [asToyInstance(props, toy)] : [])], words: text.build() }
  }, [build])
  useEffect(
    () => () => {
      meshes.solid.forEach(disposeBlocks)
      for (const mesh of meshes.words) mesh.geometry.dispose()
    },
    [meshes],
  )
  return (
    <>
      {meshes.solid.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} castShadow={shadows} receiveShadow={shadows} />
      ))}
      {meshes.words.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  )
}

export default Piece
