/**
 * Every number in the game, in one place. The server and the client import the same
 * file, so what the HUD shows is what the server pays.
 *
 * The loop: every swing of your scythe gives Corruption, which is your level and your damage
 * alike -> fight through the stages behind the gate -> step on a pad to take the Wins home ->
 * Wins buy better scythes, eggs and training zones -> rebirth for a bigger multiplier.
 */

const MINUTE = 60 * 1000
export const DAY_MS = 24 * 60 * MINUTE
/** The UTC day `now` falls on. */
export const dayNumber = (now) => Math.floor(now / DAY_MS)

// --- Levels -----------------------------------------------------------------------

/** Corruption from each level to the next: 8, 30, 68, 120, 188, then 12% steeper every level. */
export const levelCost = (level) => Math.round(7.5 * level * level * 1.12 ** Math.max(0, level - 5))

const MAX_LEVEL = 1000
/** LEVEL_AT[n] is the Corruption level n takes in all. */
const LEVEL_AT = [0, 0]
for (let n = 2; n <= MAX_LEVEL; n += 1) LEVEL_AT[n] = LEVEL_AT[n - 1] + levelCost(n - 1)

export const corruptionAt = (level) => LEVEL_AT[Math.min(MAX_LEVEL, Math.max(1, level))]

/** The level `corruption` comes to. */
export function levelOf(corruption) {
  let low = 1
  let high = MAX_LEVEL
  while (low < high) {
    const middle = (low + high + 1) >> 1
    if (LEVEL_AT[middle] <= corruption) low = middle
    else high = middle - 1
  }
  return low
}

// --- Rebirth ----------------------------------------------------------------------

/** The level the next rebirth takes: 3 the first time, then 10, 15, 20.... */
export const rebirthLevel = (rebirths) => (rebirths > 0 ? 5 + 5 * rebirths : 3)
/** Three figures of `n`, no more: what's written is what counts. */
const neat = (n) => {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 2)
  return Math.round(n / step) * step
}
/** x1, x2, x5, x10, x17, x26... and from the tenth on always a quarter more, so that each one is felt. */
export const rebirthMultiplier = (rebirths) => (rebirths < 10 ? rebirths * rebirths + 1 : neat(82 * 1.25 ** (rebirths - 9)))
/** What the pads pay: a tenth more for every rebirth. */
export const rebirthWins = (rebirths) => 1 + rebirths / 10
/** Every so many rebirths there's a present on top: Wins as in Rewards below, and a boost. */
export const REBIRTH_PRIZE = { every: 5, grant: { wins: 100, stages: 10, boost: 'corruption', ms: 5 * MINUTE } }
/** The next rebirth that brings a present. */
export const nextPrize = (rebirths) => (Math.floor(rebirths / REBIRTH_PRIZE.every) + 1) * REBIRTH_PRIZE.every

// --- Walking and swinging -----------------------------------------------------------

/** Metres a second on foot, and what the +5 Speed upgrade adds. */
export const WALK_SPEED = 15
export const EXTRA_SPEED = 5

/** The least time between two swings (ms), and how fast they follow while you hold the button or stand in a training zone. */
export const SWING_MS = 240
/** How far a swing reaches (m), and the special: a whirl all round you. */
export const REACH = 5.6
export const SPECIAL = { ms: 10_000, reach: 11, damage: 4, gain: 8 }
/** A hit does your Corruption in damage, up to this much more. */
export const DAMAGE_SPREAD = 0.15

// --- Scythes ----------------------------------------------------------------------

/**
 * The scythes in order: `add` is the Corruption a swing gives, `price` is Wins. `blade` and
 * `edge` are its main colours (client/src/game/scythes/designs.js has the rest), `slash` the light
 * round it and what it leaves in the air. The first one is yours from the start.
 */
