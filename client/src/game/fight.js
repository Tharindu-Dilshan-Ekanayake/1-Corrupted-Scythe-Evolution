import { scytheById, SCYTHE_INDEX, SPECIAL, SWING_MS } from '@shared/balance'
import { waveAt } from '@shared/boss'
import { isFoe, stepWave } from '@shared/combat'
import { formatNumber } from '@shared/format'
import { isZoneOpen } from '@shared/logic'
import { ARENA, inArena, RIFT_AT } from '@shared/world'

import { sfx } from '../audio/sfx'
import { actions } from '../net/actions'
import { remotePlayers } from '../net/remotePlayers'
import { getGame } from '../store/game'
import { topOf } from './actors/people'
import { swingArms, whirlArms } from './avatar/avatars'
import { shatter, spill } from './fx/flying'
import { burst, queueText } from './fx/fxQueue'
import { impact, slash, spikes, whirl } from './fx/arcs'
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
  if (wave?.rift) glide(wave.foes, dt)
  else if (wave && !getGame().down) stepWave(wave, dt, x, z)
  if (wave) {
    for (const f of wave.foes) {
      f.flash = Math.max(0, f.flash - dt * 5)
      f.pop = Math.min(1, f.pop + dt * 3)
    }
  }
  if (boss.up) stepBoss(dt, boss.up && inArena(x))
  else if (blasts.length) blasts.length = 0
}

// --- The room's boss (shared/boss.js) ---------------------------------------------------------

const ACCENT = { kraken: '#4fd8ff', reaper: '#ff4a6a' }
let popAt = 0

/** What's on its way lands. `there`: you're in the arena to see it. */
function stepBoss(dt, there) {
  const { blasts, waves, boss, camera, player } = runtime
  const now = performance.now()
  for (let i = blasts.length - 1; i >= 0; i -= 1) {
    const b = blasts[i]
    if (now < b.at) continue
    blasts.splice(i, 1)
    if (!there) continue
    const slam = b.how === 'slam'
    impact(b.x, b.z, b.r, slam ? ACCENT[boss.kind] : '#ff7ae0')
    burst({ x: b.x, y: 0.5, z: b.z, count: slam ? 22 : 10, palette: 'power', speed: slam ? 10 : 6 })
    // (The nearer, the harder it shakes.)
    const near = Math.max(0, 1 - Math.hypot(b.x - player.position.x, b.z - player.position.z) / 20)
    camera.shake = Math.max(camera.shake, near * (slam ? 0.7 : 0.22))
    if (slam) sfx.blast()
    else sfx.drop()
  }
  for (let i = waves.length - 1; i >= 0; i -= 1) {
    const w = waves[i]
    if (now < w.at) continue
    if (!w.gone) {
      w.gone = true
      if (there) {
        impact(ARENA.x, ARENA.z, 9, ACCENT[boss.kind])
        camera.shake = Math.max(camera.shake, 0.5)
        sfx.wave()
      }
    }
    if (waveAt(now - w.at) > ARENA.r + 1) waves.splice(i, 1)
  }
  if (!there || boss.act.name !== 'dying') return
  // It goes down in bursts of light.
  popAt -= dt
  if (popAt > 0) return
  popAt = 0.24
  const px = ARENA.x + (Math.random() - 0.5) * 7
  const pz = ARENA.z + (Math.random() - 0.5) * 7
  spikes(px, 2 + Math.random() * 7, pz, Math.random() < 0.5 ? '#ffd23a' : ACCENT[boss.kind], 5)
  burst({ x: px, y: 3, z: pz, count: 12, palette: 'gold', speed: 8 })
  camera.shake = Math.max(camera.shake, 0.25)
  sfx.kill(false)
}

/** Its next move: what it does, and where that will land. */
export function bossAct({ act: name, ms, r, spots }) {
  const { boss, blasts, waves } = runtime
  const now = performance.now()
  const [x, z] = spots?.[0] ?? [ARENA.x, ARENA.z]
  Object.assign(boss.act, { name, from: now, ms, x, z })
  if (name === 'dying') blasts.length = waves.length = 0
  if (name === 'wave') waves.push({ at: now + ms, gone: false })
  for (const [bx, bz, after] of spots ?? []) {
    if (blasts.length >= MAX_BLASTS) blasts.shift()
    blasts.push({ x: bx, z: bz, r, from: now, at: now + after, how: name })
  }
  if (!inArena(runtime.player.position.x)) return
  if (name === 'dizzy') sfx.dizzy()
  else if (name === 'dying') sfx.kill(true)
  else sfx.windUp()
}
const MAX_BLASTS = 16

/** It's gone, or a new one is here. */
export function clearBoss() {
  runtime.blasts.length = runtime.waves.length = 0
  runtime.boss.act.name = ''
}

