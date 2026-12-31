import { AURAS, RARITIES } from '@shared/balance'
import { formatMultiplier } from '@shared/format'
import { auraPrice } from '@shared/logic'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { ChunkyButton, Cost } from '../hud/parts'
import { COLORS, line, PLATE, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import Panel from './Panel'

function Aura({ aura }) {
  const owned = useGame((s) => s.profile.auras.includes(aura.id))
  const on = useGame((s) => s.profile.aura === aura.id)
  return (
    <div className="flex flex-col items-center text-center" style={{ padding: u(12), gap: u(6), background: on ? 'rgba(230, 69, 79, 0.5)' : PLATE, border: line(5), borderRadius: u(8) }}>
      <Icon name={`aura:${aura.id}`} size={u(116)} style={owned ? undefined : { opacity: 0.35 }} />
      <span style={{ fontSize: u(29), lineHeight: 1 }}>
        <StrokeText stroke={u(6)} fill={RARITIES[aura.rarity].color}>
          {aura.name}
        </StrokeText>
      </span>
      <span style={{ fontSize: u(27), lineHeight: 1 }}>
        <StrokeText stroke={u(6)}>{formatMultiplier(aura.mult)} Corruption</StrokeText>
      </span>
      {owned ? (
        <ChunkyButton onClick={() => actions.aura(on ? '' : aura.id)} title={`${on ? 'Take off' : 'Wear'} ${aura.name}`} face={on ? COLORS.orange : COLORS.green} className="w-full" style={{ height: `max(${u(66)}, 32px)` }}>
          <span style={{ fontSize: u(30) }}>
            <StrokeText stroke={u(7)}>{on ? 'TAKE OFF' : 'WEAR'}</StrokeText>
          </span>
        </ChunkyButton>
      ) : (
        <span className="flex items-center justify-center" style={{ height: `max(${u(66)}, 32px)`, fontSize: u(29) }}>
          <StrokeText stroke={u(6)} fill="#cfc4ea">
            {aura.chance}%
          </StrokeText>
        </span>
      )}
    </div>
  )
}

/** Roll for an aura; the better one stays on. */
export function AurasPanel() {
  const price = useGame((s) => auraPrice(s.profile))
  const enough = useGame((s) => s.profile.wins >= price)
  return (
    <Panel title="Auras" icon="auras" width={1100} face={COLORS.red}>
      <div className="flex items-center justify-between" style={{ marginBottom: u(16), gap: u(16) }}>
        <span style={{ fontSize: u(34), lineHeight: 1.15 }}>
          <StrokeText stroke={u(8)} fill="#ffd23a" style={{ whiteSpace: 'normal' }}>
            Glow, and get more from every swing!
          </StrokeText>
        </span>
        <ChunkyButton onClick={actions.rollAura} title="Roll an aura" face={enough ? COLORS.green : COLORS.grey} style={{ height: `max(${u(92)}, 40px)`, padding: `0 ${u(30)}`, gap: u(18), flex: 'none' }}>
          <span style={{ fontSize: u(46) }}>
            <StrokeText stroke={u(9)}>ROLL</StrokeText>
          </span>
          <Cost amount={price} size={38} />
        </ChunkyButton>
      </div>
      <div className="card-grid grid" style={{ gap: u(14) }}>
        {AURAS.map((aura) => (
          <Aura key={aura.id} aura={aura} />
        ))}
      </div>
    </Panel>
  )
}

export default AurasPanel
