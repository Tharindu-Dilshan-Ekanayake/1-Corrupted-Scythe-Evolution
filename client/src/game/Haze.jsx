import { useLayoutEffect } from 'react'

import { useGame } from '../store/game'
import { useQuality } from '../store/quality'
import { DEEP_SKIES, FAR_SKIES, SKY } from './sceneStyle'
import { skyUniforms } from './skyState'

/** At the thickest haze, how much of its usual reach is left. */
const THICK = 0.55

/**
 * The haze far walls fade into, and the colours of the sky: the lobby's, those of the stage
 * you're in, or what a Bloxity event makes of them (shared/knobs.js). Numbers in what's drawn
 * anyway, so they cost nothing on any level of graphics.
 */
export function Haze() {
  const eventTop = useGame((s) => s.knobs.skyColor)
  const eventHorizon = useGame((s) => s.knobs.fogColor)
  const deep = useGame((s) => DEEP_SKIES.findIndex((d) => s.zone.stage >= d.from))
  const away = useGame((s) => s.zone.away)
  const reach = useGame((s) => 1 - s.knobs.fogDensity * (1 - THICK))
  const near = useQuality((s) => s.settings.fogNear)
  const far = useQuality((s) => s.settings.viewDistance * 0.95)
  // An event's colours win over a stage's.
  const sky = FAR_SKIES[away] ?? DEEP_SKIES[deep] ?? SKY
  const top = eventTop === SKY.top ? sky.top : eventTop
  const horizon = eventHorizon === SKY.horizon ? sky.horizon : eventHorizon

  // (With the very frame that shows the new place.)
  useLayoutEffect(() => {
    skyUniforms.topColor.value.set(top).convertLinearToSRGB()
    skyUniforms.horizonColor.value.set(horizon).convertLinearToSRGB()
  }, [top, horizon])

  return <fog attach="fog" color={horizon} near={near * reach} far={far * reach} />
}
