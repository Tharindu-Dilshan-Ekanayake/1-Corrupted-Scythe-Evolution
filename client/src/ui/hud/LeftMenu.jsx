import { rebirthMultiplier } from '@shared/balance'
import { formatMultiplier, formatNumber } from '@shared/format'
import { canRebirth, rebirthShare } from '@shared/logic'
import { questsReady } from '@shared/quests'

import { guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { useTouch } from '../useTouch'
import { canBuyScythe } from './card'
import { AlertBadge, ChunkyButton } from './parts'
import { COLORS, u } from './style'

function Stat({ icon, size, children }) {
  return (
    <span className="flex items-center" style={{ gap: u(12), fontSize: u(size), lineHeight: 1 }}>
      <Icon name={icon} size={u(size * 1.25)} />
      {/* Remounted on every change, so each new total pops. */}
      <span key={children} className="pp-bump">
        <StrokeText stroke={u(size * 0.2)}>{children}</StrokeText>
      </span>
    </span>
  )
}

/** Rebirths and Wins. */
export function Stats({ className = '', small = false }) {
  const rebirths = useGame((s) => s.profile.rebirths)
  const wins = useGame((s) => s.profile.wins)
  return (
    <div className={`flex ${small ? '' : 'flex-col'} ${className}`} style={{ gap: small ? u(26) : u(14) }}>
      <Stat icon="rebirth" size={small ? 46 : 54}>
        {formatNumber(rebirths)}
      </Stat>
      <Stat icon="trophy" size={small ? 46 : 60}>
        {formatNumber(wins)}
      </Stat>
    </div>
  )
}

function Tile({ icon, label, face, onClick, alert = false, children }) {
  return (
    <ChunkyButton onClick={onClick} title={label} face={face} className="flex-col" style={{ width: u(118), height: u(118) }}>
      <Icon name={icon} size={u(88)} style={{ marginTop: u(-16) }} />
      <span className="absolute inset-x-0 text-center" style={{ bottom: u(4), fontSize: u(27), lineHeight: 1 }}>
        <StrokeText stroke={u(6)}>{label}</StrokeText>
      </span>
      {children}
      {alert && <AlertBadge style={{ top: u(-12), right: u(-12) }} />}
    </ChunkyButton>
  )
}

/** Rebirth, with how far you are towards the next one. */
function RebirthTile() {
  const openPanel = useGame((s) => s.openPanel)
  const ready = useGame((s) => canRebirth(s.profile))
  const share = useGame((s) => Math.floor(rebirthShare(s.profile) * 100))
  const next = useGame((s) => rebirthMultiplier(s.profile.rebirths + 1))
  return (
    <Tile icon="rebirth" label="Rebirth" face={COLORS.magenta} alert={ready} onClick={() => openPanel('rebirth')}>
      <span className="absolute" style={{ right: ready ? u(20) : u(-16), top: u(-8), fontSize: u(28), lineHeight: 1 }}>
        <StrokeText stroke={u(6)} fill="#8dff5c">
          {ready ? formatMultiplier(next) : `${share}%`}
        </StrokeText>
      </span>
    </Tile>
  )
}

/** Something in your bag you could wear, and room for it. */
const spareItem = ({ items, gear }) => gear.length < 4 && Object.keys(items).some((id) => !gear.includes(id))
/** The left side: the menu; and what you have, where a joystick takes up the corner for it. */
export function LeftMenu() {
  const openPanel = useGame((s) => s.openPanel)
  const guided = useGame((s) => !guideOver(s))
  const quests = useGame((s) => questsReady(s.profile.quests))
  const items = useGame((s) => spareItem(s.profile))
  const scythe = useGame((s) => canBuyScythe(s.profile))
  const touch = useTouch()
  return (
    <>
      <div className="hud-left pointer-events-none absolute flex flex-col" style={{ gap: u(10) }}>
        {touch && <Stats small />}
        <ChunkyButton onClick={() => openPanel('store')} title="Store" face={COLORS.yellow} style={{ width: u(244), height: u(86), justifyContent: 'flex-end', paddingRight: u(20) }}>
          <Icon name="shop" size={u(104)} style={{ position: 'absolute', left: u(-8), top: u(-18) }} />
          <span style={{ fontSize: u(46), lineHeight: 1 }}>
            <StrokeText stroke={u(9)}>Store</StrokeText>
          </span>
        </ChunkyButton>
        <div className="grid grid-cols-2" style={{ gap: u(8), width: u(244) }}>
          <Tile icon="scythes" label="Scythes" face={COLORS.purple} alert={scythe && !guided} onClick={() => openPanel('scythes')} />
          <Tile icon="quest" label="Quests" face={COLORS.tan} alert={quests} onClick={() => openPanel('quests')} />
          <Tile icon="items" label="Items" face={COLORS.blue} alert={items} onClick={() => openPanel('items')} />
          <RebirthTile />
          <Tile icon="auras" label="Auras" face={COLORS.red} onClick={() => openPanel('auras')} />
          <Tile icon="pets" label="Pets" face={COLORS.orange} onClick={() => openPanel('pets')} />
        </div>
      </div>
      {!touch && <Stats className="hud-stats pointer-events-none absolute" />}
    </>
  )
}

export default LeftMenu