export const SCYTHES = [
  { id: 'farm', name: 'Old Scythe', add: 1, price: 0, blade: '#5fb53a', edge: '#d4f28a', slash: '#d8ffb0' },
  { id: 'ember', name: 'Ember Reaper', add: 2, price: 1, blade: '#ff8a2a', edge: '#ffe36b', slash: '#ffa53a' },
  { id: 'shadow', name: 'Shadow Scythe', add: 5, price: 5, blade: '#4a4658', edge: '#a99cff', slash: '#8f86c8' },
  { id: 'fang', name: 'Night Fang', add: 10, price: 25, blade: '#86ccff', edge: '#ffffff', slash: '#a8e2ff' },
  { id: 'watcher', name: 'The Watcher', add: 25, price: 100, blade: '#9a3cff', edge: '#f0c4ff', slash: '#c25cff' },
  { id: 'grin', name: 'Grinning Edge', add: 60, price: 250, blade: '#e8243c', edge: '#ffd9d0', slash: '#ff4f5e' },
  { id: 'venom', name: 'Venom Jaw', add: 150, price: 750, blade: '#4fae2a', edge: '#e4ff6a', slash: '#a8f03a' },
  { id: 'glacier', name: 'Glacier Horn', add: 400, price: 2500, blade: '#7fe0ff', edge: '#ffffff', slash: '#b4f2ff' },
  { id: 'inferno', name: 'Inferno Maw', add: 1000, price: 8000, blade: '#ff5a1f', edge: '#fff08a', slash: '#ff8a2a' },
  { id: 'storm', name: 'Stormcaller', add: 3000, price: 30_000, blade: '#ffd83a', edge: '#ffffff', slash: '#fff07a' },
  { id: 'soul', name: 'Soul Drinker', add: 8000, price: 150_000, blade: '#7a34d8', edge: '#f0c4ff', slash: '#b45cff' },
  { id: 'blood', name: 'Blood Moon', add: 22_000, price: 750_000, blade: '#c4102a', edge: '#ff9aa4', slash: '#ff2f4a' },
  { id: 'royal', name: 'Royal Executioner', add: 60_000, price: 4_000_000, blade: '#ffc62e', edge: '#fff7c4', slash: '#ffe05c' },
  { id: 'void', name: 'Void Reaper', add: 200_000, price: 2.5e7, blade: '#5a22d8', edge: '#ff7af0', slash: '#a04cff' },
  { id: 'angel', name: 'Fallen Angel', add: 700_000, price: 1.5e8, blade: '#ffffff', edge: '#ffd9f4', slash: '#ffffff' },
  { id: 'corrupted', name: 'Corrupted Scythe', add: 2_500_000, price: 1e9, blade: '#4c0a1e', edge: '#ff3352', slash: '#ff3a56' },
  { id: 'dawn', name: 'Dawnbringer', add: 1e7, price: 4e9, blade: '#ffd86a', edge: '#ffffff', slash: '#fff2a8' },
  { id: 'eclipse', name: 'Eclipse', add: 4e7, price: 2e10, blade: '#241a3c', edge: '#ffb03a', slash: '#ffb84a' },
  { id: 'worldend', name: "World's End", add: 1.6e8, price: 9e10, blade: '#12b8c8', edge: '#ff5af0', slash: '#7af4ff' },
]
export const SCYTHE_INDEX = Object.fromEntries(SCYTHES.map((s, i) => [s.id, i]))
export const scytheById = (id) => SCYTHES[SCYTHE_INDEX[id] ?? 0]

// --- Stages -----------------------------------------------------------------------

/**
 * The way north, stage by stage: `rec` is the Corruption it's meant for, `wins` what the
 * pad behind it pays. `foes` stand in the way, `boss` with a name is one of them, bigger.
 */
