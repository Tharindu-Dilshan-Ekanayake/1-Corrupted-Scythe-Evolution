import { CHEST, FOE, FOES, GOLDEN_CHANCE, STAGES } from './balance.js'
import { STAGE, stageStart, wallZ } from './world.js'

/**
 * Those who stand in your way in a stage. Everybody fights their own: the server runs them with
 * your session (session.js) and says who was hit and who's down; the client runs the same steps
 * to draw them walking up to you, frame by frame.
 *
 * A foe: `{ id, kind, name, golden, boss, max, hp, x, z, yaw, wind, rest, struck }`. `kind`
 * 'chest' only stands there, and `hp` counts the hits that open it.
 */

/** How many stand side by side, and how far apart. */
const LINE_GAP = 4.6

/** Who waits in stage `i`; `luck` makes golden ones likelier. */
export function createWave(i, rand = Math.random, luck = 1) {
  const { rec, foes: count, kind, boss } = STAGES[i]
  const z = wallZ(i) + 9
  const foes = []
  for (let k = 0; k < count; k += 1) {
    // The boss in the middle, a step ahead of the others.
    const big = Boolean(boss) && k === Math.floor(count / 2)
    const golden = !big && rand() < GOLDEN_CHANCE * luck
    const max = Math.round(rec * (big ? FOE.boss : FOE.health * (0.9 + rand() * 0.2) * (golden ? FOE.golden : 1)))
    foes.push({
      id: k,
      kind,
      name: big ? boss : `${golden ? 'Golden ' : ''}${FOES[kind].name}`,
      golden,
      boss: big,
      max,
      hp: max,
      x: (k - (count - 1) / 2) * LINE_GAP,
      z: z + (big ? 3.5 : (k % 2) * 1.2),
      yaw: 0,
      wind: 0,
      rest: rand() * 0.6,
      struck: 0,
    })
  }
  return { stage: i, foes, awake: false }
}

/** A chest where the wave was: { rare }. */
export const createChest = (wave, rare) => ({
  id: wave.foes.length,
  kind: 'chest',
  name: rare ? 'Rare Chest' : 'Chest',
  golden: rare,
  boss: false,
  max: CHEST.hits,
  hp: CHEST.hits,
  x: 0,
  z: wallZ(wave.stage) + 7,
  yaw: 0,
  wind: 0,
  rest: 0,
  struck: 0,
})

export const isFoe = (foe) => foe.kind !== 'chest'
/** Foes still standing (chests don't count). */
export const foesLeft = (wave) => wave.foes.reduce((n, f) => n + (f.hp > 0 && isFoe(f) ? 1 : 0), 0)
/** How far beyond your own reach foe `f` can be hit: there's more of a big one. */
export const girth = (f) => (f.boss ? 1.8 : 0.4)

/**
 * `dt` seconds of `wave` after you, at (x, z). They come once you're a few steps into their
 * stage. `onHit(foe)` for each blow that lands.
 */
export function stepWave(wave, dt, x, z, onHit) {
  const { foes, stage } = wave
  const start = stageStart(stage)
  if (!wave.awake) {
    if (z > start - 9) return
    wave.awake = true
  }
  _you.x = x
  _you.z = z
  stepFoes(foes, dt, you, onHit, (f) => {
    f.x = Math.max(1 - STAGE.half, Math.min(STAGE.half - 1, f.x))
    f.z = Math.max(wallZ(stage) + 1.5, Math.min(start - 1, f.z))
  })
}
const _you = { x: 0, z: 0 }
const you = () => _you

/**
 * `dt` seconds of `foes`, each after whoever `targetOf(foe)` says ({ x, z }, or nobody). `onHit(foe)` for each blow
 * that lands, `keep(foe)` puts one that got too far back.
 */
export function stepFoes(foes, dt, targetOf, onHit, keep) {
  for (let i = 0; i < foes.length; i += 1) {
    const f = foes[i]
    if (f.hp <= 0 || f.kind === 'chest') continue
    const at = targetOf(f)
    if (!at) continue
    const dx = at.x - f.x
    const dz = at.z - f.z
    const far = Math.hypot(dx, dz)
    f.yaw = Math.atan2(dx, dz)
    f.struck = Math.max(0, f.struck - dt)
    const reach = f.boss ? FOE.bossReach : FOE.reach
    if (f.wind > 0) {
      f.wind -= dt
      if (f.wind > 0) continue
      f.rest = FOE.rest
      if (far < reach + 1.4) onHit?.(f)
      continue
    }
    f.rest = Math.max(0, f.rest - dt)
    if (far > reach * 0.85) {
      const step = Math.min(far, (f.boss ? FOE.bossSpeed : FOE.speed) * dt)
      f.x += (dx / far) * step
      f.z += (dz / far) * step
    } else if (f.rest <= 0) f.wind = FOE.wind
    // Not all on one spot.
    for (let k = 0; k < i; k += 1) {
      const o = foes[k]
      if (o.hp <= 0) continue
      const ox = f.x - o.x
      const oz = f.z - o.z
      const apart = Math.hypot(ox, oz) || 0.01
      const room = 1.9 + (f.boss || o.boss ? 1.1 : 0)
      if (apart >= room) continue
      const push = ((room - apart) / apart) * 0.5
      f.x += ox * push
      f.z += oz * push
      o.x -= ox * push
      o.z -= oz * push
    }
    keep(f)
  }
}

/** What a blow of `foe` takes off your health with `corruption`, in a stage meant for `rec`. */
export function blowOf(foe, rec, corruption) {
  const weak = Math.min(5, Math.max(0.3, Math.sqrt(rec / Math.max(1, corruption))))
  return (foe.boss ? FOE.bossHit : FOE.hit) * weak
}
