import {
  AD_REWARDS,
  AURA_PRICE,
  auraById,
  AURAS,
  AWAY,
  BOOSTS,
  corruptionAt,
  DAILY_REWARDS,
  DAY_MS,
  dayNumber,
  EGGS,
  EXTRA_SPEED,
  GEAR_SLOTS,
  HEALTH,
  INDEX_BONUS,
  ITEM_INDEX,
  ITEM_STARS,
  ITEM_WEIGHTS,
  itemById,
  ITEMS,
  levelCost,
  levelOf,
  PASSES,
  PET_INDEX,
  PET_SLOTS,
  PET_STARS,
  petById,
  PLAYTIME_REWARDS,
  PRODUCTS,
  REBIRTH_PRIZE,
  rebirthLevel,
  rebirthMultiplier,
  rebirthWins,
  REVIVE,
  RIFT,
  SCYTHE_INDEX,
  scytheById,
  SCYTHES,
  STAGES,
  SWING_MS,
  TUTORIAL,
  WALK_SPEED,
  ZONES,
} from './balance.js'
import { formatNumber } from './format.js'
import { earned, knob } from './knobs.js'
import { cleanQuests, noQuests, QUEST_BONUS, QUEST_PRIZE, rollQuests } from './quests.js'

/**
 * The rules, as functions over a player's profile (a plain JSON object). Mutating
 * functions change the profile in place and return a small result.
 *
 * `session` is the per-connection state that is never saved.
 */

export const PROFILE_VERSION = 1

export function createProfile(id, name) {
  return {
    v: PROFILE_VERSION,
    game: 'scythe',
    id,
    name,
    /** Your level and your damage alike; starts again with every rebirth. */
    corruption: 0,
    wins: 0,
    rebirths: 0,
    /** The scythes owned, and the one in your hand. */
    scythes: ['farm'],
    scythe: 'farm',
    /** How many of each pet you've hatched, and the ones walking with you. */
    pets: {},
    team: [],
    /** How many of each item you've found, and the ones you wear. */
    items: {},
    gear: [],
    /** The auras rolled, and the one shown ('' = none). */
    auras: [],
    aura: '',
    /** Training zones bought with Wins. */
    zones: [],
    passes: {},
    /** When each boost runs out (ms since 1970). */
    boosts: { corruption: 0, wins: 0, damage: 0 },
    /** Daily rewards: how many days in a row were claimed, and the last day it was. */
    daily: { streak: 0, day: -1 },
    /** Today's quests and how far along they are (quests.js). */
    quests: noQuests(),
    tutorialStep: 0,
    /** `best` is how many stages you've got through at most, `depth` how deep in the Rift; `battles` won against friends. */
    stats: { totalWins: 0, playtime: 0, best: 0, depth: 0, battles: 0, swings: 0, kills: 0, bosses: 0, clears: 0, hatched: 0, rolls: 0 },
    lastSeen: 0,
  }
}

const whole = (n, min = 0) => (Number.isFinite(n) ? Math.max(min, Math.floor(n)) : min)
const counts = (raw, index) => Object.fromEntries(Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(([k, n]) => Object.hasOwn(index, k) && whole(n) > 0).map(([k, n]) => [k, whole(n)]))
const some = (raw, ids) => ids.filter((id) => Array.isArray(raw) && raw.includes(id))
const unique = (raw, has, most) => [...new Set(Array.isArray(raw) ? raw : [])].filter((k) => typeof k === 'string' && has[k]).slice(0, most)

/**
 * What's in a save that this version doesn't know (a server a version behind, while a new one is rolled out):
 * put by, and given back by the version that knows it. Undefined if there's nothing.
 */
function putBy(raw) {
  const out = {}
  const odd = (id) => typeof id === 'string' && id.length <= 24
  for (const [key, known] of [['scythes', SCYTHES], ['auras', AURAS], ['zones', ZONES]]) {
    const ids = [raw[key], raw.later?.[key]].flatMap((list) => (Array.isArray(list) ? list : [])).filter((id) => odd(id) && !known.some((k) => k.id === id))
    if (ids.length) out[key] = [...new Set(ids)].slice(0, 40)
  }
  for (const [key, index] of [['pets', PET_INDEX], ['items', ITEM_INDEX]]) {
    const some = Object.entries({ ...raw.later?.[key], ...raw[key] }).filter(([id, n]) => odd(id) && !Object.hasOwn(index, id) && whole(n) > 0)
    if (some.length) out[key] = Object.fromEntries(some.slice(0, 40).map(([id, n]) => [id, whole(n)]))
  }
  return Object.keys(out).length ? out : undefined
}