export const STAGES = [
  { rec: 10, wins: 1, foes: 3, kind: 'thug' },
  { rec: 50, wins: 3, foes: 3, kind: 'thug' },
  { rec: 300, wins: 10, foes: 3, kind: 'ghoul', boss: 'Ghoul Brute' },
  { rec: 800, wins: 25, foes: 3, kind: 'ghoul', boss: 'Gravekeeper' },
  { rec: 3000, wins: 50, foes: 4, kind: 'ronin' },
  { rec: 15_000, wins: 100, foes: 3, kind: 'ronin', boss: 'Ronin Captain' },
  { rec: 600_000, wins: 400, foes: 5, kind: 'ronin' },
  { rec: 4e7, wins: 1000, foes: 4, kind: 'ronin', boss: 'Iron Shogun' },
  { rec: 6e9, wins: 2500, foes: 5, kind: 'acolyte' },
  { rec: 6e11, wins: 6000, foes: 4, kind: 'acolyte', boss: 'High Acolyte' },
  { rec: 4e13, wins: 15_000, foes: 5, kind: 'monk' },
  { rec: 8e14, wins: 40_000, foes: 4, kind: 'monk', boss: 'Stone Warden' },
  { rec: 1e16, wins: 150_000, foes: 5, kind: 'knight' },
  { rec: 1e17, wins: 400_000, foes: 4, kind: 'knight', boss: 'Crimson Knight' },
  { rec: 8e17, wins: 1_000_000, foes: 5, kind: 'knight' },
  { rec: 7e18, wins: 2_500_000, foes: 4, kind: 'wraith', boss: 'Void Herald' },
  { rec: 6e19, wins: 6_000_000, foes: 5, kind: 'wraith' },
  { rec: 4e20, wins: 15_000_000, foes: 4, kind: 'wraith', boss: 'The Corruptor' },
  { rec: 1.6e21, wins: 3.5e7, foes: 5, kind: 'seraph' },
  { rec: 6e21, wins: 9e7, foes: 4, kind: 'seraph', boss: 'Fallen Seraph' },
  { rec: 2.4e22, wins: 2e8, foes: 5, kind: 'seraph' },
  { rec: 1e23, wins: 4.5e8, foes: 4, kind: 'archon', boss: 'Golden Archon' },
  { rec: 4e23, wins: 1e9, foes: 5, kind: 'archon' },
  { rec: 1.5e24, wins: 2.5e9, foes: 4, kind: 'archon', boss: 'The First Reaper' },
]
/** From this stage on (0 = the first) it's Heaven: whoever has got that far takes the blue portal straight there. */
export const HEAVEN = 18

/** Those who stand in your way: what they're called, and what they look like (client/src/game/actors/people.js). */
export const FOES = {
  thug: { name: 'Thug' },
  ghoul: { name: 'Ghoul' },
  ronin: { name: 'Ronin' },
  acolyte: { name: 'Acolyte' },
  monk: { name: 'Shade Monk' },
  knight: { name: 'Fallen Knight' },
  wraith: { name: 'Wraith' },
  seraph: { name: 'Seraph' },
  archon: { name: 'Archon' },
}

/**
 * Health in hits of somebody with the recommended Corruption. `hit` is what a blow takes off your
 * 100, with the recommended Corruption: with less it's more, by the root of what's missing.
 */
export const FOE = { health: 4, boss: 12, golden: 1.6, hit: 7, bossHit: 15, speed: 7, bossSpeed: 5.5, reach: 2.7, bossReach: 4.6, wind: 0.5, rest: 1.25 }
/** A foe is golden now and then, and pays extra. */
export const GOLDEN_CHANCE = 0.12
/** After a stage: now and then a chest, now and then of these a rare one; so many hits open it. */
export const CHEST = { chance: 0.22, rare: 0.2, hits: 3 }
/** What each pays, in swings of yours and in shares of the stage's Wins. */
export const LOOT = {
  foe: { swings: 3, wins: 0, item: 0.05 },
  boss: { swings: 12, wins: 0.1, item: 0.35 },
  golden: { swings: 15, wins: 0.25, item: 1 },
  chest: { swings: 25, wins: 0.5, item: 1 },
  rare: { swings: 80, wins: 1.5, item: 1 },
}

/** Your health, and how fast it comes back (a second) once nobody has hit you for a while. */
export const HEALTH = 100
export const HEAL = { after: 3000, share: 0.2 }
/** How long you may think about it once you're down (ms), and what getting up again costs, in the stage's Wins. */
export const REVIVE = { ms: 9000, revive: 0.5, skip: 2 }

// --- Training zones -----------------------------------------------------------------

/** Swinging in one of these pays `mult` times as much. The first is open to everybody, the others open with rebirths, or for Wins. */
export const ZONES = [
  { id: 'farm', name: 'Farm Zone', mult: 1.5, rebirths: 0, color: '#8df06a' },
  { id: 'boxing', name: 'Boxing Zone', mult: 3, rebirths: 1, color: '#7fd4ff' },
  { id: 'dojo', name: 'Dojo Zone', mult: 5, rebirths: 3, color: '#ff9a5c' },
  { id: 'forge', name: 'Forge Zone', mult: 8, rebirths: 6, color: '#ffd23a' },
  { id: 'crystal', name: 'Crystal Zone', mult: 12, rebirths: 10, color: '#6ff0ff' },
  { id: 'knight', name: 'Knight Zone', mult: 25, price: 250_000, color: '#c9d4ff' },
  { id: 'golem', name: 'Golem Zone', mult: 50, price: 6_000_000, color: '#ffe04a' },
  { id: 'colossus', name: 'Colossus Zone', mult: 100, price: 8e7, color: '#ff5a6a' },
  { id: 'dragon', name: 'Dragon Zone', mult: 250, price: 1e9, color: '#c25cff' },
]