// --- The Rift: everybody's foes, where the server says they are (shared/rift.js) ---------------

/** A new depth, or nobody yet. */
export function setRift({ depth, foes }) {
  const { fight } = runtime
  fight.open = 0
  fight.wave = foes.length ? { rift: true, awake: true, stage: -1, depth, foes } : null
  runtime.fallen.length = 0
  for (const f of foes) {
    dress(f)
    f.toX = f.x
    f.toZ = f.z
  }
}

/** Where they've got to, and who else has hit them. */
export function moveRift({ foes, down }) {
  runtime.fallen = down
  const { wave } = runtime.fight
  if (!wave?.rift) return
  for (const [id, x, z, hp, wind, rest] of foes) {
    const f = wave.foes[id]
    if (!f) continue
    f.toX = x
    f.toZ = z
    f.wind = wind
    f.rest = rest
    if (hp >= f.hp) continue
    f.hp = hp
    f.flash = Math.max(f.flash, 0.7)
    if (hp > 0) continue
    shatter(f, 0.8)
    sfx.kill(f.boss)
  }
}

/** Between two pieces of news they go on to where they were heading. */
function glide(foes, dt) {
  const { x, z } = runtime.player.position
  const k = 1 - Math.exp(-9 * dt)
  for (const f of foes) {
    f.x += (f.toX - f.x) * k
    f.z += (f.toZ - f.z) * k
    f.wind = Math.max(0, f.wind - dt)
    f.rest = Math.max(0, f.rest - dt)
    // They look at who is nearest: you, or a friend.
    let to = Math.hypot(x - f.x, z - f.z)
    let [dx, dz] = [x - f.x, z - f.z]
    for (const r of remotePlayers.values()) {
      const far = Math.hypot(r.position.x - f.x, r.position.z - f.z)
      if (far >= to || r.anim === 'dead') continue
      to = far
      dx = r.position.x - f.x
      dz = r.position.z - f.z
    }
    f.yaw = Math.atan2(dx, dz)
  }
}

/** The Rift opens under the next ones. */
export const riftBurst = () => burst({ x: RIFT_AT.x, y: 1, z: RIFT_AT.z, count: 30, palette: 'power', speed: 10 })

// --- The battle: friends against friends (shared/battle.js) ------------------------------------

/** Whom your swing hit, and how much of their health that was. */
export function smacked({ hits }) {
  hits.forEach(([id, share], i) => {
    const r = remotePlayers.get(id)
    if (!r) return
    const { x, y, z } = r.position
    queueText({ text: `-${Math.round(share * 100)}`, kind: share > 0.2 ? 'bigHit' : 'hit', x: x + spread(i), y: y + 2.4, z })
    spikes(x, y + 1.5, z, scytheById(getGame().profile.scythe).slash, 2.4)
  })
  sfx.hit()
}

/** Hit by somebody: back you go. */
export function pushed({ x, z }) {
  const m = runtime.player.mover
  m.vx += x * PUSH
  m.vz += z * PUSH
}
const PUSH = 17

// --- Swinging --------------------------------------------------------------------------------

const ready = () => !runtime.player.frozen && !getGame().down && !getGame().ko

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

/** Swings for whoever holds the button down, or stands in a training zone that's open to them. */
export function keepSwinging(held) {
  const { profile, zone } = getGame()
  if (!held && !isZoneOpen(profile, zone.pen)) return
  if (performance.now() - runtime.player.swungAt >= SWING_MS) swing()
}

/** Numbers of the same swing keep out of each other's way. */
const spread = (i) => ((i % 3) - 1) * 1.1

/** What a swing did: `hits` is [foe's id, damage, health left][]. */
export function struck({ gain, special: big, hits, boss: dealt }) {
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
  if (dealt) {
    boss.hitAt = performance.now()
    // On the side of it that you're on.
    const far = Math.hypot(x - ARENA.x, z - ARENA.z) || 1
    const hx = ARENA.x + ((x - ARENA.x) / far) * 3.4
    const hz = ARENA.z + ((z - ARENA.z) / far) * 3.4
    const twice = boss.act.name === 'dizzy'
    queueText({ text: `-${dealt}`, kind: big || twice ? 'bigHit' : 'hit', x: hx + (Math.random() - 0.5) * 3, y: y + 4 + Math.random() * 2, z: hz })
    spikes(hx, 2.4 + Math.random() * 2.4, hz, twice ? '#ffd23a' : scytheById(getGame().profile.scythe).slash, big ? 6 : 3.4)
    if (big) camera.shake = Math.max(camera.shake, 0.4)
    sfx.hit()
  }
}

/** What fell out of somebody: trophies hop out and come to you. */
export function dropped({ from, wins, x, z }) {
  if (wins) spill(x, z, from === 'rare' ? 12 : from === 'foe' ? 2 : 7)
}
