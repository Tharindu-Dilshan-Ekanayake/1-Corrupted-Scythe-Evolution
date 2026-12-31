import { PRODUCTS } from '@shared/balance'
import { formatNumber } from '@shared/format'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { brick, COLORS, INK, line, u } from './style'

/** Red circular "!" attention badge. */
export function AlertBadge({ size = 36, style }) {
  return (
    <span
      className="pointer-events-none absolute flex items-center justify-center rounded-full"
      style={{ width: u(size), height: u(size), background: '#e8202f', border: `${u(3)} solid #ffffff`, fontSize: u(size * 0.66), lineHeight: 1, ...style }}
    >
      !
    </span>
  )
}

/** A key to press, on a white cap. */
export function KeyCap({ children, style }) {
  return (
    <span className="flex items-center justify-center rounded-full" style={{ width: u(44), height: u(44), background: '#ffffff', border: `${u(4)} solid ${INK}`, color: INK, fontSize: u(26), lineHeight: 1, ...style }}>
      {children}
    </span>
  )
}

/** An amount of Wins, behind their trophy. */
export function Wins({ amount, size = 34, fill = '#8dff5c', prefix = '' }) {
  return (
    <span className="inline-flex items-center" style={{ gap: u(size * 0.14), fontSize: u(size), lineHeight: 1 }}>
      <Icon name="trophy" size={u(size * 1.2)} />
      <StrokeText stroke={u(size * 0.24)} fill={fill}>
        {prefix}
        {formatNumber(amount)}
      </StrokeText>
    </span>
  )
}

/** What something costs: green once you have it. */
export function Cost({ amount, size = 34 }) {
  const enough = useGame((s) => s.profile.wins >= amount)
  return <Wins amount={amount} size={size} fill={enough ? '#8dff5c' : '#ffffff'} />
}
export const Price = ({ sku, size }) => <Cost amount={PRODUCTS[sku].price} size={size} />

/**
 * The game's button: a flat bright face of studs with a light top edge, a dark outline, and a
 * dark lip it presses down into (see .pp-chunky). Children are centred.
 */
export function ChunkyButton({ onClick, face = COLORS.blue, className = '', style, children, disabled, title, radius = 10, border = 4 }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`pp-btn pp-chunky pointer-events-auto relative flex items-center justify-center ${className}`}
      style={{ ...brick(face), borderRadius: u(radius), border: line(border), ...style }}
    >
      {children}
    </button>
  )
}

/** A button that buys `sku` with Wins; short of them, the server says how many are missing. */
export function BuyButton({ sku, ...props }) {
  return <ChunkyButton onClick={() => actions.buy(sku)} {...props} />
}

/** A bar of health or progress: `share` of it filled, the words over it. */
export function Bar({ share, fill, className = '', style, children, size = 30, from = 'left' }) {
  return (
    <span className={`relative block overflow-hidden ${className}`} style={{ background: BAR_BACK, border: line(4), borderRadius: u(8), ...style }}>
      <span className="absolute inset-0 block" style={{ transform: `scaleX(${Math.max(0, Math.min(1, share))})`, transformOrigin: `${from} center`, transition: 'transform 0.2s ease-out', background: fill }} />
      <span className="absolute inset-0 flex items-center justify-center" style={{ fontSize: u(size), lineHeight: 1 }}>
        <StrokeText stroke="0.22em">{children}</StrokeText>
      </span>
    </span>
  )
}
const BAR_BACK = '#2a2236'