// --- Rarity -----------------------------------------------------------------------

export const RARITIES = {
  common: { name: 'Common', color: '#d5dbe6' },
  uncommon: { name: 'Uncommon', color: '#7dff6a' },
  rare: { name: 'Rare', color: '#5cc4ff' },
  epic: { name: 'Epic', color: '#c77dff' },
  legendary: { name: 'Legendary', color: '#ffd23a' },
  mythic: { name: 'Mythic', color: '#ff5a6e' },
}

// --- Pets -------------------------------------------------------------------------

/** How many pets walk with you. */
export const PET_SLOTS = 3
/** Each more of the same pet makes it stronger by a quarter, up to so many copies. */
export const PET_STARS = 5

/**
 * `bonus` is the extra Corruption one brings (1 = +100%). How they look is in the client
 * (game/pets/designs.js).
 */
export const PETS = [
  { id: 'bonepup', name: 'Bone Pup', rarity: 'common', bonus: 0.1 },
  { id: 'ghostie', name: 'Ghostie', rarity: 'uncommon', bonus: 0.2 },
  { id: 'bat', name: 'Bat', rarity: 'rare', bonus: 0.4 },
  { id: 'raven', name: 'Raven', rarity: 'uncommon', bonus: 0.5 },
  { id: 'shadecat', name: 'Shade Cat', rarity: 'rare', bonus: 0.7 },
  { id: 'imp', name: 'Imp', rarity: 'epic', bonus: 1 },
  { id: 'bloodfox', name: 'Blood Fox', rarity: 'rare', bonus: 1.2 },
  { id: 'crimsonwolf', name: 'Crimson Wolf', rarity: 'epic', bonus: 1.6 },
  { id: 'hellhound', name: 'Hellhound', rarity: 'legendary', bonus: 2.2 },
  { id: 'voideye', name: 'Void Eye', rarity: 'epic', bonus: 2.8 },
  { id: 'wraithling', name: 'Wraithling', rarity: 'legendary', bonus: 3.6 },
  { id: 'voiddragon', name: 'Void Dragon', rarity: 'mythic', bonus: 6 },
]
export const PET_INDEX = Object.fromEntries(PETS.map((p, i) => [p.id, i]))
export const petById = (id) => PETS[PET_INDEX[id]]

/** The eggs, and how likely (in a hundred) each pet is to be in one. */
export const EGGS = [
  { id: 'grave', name: 'Grave Egg', price: 25, color: '#6df09a', pets: [['bonepup', 50], ['ghostie', 35], ['bat', 15]] },
  { id: 'shadow', name: 'Shadow Egg', price: 3000, color: '#3fc4ff', pets: [['raven', 55], ['shadecat', 33], ['imp', 12]] },
  { id: 'crimson', name: 'Crimson Egg', price: 150_000, color: '#ff3a48', pets: [['bloodfox', 60], ['crimsonwolf', 32], ['hellhound', 8]] },
  { id: 'void', name: 'Void Egg', price: 1e7, color: '#ff4fe8', pets: [['voideye', 65], ['wraithling', 30], ['voiddragon', 5]] },
]

// --- Items ------------------------------------------------------------------------

/** How many you wear at once, and copies that still make one stronger (by a quarter each). */
export const GEAR_SLOTS = 4
export const ITEM_STARS = 5
/** Every different one you've found: this much more Corruption for good. */
export const INDEX_BONUS = 0.01

/**
 * What foes and chests drop, from stage `from` (0 = the first) on. `stat` says what it helps:
 * 'corruption' a swing, 'damage', 'health' or 'wins', by `bonus` (0.1 = +10%).
 */
