import { BOOSTS, PRODUCTS, ZONES } from '@shared/balance'
import { formatClock, formatFull, formatNumber } from '@shared/format'
import { canRebirth, isZoneOpen, levelStatus } from '@shared/logic'

import { sfx } from '../../audio/sfx'
import { actions } from '../../net/actions'
import { guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import { useTouch } from '../useTouch'
import { Bar, Cost } from './parts'
import { SpecialButton } from './SpecialButton'
import { BAR, brick, COLORS, GRADIENTS, line, PLATE, u } from './style'

/** The boosts running, and for how much longer; and the training zone you're swinging in. */
function Boosts() {
  const boosts = useGame((s) => s.profile.boosts)
  const zone = useGame((s) => (isZoneOpen(s.profile, s.zone.pen) ? s.zone.pen : -1))
  const now = useNow(1000)
  const on = BOOSTS.filter((b) => boosts[b] > now)
  if (!on.length && zone < 0) return null
  const chip = { height: u(48), padding: `0 ${u(16)} 0 ${u(8)}`, gap: u(8), borderRadius: u(10), background: PLATE, fontSize: u(27) }
  return (
    <div className="flex" style={{ gap: u(12) }}>
      {zone >= 0 && (
        <span className="flex items-center" style={chip}>
          <Icon name="corruption" size={u(40)} />
          <StrokeText stroke={u(6)} fill={ZONES[zone].color}>
            AUTO {ZONES[zone].name} x{ZONES[zone].mult}
          </StrokeText>
        </span>
      )}
      {on.map((b) => (
        <span key={b} className="flex items-center" style={chip}>
          <Icon name={b} size={u(40)} />
          <StrokeText stroke={u(6)} fill="#a8ff5c">
            x2 {formatClock(boosts[b] - now)}
          </StrokeText>
        </span>
      ))}
    </div>
  )
}

/** Shown for a moment each time you gain a level. */
function LevelUp() {
  const levelUp = useGame((s) => s.levelUp)
  const clear = useGame((s) => s.clearLevelUp)
  if (!levelUp) return null
  return (
    <span key={levelUp.id} onAnimationEnd={clear} className="pp-banner self-start" style={{ fontSize: `max(${u(56)}, 20px)`, lineHeight: 1, marginLeft: u(30) }}>
      <StrokeText stroke="0.18em" gradient={GRADIENTS.rainbow}>
        LEVEL UP! ({levelUp.to})
      </StrokeText>
    </span>
  )
}

/** An auto clicker: on, off, or for sale. */
function Auto({ kind, label, face, sku }) {
  const on = useGame((s) => s.auto === kind)
  const toggle = useGame((s) => s.toggleAuto)
  const owned = useGame((s) => !sku || Boolean(s.profile.passes[PRODUCTS[sku].grant.pass]))
  const act = () => {
    if (!owned) return actions.buy(sku)
    sfx.click()
    toggle(kind)
  }
  return (
    <button type="button" aria-label={`${label} ${on ? 'on' : 'off'}`} aria-pressed={on} onClick={act} className="pp-btn pp-chunky pointer-events-auto relative flex items-center justify-center" style={{ width: `max(${u(196)}, 72px)`, height: `max(${u(76)}, 34px)`, gap: u(4), ...brick(on ? COLORS.green : face), border: line(4), borderRadius: u(10) }}>
      <span className="flex flex-col items-center" style={{ fontSize: `max(${u(25)}, 10px)`, lineHeight: 1.1, gap: u(2) }}>
        <StrokeText stroke="0.22em">{label}</StrokeText>
        {owned ? <StrokeText stroke="0.22em">Clicker</StrokeText> : <Cost amount={PRODUCTS[sku].price} size={27} />}
      </span>
      <Icon name="auto" size={`max(${u(52)}, 22px)`} />
      {owned && (
        <span className="absolute" style={{ left: u(-10), top: u(-14), fontSize: `max(${u(26)}, 11px)`, lineHeight: 1, transform: 'rotate(-10deg)' }}>
          <StrokeText stroke="0.24em" fill={on ? '#eaffd0' : '#ff5a86'}>
            {on ? 'ON' : 'OFF'}
          </StrokeText>
        </span>
      )}
    </button>
  )
}

/** Your Corruption, and the auto clickers. */
function Row() {
  const corruption = useGame((s) => s.profile.corruption)
  const auto = useGame((s) => guideOver(s) || s.profile.tutorialStep > 0)
  const over = useGame(guideOver)
  return (
    <div className="flex w-full items-end justify-between" style={{ gap: u(10), paddingLeft: u(64) }}>
      <span className="flex min-w-0 items-center" style={{ gap: u(8), padding: `${u(6)} ${u(18)} ${u(6)} ${u(8)}`, background: PLATE, borderRadius: u(10), fontSize: `max(${u(32)}, 12px)`, lineHeight: 1.1 }}>
        <Icon name="corruption" size="1.2em" />
        <StrokeText stroke="0.2em">{formatNumber(corruption)} Corruption</StrokeText>
      </span>
      <span className="flex" style={{ gap: u(10) }}>
        {auto && <Auto kind={1} label="Free Auto" face={COLORS.cyan} />}
        {over && <Auto kind={2} label="OP Auto" face={COLORS.orange} sku="op_auto" />}
      </span>
    </div>
  )
}

function Level() {
  const corruption = useGame((s) => s.profile.corruption)
  const full = useGame((s) => canRebirth(s.profile))
  const scythe = useGame((s) => s.profile.scythe)
  const openPanel = useGame((s) => s.openPanel)
  const { level, xp, need } = levelStatus({ corruption })
  return (
    <button
      type="button"
      aria-label={full ? 'Rebirth to level up!' : `Level ${level}`}
      disabled={!full}
      onClick={() => openPanel('rebirth')}
      className={`relative block w-full p-0 ${full ? 'pp-btn pointer-events-auto' : ''}`}
      style={{ height: u(64), background: BAR, border: line(5), borderRadius: u(10), color: 'inherit', font: 'inherit' }}
    >
      <span className="absolute inset-0 block origin-left" style={{ transform: `scaleX(${full ? 1 : Math.min(1, xp / need)})`, transition: 'transform 0.2s ease-out', background: full ? COLORS.yellow : COLORS.gold, borderRadius: u(5) }} />
      <span className={`absolute inset-0 flex items-center ${full ? 'justify-center' : 'justify-between'}`} style={{ padding: `0 ${u(18)} 0 ${u(72)}`, fontSize: u(38), lineHeight: 1 }}>
        <StrokeText stroke={u(8)}>{full ? 'Rebirth to level up!' : `Level ${level}`}</StrokeText>
        {!full && (
          <StrokeText stroke={u(8)}>
            {formatFull(xp)} / {formatFull(need)}
          </StrokeText>
        )}
      </span>
      <span className="absolute flex items-center justify-center rounded-full" style={{ left: u(-26), top: '50%', marginTop: u(-42), width: u(84), height: u(84), background: COLORS.blue, border: line(5) }}>
        <Icon name={`scythe:${scythe}`} size="86%" />
      </span>
    </button>
  )
}

/** Your health, while there's anything missing. */
function Health() {
  const { hp, max } = useGame((s) => s.health)
  if (hp >= max) return null
  return (
    <Bar share={hp / max} fill={hp > max * 0.35 ? '#46d63a' : '#ee3344'} style={{ width: u(460), height: u(46) }} size={29}>
      {hp} / {max}
    </Bar>
  )
}

/** The bottom of the screen: boosts, health, Corruption and level. */
export function LevelBar() {
  const touch = useTouch()
  return (
    <div className="hud-bottom pointer-events-none absolute flex justify-center">
      <div className="relative flex flex-col items-center" style={{ width: u(900), maxWidth: '88vw', gap: u(10) }}>
        <LevelUp />
        <Boosts />
        <Health />
        <Row />
        <Level />
        {!touch && <SpecialButton className="hud-special absolute" />}
      </div>
    </div>
  )
}

export default LevelBar