/** `raw` with what was put by back in its place, for what this version knows. */
function withLater(raw) {
  const { later } = raw
  if (!later || typeof later !== 'object') return raw
  const list = (key) => [raw[key], later[key]].flatMap((l) => (Array.isArray(l) ? l : []))
  return { ...raw, scythes: list('scythes'), auras: list('auras'), zones: list('zones'), pets: { ...later.pets, ...raw.pets }, items: { ...later.items, ...raw.items } }
}

/** Fills in anything missing from a partial save. Never throws. */
export function normalizeProfile(save, id, name) {
  const base = createProfile(id, name)
  // (The saves of the older games this one grew out of have no `game` in them: nothing fits.)
  // (Never by its version: what fits is taken over, or going back a version would empty every save.)
  if (!save || typeof save !== 'object' || save.game !== base.game) return base
  const raw = withLater(save)
  const p = { ...base, id, name: name || raw.name || base.name }
  p.corruption = whole(raw.corruption)
  p.wins = whole(raw.wins)
  p.rebirths = whole(raw.rebirths)
  p.scythes = SCYTHES.map((s) => s.id).filter((s) => s === 'farm' || (Array.isArray(raw.scythes) && raw.scythes.includes(s)))
  p.scythe = p.scythes.includes(raw.scythe) ? raw.scythe : 'farm'
  p.pets = counts(raw.pets, PET_INDEX)
  p.team = unique(raw.team, p.pets, PET_SLOTS)
  p.items = counts(raw.items, ITEM_INDEX)
  p.gear = unique(raw.gear, p.items, GEAR_SLOTS)
  p.auras = some(raw.auras, AURAS.map((a) => a.id))
  p.aura = p.auras.includes(raw.aura) ? raw.aura : ''
  p.zones = some(raw.zones, ZONES.filter((z) => z.price).map((z) => z.id))
  p.passes = Object.fromEntries(PASSES.filter((pass) => raw.passes?.[pass] === true).map((pass) => [pass, true]))
  p.boosts = Object.fromEntries(BOOSTS.map((b) => [b, whole(raw.boosts?.[b])]))
  p.daily = { streak: whole(raw.daily?.streak), day: Number.isInteger(raw.daily?.day) ? raw.daily.day : -1 }
  p.quests = cleanQuests(raw.quests)
  p.stats = Object.fromEntries(Object.keys(base.stats).map((k) => [k, Math.max(0, Number(raw.stats?.[k]) || 0)]))
  p.stats.best = Math.min(STAGES.length, Math.floor(p.stats.best))
  p.stats.depth = Math.floor(p.stats.depth)
  p.tutorialStep = p.rebirths > 0 ? TUTORIAL.length : Math.min(TUTORIAL.length, whole(raw.tutorialStep))
  p.lastSeen = whole(raw.lastSeen)
  const later = putBy(raw)
  if (later) p.later = later
  return p
}

export function createSession(now) {
  return { start: now, playtimeClaimed: [], adAt: {} }
}

export const isBoostActive = (profile, kind, now) => (profile.boosts[kind] || 0) > now
const doubled = (profile, pass, kind, now) => (profile.passes[pass] ? 2 : 1) * (isBoostActive(profile, kind, now) ? 2 : 1)

// --- Levels -----------------------------------------------------------------------

/** Your level, and how far you are towards the next. */
export function levelStatus({ corruption }) {
  const level = levelOf(corruption)
  return { level, xp: corruption - corruptionAt(level), need: levelCost(level) }
}

/** How far towards a rebirth, 0 to 1. */
export const rebirthShare = (profile) => Math.min(1, profile.corruption / corruptionAt(rebirthLevel(profile.rebirths)))
export const canRebirth = (profile) => profile.corruption >= corruptionAt(rebirthLevel(profile.rebirths))

