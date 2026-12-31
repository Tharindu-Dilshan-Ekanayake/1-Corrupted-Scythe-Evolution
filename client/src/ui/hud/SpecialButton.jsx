import { useCallback, useRef } from 'react'

import { SPECIAL } from '@shared/balance'

import { special, whirlShare } from '../../game/fight'
import { getGame, useGame } from '../../store/game'
import Icon from '../Icon'
import { useTouch } from '../useTouch'
import { cardOf } from './card'
import { KeyCap } from './parts'
import { INK, u } from './style'
import useEachFrame from './useEachFrame'
import useKey from './useKey'

/** E does what the card at an egg or a training zone says, while there is one. */
const press = () => {
  const game = getGame()
  if (!cardOf(game) && !game.panel) special()
}

/**
 * The special: a whirl all round you, every ten seconds. The wait is written straight to the
 * page: the seconds left, and the dark plate that sinks away.
 */
export function SpecialButton({ className = '' }) {
  const touch = useTouch()
  const scythe = useGame((s) => s.profile.scythe)
  const plate = useRef(null)
  const count = useRef(null)
  const shown = useRef(-1)
  useKey('KeyE', press)
  useEachFrame(
    useCallback(() => {
      const left = 1 - whirlShare()
      const seconds = Math.ceil((left * SPECIAL.ms) / 1000)
      if (left === 0 && shown.current === 0) return
      plate.current.style.transform = `scaleY(${left})`
      if (shown.current === seconds) return
      shown.current = seconds
      count.current.textContent = seconds || ''
    }, []),
  )
  return (
    <button
      type="button"
      aria-label="Whirl"
      onPointerDown={(e) => {
        e.preventDefault()
        special()
      }}
      className={`pp-btn pointer-events-auto block touch-none p-0 ${className}`}
      style={{ width: `max(${u(124)}, 54px)`, height: `max(${u(124)}, 54px)`, background: '#2a0f4a', border: `${u(6)} solid #a7ff3a`, borderRadius: u(14), boxShadow: `0 0 0 ${u(4)} ${INK}` }}
    >
      <Icon name={`scythe:${scythe}`} size="76%" className="absolute" style={{ left: '12%', top: '12%' }} />
      <span ref={plate} className="absolute inset-0 origin-bottom" style={{ background: 'rgba(10, 6, 18, 0.72)', transform: 'scaleY(0)' }} />
      <span ref={count} className="pp-stroke absolute inset-0 flex items-center justify-center" style={{ fontSize: `max(${u(58)}, 24px)`, lineHeight: 1 }} />
      {!touch && <KeyCap style={{ position: 'absolute', right: u(-22), top: u(-24) }}>E</KeyCap>}
    </button>
  )
}

export default SpecialButton
