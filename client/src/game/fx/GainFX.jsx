import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'

import { runtime } from '../runtime'
import { drainTexts } from './fxQueue'
import { spawnPopup, updatePopups } from './popups'

const _at = new Vector3()
const LOOKS = {
  gain: { color: '#ffe04a', scale: 0.95 },
  bigGain: { color: '#ffe04a', scale: 1.7, life: 1300 },
  hit: { color: '#ffffff', scale: 1, rise: 2.2, hit: true },
  bigHit: { color: '#ffffff', scale: 1.55, rise: 2.4, life: 1100, hit: true },
  hurt: { color: '#ff5a5a', scale: 1.1 },
}

/** What you gain rises beside you as the camera sees it, a little scattered so a run of it can be read. */
function show({ text, kind, x, y, z }) {
  if (x !== undefined) _at.set(x, y, z)
  else {
    const p = runtime.player.position
    const { yaw } = runtime.camera
    const side = (Math.random() - 0.5) * 2.6
    _at.set(p.x + Math.cos(yaw) * side, p.y + 0.5 + Math.random() * 0.7, p.z - Math.sin(yaw) * side)
  }
  spawnPopup(text, _at, LOOKS[kind])
}

/** The numbers that float up as you swing and hit. Moves every live one each frame. */
export function GainFX() {
  const size = useThree((s) => s.size)

  useFrame((state) => {
    drainTexts(show)
    updatePopups(state.camera, size.width, size.height)
  })

  return null
}

export default GainFX
