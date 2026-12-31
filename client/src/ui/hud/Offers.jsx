import { PRODUCTS } from '@shared/balance'

import { guideOver, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import { useTouch } from '../useTouch'
import { cardOf } from './card'
import { BuyButton, Price } from './parts'
import { COLORS, u } from './style'

/** The next three upgrades you don't have yet, in this order. */
const SHOWN = 3
const OFFERS = [
  ['speed', COLORS.cyan],
  ['corruption_x2', COLORS.purple],
  ['wins_x2', COLORS.yellow],
  ['damage_x2', COLORS.red],
  ['luck', COLORS.green],
  ['auto_rebirth', COLORS.magenta],
]

/** An upgrade worth having: its picture standing on a plate, the price hanging off it. */
function Offer({ sku, face }) {
  const { name, icon } = PRODUCTS[sku]
  return (
    <BuyButton sku={sku} title={name} face={face} style={{ width: u(240), height: u(76) }}>
      <Icon name={icon} size={u(92)} style={{ position: 'absolute', left: '50%', top: u(-46), marginLeft: u(-46) }} />
      <span className="relative" style={{ fontSize: u(name.length > 10 ? 26 : 32), lineHeight: 1, marginTop: u(-6) }}>
        <StrokeText stroke={u(7)}>{name.toUpperCase()}</StrokeText>
      </span>
      <span className="absolute inset-x-0 flex justify-center" style={{ bottom: u(-20) }}>
        <Price sku={sku} size={30} />
      </span>
    </BuyButton>
  )
}

/** The right side: what's worth having, less what you have already. */
export function Offers() {
  const shown = useGame(guideOver)
  const passes = useGame((s) => s.profile.passes)
  // Held upright there's no room for these beside the card of an egg or a training zone.
  const card = useGame((s) => cardOf(s) !== null)
  // The buttons are under them then.
  const touch = useTouch()
  if (!shown) return null
  return (
    <div className={`hud-offers ${card ? 'hud-offers-card' : ''} ${touch ? 'hud-offers-touch' : ''} pointer-events-none absolute flex flex-col items-end`} style={{ gap: `${u(56)} ${u(20)}` }}>
      {OFFERS.filter(([sku]) => !passes[PRODUCTS[sku].grant.pass])
        .slice(0, SHOWN)
        .map(([sku, face]) => (
          <Offer key={sku} sku={sku} face={face} />
        ))}
    </div>
  )
}
