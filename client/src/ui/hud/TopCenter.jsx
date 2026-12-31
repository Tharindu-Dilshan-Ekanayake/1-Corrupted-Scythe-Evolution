import { BATTLE, BOSSES, EGGS, itemById, petById, RARITIES, STAGES, ZONES } from '@shared/balance'
import { formatClock, formatMultiplier, formatNumber } from '@shared/format'
import { canRebirth, riftPower } from '@shared/logic'

import { sfx } from '../../audio/sfx'
import { actions } from '../../net/actions'
import { remotePlayers } from '../../net/remotePlayers'
import { runtime } from '../../game/runtime'
import { guideStep, useGame } from '../../store/game'
import Icon from '../Icon'
import StrokeText from '../StrokeText'
import useNow from '../useNow'
import { useTouch } from '../useTouch'
import { canBuyScythe, cardOf } from './card'
import { Bar, ChunkyButton, Cost, KeyCap, Wins } from './parts'
import { BAR, brick, COLORS, line, PLATE, u } from './style'
import useKey from './useKey'

const CARD = { background: 'rgba(34, 26, 50, 0.94)', border: line(5), borderRadius: u(12) }

// --- The room's boss ---------------------------------------------------------------------------

/** What to do about each of its moves (shared/boss.js), and for how long after it lands that still helps (ms). */
const CUES = {
  slam: { text: 'Get out of the red circle!', fill: '#ff8a94', after: 0 },
  rain: { text: 'Keep out of the red circles!', fill: '#ff8a94', after: 1200 },
  wave: { text: 'JUMP over the wave!', fill: '#7de8ff', after: 1700 },
  dizzy: { text: "It's DIZZY! Hits count x2!", fill: '#ffe45c', after: 0 },
  dying: { text: 'YOU BEAT IT!', fill: '#a8ff5c', after: 0 },
}

function BossCue() {
  const act = useGame((s) => s.bossAct)
  const now = useNow(200)
  const cue = act && CUES[act.act]
  if (!cue || now > act.at + cue.after) return null
  return (
    <span key={act.id} className="pp-pop-in" style={{ fontSize: `max(${u(54)}, 19px)`, lineHeight: 1.1, marginTop: u(6) }}>
      <StrokeText stroke="0.2em" fill={cue.fill}>
        {cue.text}
      </StrokeText>
    </span>
  )
}

/** When the next boss comes; or that it's here, how much of it is left, and a way in. */
function RoomBoss() {
  const boss = useGame((s) => s.boss)
  const inside = useGame((s) => s.zone.away === 'arena')
  const now = useNow(1000)
  if (!boss) return null
  const name = BOSSES.find((b) => b.id === boss.kind)?.name ?? 'Boss'
  const left = formatClock(Math.max(0, boss.at - now))
  if (inside && boss.up) {
    return (
      <div className="flex flex-col items-center" style={{ gap: u(4) }}>
        <span style={{ fontSize: `max(${u(40)}, 15px)`, lineHeight: 1 }}>
          <StrokeText stroke="0.2em" fill="#ffd23a">
            {name}
          </StrokeText>
        </span>
        <BossBar share={boss.hp / boss.max} label={`${Math.ceil((boss.hp / boss.max) * 100)}%   ${left}`} />
        <BossCue />
      </div>
    )
  }
  if (!boss.up) {
    return (
      <div className="flex items-center justify-center" style={{ height: `max(${u(62)}, 26px)`, padding: `0 ${u(26)}`, background: BAR, border: line(4), borderRadius: u(10), fontSize: `max(${u(31)}, 12px)` }}>
        <span className="whitespace-pre">
          Next <span style={{ color: '#c77dff' }}>BOSS</span> fight in: {left}
        </span>
      </div>
    )
  }
  const join = () => {
    sfx.click()
    actions.boss()
  }
  return (
    <div className="flex items-center" style={{ gap: u(8) }}>
      <div className="relative flex items-center justify-between overflow-hidden" style={{ height: `max(${u(62)}, 28px)`, minWidth: `max(${u(370)}, 150px)`, padding: `0 ${u(18)}`, gap: u(12), background: BAR, border: line(4), borderRadius: u(10), fontSize: `max(${u(30)}, 12px)` }}>
        <span className="absolute inset-0 origin-left" style={{ background: '#a3223f', transform: `scaleX(${boss.hp / boss.max})` }} />
        <Icon name="boss" size="1.4em" className="relative" />
        <span className="relative">{name} is here!</span>
        <span className="relative">{Math.ceil((boss.hp / boss.max) * 100)}%</span>
      </div>
      <ChunkyButton onClick={join} title="Join" face={COLORS.green} style={{ height: `max(${u(62)}, 30px)`, width: `max(${u(160)}, 64px)`, fontSize: `max(${u(38)}, 15px)` }}>
        <StrokeText stroke="0.2em">Join</StrokeText>
      </ChunkyButton>
    </div>
  )
}

