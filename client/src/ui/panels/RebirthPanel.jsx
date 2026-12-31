import { corruptionAt, nextPrize, REBIRTH_PRIZE, rebirthLevel, rebirthMultiplier, rebirthWins, ZONES } from '@shared/balance'
import { formatMultiplier, formatNumber } from '@shared/format'
import { BOOST_NAMES, canRebirth, levelStatus, rebirthShare, winsOf } from '@shared/logic'

import { sfx } from '../../audio/sfx'
import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { Bar, ChunkyButton } from '../hud/parts'
import { brick, COLORS, line, PLATE, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import Panel from './Panel'

/** One side of a before-and-after line: a coloured brick with its icon before the words. */
function Brick({ icon, face, children }) {
  return (
    <span className="pp-studs relative flex flex-1 items-center justify-center" style={{ height: `max(${u(96)}, 30px)`, gap: u(6), ...brick(face), border: line(5), borderRadius: u(8) }}>
      <Icon name={icon} size={u(52)} />
      <span style={{ fontSize: u(35) }}>
        <StrokeText stroke={u(8)}>{children}</StrokeText>
      </span>
    </span>
  )
}

function Line({ icon, face, before, after }) {
  return (
    <div className="flex min-w-0 flex-1 items-center" style={{ gap: u(8) }}>
      <Brick icon={icon} face={face}>
        {before}
      </Brick>
      <Icon name="arrowDown" size={u(40)} style={{ transform: 'rotate(-90deg)', flex: 'none' }} />
      <Brick icon={icon} face={face}>
        {after}
      </Brick>
    </div>
  )
}

/** How far to the next present: one mark for each rebirth on the way. */
function Prize({ rebirths }) {
  const goal = nextPrize(rebirths)
  const wins = useGame((s) => winsOf(s.profile, REBIRTH_PRIZE.grant))
  const { every, grant } = REBIRTH_PRIZE
  return (
    <div className="flex items-center" style={{ gap: u(16), padding: `${u(10)} ${u(18)}`, background: PLATE, border: line(4), borderRadius: u(8) }}>
      <Icon name="gift" size={`max(${u(76)}, 28px)`} style={{ flex: 'none' }} />
      <span className="flex min-w-0 flex-1 flex-col" style={{ gap: u(8) }}>
        <span style={{ fontSize: `max(${u(32)}, 11px)`, lineHeight: 1.1 }}>
          <StrokeText stroke="0.2em" fill="#ffd23a" style={{ whiteSpace: 'normal' }}>
            Rebirth {goal}: +{formatNumber(wins)} Wins, {BOOST_NAMES[grant.boost]}!
          </StrokeText>
        </span>
        <span className="flex" style={{ gap: u(8) }}>
          {Array.from({ length: every }, (_, i) => (
            <span key={i} className="flex-1" style={{ height: `max(${u(18)}, 7px)`, background: i < rebirths % every ? '#8dff5c' : '#1b1430', border: line(3), borderRadius: u(5) }} />
          ))}
        </span>
      </span>
    </div>
  )
}

/** Trade your level and Corruption for more from every swing and every pad, forever. The rest stays. */
export function RebirthPanel() {
  const rebirths = useGame((s) => s.profile.rebirths)
  const corruption = useGame((s) => s.profile.corruption)
  const ready = useGame((s) => canRebirth(s.profile))
  const share = useGame((s) => rebirthShare(s.profile))
  const { level } = levelStatus({ corruption })
  const need = rebirthLevel(rebirths)
  // The next zone rebirths open, and how many it still takes.
  const zone = ZONES.find((z) => z.rebirths > rebirths)
  const more = zone && zone.rebirths - rebirths
  return (
    <Panel title={`Rebirth ${rebirths + 1}`} icon="rebirth" width={950} face={COLORS.magenta}>
      <div className="flex flex-col" style={{ gap: u(14) }}>
        <div className="flex" style={{ gap: u(26) }}>
          <Line icon="corruption" face={COLORS.purple} before={formatMultiplier(rebirthMultiplier(rebirths))} after={formatMultiplier(rebirthMultiplier(rebirths + 1))} />
          <Line icon="trophy" face={COLORS.tan} before={formatMultiplier(rebirthWins(rebirths))} after={formatMultiplier(rebirthWins(rebirths + 1))} />
        </div>
        <Prize rebirths={rebirths} />
        {zone && (
          <span className="text-center" style={{ fontSize: `max(${u(34)}, 12px)`, lineHeight: 1.1 }}>
            <StrokeText stroke="0.2em" fill={zone.color}>
              {more === 1 ? 'Opens' : `${more} more open`} the {zone.name}: x{zone.mult}!
            </StrokeText>
          </span>
        )}
        <Bar share={share} fill={COLORS.green} style={{ height: `max(${u(66)}, 26px)` }} size={34}>
          Level {level}/{need} • {formatNumber(Math.min(corruption, corruptionAt(need)))}/{formatNumber(corruptionAt(need))}
        </Bar>
        <ChunkyButton onClick={ready ? actions.rebirth : sfx.error} title="Rebirth" face={ready ? COLORS.green : COLORS.grey} className="self-center" style={{ width: u(420), height: `max(${u(100)}, 40px)` }}>
          <span style={{ fontSize: u(50) }}>
            <StrokeText stroke={u(9)}>Rebirth</StrokeText>
          </span>
        </ChunkyButton>
        <span className="text-center" style={{ fontSize: `max(${u(28)}, 11px)`, lineHeight: 1.2, color: '#e6dcff' }}>Only your Corruption starts again. Wins, scythes, pets, items and auras stay.</span>
      </div>
    </Panel>
  )
}

export default RebirthPanel