/** Back to level 1 and no Corruption, for more Corruption and Wins forever; and now and then a present. */
export function applyRebirth(profile, now = 0) {
  if (!canRebirth(profile)) return { ok: false, error: 'Level too low' }
  profile.rebirths += 1
  profile.corruption = 0
  const zone = ZONES.find((z) => z.rebirths === profile.rebirths)
  const prize = profile.rebirths % REBIRTH_PRIZE.every === 0 ? applyGrant(profile, REBIRTH_PRIZE.grant, now).label : null
  return { ok: true, rebirths: profile.rebirths, multiplier: rebirthMultiplier(profile.rebirths), zone: zone ? zone.name : null, prize }
}

// --- What you have on you -------------------------------------------------------------

const starred = (bonus, count, stars) => bonus * (1 + 0.25 * (Math.min(stars, count || 1) - 1))
/** What one pet brings: more with every copy of it, up to PET_STARS. */
export const petBonus = (profile, id) => starred(petById(id).bonus, profile.pets[id], PET_STARS)
export const teamBonus = (profile) => profile.team.reduce((sum, id) => sum + petBonus(profile, id), 0)
export const itemBonus = (profile, id) => starred(itemById(id).bonus, profile.items[id], ITEM_STARS)
/** What everything you wear adds to `stat`, and the index with it for Corruption. */
export function gearBonus(profile, stat) {
  let sum = stat === 'corruption' ? Object.keys(profile.items).length * INDEX_BONUS : 0
  for (const id of profile.gear) if (itemById(id).stat === stat) sum += itemBonus(profile, id)
  return sum
}

export const walkSpeed = (profile) => WALK_SPEED + (profile.passes.speed ? EXTRA_SPEED : 0)
export const maxHealth = (profile) => Math.round(HEALTH * (1 + gearBonus(profile, 'health')))
export const luckOf = (profile) => (profile.passes.luck ? 2 : 1) * knob('luck')

// --- Swinging ---------------------------------------------------------------------------

export const isZoneOpen = (profile, i) => Boolean(ZONES[i]) && (ZONES[i].price ? profile.zones.includes(ZONES[i].id) : profile.rebirths >= ZONES[i].rebirths)

/** What the deepest you've been in the Rift does for every swing. */
export const riftPower = (profile) => 1 + profile.stats.depth * RIFT.power

/** Corruption one swing gives with scythe `id`, `zone` being the training zone you're in (-1 = none), before any event. */
export function swingGain(profile, now, zone = -1, id = profile.scythe) {
  const aura = auraById(profile.aura)
  const mult =
    rebirthMultiplier(profile.rebirths) *
    (isZoneOpen(profile, zone) ? ZONES[zone].mult : 1) *
    (1 + teamBonus(profile)) *
    (1 + gearBonus(profile, 'corruption')) *
    (aura ? aura.mult : 1) *
    riftPower(profile) *
    doubled(profile, 'corruptionX2', 'corruption', now)
  return Math.max(1, Math.round(scytheById(id).add * mult))
}

/** Adds `swings` swings' worth of Corruption; returns `{ gain, from, level }`. */
export function addSwings(profile, swings, now, zone = -1) {
  const from = levelOf(profile.corruption)
  const gain = earned('corruption', Math.round(swingGain(profile, now, zone) * swings))
  profile.corruption += gain
  return { gain, from, level: levelOf(profile.corruption) }
}

/** What a hit does, before chance has its say. */
export const hitDamage = (profile, now) => Math.max(1, profile.corruption) * (1 + gearBonus(profile, 'damage')) * doubled(profile, 'damageX2', 'damage', now)

export function buyScythe(profile, id) {
  const scythe = SCYTHES[SCYTHE_INDEX[id]]
  if (!scythe) return { ok: false, error: 'Unknown scythe' }
  if (profile.scythes.includes(id)) return { ok: false, error: 'Already owned' }
  if (profile.wins < scythe.price) return { ok: false, error: 'Not enough Wins', need: scythe.price - profile.wins }
  profile.wins -= scythe.price
  profile.scythes.push(id)
  profile.scythe = id
  return { ok: true, id }
}

export function useScythe(profile, id) {
  if (!profile.scythes.includes(id) || profile.scythe === id) return { ok: false }
  profile.scythe = id
  return { ok: true, id }
}