export const ITEMS = [
  { id: 'bandana', name: 'Thug Bandana', rarity: 'common', from: 0, stat: 'corruption', bonus: 0.05 },
  { id: 'knuckles', name: 'Brass Knuckles', rarity: 'common', from: 0, stat: 'damage', bonus: 0.08 },
  { id: 'bone', name: 'Cursed Bone', rarity: 'uncommon', from: 2, stat: 'corruption', bonus: 0.1 },
  { id: 'lantern', name: 'Grave Lantern', rarity: 'uncommon', from: 2, stat: 'health', bonus: 0.2 },
  { id: 'mask', name: 'Oni Mask', rarity: 'rare', from: 4, stat: 'damage', bonus: 0.2 },
  { id: 'katana', name: 'Broken Katana', rarity: 'rare', from: 4, stat: 'corruption', bonus: 0.2 },
  { id: 'coin', name: 'Shogun Coin', rarity: 'epic', from: 6, stat: 'wins', bonus: 0.15 },
  { id: 'scroll', name: 'Dark Scroll', rarity: 'rare', from: 8, stat: 'corruption', bonus: 0.3 },
  { id: 'beads', name: 'Monk Beads', rarity: 'epic', from: 8, stat: 'health', bonus: 0.5 },
  { id: 'helm', name: 'Crimson Helm', rarity: 'epic', from: 12, stat: 'damage', bonus: 0.4 },
  { id: 'heart', name: 'Void Heart', rarity: 'legendary', from: 14, stat: 'corruption', bonus: 0.6 },
  { id: 'crown', name: "Corruptor's Crown", rarity: 'mythic', from: 16, stat: 'wins', bonus: 0.5 },
  { id: 'feather', name: 'Black Feather', rarity: 'epic', from: 18, stat: 'corruption', bonus: 0.9 },
  { id: 'halo', name: 'Broken Halo', rarity: 'legendary', from: 20, stat: 'damage', bonus: 0.9 },
  { id: 'sun', name: 'Heart of the Sun', rarity: 'mythic', from: 22, stat: 'corruption', bonus: 1.5 },
]
export const ITEM_INDEX = Object.fromEntries(ITEMS.map((it, i) => [it.id, i]))
export const itemById = (id) => ITEMS[ITEM_INDEX[id]]
/** The likelier the commoner. */
export const ITEM_WEIGHTS = { common: 50, uncommon: 30, rare: 16, epic: 7, legendary: 2.5, mythic: 1 }

// --- Auras ------------------------------------------------------------------------

/** What glows round your feet, and multiplies every swing. `chance` is in a hundred a roll. */
export const AURAS = [
  { id: 'shade', name: 'Shade', rarity: 'common', mult: 1.1, chance: 40, color: '#7f86a8' },
  { id: 'frost', name: 'Frost', rarity: 'common', mult: 1.2, chance: 25, color: '#8fe8ff' },
  { id: 'toxic', name: 'Toxic', rarity: 'uncommon', mult: 1.35, chance: 14, color: '#8dff4a' },
  { id: 'ember', name: 'Ember', rarity: 'uncommon', mult: 1.5, chance: 9, color: '#ff9a3a' },
  { id: 'storm', name: 'Storm', rarity: 'rare', mult: 1.75, chance: 6, color: '#fff07a' },
  { id: 'crimson', name: 'Crimson', rarity: 'epic', mult: 2, chance: 3.5, color: '#ff2f4a' },
  { id: 'royal', name: 'Royal', rarity: 'legendary', mult: 2.5, chance: 1.7, color: '#ffd23a' },
  { id: 'void', name: 'Void', rarity: 'legendary', mult: 3.5, chance: 0.65, color: '#a04cff' },
  { id: 'corrupted', name: 'Corrupted', rarity: 'mythic', mult: 5, chance: 0.15, color: '#ff3fe0' },
]
export const auraById = (id) => AURAS.find((a) => a.id === id)
/** A roll costs as much as the best stage you've cleared pays, but never less than this. */
export const AURA_PRICE = 10

// --- The room's boss ------------------------------------------------------------------

/**
 * The room's boss (boss.js): comes `every` so often, for as long as `up`, and is beaten together. Its health is
 * counted in hits, and everybody's hit counts the same: `hits` for the first and `more` for each who joins.
 * `special` is how many the whirl counts for. It goes through its `moves` in that order, over and over.
 */
