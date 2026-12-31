import { useEffect } from 'react'

import { endFilm } from '../../game/film'
import StrokeText from '../StrokeText'
import { u } from './style'

/** Black bars over the opening film (game/film.js), and a tap or a key to skip it. */
export function Film() {
  useEffect(() => {
    window.addEventListener('keydown', endFilm)
    return () => window.removeEventListener('keydown', endFilm)
  }, [])
  const bar = { height: '11%', background: '#000000' }
  return (
    <div className="pointer-events-auto absolute inset-0 z-30" onPointerDown={endFilm}>
      <div className="absolute inset-x-0 top-0" style={bar} />
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-end" style={{ ...bar, paddingRight: u(40), fontSize: `max(${u(30)}, 12px)` }}>
        <StrokeText stroke="0.2em">Tap to skip</StrokeText>
      </div>
    </div>
  )
}

export default Film