export function buyZone(profile, i) {
  const zone = ZONES[i]
  if (!zone?.price) return { ok: false, error: 'Not for sale' }
  if (profile.zones.includes(zone.id)) return { ok: false, error: 'Already owned' }
  if (profile.wins < zone.price) return { ok: false, error: 'Not enough Wins', need: zone.price - profile.wins }
  profile.wins -= zone.price
  profile.zones.push(zone.id)
  return { ok: true, name: zone.name }
}

// --- Wins ---------------------------------------------------------------------------------

export function addWins(profile, amount) {
  profile.wins += amount
  profile.stats.totalWins += amount
}

/** What the pad for stage `i` pays you now. */
export const padWins = (profile, i, now) =>
  earned('wins', Math.round(STAGES[i].wins * rebirthWins(profile.rebirths) * (1 + gearBonus(profile, 'wins')) * doubled(profile, 'winsX2', 'wins', now)))

/** Takes the Wins for stage `i`. */
export function takeWins(profile, i, now) {
  const wins = padWins(profile, i, now)
  addWins(profile, wins)
  return { stage: i, wins }
}

/** What a present of `{ wins, stages }` comes to for you: see balance.js, Rewards. */
export const winsOf = (profile, { wins = 0, stages = 0 }) => earned('wins', Math.max(wins, Math.round(stages * (STAGES[profile.stats.best - 1]?.wins ?? 0))))

export const reviveCost = (stage, kind) => Math.max(1, Math.round((STAGES[stage]?.wins ?? 0) * REVIVE[kind]))

// --- Pets ---------------------------------------------------------------------------

/** One of `list` by its weight: [thing, weight]. `luck` makes everything but the first likelier. */
function pick(list, rand, luck = 1) {
  const weights = list.map(([, w], i) => w * (i ? luck : 1))
  let roll = rand() * weights.reduce((a, b) => a + b, 0)
  const i = weights.findIndex((w) => (roll -= w) < 0)
  return list[i < 0 ? 0 : i][0]
}

/** Puts `id` among `worn` if there's room, or in place of the weakest it beats. */
function wear(worn, id, slots, strength) {
  if (worn.includes(id)) return
  if (worn.length < slots) {
    worn.push(id)
    return
  }
  let weakest = 0
  for (let i = 1; i < worn.length; i += 1) if (strength(worn[i]) < strength(worn[weakest])) weakest = i
  if (strength(worn[weakest]) < strength(id)) worn[weakest] = id
}
const toggle = (worn, id, slots) => {
  const at = worn.indexOf(id)
  if (at >= 0) worn.splice(at, 1)
  else if (worn.length < slots) worn.push(id)
  else return false
  return true
}

/** Opens egg `id`. A new pet that beats somebody on the team takes their place. */
export function hatchEgg(profile, id, rand = Math.random) {
  const egg = EGGS.find((e) => e.id === id)
  if (!egg) return { ok: false, error: 'Unknown egg' }
  if (profile.wins < egg.price) return { ok: false, error: 'Not enough Wins', need: egg.price - profile.wins }
  profile.wins -= egg.price
  const pet = pick(egg.pets, rand, luckOf(profile))
  const isNew = !profile.pets[pet]
  profile.pets[pet] = (profile.pets[pet] || 0) + 1
  profile.stats.hatched += 1
  wear(profile.team, pet, PET_SLOTS, (k) => petBonus(profile, k))
  return { ok: true, egg: id, pet, isNew, count: profile.pets[pet] }
}

export const petsByStrength = (profile) => Object.keys(profile.pets).sort((a, b) => petBonus(profile, b) - petBonus(profile, a))

/** Takes pet `id` along, or leaves it at home. */
export const togglePet = (profile, id) => ({ ok: Object.hasOwn(profile.pets, id) && toggle(profile.team, id, PET_SLOTS) })
export function bestTeam(profile) {
  profile.team = petsByStrength(profile).slice(0, PET_SLOTS)
  return { ok: true }
}

// --- Items --------------------------------------------------------------------------------

/** Items that can drop in stage `i`. */
export const dropsOf = (i) => ITEMS.filter((it) => it.from <= i)
const WORTH = { corruption: 1, damage: 0.9, wins: 1.1, health: 0.5 }
const itemWorth = (profile, id) => itemBonus(profile, id) * WORTH[itemById(id).stat]