/** A long red bar in ten pieces. */
function BossBar({ share, label }) {
  return (
    <div className="relative" style={{ width: u(780), maxWidth: '86vw' }}>
      <Bar share={share} fill="#dc4263" style={{ height: `max(${u(54)}, 22px)` }} size={34}>
        {''}
      </Bar>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
        <span key={i} className="absolute" style={{ left: `${i * 10}%`, top: u(4), bottom: u(4), width: u(4), background: 'rgba(23, 18, 31, 0.6)' }} />
      ))}
      <span className="absolute inset-0 flex items-center justify-center whitespace-pre" style={{ fontSize: `max(${u(33)}, 13px)`, lineHeight: 1 }}>
        <StrokeText stroke="0.22em">{label}</StrokeText>
      </span>
    </div>
  )
}

function StageBoss({ boss }) {
  return (
    <div className="flex flex-col items-center" style={{ gap: u(4) }}>
      <span style={{ fontSize: `max(${u(40)}, 15px)`, lineHeight: 1 }}>
        <StrokeText stroke="0.2em" fill="#ffd23a">
          {boss.name}
        </StrokeText>
      </span>
      <BossBar share={boss.hp / boss.max} label={`${formatNumber(Math.ceil(boss.hp))} / ${formatNumber(boss.max)}`} />
    </div>
  )
}

// --- With friends -----------------------------------------------------------------------------------

const PLAQUE = { background: BAR, border: line(4), borderRadius: u(10) }

/** How deep you are in the Rift, and how many are left; the big one has its own bar. */
function RiftBar() {
  const rift = useGame((s) => s.rift)
  const left = useGame((s) => s.fight.left)
  const boss = useGame((s) => s.fight.boss)
  const now = useNow(250)
  if (!rift) return null
  const wait = Math.max(0, Math.ceil((rift.at - now) / 1000))
  return (
    <>
      <div className="flex items-center justify-center whitespace-pre" style={{ ...PLAQUE, height: `max(${u(66)}, 28px)`, padding: `0 ${u(26)}`, gap: u(18), fontSize: `max(${u(36)}, 13px)` }}>
        <Icon name="rift" size="1.5em" />
        <StrokeText stroke="0.2em" fill="#7dffd0">
          DEPTH {rift.depth}
        </StrokeText>
        <span style={{ color: '#ffe45c' }}>{rift.at || left < 0 ? `They come in ${wait}` : `${left} left`}</span>
      </div>
      {boss && <StageBoss boss={boss} />}
    </>
  )
}

const nameFor = (id, you) => (id === you ? 'You' : (remotePlayers.get(id)?.name ?? 'Player'))

