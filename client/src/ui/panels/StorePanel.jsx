import { useState } from 'react'

import { AD_REWARDS, PRODUCTS } from '@shared/balance'
import { formatClock } from '@shared/format'

import { isRewardedAvailable, watchRewardedAd } from '../../bloxity/services'
import { useGame } from '../../store/game'
import { BuyButton, ChunkyButton, Price, Wins } from '../hud/parts'
import { COLORS, GRADIENTS, line, PLATE, u } from '../hud/style'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import Panel from './Panel'

function Card({ sku, owned }) {
  const { name, blurb, icon } = PRODUCTS[sku]
  return (
    <div className="flex items-center" style={{ padding: u(14), gap: u(16), background: PLATE, border: line(5), borderRadius: u(8) }}>
      <Icon name={icon} size={u(104)} />
      <div className="flex min-w-0 flex-1 flex-col" style={{ gap: u(6) }}>
        <span style={{ fontSize: u(36), lineHeight: 1 }}>
          <StrokeText stroke={u(7)}>{name}</StrokeText>
        </span>
        <span style={{ fontSize: `max(${u(23)}, 10px)`, lineHeight: 1.2, color: '#e6dcff' }}>{blurb}</span>
      </div>
      {owned ? (
        <span className="flex items-center" style={{ gap: u(6), fontSize: u(32) }}>
          <Icon name="check" size={u(40)} />
          <StrokeText stroke={u(7)} fill="#a8ff5c">
            OWNED
          </StrokeText>
        </span>
      ) : (
        <BuyButton sku={sku} title={`Buy ${name}`} face={COLORS.green} radius={12} style={{ minWidth: u(150), height: `max(${u(76)}, 32px)`, padding: `0 ${u(18)}` }}>
          <Price sku={sku} size={36} />
        </BuyButton>
      )}
    </div>
  )
}

function Heading({ children }) {
  return (
    <h2 className="m-0" style={{ fontSize: u(42), marginBottom: u(10), fontWeight: 'inherit' }}>
      <StrokeText stroke={u(9)} gradient={GRADIENTS.gold}>
        {children}
      </StrokeText>
    </h2>
  )
}

/** Watch an ad for a few minutes of boost; only where Bloxity has ads to show. */
function AdCard({ placement }) {
  const { label, icon, cooldownMs } = AD_REWARDS[placement]
  const [busy, setBusy] = useState(false)
  const lastAt = useGame((s) => s.session.adAt?.[placement] || 0)
  const now = useNow(1000)
  const wait = lastAt + cooldownMs - now
  const watch = async () => {
    setBusy(true)
    await watchRewardedAd(placement)
    setBusy(false)
  }
  return (
    <ChunkyButton onClick={watch} disabled={busy || wait > 0} title={label} face={COLORS.pink} style={{ padding: u(14), gap: u(14) }}>
      <Icon name={icon} size={u(70)} />
      <span style={{ fontSize: u(32) }}>
        <StrokeText stroke={u(7)}>{wait > 0 ? formatClock(wait) : `FREE ${label}`}</StrokeText>
      </span>
    </ChunkyButton>
  )
}

/** Everything there is to buy, and the Wins you have to spend. */
export function StorePanel() {
  const passes = useGame((s) => s.profile.passes)
  const wins = useGame((s) => s.profile.wins)
  return (
    <Panel title="Store" icon="shop" width={1100} face={COLORS.gold} aside={<Wins amount={wins} size={42} fill="#ffffff" />}>
      {isRewardedAvailable() && (
        <section style={{ marginBottom: u(20) }}>
          <Heading>Free Boosts</Heading>
          <div className="shop-grid grid" style={{ gap: u(14) }}>
            {Object.keys(AD_REWARDS).map((placement) => (
              <AdCard key={placement} placement={placement} />
            ))}
          </div>
        </section>
      )}
      <Heading>Upgrades</Heading>
      <div className="shop-grid grid" style={{ gap: u(14) }}>
        {Object.keys(PRODUCTS).map((sku) => (
          <Card key={sku} sku={sku} owned={Boolean(passes[PRODUCTS[sku].grant.pass])} />
        ))}
      </div>
    </Panel>
  )
}

export default StorePanel
