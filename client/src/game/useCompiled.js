import { useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'

import { createToyInstances } from './blocks'
import { linkPrograms } from './linkPrograms'
import { sharedMaterials } from './materials'

const later = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 200))

/**
 * False until the shader of pets and foes is ready to draw: compiled once you're playing, off to
 * the side. `sample()` is any geometry it draws.
 */
export function useCompiled(sample) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const [compiled, setCompiled] = useState(false)
  useEffect(() => {
    let gone = false
    later(async () => {
      if (gone) return
      const mesh = createToyInstances(sample(), sharedMaterials().pets, 1)
      await gl.compileAsync(mesh, camera, scene).catch(() => {})
      mesh.dispose()
      if (gone) return
      linkPrograms(gl)
      setCompiled(true)
    })
    return () => {
      gone = true
    }
  }, [gl, scene, camera, sample])
  return compiled
}