/** Something from stage `i`, likelier what's found there first. Worn at once if there's room. */
export function dropItem(profile, i, rand = Math.random) {
  const id = pick(
    dropsOf(i).map((it) => [it.id, ITEM_WEIGHTS[it.rarity] * (i - it.from < 4 ? 2 : 1)]),
    rand,
    luckOf(profile),
  )
  const isNew = !profile.items[id]
  profile.items[id] = (profile.items[id] || 0) + 1
  wear(profile.gear, id, GEAR_SLOTS, (k) => itemWorth(profile, k))
  return { id, isNew, count: profile.items[id] }
}

export const toggleItem = (profile, id) => ({ ok: Object.hasOwn(profile.items, id) && toggle(profile.gear, id, GEAR_SLOTS) })
export function bestGear(profile) {
  profile.gear = Object.keys(profile.items).sort((a, b) => itemWorth(profile, b) - itemWorth(profile, a)).slice(0, GEAR_SLOTS)
  return { ok: true }
}

// --- Auras --------------------------------------------------------------------------------

export const auraPrice = (profile) => Math.max(AURA_PRICE, STAGES[profile.stats.best - 1]?.wins ?? 0)

/** Rolls for an aura; the better one stays on. */
export function rollAura(profile, rand = Math.random) {
  const price = auraPrice(profile)
  if (profile.wins < price) return { ok: false, error: 'Not enough Wins', need: price - profile.wins }
  profile.wins -= price
  profile.stats.rolls += 1
  const id = pick(AURAS.map((a) => [a.id, a.chance]), rand, luckOf(profile))
  const isNew = !profile.auras.includes(id)
  if (isNew) profile.auras.push(id)
  if (auraById(id).mult > (auraById(profile.aura)?.mult ?? 0)) profile.aura = id
  return { ok: true, id, isNew }
}

/** Shows aura `id`, or none (''). */
export function wearAura(profile, id) {
  if ((id !== '' && !profile.auras.includes(id)) || profile.aura === id) return { ok: false }
  profile.aura = id
  return { ok: true }
}

// --- Rewards --------------------------------------------------------------------------

export const BOOST_NAMES = { corruption: 'x2 Corruption', wins: 'x2 Wins', damage: 'x2 Damage' }
export const boostLabel = ({ boost, ms }) => (boost ? `${BOOST_NAMES[boost]} ${Math.round(ms / 60000)} min` : '')

/** Applies { wins and stages, boost + ms, pass }. Returns what it came to. */
export function applyGrant(profile, grant, now) {
  const result = { ok: true, wins: 0 }
  if (grant.pass) profile.passes[grant.pass] = true
  if (grant.wins || grant.stages) {
    result.wins = winsOf(profile, grant)
    addWins(profile, result.wins)
  }
  if (grant.boost) profile.boosts[grant.boost] = Math.max(profile.boosts[grant.boost] || 0, now) + grant.ms
  result.label = [result.wins && `+${formatNumber(result.wins)} Wins`, boostLabel(grant)].filter(Boolean).join(' and ')
  return result
}

/**
 * Where the daily rewards stand: `day` (0-6) is the one to claim next, `ready` whether
 * it can be claimed now, `resetsIn` the time left in today (UTC).
 */
export function dailyStatus(profile, now) {
  const today = dayNumber(now)
  const { streak, day } = profile.daily
  const claimed = day >= today - 1 ? streak : 0
  // A finished week starts the next one.
  return { day: claimed % DAILY_REWARDS.length, streak: claimed, ready: day < today, resetsIn: (today + 1) * DAY_MS - now }
}

export function claimDaily(profile, now) {
  const status = dailyStatus(profile, now)
  if (!status.ready) return { ok: false, error: 'Already claimed today' }
  const result = applyGrant(profile, DAILY_REWARDS[status.day], now)
  profile.daily = { streak: status.streak + 1, day: dayNumber(now) }
  return { ...result, day: status.day }
}

/** What gift `index` says on it. */
export const giftLabel = (profile, index) => PLAYTIME_REWARDS[index].label ?? `+${formatNumber(winsOf(profile, PLAYTIME_REWARDS[index].grant))} Wins`

