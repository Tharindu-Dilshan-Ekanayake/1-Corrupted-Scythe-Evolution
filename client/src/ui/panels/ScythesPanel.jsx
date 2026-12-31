import { SCYTHES } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { swingGain } from '@shared/logic'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { ChunkyButton, Cost } from '../hud/parts'
import { COLORS, line, PLATE, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import Panel from './Panel'

/** One scythe: in your hand, yours, or waiting on its stand in the lobby. */
function Scythe({ scythe, next }) {
  const owned = useGame((s) => s.profile.scythes.includes(scythe.id))
  const held = useGame((s) => s.profile.scythe === scythe.id)
  const gain = useGame((s) => swingGain({ ...s.profile, scythe: scythe.id }, Date.now()))
  const known = owned || next
  return (
    <div className="flex flex-col items-center text-center" style={{ padding: u(12), gap: u(6), background: held ? 'rgba(148, 80, 230, 0.55)' : PLATE, border: line(5), borderRadius: u(8) }}>
      <Icon name={`scythe:${scythe.id}`} size={u(128)} style={known ? undefined : { filter: 'brightness(0.25)' }} />
      <span style={{ fontSize: u(28), lineHeight: 1 }}>
        <StrokeText stroke={u(6)} fill={known ? scythe.slash : '#a79fc0'}>
          {known ? scythe.name : '???'}
        </StrokeText>
      </span>
      <span className="flex items-center" style={{ gap: u(4), fontSize: u(28), lineHeight: 1 }}>
        <Icon name="corruption" size={u(34)} />
        <StrokeText stroke={u(6)}>+{formatNumber(gain)}</StrokeText>
      </span>
      {owned ? (
        <ChunkyButton onClick={() => actions.use(scythe.id)} disabled={held} title={`Use ${scythe.name}`} face={held ? COLORS.grey : COLORS.blue} className="w-full" style={{ height: `max(${u(66)}, 32px)` }}>
          <span style={{ fontSize: u(30) }}>
            <StrokeText stroke={u(7)}>{held ? 'IN HAND' : 'USE'}</StrokeText>
          </span>
        </ChunkyButton>
      ) : (
        <span className="flex items-center justify-center" style={{ height: `max(${u(66)}, 32px)` }}>
          <Cost amount={scythe.price} size={32} />
        </span>
      )}
    </div>
  )
}

/** Every scythe there is. They're bought by walking onto them, right of where you start. */
export function ScythesPanel() {
  const next = useGame((s) => SCYTHES.findIndex((x) => !s.profile.scythes.includes(x.id)))
  return (
    <Panel title="Scythes" icon="scythes" width={1100}>
      <div className="card-grid grid" style={{ gap: u(14) }}>
        {SCYTHES.map((scythe, i) => (
          <Scythe key={scythe.id} scythe={scythe} next={i === next} />
        ))}
      </div>
      <p className="m-0 text-center" style={{ marginTop: u(16), fontSize: `max(${u(28)}, 11px)`, color: '#e6dcff' }}>
        Walk onto a scythe in the lobby to buy it with Wins.
      </p>
    </Panel>
  )
}

export default ScythesPanel
