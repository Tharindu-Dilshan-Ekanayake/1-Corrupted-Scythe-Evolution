import { useCallback, useEffect, useState } from 'react'

import { auraById, EGGS, itemById, petById, RARITIES } from '@shared/balance'
import { formatMultiplier, formatNumber } from '@shared/format'

import { sfx } from '../../audio/sfx'
import { actions } from '../../net/actions'
import { useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import { ChunkyButton, Cost, Wins } from './parts'
import { Rays } from './Rays'
import { Splat } from './Splat'
import { COLORS, GRADIENTS, u } from './style'

/** Closes on a click anywhere or a key, but not by the one that opened it. */
function useDismiss(close, afterMs = 700) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setArmed(true), afterMs)
    return () => clearTimeout(id)
  }, [afterMs])
  useEffect(() => {
    if (!armed) return undefined
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [armed, close])
  return armed ? close : undefined
}

function Continue() {
  return (
    <span className="pp-breathe" style={{ fontSize: `min(${u(38)}, 4.6vw)` }}>
      <StrokeText stroke="0.18em">Click anywhere to continue</StrokeText>
    </span>
  )
}

const DARK = 'rgba(18, 10, 28, 0.72)'
const COVER = 'pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center'

/** Big words that fit the screen, however narrow. */
const big = (n, vw) => ({ fontSize: `min(max(${u(n)}, 20px), ${vw}vw)`, lineHeight: 1 })

// --- Eggs and auras ------------------------------------------------------------------------------

/** How long the egg shakes before it opens (ms). */
const SHAKE_MS = 1000

/** Something shakes for a second, and there it is: a picture, a name, what it does. */
function Reveal({ closed, icon, splat = false, color, name, rarity, bonus, news, isNew, onClose }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => {
      setOpen(true)
      sfx.reveal()
    }, SHAKE_MS)
    return () => clearTimeout(id)
  }, [])
  const dismiss = useDismiss(onClose, SHAKE_MS + 500)
  return (
    <div className={COVER} style={{ gap: u(14), background: DARK }} onPointerDown={dismiss}>
      <span className="relative flex items-center justify-center" style={{ width: `min(${u(420)}, 44vh)`, height: `min(${u(420)}, 44vh)` }}>
        {open ? (
          <>
            <Rays size={`min(${u(760)}, 80vh)`} color={color} />
            {splat && <Splat size={`min(${u(500)}, 52vh)`} color={color} />}
            <Icon name={icon} size={splat ? '84%' : '100%'} className="pp-pop-in relative" />
          </>
        ) : (
          <Icon name={closed} size="88%" className="pp-egg" />
        )}
      </span>
      {open && (
        <>
          <span className="pp-pop-in" style={big(92, 10)}>
            <StrokeText stroke="0.17em" fill={RARITIES[rarity].color}>
              {name}!
            </StrokeText>
          </span>
          <span style={big(44, 5.4)}>
            <StrokeText stroke="0.2em" fill={RARITIES[rarity].color}>
              {RARITIES[rarity].name.toUpperCase()}
            </StrokeText>
          </span>
          <span style={big(56, 6.4)}>
            <StrokeText stroke="0.2em" fill="#e2b0ff">
              {bonus}
            </StrokeText>
          </span>
          <span style={big(40, 5)}>
            <StrokeText stroke="0.2em" fill={isNew ? '#8dff5c' : '#cfe6ff'}>
              {news}
            </StrokeText>
          </span>
          <Continue />
        </>
      )}
    </div>
  )
}

function Hatched({ egg, pet, isNew, count }) {
  const setHatched = useGame((s) => s.setHatched)
  const close = useCallback(() => setHatched(null), [setHatched])
  const { name, bonus, rarity } = petById(pet)
  const chance = EGGS.find((e) => e.id === egg).pets.find(([id]) => id === pet)[1]
  return <Reveal closed={`egg:${egg}`} icon={`pet:${pet}`} splat color={RARITIES[rarity].color} name={name} rarity={rarity} bonus={`+${Math.round(bonus * 100)}% Corruption`} isNew={isNew} news={isNew ? `NEW! (${chance}% chance)` : `You have ${count}: it gets stronger!`} onClose={close} />
}

