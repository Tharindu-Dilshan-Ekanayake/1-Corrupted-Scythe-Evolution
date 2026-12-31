import { useEffect } from 'react'

import { useGame } from '../../store/game'
import { brick, COLORS, line, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'

/**
 * The game's modal panel: a header in its own colour with an icon standing on it, a red X at its
 * end, and a dark studded plate under it. Escape or a click outside closes it.
 *
 * @param {{ title: string, icon?: string, width?: number, face?: string,
 *           children: React.ReactNode }} props `width` in reference pixels
 */
export function Panel({ title, icon, width = 950, face = COLORS.purple, aside, children }) {
  const close = useGame((s) => s.closePanel)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  return (
    <div
      className="pp-font pp-panel-room pointer-events-auto absolute inset-0 z-40 flex items-center justify-center text-white"
      style={{ background: 'rgba(16, 8, 26, 0.45)' }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="pp-panel-in pp-panel-fit relative" style={{ '--fit': width + 40, width: u(width) }}>
        <div className="pp-studs relative flex items-center" style={{ height: `max(${u(92)}, 40px)`, marginTop: u(36), paddingRight: u(12), gap: u(16), ...brick(face), border: line(5), borderRadius: `${u(8)} ${u(8)} 0 0` }}>
          {icon && <Icon name={icon} size={u(124)} style={{ margin: `${u(-40)} 0 0 ${u(12)}` }} />}
          <span className="min-w-0 flex-1" style={{ fontSize: `max(${u(52)}, 20px)`, lineHeight: 1, paddingLeft: icon ? 0 : u(24) }}>
            <StrokeText stroke="0.18em">{title}</StrokeText>
          </span>
          {aside}
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="pp-btn pp-chunky flex items-center justify-center p-0"
            style={{ flex: 'none', width: `max(${u(70)}, 32px)`, height: `max(${u(70)}, 32px)`, ...brick(COLORS.red), border: line(4), borderRadius: u(8) }}
          >
            <Icon name="close" size="64%" />
          </button>
        </div>
        <div
          className="pp-studs"
          style={{
            marginTop: u(-5),
            // As solid as the player's Bloxity background_transparency setting (integration.js).
            backgroundColor: 'rgb(42 32 62 / var(--panel-alpha, 0.94))',
            backgroundImage: 'var(--studs)',
            border: line(5),
            borderRadius: `0 0 ${u(8)} ${u(8)}`,
          }}
        >
          {/* The list is a layer of its own: buttons cut off at the edge are then cut by the
              compositor, not by a shader the game has to wait for (see index.css). */}
          <div style={{ maxHeight: `calc(100dvh - var(--ad-bottom) - max(${u(92)}, 40px) - ${u(70)} - 12px)`, overflowY: 'auto' }}>
            <div style={{ padding: `${u(24)} ${u(24)} ${u(28)}`, willChange: 'transform' }}>{children}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Panel
