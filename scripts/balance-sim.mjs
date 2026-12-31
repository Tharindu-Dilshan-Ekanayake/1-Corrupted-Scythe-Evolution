/**
 * How fast the game goes: somebody ordinary plays the real rules (shared/logic.js), and this
 * prints when they get what. Run it after changing balance.js: `node scripts/balance-sim.mjs`.
 */
import { CHEST, corruptionAt, EGGS, FOE, GOLDEN_CHANCE, LOOT, PRODUCTS, rebirthLevel, SCYTHES, STAGES, SWING_MS, ZONES } from '../shared/balance.js'
import { formatNumber } from '../shared/format.js'
import { addSwings, addWins, applyRebirth, auraPrice, bestGear, bestTeam, buyProduct, buyScythe, buyZone, canRebirth, createProfile, dropItem, hatchEgg, hitDamage, isZoneOpen, levelStatus, padWins, rollAura, swingGain, takeWins } from '../shared/logic.js'
import { mulberry32 } from '../shared/rng.js'

const PLAYER = {
  /** Seconds to walk through a stage, home again and to a zone, and to a shelf or egg. */
  stage: 5, home: 4, shop: 6,
  /** Foes one swing hits on average, and how much of a fight is swinging. */
  cleave: 1.7, busy: 0.8,
  /** How strong they want to be before they try a stage (1 = the recommended Corruption). */
  brave: 0.7,
  /** Longest a run may be put off by training (s). */
  patience: 240,
  hours: 40,
}

const rand = mulberry32(Number(process.argv[2]) || 7)
const p = createProfile('sim', 'Sim')
let t = 0
const now = () => t * 1000
const at = () => `${String(Math.floor(t / 3600)).padStart(2)}h ${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}m`
/** Between one thing to look forward to and the next: when, how long it took, and what it was. */
const gaps = []
let last = 0
const log = (what) => {
  gaps.push([t - last, at(), what])
  last = t
  if (!process.env.SHORT) print(what)
}
const print = (what) => console.log(`${at()}  ${what.padEnd(40)} lv ${String(levelStatus(p).level).padStart(3)}  ${formatNumber(p.corruption)} corruption  ${formatNumber(p.wins)} wins`)
const pace = () => 1000 / SWING_MS
const bestZone = () => {
  let best = -1
  ZONES.forEach((z, i) => isZoneOpen(p, i) && (best < 0 || z.mult > ZONES[best].mult) && (best = i))
  return best
}
const train = (seconds, zone = bestZone()) => {
  addSwings(p, Math.max(1, Math.round(seconds * pace())), now(), zone)
  t += seconds
}

/** Fights through the stages as far as it goes and takes the Wins home. */
function run() {
  let i = 0
  for (; i < STAGES.length; i += 1) {
    const { rec, foes, boss } = STAGES[i]
    if (p.corruption < rec * PLAYER.brave) break
    const hits = (rec * (FOE.health * (foes - (boss ? 1 : 0)) + (boss ? FOE.boss : 0))) / hitDamage(p, now()) / PLAYER.cleave
    const seconds = Math.max(foes / PLAYER.cleave, hits) / pace() / PLAYER.busy
    t += PLAYER.stage + seconds
    addSwings(p, Math.max(1, Math.round(seconds * pace())), now())
    const drop = (kind) => {
      addSwings(p, LOOT[kind].swings, now())
      if (LOOT[kind].wins) addWins(p, Math.max(1, Math.round(padWins(p, i, now()) * LOOT[kind].wins)))
      if (rand() < LOOT[kind].item) dropItem(p, i, rand)
    }
    for (let k = 0; k < foes; k += 1) drop(boss && k === 0 ? 'boss' : rand() < GOLDEN_CHANCE ? 'golden' : 'foe')
    if (rand() < CHEST.chance) drop(rand() < CHEST.rare ? 'rare' : 'chest')
    if (i + 1 > p.stats.best) {
      p.stats.best = i + 1
      log(`clears Stage ${i + 1}`)
    }
  }
  if (!i) return false
  takeWins(p, i - 1, now())
  t += PLAYER.home
  return true
}

const eggs = {}
function shop() {
  const next = SCYTHES.find((s) => !p.scythes.includes(s.id))
  if (next && p.wins >= next.price) {
    buyScythe(p, next.id)
    t += PLAYER.shop
    log(`buys ${next.name}`)
    return shop()
  }
  const spare = 0.6 * (next?.price ?? Infinity)
  ZONES.forEach((z, i) => {
    if (z.price && z.price <= Math.min(p.wins, spare * 3) && !p.zones.includes(z.id) && buyZone(p, i).ok) log(`opens the ${z.name}`)
  })
  for (const [sku, { grant, price, name }] of Object.entries(PRODUCTS)) {
    if (p.passes[grant.pass] || price > p.wins || price > spare) continue
    buyProduct(p, sku, now())
    log(`buys ${name}`)
  }
  const egg = [...EGGS].reverse().find((e) => p.wins >= e.price * 2 && e.price < spare && (eggs[e.id] ?? 0) < 12)
  if (egg) {
    if (!eggs[egg.id]) log(`opens a ${egg.name}`)
    eggs[egg.id] = (eggs[egg.id] ?? 0) + 1
    hatchEgg(p, egg.id, rand)
    t += 4
  }
  if (p.wins > auraPrice(p) * 6 && p.stats.rolls < 60 && auraPrice(p) < spare / 4) rollAura(p, rand)
  bestTeam(p)
  bestGear(p)
}

// The guide first: ten swings, Stage 1, home.
train(15, -1)
while (t < PLAYER.hours * 3600 && p.stats.best < STAGES.length) {
  if (canRebirth(p)) {
    applyRebirth(p, now())
    log(`rebirth ${p.rebirths} (a swing gives ${formatNumber(swingGain(p, now(), bestZone()))})`)
    t += 3
  }
  // Train a while, up to the next stage if it's near.
  const until = (corruption) => (corruption - p.corruption) / (swingGain(p, now(), bestZone()) * pace())
  const goals = [until(STAGES[p.stats.best].rec * PLAYER.brave), until(corruptionAt(rebirthLevel(p.rebirths)))].filter((s) => s > 0 && s < PLAYER.patience)
  train(Math.max(20, goals.length ? Math.min(...goals) : 60))
  run()
  shop()
}
log('the end')
const minutes = (s) => (s / 60).toFixed(1)
console.log(`${p.rebirths} rebirths; the longest waits (minutes): ${gaps.sort((a, b) => b[0] - a[0]).slice(0, 5).map(([s, when, what]) => `${minutes(s)} until "${what}" at ${when.trim()}`).join('; ')}`)