export const BOSS = {
  first: 3 * MINUTE,
  every: 5 * MINUTE,
  up: 120 * 1000,
  hits: 130,
  more: 80,
  special: 5,
  /** The least hits for a share of the prize. */
  share: 6,
  moves: ['slam', 'slam', 'wave', 'dizzy', 'rain', 'slam', 'wave', 'wave', 'dizzy'],
  /** Each lands `warn` ms after it shows, takes `hit` of your 100, and is followed by `rest` ms of nothing. Circles are `radius` m wide. */
  slam: { warn: 1500, rest: 1300, radius: 4.2, hit: 20 },
  /** (m/s; its rest is as long as it takes to run past everybody.) */
  wave: { warn: 1400, rest: 2300, speed: 13, hit: 16 },
  rain: { warn: 1500, rest: 1000, radius: 2.9, hit: 14, drops: 9, apart: 130 },
  /** Worn out for `ms`: hits count `times` as much. */
  dizzy: { ms: 4500, rest: 900, times: 2 },
  /** Before its first move, on the ground after you fall, unhurt after you're up again, and how long it takes to go down (ms). */
  look: 3200,
  down: 2200,
  safe: 2200,
  dying: 2800,
  /** How far from it you arrive (m). */
  from: 15,
  prize: { stages: 4, wins: 10, boost: 'corruption', ms: 3 * MINUTE },
}
export const BOSSES = [
  { id: 'reaper', name: 'Grim Reaper' },
  { id: 'kraken', name: 'Kraken' },
]

// --- With friends -------------------------------------------------------------------------

/**
 * The Rift: one depth after another, fought side by side. Health is in hits as the boss's is, `hits` at the top and
 * `deeper` more for every depth, `big` times as much for the one at every `boss`th depth; `hit` and `harder` (more of
 * it a depth) do the same for their blows. At most `most` foes at once. `rest` (s) between two depths.
 * Down for `down` ms (`alone` with nobody there), a friend within `near` m gets you up in `help` s.
 */
export const RIFT = {
  hits: 3, deeper: 0.32, big: 5, hit: 0.9, harder: 0.055, most: 9, boss: 5, rest: 3,
  down: 20_000, alone: 9000, near: 3.4, help: 2,
  /** The deepest you've been: this much more Corruption for every depth, for good. */
  power: 0.03,
  prize: { wins: 1, stages: 0.15 },
  bossPrize: { wins: 5, stages: 1 },
  /** Who comes, five depths each, and round again. */
  kinds: [
    { kind: 'thug', boss: 'Ghoul Brute' },
    { kind: 'ghoul', boss: 'Gravekeeper' },
    { kind: 'ronin', boss: 'Iron Shogun' },
    { kind: 'acolyte', boss: 'High Acolyte' },
    { kind: 'monk', boss: 'Stone Warden' },
    { kind: 'knight', boss: 'Crimson Knight' },
    { kind: 'wraith', boss: 'The Corruptor' },
    { kind: 'seraph', boss: 'Fallen Seraph' },
    { kind: 'archon', boss: 'The First Reaper' },
  ],
}

/**
 * Friends against friends: `goal` knockouts win, or the most of them after `ms`. A hit takes `hit` of whoever's health it
 * is, the whirl `special`; `front` is how far to the side still counts as in front of you (the cosine).
 */
export const BATTLE = {
  ready: 4000, ms: 90_000, rest: 6000, goal: 5, down: 2500, safe: 1500,
  hit: 0.12, special: 0.3, front: 0.1,
  prize: { wins: 5, stages: 0.5 },
  share: { wins: 1, stages: 0.15 },
}

// --- Rewards ----------------------------------------------------------------------

/*
 * Wins given away are worth `stages` of the best stage you've cleared, and never less than
 * `wins`: a present stays one however far you've got (logic.js winsOf).
 */

/** Seven days in a row; missing one starts again from day 1. */
export const DAILY_REWARDS = [
  { wins: 10, stages: 1 },
  { wins: 20, stages: 1.5, boost: 'corruption', ms: 10 * MINUTE },
  { wins: 40, stages: 2 },
  { wins: 75, stages: 2.5, boost: 'damage', ms: 10 * MINUTE },
  { wins: 150, stages: 4 },
  { wins: 250, stages: 5, boost: 'wins', ms: 10 * MINUTE },
  { wins: 750, stages: 12, boost: 'corruption', ms: 30 * MINUTE, tag: 'JACKPOT!' },
]