function Rolled({ id, isNew }) {
  const setRolled = useGame((s) => s.setRolled)
  const close = useCallback(() => setRolled(null), [setRolled])
  const { name, mult, rarity, chance, color } = auraById(id)
  return <Reveal closed="auras" icon={`aura:${id}`} color={color} name={`${name} Aura`} rarity={rarity} bonus={`${formatMultiplier(mult)} Corruption`} isNew={isNew} news={isNew ? `NEW! (${chance}% chance)` : 'You have this one already'} onClose={close} />
}

// --- Down ----------------------------------------------------------------------------------------

function Choice({ onClick, face, title, line, price }) {
  return (
    <ChunkyButton onClick={onClick} title={title} face={face} className="flex-col" style={{ width: `min(${u(330)}, 42vw)`, height: `max(${u(150)}, 62px)`, gap: u(8) }}>
      <span style={{ fontSize: `max(${u(44)}, 16px)`, lineHeight: 1 }}>
        <StrokeText stroke="0.2em">{title}</StrokeText>
      </span>
      <span style={{ fontSize: `max(${u(27)}, 11px)`, lineHeight: 1 }}>
        <StrokeText stroke="0.2em" fill="#fff3b0">
          {line}
        </StrokeText>
      </span>
      <Cost amount={price} size={34} />
    </ChunkyButton>
  )
}

/** You're down: up again, on past them, or home, before the clock runs out. */
function Down() {
  const { until, revive, skip } = useGame((s) => s.down)
  const now = useNow(200)
  const left = Math.max(0, Math.ceil((until - now) / 1000))
  return (
    <div className={COVER} style={{ gap: `min(${u(34)}, 3vh)`, background: 'rgba(120, 6, 22, 0.5)' }}>
      <span className="pp-pop-in" style={big(130, 14)}>
        <StrokeText stroke="0.15em" fill="#ff9a2e">
          REVIVE?
        </StrokeText>
      </span>
      <span key={left} className="pp-bump" style={{ ...big(120, 14), transformOrigin: 'center' }}>
        <StrokeText stroke="0.15em" fill="#ff3a4a">
          {left}
        </StrokeText>
      </span>
      <div className="flex" style={{ gap: u(26) }}>
        <Choice onClick={actions.revive} face={COLORS.green} title="Revive!" line="Full HP!" price={revive} />
        <Choice onClick={actions.skip} face={COLORS.purple} title="Skip Stage!" line="Stage Cleared!" price={skip} />
      </div>
      <ChunkyButton onClick={actions.giveUp} title="No" face={COLORS.red} style={{ width: `min(${u(300)}, 40vw)`, height: `max(${u(84)}, 38px)`, fontSize: `max(${u(44)}, 17px)` }}>
        <StrokeText stroke="0.2em">No</StrokeText>
      </ChunkyButton>
    </div>
  )
}

// --- Banners --------------------------------------------------------------------------------------