/** The battle: the clock, and who has knocked out how many. */
function BattleBoard() {
  const battle = useGame((s) => s.battle)
  const now = useNow(250)
  if (!battle) return null
  const { phase, at, you, list } = battle
  const left = Math.max(0, at - now)
  const words = {
    wait: 'Waiting for a friend to fight...',
    ready: `Get ready! ${Math.ceil(left / 1000)}`,
    fight: `First to ${BATTLE.goal}   ${formatClock(left)}`,
    over: `Again in ${Math.ceil(left / 1000)}`,
  }
  const best = [...list].sort((a, b) => b.score - a.score || (b.id === you) - (a.id === you))
  // The three furthest ahead, and always you.
  const top = best.slice(0, best.slice(0, 4).some((p) => p.id === you) ? 4 : 3)
  const shown = top.some((p) => p.id === you) ? top : [...top, ...best.filter((p) => p.id === you)]
  return (
    <>
      <div className="flex items-center justify-center whitespace-pre" style={{ ...PLAQUE, height: `max(${u(66)}, 28px)`, padding: `0 ${u(26)}`, gap: u(16), fontSize: `max(${u(34)}, 13px)` }}>
        <Icon name="battle" size="1.5em" />
        <StrokeText stroke="0.2em" fill="#ffe14a">
          {words[phase]}
        </StrokeText>
      </div>
      {phase !== 'wait' && (
        <div className="flex flex-wrap justify-center" style={{ gap: u(10), maxWidth: '92vw' }}>
          {shown.map(({ id, score, down }) => (
            <span key={id} className="flex items-center" style={{ ...PLAQUE, background: id === you ? '#2f6fd8' : '#a3223f', padding: `${u(6)} ${u(16)}`, gap: u(12), fontSize: `max(${u(30)}, 12px)`, lineHeight: 1.1, opacity: down ? 0.55 : 1 }}>
              <span className="overflow-hidden text-ellipsis whitespace-nowrap" style={{ maxWidth: `max(${u(190)}, 78px)` }}>
                {nameFor(id, you)}
              </span>
              <StrokeText stroke="0.2em" fill="#ffe14a">
                {score}
              </StrokeText>
            </span>
          ))}
        </div>
      )}
    </>
  )
}

/** Friends are at it without you: the way there, from anywhere in the lobby. */
function FriendsCall() {
  const { rift, depth, battle } = useGame((s) => s.friends)
  const home = useGame((s) => s.zone.stage < 0 && !s.zone.away)
  const guided = useGame((s) => guideStep(s) !== null)
  if (!home || guided || !(rift || battle)) return null
  const [icon, text, go] = rift ? ['rift', `${rift} in the Rift, depth ${depth}`, actions.rift] : ['battle', `${battle} in the battle`, actions.battle]
  return (
    <div className="flex items-center" style={{ gap: u(8) }}>
      <div className="flex items-center" style={{ ...PLAQUE, height: `max(${u(58)}, 27px)`, padding: `0 ${u(18)}`, gap: u(12), fontSize: `max(${u(28)}, 12px)` }}>
        <Icon name={icon} size="1.5em" />
        {text}
      </div>
      <ChunkyButton
        onClick={() => {
          sfx.click()
          go()
        }}
        title="Join"
        face={COLORS.green}
        style={{ height: `max(${u(58)}, 29px)`, width: `max(${u(140)}, 60px)`, fontSize: `max(${u(34)}, 14px)` }}
      >
        <StrokeText stroke="0.2em">Join</StrokeText>
      </ChunkyButton>
    </div>
  )
}

/** One of the two things to do with friends, and the key for it. */
function Together({ code, icon, face, title, text, live, onClick }) {
  const touch = useTouch()
  const go = () => {
    sfx.click()
    onClick()
  }
  useKey(code, go)
  return (
    <ChunkyButton onClick={go} title={title} face={face} className="flex-1 flex-col" style={{ padding: `${u(14)} ${u(6)}`, gap: u(8) }}>
      {!touch && <KeyCap style={{ position: 'absolute', left: u(8), top: u(8) }}>{code.slice(-1)}</KeyCap>}
      <Icon name={icon} size={`max(${u(120)}, 44px)`} />
      <span style={{ fontSize: `max(${u(40)}, 15px)`, lineHeight: 1 }}>
        <StrokeText stroke="0.2em">{title}</StrokeText>
      </span>
      <span style={{ fontSize: `max(${u(25)}, 11px)`, lineHeight: 1.1 }}>{text}</span>
      <span style={{ fontSize: `max(${u(25)}, 11px)`, lineHeight: 1.1 }}>
        <StrokeText stroke="0.2em" fill="#fff3a0">
          {live}
        </StrokeText>
      </span>
    </ChunkyButton>
  )
}

