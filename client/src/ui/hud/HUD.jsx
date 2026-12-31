import { formatClock } from '@shared/format'
import { dailyStatus, playtimeStatus } from '@shared/logic'

import { sfx } from '../../audio/sfx'
import { actions } from '../../net/actions'
import { busyScreen, guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import { useTouch } from '../useTouch'
import { Emotes } from './Emotes'
import { Film } from './Film'
import LeftMenu from './LeftMenu'
import LevelBar from './LevelBar'
import Moments from './Moments'
import { Offers } from './Offers'
import { AlertBadge } from './parts'
import { SpecialButton } from './SpecialButton'
import { TopCenter } from './TopCenter'
import { u } from './style'

function Corner({ icon, label, onClick, alert = false }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="pp-btn pointer-events-auto relative flex flex-col items-center" style={{ width: `max(${u(84)}, 36px)`, gap: u(2) }}>
      <Icon name={icon} size={`max(${u(66)}, 28px)`} />
      <span style={{ fontSize: `max(${u(21)}, 9px)`, lineHeight: 1 }}>
        <StrokeText stroke="0.24em">{label}</StrokeText>
      </span>
      {alert && <AlertBadge size={34} style={{ top: u(-8), right: u(2) }} />}
    </button>
  )
}

/** Gifts and daily rewards count down: the only part of the corner that ticks. */
function Presents() {
  const profile = useGame((s) => s.profile)
  const session = useGame((s) => s.session)
  const openPanel = useGame((s) => s.openPanel)
  const now = useNow(1000)
  const daily = dailyStatus(profile, now)
  const gifts = playtimeStatus(session, now)
  const ready = gifts.some((g) => g.state === 'ready')
  const next = gifts.find((g) => g.state === 'locked')
  return (
    <>
      <Corner icon="gift" label={ready || !next ? 'FREE!' : formatClock(next.unlocksIn)} alert={ready} onClick={() => openPanel('gifts')} />
      <Corner icon="calendar" label="Daily" alert={daily.ready} onClick={() => openPanel('daily')} />
    </>
  )
}

/** The top right corner: the way home, presents and settings. */
function Corners() {
  const openPanel = useGame((s) => s.openPanel)
  const out = useGame((s) => s.zone.stage >= 0 || s.zone.away !== '')
  const guided = useGame((s) => !guideOver(s))
  const home = () => {
    sfx.click()
    actions.home()
  }
  return (
    <div className="hud-corner absolute flex" style={{ gap: u(8) }}>
      {out && <Corner icon="home" label="Home" onClick={home} />}
      {!guided && <Presents />}
      <Corner icon="settings" label="Settings" onClick={() => openPanel('settings')} />
    </div>
  )
}

/** Connecting, reconnecting: a quiet line under the corner. */
function NetStatus() {
  const message = useGame((s) => s.net.message)
  if (!message) return null
  return (
    <div className="hud-net pointer-events-none absolute text-right" style={{ fontSize: `max(${u(26)}, 11px)`, maxWidth: '40vw' }}>
      <StrokeText stroke="0.24em">{message}</StrokeText>
    </div>
  )
}

/** Hurt: the edge of the screen goes red for a moment, once per blow. */
function Hurt() {
  const low = useGame((s) => s.health.hp < s.health.max * 0.35 && !s.down)
  if (!low) return null
  return <div className="pp-breathe pointer-events-none absolute inset-0" style={{ border: `${u(16)} solid rgba(230, 20, 40, 0.55)` }} />
}

/**
 * The heads-up display: the menu on the left, what's worth having on the right, the room's
 * boss, the guide and cards from the top, your level along the bottom.
 *
 * The root ignores pointer events so the canvas and joystick underneath keep working; only the
 * buttons themselves opt back in. It makes way for whatever has the whole screen.
 */
export function HUD() {
  const covered = useGame(busyScreen)
  const film = useGame((s) => s.film)
  const touch = useTouch()
  return (
    <div className="pp-font pointer-events-none absolute inset-0 z-20 text-white">
      <div className="absolute inset-0" style={{ visibility: covered ? 'hidden' : 'visible' }}>
        <Hurt />
        <LeftMenu />
        <Offers />
        <LevelBar />
        <TopCenter />
        <Emotes />
        {touch && <SpecialButton className="touch-special absolute" />}
        <Corners />
        <NetStatus />
      </div>
      <Moments />
      {film && <Film />}
    </div>
  )
}


export default HUD
