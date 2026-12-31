import { GEAR_SLOTS, INDEX_BONUS, ITEM_STARS, ITEMS, RARITIES, STAGES } from '@shared/balance'
import { itemBonus } from '@shared/logic'

import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import { ChunkyButton } from '../hud/parts'
import { COLORS, line, PLATE, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import Panel from './Panel'

const STATS = { corruption: 'Corruption', damage: 'Damage', health: 'Health', wins: 'Wins' }

/** One item: worn, in your bag, or a question mark with where it can be found. */
function Item({ item }) {
  const count = useGame((s) => s.profile.items[item.id] || 0)
  const worn = useGame((s) => s.profile.gear.includes(item.id))
  const full = useGame((s) => s.profile.gear.length >= GEAR_SLOTS)
  const bonus = useGame((s) => itemBonus(s.profile, item.id))
  const stuck = !worn && full
  return (
    <div className="flex flex-col items-center text-center" style={{ padding: u(12), gap: u(6), background: worn ? 'rgba(63, 134, 238, 0.5)' : PLATE, border: line(5), borderRadius: u(8) }}>
      <span className="relative">
        <Icon name={count ? `item:${item.id}` : 'itemUnknown'} size={u(116)} />
        {count > 1 && (
          <span className="absolute" style={{ right: u(-18), top: 0, fontSize: u(32), lineHeight: 1 }}>
            <StrokeText stroke={u(7)} fill="#ffe04a">
              x{count}
            </StrokeText>
          </span>
        )}
      </span>
      <span style={{ fontSize: u(27), lineHeight: 1 }}>
        <StrokeText stroke={u(6)} fill={RARITIES[item.rarity].color}>
          {count ? item.name : RARITIES[item.rarity].name}
        </StrokeText>
      </span>
      <span style={{ fontSize: u(27), lineHeight: 1 }}>
        <StrokeText stroke={u(6)}>{count ? `+${Math.round(bonus * 100)}% ${STATS[item.stat]}` : `From Stage ${item.from + 1}`}</StrokeText>
      </span>
      {count > 0 && (
        <ChunkyButton onClick={() => actions.gear(item.id)} disabled={stuck} title={`${worn ? 'Take off' : 'Equip'} ${item.name}`} face={worn ? COLORS.orange : stuck ? COLORS.grey : COLORS.green} className="w-full" style={{ height: `max(${u(66)}, 32px)` }}>
          <span style={{ fontSize: u(30) }}>
            <StrokeText stroke={u(7)}>{worn ? 'TAKE OFF' : stuck ? 'FULL' : 'EQUIP'}</StrokeText>
          </span>
        </ChunkyButton>
      )}
    </div>
  )
}

/** What foes and chests dropped, the four you wear, and the index of them all. */
export function ItemsPanel() {
  const worn = useGame((s) => s.profile.gear.length)
  const found = useGame((s) => Object.keys(s.profile.items).length)
  return (
    <Panel title="Items" icon="items" width={1100} face={COLORS.blue}>
      <div className="flex items-center justify-between" style={{ marginBottom: u(16), gap: u(16) }}>
        <span className="flex flex-col" style={{ gap: u(8), fontSize: u(34), lineHeight: 1 }}>
          <StrokeText stroke={u(8)} fill="#ffd23a">
            {worn}/{GEAR_SLOTS} equipped
          </StrokeText>
          <StrokeText stroke={u(7)} fill="#8dff5c">
            Index {found}/{ITEMS.length}: +{Math.round(found * INDEX_BONUS * 100)}% Corruption
          </StrokeText>
        </span>
        {found > 0 && (
          <ChunkyButton onClick={() => actions.gear()} title="Equip the best" face={COLORS.green} style={{ height: `max(${u(76)}, 34px)`, padding: `0 ${u(24)}`, flex: 'none' }}>
            <span style={{ fontSize: u(34) }}>
              <StrokeText stroke={u(7)}>EQUIP BEST</StrokeText>
            </span>
          </ChunkyButton>
        )}
      </div>
      <div className="card-grid grid" style={{ gap: u(14) }}>
        {ITEMS.map((item) => (
          <Item key={item.id} item={item} />
        ))}
      </div>
      <p className="m-0 text-center" style={{ marginTop: u(16), fontSize: `max(${u(27)}, 11px)`, color: '#e6dcff' }}>
        Enemies, bosses and chests drop them, all the way to Stage {STAGES.length}. The same one again makes it stronger, up to {ITEM_STARS} times.
      </p>
    </Panel>
  )
}

export default ItemsPanel