/** At the friends' portal: with them, or against them. */
function FriendsCard() {
  const { rift, battle } = useGame((s) => s.friends)
  const power = useGame((s) => riftPower(s.profile))
  const depth = useGame((s) => s.profile.stats.depth)
  return (
    <div className="hud-card pp-drop flex flex-col" style={{ width: `max(${u(560)}, 214px)`, ...CARD }}>
      <CardTitle icon="friends" face={COLORS.green}>
        FRIENDS
      </CardTitle>
      <span className="flex" style={{ padding: u(12), gap: u(12) }}>
        <Together code="KeyE" icon="rift" face={COLORS.purple} title="TOGETHER" text="Fight as a team" live={rift ? `${rift} in there now` : depth ? `Best: depth ${depth}` : 'How deep?'} onClick={actions.rift} />
        <Together code="KeyR" icon="battle" face={COLORS.red} title="BATTLE" text="Free for all" live={battle ? `${battle} in there now` : 'First to 5 wins'} onClick={actions.battle} />
      </span>
      {depth > 0 && (
        <span className="text-center" style={{ paddingBottom: u(12), fontSize: `max(${u(27)}, 11px)`, lineHeight: 1 }}>
          <StrokeText stroke="0.2em" fill="#7dffd0">
            Rift: {formatMultiplier(power)} Corruption
          </StrokeText>
        </span>
      )}
    </div>
  )
}

/** Somebody needs you. */
function Fallen() {
  const rift = useGame((s) => s.rift)
  useNow(500)
  if (!rift || !runtime.fallen.length) return null
  return (
    <span className="pp-breathe" style={{ fontSize: `max(${u(40)}, 15px)`, lineHeight: 1 }}>
      <StrokeText stroke="0.2em" fill="#8dff5c">
        Stand by your friend to help them up!
      </StrokeText>
    </span>
  )
}

// --- What to do next ---------------------------------------------------------------------------------

/** The guide's step; and once that's over, what you could do from the lobby. */
function hintOf(s, touch) {
  const step = guideStep(s)
  if (step) {
    // (With friends the rest of it waits.)
    if (s.zone.away && step.id !== 'swing') return null
    if (step.id === 'stage' && s.zone.stage >= 0) return 'Defeat them all!'
    if (step.id === 'rebirth' && canRebirth(s.profile)) return 'Press Rebirth!'
    return (touch && step.touch) || step.text
  }
  if (!s.profileLoaded || s.zone.stage >= 0 || s.zone.away) return null
  if (canBuyScythe(s.profile)) return 'You can buy a new scythe!'
  const { best } = s.profile.stats
  if (best < STAGES.length && s.profile.corruption >= STAGES[best].rec) return `You're ready for Stage ${best + 1}!`
  return null
}

function Hint() {
  const touch = useTouch()
  const text = useGame((s) => hintOf(s, touch))
  if (!text) return null
  return (
    <div key={text} className="pp-drop flex items-center justify-center text-center" style={{ minWidth: u(1000), maxWidth: '100vw', padding: `${u(12)} ${u(40)}`, background: 'rgba(30, 24, 36, 0.62)', fontSize: `max(${u(46)}, 16px)`, lineHeight: 1.1 }}>
      <StrokeText stroke="0.14em" fill="#ffe14a">
        {text}
      </StrokeText>
    </div>
  )
}

// --- Cards --------------------------------------------------------------------------------------------

function CardTitle({ icon, face, children }) {
  return (
    <span className="pp-studs flex w-full items-center justify-center" style={{ borderRadius: `${u(7)} ${u(7)} 0 0`, height: u(82), gap: u(14), ...brick(face) }}>
      <Icon name={icon} size={u(74)} />
      <span style={{ fontSize: u(42) }}>
        <StrokeText stroke={u(9)}>{children}</StrokeText>
      </span>
    </span>
  )
}