const CONFETTI = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37.7) % 100}%`,
  color: ['#ff4f80', '#ffd21f', '#5be03a', '#4fb4ff', '#d99bff', '#ffffff'][i % 6],
  delay: `${(i % 9) * 0.12}s`,
  time: `${2 + (i % 5) * 0.3}s`,
}))

const BANNERS = {
  clear: () => (
    <span style={big(116, 12)}>
      <StrokeText stroke="0.15em" fill="#7dff8a">
        WAVE CLEAR!
      </StrokeText>
    </span>
  ),
  won: ({ wins, triple }) => (
    <>
      <span className="relative flex">
        <Rays size={`min(${u(460)}, 60vh)`} color="rgba(255, 214, 80, 0.6)" />
        <Icon name="trophy" size={`min(${u(210)}, 26vh)`} className="relative" />
      </span>
      <span style={big(110, 12)}>
        <StrokeText stroke="0.16em" gradient={GRADIENTS.gold}>
          +{formatNumber(wins)} {wins === 1 ? 'WIN' : 'WINS'}!
        </StrokeText>
      </span>
      {triple && (
        <span style={big(60, 7)}>
          <StrokeText stroke="0.2em" fill="#d99bff">
            TRIPLE!
          </StrokeText>
        </span>
      )}
    </>
  ),
  scythe: ({ scythe }) => (
    <>
      <span style={big(96, 10)}>
        <StrokeText stroke="0.16em" fill="#ffe14a">
          NEW SCYTHE!
        </StrokeText>
      </span>
      <span className="relative flex">
        <Rays size={`min(${u(520)}, 64vh)`} color={scythe.slash} />
        <Icon name={`scythe:${scythe.id}`} size={`min(${u(250)}, 30vh)`} className="relative" />
      </span>
      <span style={big(76, 9)}>
        <StrokeText stroke="0.17em" fill={scythe.slash}>
          {scythe.name}
        </StrokeText>
      </span>
      <span style={big(48, 6)}>
        <StrokeText stroke="0.2em" fill="#e2b0ff">
          +{formatNumber(scythe.add)} Corruption per swing
        </StrokeText>
      </span>
    </>
  ),
  rebirth: ({ rebirths, multiplier, zone }) => (
    <>
      <span className="flex items-center" style={{ gap: u(20) }}>
        <Icon name="rebirth" size={`min(${u(130)}, 14vw)`} />
        <span style={big(116, 12)}>
          <StrokeText stroke="0.15em" gradient={GRADIENTS.pink}>
            REBIRTH {rebirths}!
          </StrokeText>
        </span>
      </span>
      <span style={big(92, 10)}>
        <StrokeText stroke="0.16em" fill="#8fe8ff">
          {formatMultiplier(multiplier)}
        </StrokeText>
      </span>
      {zone && (
        <span style={big(52, 6)}>
          <StrokeText stroke="0.2em" fill="#8dff5c">
            {zone} is open!
          </StrokeText>
        </span>
      )}
    </>
  ),
  victory: ({ text, wins, item }) => (
    <>
      <span style={big(130, 14)}>
        <StrokeText stroke="0.15em" gradient={GRADIENTS.gold}>
          VICTORY!
        </StrokeText>
      </span>
      <span style={big(54, 6)}>
        <StrokeText stroke="0.2em">{text}</StrokeText>
      </span>
      {wins > 0 && <Wins amount={wins} size={64} prefix="+" />}
      {item && (
        <span className="flex items-center" style={{ gap: u(12), ...big(46, 6) }}>
          <Icon name={`item:${item}`} size="1.6em" />
          <StrokeText stroke="0.2em" fill={RARITIES[itemById(item).rarity].color}>
            {itemById(item).name}
          </StrokeText>
        </span>
      )}
    </>
  ),
  defeat: ({ text }) => (
    <>
      <span style={big(130, 14)}>
        <StrokeText stroke="0.15em" fill="#ff5a68" style={{ transform: 'rotate(-3deg)' }}>
          DEFEAT
        </StrokeText>
      </span>
      <span style={big(50, 6)}>
        <StrokeText stroke="0.2em">{text}</StrokeText>
      </span>
    </>
  ),
}

/** The big words in the middle, in passing: you play on under them. */
function Banner() {
  const banner = useGame((s) => s.banner)
  const clear = useGame((s) => s.clearBanner)
  if (!banner) return null
  const Words = BANNERS[banner.kind]
  if (!Words) return null
  const party = banner.kind === 'rebirth' || banner.kind === 'victory'
  return (
    <div key={banner.key} className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {party && CONFETTI.map((c, i) => <span key={i} className="pp-confetti absolute" style={{ left: c.left, top: '-6%', width: u(16), height: u(26), background: c.color, animationDelay: c.delay, animationDuration: c.time }} />)}
      <div className="hud-banner pp-result-in absolute inset-x-0 flex flex-col items-center" style={{ gap: u(14) }} onAnimationEnd={(e) => e.target === e.currentTarget && clear()}>
        <Words {...banner} />
      </div>
    </div>
  )
}

/** The big moments. */
export function Moments() {
  const down = useGame((s) => s.down !== null)
  const hatched = useGame((s) => s.hatched)
  const rolled = useGame((s) => s.rolled)
  return (
    <>
      {!down && !hatched && !rolled && <Banner />}
      {down && <Down />}
      {hatched && <Hatched key={hatched.id} {...hatched} />}
      {rolled && <Rolled {...rolled} key={rolled.key} />}
    </>
  )
}

export default Moments