export function playtimeStatus(session, now) {
  const minutes = (now - session.start) / 60000
  return PLAYTIME_REWARDS.map((reward, index) => {
    if (session.playtimeClaimed.includes(index)) return { index, state: 'claimed' }
    if (minutes >= reward.minutes) return { index, state: 'ready' }
    return { index, state: 'locked', unlocksIn: (reward.minutes - minutes) * 60000 }
  })
}

export function claimPlaytime(profile, session, index, now) {
  if (playtimeStatus(session, now)[index]?.state !== 'ready') return { ok: false, error: 'Not ready yet' }
  session.playtimeClaimed.push(index)
  return applyGrant(profile, PLAYTIME_REWARDS[index].grant, now)
}

/** Your scythe went on drinking while you were gone: adds that Corruption, or returns null if there's none. */
export function claimAway(profile, now) {
  const ms = Math.min(AWAY.most, now - profile.lastSeen)
  if (!profile.lastSeen || ms < AWAY.least || !guideDone(profile)) return null
  profile.lastSeen = now
  // (At Infinity no boost is running any more.)
  const { gain, from, level } = addSwings(profile, (ms / SWING_MS) * AWAY.share, Infinity)
  return { ms, gain, from, to: level }
}

// --- Daily quests -------------------------------------------------------------------

/** Hands out today's quests; true if they're new. Not while the guide is still running. */
export function refreshQuests(profile, now) {
  const today = dayNumber(now)
  if (profile.quests.day === today || !guideDone(profile)) return false
  profile.quests = rollQuests(today)
  return true
}

/** Counts `amount` towards quests of `kind`; returns the one that finishes, if any. */
export function countQuest(profile, kind, amount = 1) {
  const quest = profile.quests.list.find((q) => q.kind === kind && q.done < q.goal)
  if (!quest) return null
  quest.done = Math.min(quest.goal, quest.done + amount)
  return quest.done >= quest.goal ? quest : null
}

/** Collects quest `index`, or (past the last) the bonus for having collected them all. */
export function claimQuest(profile, index, now) {
  const { quests } = profile
  const quest = quests.list[index]
  if (quest) {
    if (quest.claimed || quest.done < quest.goal) return { ok: false, error: 'Not done yet' }
    quest.claimed = true
  } else {
    if (index !== quests.list.length || !index || quests.bonus || !quests.list.every((q) => q.claimed)) return { ok: false, error: 'Not done yet' }
    quests.bonus = true
  }
  return applyGrant(profile, quest ? QUEST_PRIZE : QUEST_BONUS, now)
}

/** Buys product `sku` with Wins. `need` is how much is missing, when that's what's wrong. */
export function buyProduct(profile, sku, now) {
  if (!Object.hasOwn(PRODUCTS, sku)) return { ok: false, error: 'Unknown product' }
  const { name, grant, price } = PRODUCTS[sku]
  if (profile.passes[grant.pass]) return { ok: false, error: 'Already owned' }
  if (profile.wins < price) return { ok: false, error: 'Not enough Wins', need: price - profile.wins }
  profile.wins -= price
  return { ...applyGrant(profile, grant, now), name }
}

/** A rewarded ad's prize for `placement`, if it's off cooldown (`session.adAt`). */
export function applyAdReward(profile, session, placement, now) {
  if (!Object.hasOwn(AD_REWARDS, placement)) return { ok: false, error: 'Unknown reward' }
  const reward = AD_REWARDS[placement]
  if (now - (session.adAt[placement] || 0) < reward.cooldownMs) return { ok: false, error: 'Not ready yet' }
  session.adAt[placement] = now
  return { ...applyGrant(profile, reward.grant, now), placement }
}

// --- Tutorial ---------------------------------------------------------------------

export const guideDone = (profile) => profile.tutorialStep >= TUTORIAL.length

/** Moves the tutorial on if `event` is what its step (or an `ahead` one) is waiting for. */
export function advanceTutorial(profile, event) {
  const at = TUTORIAL.findIndex((step, i) => i >= profile.tutorialStep && step.event === event)
  const step = TUTORIAL[at]
  if (!step || (at > profile.tutorialStep && !step.ahead)) return false
  profile.tutorialStep = at + 1
  return true
}