/** The card's one button, E on a keyboard. */
function CardButton({ onClick, face, label, price }) {
  const touch = useTouch()
  useKey('KeyE', onClick)
  return (
    <ChunkyButton onClick={onClick} title={label} face={face} className="w-full" style={{ height: `max(${u(78)}, 36px)`, gap: u(16) }}>
      {!touch && <KeyCap>E</KeyCap>}
      <span style={{ fontSize: u(40) }}>
        <StrokeText stroke={u(8)}>{label}</StrokeText>
      </span>
      {price !== undefined && <Cost amount={price} size={38} />}
    </ChunkyButton>
  )
}

/** The egg you're at: who might be in it. */
function EggCard({ index }) {
  const egg = EGGS[index]
  const pets = useGame((s) => s.profile.pets)
  const enough = useGame((s) => s.profile.wins >= egg.price)
  return (
    <div className="hud-card pp-drop flex flex-col items-center" style={{ width: u(520), ...CARD }}>
      <CardTitle icon={`egg:${egg.id}`} face={egg.id === 'grave' ? '#7a7f92' : egg.color}>
        {egg.name}
      </CardTitle>
      <span className="flex w-full flex-col items-center" style={{ padding: u(12), gap: u(10) }}>
        <span className="grid w-full grid-cols-3" style={{ gap: u(8) }}>
          {egg.pets.map(([id, chance]) => (
            <span key={id} className="flex flex-col items-center" style={{ padding: `${u(8)} 0`, background: PLATE, borderRadius: u(8), gap: u(2) }}>
              <Icon name={`pet:${id}`} size={u(94)} style={pets[id] ? undefined : { opacity: 0.6 }} />
              <span style={{ fontSize: u(27), lineHeight: 1.1 }}>
                <StrokeText stroke={u(6)} fill="#d9a4ff">
                  +{Math.round(petById(id).bonus * 100)}%
                </StrokeText>
              </span>
              <span style={{ fontSize: u(27), lineHeight: 1.1 }}>
                <StrokeText stroke={u(5)} fill={RARITIES[petById(id).rarity].color}>
                  {chance}%
                </StrokeText>
              </span>
            </span>
          ))}
        </span>
        <CardButton onClick={() => actions.hatch(egg.id)} label="HATCH" price={egg.price} face={enough ? COLORS.green : COLORS.grey} />
      </span>
    </div>
  )
}

/** A training zone still shut: what opens it. */
function ZoneCard({ index }) {
  const { name, mult, price, rebirths: need, color } = ZONES[index]
  const more = useGame((s) => need - s.profile.rebirths)
  const enough = useGame((s) => s.profile.wins >= price)
  const openPanel = useGame((s) => s.openPanel)
  return (
    <div className="hud-card pp-drop flex flex-col items-center" style={{ width: u(520), ...CARD }}>
      <CardTitle icon="lock" face={COLORS.purple}>
        {name}
      </CardTitle>
      <span className="flex w-full flex-col items-center" style={{ padding: u(12), gap: u(10) }}>
        <span style={{ fontSize: u(38), lineHeight: 1.1 }}>
          <StrokeText stroke={u(8)} fill={color}>
            x{mult} Corruption per swing
          </StrokeText>
        </span>
        {price ? (
          <CardButton onClick={() => actions.zone(index)} label="UNLOCK" price={price} face={enough ? COLORS.green : COLORS.grey} />
        ) : (
          <CardButton onClick={() => openPanel('rebirth')} label={`${more} MORE REBIRTH${more === 1 ? '' : 'S'}`} face={COLORS.magenta} />
        )}
      </span>
    </div>
  )
}

// --- News -------------------------------------------------------------------------------------------

