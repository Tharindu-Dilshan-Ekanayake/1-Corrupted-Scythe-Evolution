import { corruptionAt, rebirthLevel, rebirthMultiplier, ZONES } from '@shared/balance'
import { formatMultiplier, formatNumber } from '@shared/format'
import { canRebirth, levelStatus, rebirthShare } from '@shared/logic'

import { sfx } from '../../audio/sfx'
import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { Bar, ChunkyButton } from '../hud/parts'
import { brick, COLORS, line, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import Panel from './Panel'

/** One side of a before-and-after line: a coloured brick with its icon before the words. */
function Brick({ icon, face, children }) {
  return (
    <span className="pp-studs relative flex flex-1 items-center justify-center" style={{ height: u(100), gap: u(8), ...brick(face), border: line(5), borderRadius: u(8) }}>
      <Icon name={icon} size={u(64)} />
      <span style={{ fontSize: u(38) }}>
        <StrokeText stroke={u(8)}>{children}</StrokeText>
      </span>
    </span>
  )
}

function Line({ icon, face, before, after }) {
  return (
    <div className="flex items-center" style={{ gap: u(30) }}>
      <Brick icon={icon} face={face}>
        {before}
      </Brick>
      <Icon name="arrowDown" size={u(56)} style={{ transform: 'rotate(-90deg)' }} />
      <Brick icon={icon} face={face}>
        {after}
      </Brick>
    </div>
  )
}

/** Trade your level and Corruption for more from every swing, forever. The rest stays. */
export function RebirthPanel() {
  const rebirths = useGame((s) => s.profile.rebirths)
  const corruption = useGame((s) => s.profile.corruption)
  const ready = useGame((s) => canRebirth(s.profile))
  const share = useGame((s) => rebirthShare(s.profile))
  const { level } = levelStatus({ corruption })
  const need = rebirthLevel(rebirths)
  const zone = ZONES.find((z) => z.rebirths === rebirths + 1)
  return (
    <Panel title={`Rebirth ${rebirths + 1}`} icon="rebirth" width={950} face={COLORS.magenta}>
      <div className="flex flex-col" style={{ gap: u(14) }}>
        <Line icon="corruption" face={COLORS.purple} before={formatMultiplier(rebirthMultiplier(rebirths))} after={formatMultiplier(rebirthMultiplier(rebirths + 1))} />
        <Line icon="scythes" face={COLORS.tan} before={`Level ${level}`} after="Level 1" />
        {zone && (
          <span className="text-center" style={{ fontSize: u(36), lineHeight: 1.1 }}>
            <StrokeText stroke={u(7)} fill={zone.color}>
              Opens the {zone.name}: x{zone.mult}!
            </StrokeText>
          </span>
        )}
        <span className="text-center" style={{ fontSize: `max(${u(30)}, 11px)`, lineHeight: 1.2, color: '#e6dcff' }}>Your Corruption starts again. Scythes, Wins, pets, items and auras stay.</span>
        <Bar share={share} fill={COLORS.green} style={{ height: `max(${u(66)}, 26px)` }} size={34}>
          Level {level}/{need} • {formatNumber(Math.min(corruption, corruptionAt(need)))}/{formatNumber(corruptionAt(need))}
        </Bar>
        <ChunkyButton onClick={ready ? actions.rebirth : sfx.error} title="Rebirth" face={ready ? COLORS.green : COLORS.grey} className="self-center" style={{ width: u(420), height: `max(${u(100)}, 40px)` }}>
          <span style={{ fontSize: u(50) }}>
            <StrokeText stroke={u(9)}>Rebirth</StrokeText>
          </span>
        </ChunkyButton>
      </div>
    </Panel>
  )
}

export default RebirthPanel
