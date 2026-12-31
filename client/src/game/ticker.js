import { STAGES } from '@shared/balance'
import { foesLeft } from '@shared/combat'
import { eggAt, inArena, inRing, stageAt, standAt, zoneAt } from '@shared/world'

import { getGame } from '../store/game'
import { runtime } from './runtime'

const TICK_MS = 100

/** Where you are, for the UI. */
function place(game) {
  const { x, z } = runtime.player.position
  const { zone } = game
  const away = inArena(x)
  const stand = away ? -1 : standAt(x, z)
  const egg = away ? -1 : eggAt(x, z)
  const pen = away ? -1 : zoneAt(x, z)
  const stage = away ? -1 : stageAt(z)
  const ring = !away && inRing(x, z)
  if (zone.stand !== stand || zone.egg !== egg || zone.pen !== pen || zone.stage !== stage || zone.ring !== ring || zone.arena !== away) {
    game.setZone({ stand, egg, pen, stage, ring, arena: away })
  }
}

/** How the fight is going, for the wall's sign and the bar of a stage's boss. */
function fight(game) {
  const { open, wave } = runtime.fight
  const left = wave && wave.stage === open ? foesLeft(wave) : -1
  const boss = wave?.awake ? wave.foes.find((f) => f.boss && f.hp > 0) : undefined
  const old = game.fight
  if (old.open === open && old.left === left && old.boss?.hp === boss?.hp && old.boss?.name === boss?.name) return
  game.setFight({ open: Math.min(open, STAGES.length), left, boss: boss ? { name: boss.name, hp: boss.hp, max: boss.max } : null })
}

/**
 * The 10 Hz bridge between the frame-rate world and the UI. This - not the render loop - is
 * what writes where you are and who's left into the store, and only when something changed.
 *
 * @returns {() => void} stop
 */
export function startGameTicker() {
  const id = setInterval(() => {
    const game = getGame()
    place(game)
    fight(game)
  }, TICK_MS)
  return () => clearInterval(id)
}