function QuestDone() {
  const quest = useGame((s) => s.questDone)
  const clear = useGame((s) => s.clearQuestDone)
  if (!quest) return null
  return (
    <div key={quest.id} onAnimationEnd={clear} className="pp-hint flex items-center" style={{ minWidth: u(640), maxWidth: '92vw', padding: `${u(14)} ${u(24)}`, gap: u(24), background: '#7a1026', border: `${u(5)} solid #7ef0a0`, borderRadius: u(12) }}>
      <Icon name="check" size={u(92)} />
      <span className="flex flex-1 flex-col" style={{ gap: u(6) }}>
        <span style={{ fontSize: u(46), lineHeight: 1 }}>
          <StrokeText stroke={u(8)} fill="#8dffa0">
            Quest Complete!
          </StrokeText>
        </span>
        <span style={{ fontSize: `max(${u(33)}, 12px)`, lineHeight: 1.1 }}>{quest.text}</span>
      </span>
      <Icon name="trophy" size={u(92)} />
    </div>
  )
}

const FROM = { boss: 'Boss!', golden: 'Golden!', chest: 'Chest!', rare: 'RARE CHEST!', foe: 'Item!' }

/** What just fell out of somebody. */
function Loot() {
  const loot = useGame((s) => s.loot)
  const drop = useGame((s) => s.dropLoot)
  return loot.map(({ id, from, wins, gain, item }) => (
    <div key={id} onAnimationEnd={() => drop(id)} className="pp-hint flex items-center" style={{ padding: `${u(6)} ${u(22)}`, gap: u(18), background: PLATE, borderRadius: u(8), fontSize: `max(${u(32)}, 12px)`, lineHeight: 1.1 }}>
      <Icon name={from === 'foe' ? 'items' : from === 'boss' ? 'boss' : from === 'golden' ? 'skull' : 'chest'} size="1.3em" />
      <StrokeText stroke="0.2em" fill="#ffd23a">
        {FROM[from]}
      </StrokeText>
      {wins > 0 && <Wins amount={wins} size={32} prefix="+" fill="#ffffff" />}
      <span className="flex items-center" style={{ gap: u(4) }}>
        <Icon name="corruption" size="1.2em" />
        <StrokeText stroke="0.2em">+{formatNumber(gain)}</StrokeText>
      </span>
      {item && (
        <span className="flex items-center" style={{ gap: u(6) }}>
          <Icon name={`item:${item.id}`} size="1.3em" />
          <StrokeText stroke="0.2em" fill={RARITIES[itemById(item.id).rarity].color}>
            {itemById(item.id).name}
            {item.isNew ? ' NEW!' : ''}
          </StrokeText>
        </span>
      )}
    </div>
  ))
}

function Toast() {
  const toast = useGame((s) => s.toast)
  const clear = useGame((s) => s.clearToast)
  if (!toast) return null
  return (
    <div key={toast.id} onAnimationEnd={clear} className="pp-hint text-center" style={{ fontSize: `max(${u(44)}, 15px)`, maxWidth: '86vw', lineHeight: 1.1 }}>
      <StrokeText stroke="0.2em" fill="#ffe14a" style={{ whiteSpace: 'normal' }}>
        {toast.text}
      </StrokeText>
    </div>
  )
}

/** Everything that hangs from the top of the screen, stacked so nothing overlaps. */
export function TopCenter() {
  const card = useGame(cardOf)
  const { egg, pen, away } = useGame((s) => s.zone)
  const stageBoss = useGame((s) => s.fight.boss)
  return (
    <div className="hud-top pointer-events-none absolute inset-x-0 flex flex-col items-center" style={{ gap: u(14) }}>
      {away === 'rift' ? <RiftBar /> : away === 'battle' ? <BattleBoard /> : stageBoss && !away ? <StageBoss boss={stageBoss} /> : <RoomBoss />}
      {away === 'rift' && <Fallen />}
      {!card && !away && <FriendsCall />}
      {!card && <Hint />}
      {card === 'friends' && <FriendsCard />}
      {card === 'egg' && <EggCard key={egg} index={egg} />}
      {card === 'zone' && <ZoneCard key={pen} index={pen} />}
      <QuestDone />
      <Loot />
      <Toast />
    </div>
  )
}
