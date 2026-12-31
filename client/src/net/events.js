import { BOSSES, scytheById } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { knobValues, setKnobs } from '@shared/knobs'
import { questText } from '@shared/quests'

import { sfx } from '../audio/sfx'
import { addBlast, dropped, openWall, setWave, struck } from '../game/fight'
import { burst, queueText } from '../game/fx/fxQueue'
import { hushHits } from '../game/fx/popups'
import { placePlayer, runtime } from '../game/runtime'
import { getGame, guideOver, guideStep } from '../store/game'

/** How long after the last hit of a wave the words come (ms). */
const CLEAR_AFTER = 450

/** A point above you. */
const atPlayer = (dy = 1.2) => {
  const p = runtime.player.position
  return { x: p.x, y: p.y + dy, z: p.z }
}

function corrupted(corruption, from, level) {
  const game = getGame()
  game.patchProfile({ corruption })
  if (level <= from) return
  sfx.levelUp()
  game.showLevelUp(level)
  burst({ ...atPlayer(1.6), count: 16, palette: 'confetti', speed: 6 })
}

/** One handler for each kind of event, by its name. */
const HANDLERS = {
  profile({ profile, session }, game) {
    const guided = guideStep(game)
    game.setProfile(profile, session)
    if (!guided || !guideOver(getGame())) return
    sfx.reveal()
    game.showToast('You know it all now. Go get them!')
  },

  /** What a Bloxity event changes: rules here, looks in game/Haze.jsx. */
  knobs({ knobs }, game) {
    setKnobs(knobs)
    game.setKnobs(knobValues())
  },

  swung(payload) {
    struck(payload)
    corrupted(payload.corruption, payload.from, payload.level)
  },

  wave({ open, wave }) {
    setWave(open, wave)
  },

  loot(payload, game) {
    dropped(payload)
    corrupted(payload.corruption, payload.was, payload.level)
    if (payload.wins) game.patchProfile({ wins: payload.total })
    if (payload.from === 'foe' && !payload.item) return
    game.addLoot(payload)
    if (payload.wins) sfx.coins(6)
  },

  cleared({ stage, open, chest }, game) {
    openWall(open, chest)
    // The last hits are read first, then the words are there instead of them.
    setTimeout(() => {
      hushHits()
      game.showBanner({ kind: 'clear', stage })
    }, CLEAR_AFTER)
    sfx.clear()
  },

  hurt(health, game) {
    const lost = game.health.hp - health.hp
    game.setHealth(health)
    if (lost > 0) queueText({ text: `-${formatNumber(lost)}`, kind: 'hurt' })
    runtime.camera.shake = Math.max(runtime.camera.shake, 0.35)
    sfx.hurt()
  },
  healed(health, game) {
    game.setHealth(health)
  },
  died({ stage, ms, revive, skip }, game) {
    game.closePanel()
    game.setDown({ stage, until: Date.now() + ms, ms, revive, skip })
    sfx.die()
  },
  revived(health, game) {
    game.setDown(null)
    game.setHealth(health)
    sfx.revive()
  },

  place({ x, y, z, yaw, why, hp, max }, game) {
    placePlayer(x, y, z, { yaw })
    game.setDown(null)
    game.setHealth({ hp, max })
    if (why === 'boss') {
      game.closePanel()
      sfx.portal()
    }
    if (why === 'portal') sfx.portal()
    if (why === 'fell') game.showToast('You fell! The portal is still open.')
  },

  won({ wins, triple }, game) {
    game.showBanner({ kind: 'won', wins, triple })
    burst({ ...atPlayer(2), count: 40, palette: 'gold', speed: 8 })
    sfx.win()
  },

  bought({ id }, game) {
    game.showBanner({ kind: 'scythe', scythe: scytheById(id) })
    burst({ ...atPlayer(2), count: 40, palette: 'confetti', speed: 8 })
    sfx.buy()
    sfx.reveal()
  },
  hatched(result, game) {
    sfx.buy()
    game.setHatched(result)
  },
  aura(result, game) {
    sfx.buy()
    game.setRolled(result)
  },
  rebirth(result, game) {
    sfx.rebirth()
    game.closePanel()
    game.showBanner({ kind: 'rebirth', ...result })
    burst({ ...atPlayer(2), count: 60, palette: 'confetti', speed: 9 })
  },

  /** A daily, a gift, a rewarded ad or something bought landed. */
  reward({ label }, game) {
    sfx.buy()
    burst({ ...atPlayer(2), count: 40, palette: 'gold', speed: 8 })
    game.showToast(`${label}!`)
  },
  away(away, game) {
    game.setAway(away)
  },
  quests({ quests, finished }, game) {
    game.patchProfile({ quests })
    if (!finished) return
    sfx.reveal()
    game.showQuestDone({ text: questText(finished) })
  },
  refused({ reason, need }, game) {
    sfx.error()
    if (reason === 'wins') game.showToast(`You need ${formatNumber(need)} more ${need === 1 ? 'Win' : 'Wins'}!`)
  },

  // --- The room's boss, and duels ---

  boss({ up, kind, hp, max, ms }, game) {
    if (up && !game.boss?.up) sfx.boss()
    Object.assign(runtime.boss, { up, kind, share: up ? hp / max : 0 })
    if (!up) runtime.blasts.length = 0
    game.setBoss({ up, kind, hp, max, at: Date.now() + ms })
  },
  blast: addBlast,
  bossEnd({ won, wins, item }, game) {
    const boss = BOSSES.find((b) => b.id === runtime.boss.kind)
    if (!won) {
      game.showBanner({ kind: 'defeat', text: 'It got away!' })
      return
    }
    game.showBanner({ kind: 'victory', text: `${boss?.name ?? 'Boss'} defeated!`, wins, item: item?.id })
    burst({ ...atPlayer(2), count: 60, palette: 'gold', speed: 9 })
    sfx.win()
  },
  duel({ phase, a, b, hp, ms, winner }, game) {
    if (phase === 'ready' && (a === game.me || b === game.me)) sfx.boss()
    game.setDuel(phase === 'over' ? null : { phase, a, b, hp, at: Date.now() + ms, winner })
  },
  duelEnd({ won, wins, streak }, game) {
    game.showBanner(won ? { kind: 'victory', text: streak > 1 ? `${streak} in a row!` : 'You won the duel!', wins } : { kind: 'defeat', text: 'Better luck next time!' })
    if (won) sfx.win()
    else sfx.die()
  },
}

/**
 * Applies one authority event to the client: updates the store and kicks off any
 * visual effect. The same handler serves the Colyseus connection and offline mode.
 */
export function handleServerEvent(type, payload) {
  if (Object.hasOwn(HANDLERS, type)) HANDLERS[type](payload ?? {}, getGame())
}