/** The free gift: one more every few minutes played this visit. */
export const PLAYTIME_REWARDS = [
  { minutes: 1, icon: 'trophy', grant: { wins: 3, stages: 0.3 } },
  { minutes: 3, label: 'x2 Corruption 3m', icon: 'corruption', grant: { boost: 'corruption', ms: 3 * MINUTE } },
  { minutes: 6, icon: 'trophy', grant: { wins: 10, stages: 0.6 } },
  { minutes: 10, label: 'x2 Damage 5m', icon: 'damage', grant: { boost: 'damage', ms: 5 * MINUTE } },
  { minutes: 15, icon: 'trophy', grant: { wins: 25, stages: 1 } },
  { minutes: 25, label: 'x2 Wins 5m', icon: 'wins', grant: { boost: 'wins', ms: 5 * MINUTE } },
  { minutes: 40, icon: 'trophy', grant: { wins: 60, stages: 2 } },
  { minutes: 60, label: 'x2 Corruption 15m', icon: 'corruption', grant: { boost: 'corruption', ms: 15 * MINUTE } },
]

/** Your scythe keeps drinking while you're away: `share` of what swinging all the while would have made, up to `most` ms. */
export const AWAY = { least: 10 * MINUTE, most: 8 * 60 * MINUTE, share: 0.025 }

// --- For sale ---------------------------------------------------------------------

/** What the store sells, by sku. All of it for Wins. */
export const PRODUCTS = {
  speed: { name: '+5 Speed', blurb: 'Run faster, forever', icon: 'speed', price: 150, grant: { pass: 'speed' } },
  corruption_x2: { name: 'x2 Corruption', blurb: 'Twice the Corruption from every swing, forever', icon: 'corruption', price: 600, grant: { pass: 'corruptionX2' } },
  wins_x2: { name: 'x2 Wins', blurb: 'Twice the Wins from every pad, forever', icon: 'wins', price: 4000, grant: { pass: 'winsX2' } },
  damage_x2: { name: 'x2 Damage', blurb: 'Every hit does twice as much, forever', icon: 'damage', price: 40_000, grant: { pass: 'damageX2' } },
  luck: { name: 'x2 Luck', blurb: 'Twice the chance of rare pets, auras and items', icon: 'luck', price: 120_000, grant: { pass: 'luck' } },
  auto_rebirth: { name: 'Auto Rebirth', blurb: 'Rebirths by itself as soon as you can, forever', icon: 'rebirth', price: 500_000, grant: { pass: 'autoRebirth' } },
}

/** Every permanent unlock a product can turn on. */
export const PASSES = [...new Set(Object.values(PRODUCTS).map((p) => p.grant.pass))]

/** Rewarded ads (Boxity), in the store. */
export const AD_REWARDS = {
  'corruption-boost': { label: 'x2 Corruption 3m', icon: 'corruption', grant: { boost: 'corruption', ms: 3 * MINUTE }, cooldownMs: 3 * MINUTE },
  'wins-boost': { label: 'x2 Wins 3m', icon: 'wins', grant: { boost: 'wins', ms: 3 * MINUTE }, cooldownMs: 3 * MINUTE },
}
export const BOOSTS = ['corruption', 'wins', 'damage']

// --- Tutorial ---------------------------------------------------------------------

/** Swings a new player makes before the first fight. */
export const FIRST_SWINGS = 10
/**
 * The guide for new players, once. `event` is what completes each step (session.js). Doing
 * an `ahead` one early skips the guide on to there: it never asks for what's been done.
 */
export const TUTORIAL = [
  { id: 'swing', text: 'Click to swing your scythe!', touch: 'Hold to swing, drag to turn!', event: 'swung' },
  { id: 'train', text: 'Stand on Training Pad 1!', event: 'trained' },
  { id: 'stage', text: 'Go to Stage 1!', event: 'cleared', ahead: true },
  { id: 'pad', text: 'Step on the yellow pad to take your Win!', event: 'won', ahead: true },
  { id: 'buy', text: 'Walk onto the scythe to buy it!', event: 'scythe', ahead: true },
  { id: 'rebirth', text: 'Train to level 3 and rebirth!', event: 'rebirth', ahead: true },
]
