import { AUTO_MS, OP_AUTO_MS, scytheById, SCYTHE_INDEX, SPECIAL, SWING_MS } from '@shared/balance'
import { isFoe, stepWave } from '@shared/combat'
import { formatNumber } from '@shared/format'
import { isZoneOpen } from '@shared/logic'
import { ARENA, inArena } from '@shared/world'

import { sfx } from '../audio/sfx'
import { actions } from '../net/actions'
import { getGame } from '../store/game'
import { topOf } from './actors/people'
import { swingArms, whirlArms } from './avatar/avatars'
import { shatter, spill } from './fx/flying'
import { burst, queueText } from './fx/fxQueue'
import { slash, spikes, whirl } from './fx/arcs'
import { runtime } from './runtime'

/**
 * Your scythe and who it hits, as you see it: the swing shows at once, what it did comes from
 * the server a moment later ('swung'). Foes walk by the server's own rules (shared/combat.js).
 */

/** The wave you're facing, and how far the way is open. */
export function setWave(open, wave) {
  const { fight } = runtime
  fight.open = open
  fight.wave = wave
  if (!wave) return
  for (const f of wave.foes) dress(f)
}
/** What only the drawing needs: how far through a step, how red from a hit, how long gone. */
function dress(f) {
  f.phase = Math.random() * 6
  f.flash = 0
  f.pop = 0
}

export function openWall(open, chest) {
  const { fight } = runtime
  fight.open = open
  if (!fight.wave) return
  // (Skipped for Wins: they just go.)
  for (const f of fight.wave.foes) {
    if (f.hp > 0) shatter(f, 0.7)
    f.hp = 0
  }
  if (!chest) return
  dress(chest)
  fight.wave.foes.push(chest)
  sfx.reveal()
}

/** One frame of the fight. */
export function stepFight(dt) {
  const { fight, player, blasts, boss } = runtime
  const { wave } = fight
  const { x, z } = player.position
  if (wave && !getGame().down) stepWave(wave, dt, x, z)
  if (wave) {
    for (const f of wave.foes) {
      f.flash = Math.max(0, f.flash - dt * 5)
      f.pop = Math.min(1, f.pop + dt * 3)
    }
  }
  if (!blasts.length) return
  const now = performance.now()
  for (let i = blasts.length - 1; i >= 0; i -= 1) {
    if (now < blasts[i].at) continue
    if (boss.up && inArena(x)) {
      burst({ x: blasts[i].x, y: 0.5, z: blasts[i].z, count: 16, palette: 'power', speed: 8 })
      sfx.blast()
    }
    blasts.splice(i, 1)
  }
}

const MAX_BLASTS = 8
export function addBlast({ x, z, ms, r }) {
  const now = performance.now()
  if (runtime.blasts.length >= MAX_BLASTS) runtime.blasts.shift()
  runtime.blasts.push({ x, z, r, from: now, at: now + ms })
}

// --- Swinging --------------------------------------------------------------------------------

const ready = () => !runtime.player.frozen && !getGame().down

/** One swing, if the last one is over. */
export function swing() {
  const { player, avatar } = runtime
  const now = performance.now()
  if (now - player.swungAt < SWING_MS || !ready()) return
  player.swungAt = now
  const { scythe } = getGame().profile
  swingArms(avatar)
  slash(avatar, scytheById(scythe).slash, SCYTHE_INDEX[scythe])
  sfx.swing(SCYTHE_INDEX[scythe])
  actions.swing()
}

/** Whether the whirl is ready, and how much of the wait is over (0-1). */
export const whirlShare = () => Math.min(1, (performance.now() - runtime.player.whirledAt) / SPECIAL.ms)

/** The special: everybody round you at once. */
export function special() {
  const { player, avatar, camera } = runtime
  if (whirlShare() < 1 || !ready()) return
  player.whirledAt = performance.now()
  const { scythe } = getGame().profile
  whirlArms(avatar)
  whirl(avatar, scytheById(scythe).slash)
  camera.shake = 0.5
  sfx.whirl()
  actions.special()
}

/** Swings for whoever holds the button down, or has it done for them; in a training zone it always is. */
export function keepSwinging(held) {
  const { profile, zone } = getGame()
  const auto = getGame().auto || (isZoneOpen(profile, zone.pen) ? (profile.passes.opAuto ? 2 : 1) : 0)
  const wait = held ? SWING_MS : auto === 2 && profile.passes.opAuto ? OP_AUTO_MS : auto ? AUTO_MS : Infinity
  if (performance.now() - runtime.player.swungAt >= wait) swing()
}

/** Numbers of the same swing keep out of each other's way. */
const spread = (i) => ((i % 3) - 1) * 1.1

/** What a swing did: `hits` is [foe's id, damage, health left][]. */
export function struck({ gain, special: big, hits }) {
  const { player, fight, camera, boss } = runtime
  const { x, y, z } = player.position
  queueText({ text: `+${formatNumber(gain)}`, kind: big ? 'bigGain' : 'gain' })
  const foes = fight.wave?.foes
  if (foes) {
    hits.forEach(([id, damage, hp], i) => {
      const f = foes.find((o) => o.id === id)
      if (!f) return
      f.hp = hp
      f.flash = 1
      const tall = topOf(f) * (f.boss ? 0.8 : 1)
      if (isFoe(f)) queueText({ text: `-${formatNumber(damage)}`, kind: big ? 'bigHit' : 'hit', x: f.x + spread(i), y: tall, z: f.z })
      if (hp > 0) return
      shatter(f, 1)
      burst({ x: f.x, y: 1.4, z: f.z, count: f.boss ? 40 : 14, palette: f.golden ? 'gold' : 'power', speed: f.boss ? 9 : 6 })
      if (isFoe(f)) spikes(f.x, f.boss ? 2.6 : 1.5, f.z, f.golden ? '#ffd23a' : scytheById(getGame().profile.scythe).slash, f.boss ? 7 : 3.6)
      if (f.kind === 'chest') sfx.chest()
      else sfx.kill(f.boss)
      if (f.boss) camera.shake = 0.6
    })
    if (hits.length) sfx.hit()
  }
  if (boss.up && inArena(x) && Math.hypot(x - ARENA.x, z - ARENA.z) < 13) {
    boss.hitAt = performance.now()
    queueText({ text: big ? '-5' : '-1', kind: big ? 'bigHit' : 'hit', x: ARENA.x + (x - ARENA.x) * 0.4, y: y + 4, z: ARENA.z + (z - ARENA.z) * 0.4 })
    sfx.hit()
  }
}

/** What fell out of somebody: trophies hop out and come to you. */
export function dropped({ from, wins, x, z }) {
  if (wins) spill(x, z, from === 'rare' ? 12 : from === 'foe' ? 2 : 7)
}
