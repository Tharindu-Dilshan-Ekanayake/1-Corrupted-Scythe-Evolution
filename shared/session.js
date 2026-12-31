import { CHEST, EGGS, FIRST_SWINGS, HEAVEN, HEAL, LOOT, REACH, REVIVE, SCYTHES, SPECIAL, STAGES, SWING_MS, DAMAGE_SPREAD, ZONES } from './balance.js'
import { blowOf, createChest, createWave, foesLeft, girth, isFoe, stepWave } from './combat.js'
import { knob } from './knobs.js'
import {
  addSwings,
  addWins,
  advanceTutorial,
  applyAdReward,
  applyRebirth,
  bestGear,
  bestTeam,
  buyProduct,
  buyScythe,
  buyZone,
  canRebirth,
  claimAway,
  claimDaily,
  claimPlaytime,
  claimQuest,
  countQuest,
  createSession,
  dropItem,
  hatchEgg,
  hitDamage,
  isZoneOpen,
  luckOf,
  maxHealth,
  padWins,
  refreshQuests,
  reviveCost,
  rollAura,
  takeWins,
  toggleItem,
  togglePet,
  useScythe,
  wearAura,
} from './logic.js'
import { beforeZone, eggAt, inRift, isAway, LOBBY, northOf, padAt, portalAt, SPAWN, stageAt, stageStart, standAt, zoneAt } from './world.js'

/** How far off an egg still counts as at it, and a foe as in reach (network lag). */
const SLACK = 1.5
/** Swings may come this much early (ms): the network bunches them up. */
const EARLY = 60
/** Quests under way are sent this often at most (ms); a finished one at once. */
const QUEST_NEWS_MS = 2000

/** Down where you're up again by yourself: before the boss, and among friends. */
const ownWay = ({ where }) => where === 'battle' || where === 'arena'

/**
 * One player's authoritative session: validates intents, pays Corruption and Wins, runs the
 * wave you're fighting, and reports what happened through `emit`.
 *
 * Transport-agnostic on purpose. The Colyseus room wraps one of these per client; the
 * offline mode wraps one for the local player. Either way the same rules run. What a whole
 * room shares (its boss, the Rift, the battle) is in arena.js, which the host hands over as `arena`.
 *
 * Events emitted (type, payload):
 * - 'profile' { profile, session }  full state, after anything structural
 * - 'swung'   { gain, corruption, level, from, special, hits: [id, damage, hp][], boss }
 * - 'wave'    { open, wave }  how far you may walk, and who waits in the stage you've come to (null: nobody)
 * - 'loot'    { from, gain, wins, item?, x, z }  what somebody dropped
 * - 'cleared' { stage, open, chest? }  the wall behind the wave is gone
 * - 'hurt'    { hp, max }  'healed' { hp, max }
 * - 'died'    { stage, ms, revive, skip }  down; what getting up and going on costs
 * - 'revived' { hp, max }
 * - 'place'   { x, y, z, yaw, why }  the game moved you ('home', 'boss'...)
 * - 'won'     { stage, wins }
 * - 'bought' { id }, 'hatched' {...}, 'aura' { id, isNew }, 'rebirth' {...}, 'reward' { label }
 * - 'refused' { reason: 'wins', need }
 * - 'away'    { ms, gain, from, to }
 * - 'quests'  { quests, finished? }
 */
export class PlayerSession {
  /**
   * @param {object} profile normalized profile (see logic.normalizeProfile)
   * @param {{ now: number, emit: (type: string, payload?: object) => void,
   *           getPosition: () => {x: number, y: number, z: number},
   *           onPlace?: (at: {x: number, y: number, z: number}) => void, rand?: () => number }} options
   */
  constructor(profile, { now, emit, getPosition, onPlace = () => {}, rand = Math.random }) {
    this.profile = profile
    this.session = createSession(now)
    this.emit = emit
    this.getPosition = getPosition
    this.onPlace = onPlace
    this.rand = rand
    this.dirty = false
    /** Set by the room: its boss. */
    this.arena = null

    /** Stages cleared since you left home, and the wave in the one you're at. */
    this.open = 0
    this.wave = null
    this.health = maxHealth(profile)
    this.hurtAt = -Infinity
    this.healNewsAt = 0
    /** Down: { stage, until }. */
    this.down = null
    this.swungAt = -Infinity
    this.specialAt = -Infinity
    /** Swings and whirls so far: everybody else sees them as counters that go up. */
    this.swings = 0
    this.whirls = 0
    this.stand = -1
    this.questNews = false
    this.questNewsAt = 0
    refreshQuests(profile, now)
  }

  /** Back after a while: what your scythe drank meanwhile. Call once, when they can hear it. */
  welcome(now) {
    const away = claimAway(this.profile, now)
    if (!away) return
    this.sendProfile()
    this.emit('away', away)
  }

  sendProfile() {
    this.dirty = false
    this.emit('profile', { profile: this.profile, session: this.session })
  }

  sendWave() {
    this.emit('wave', { open: this.open, wave: this.wave })
  }

  /** Everything a client that lost the connection for a moment has to know again. */
  resume() {
    this.sendProfile()
    this.sendWave()
    this.emit('healed', { hp: Math.ceil(this.health), max: maxHealth(this.profile) })
  }

  /** The furthest north you may be. */
  get north() {
    return northOf(this.open)
  }

  /** True if that was what the guide was waiting for. */
  tutorial(event) {
    const moved = advanceTutorial(this.profile, event)
    if (moved) this.dirty = true
    return moved
  }

  // --- Intents ---------------------------------------------------------------------

  /** Dispatches one client message. Unknown types are ignored. */
  handle(type, payload = {}, now) {
    if (!Object.hasOwn(this.handlers, type)) return
    this.handlers[type].call(this, payload || {}, now)
    if (this.dirty) this.sendProfile()
  }

  handlers = {
    swing(_payload, now) {
      if (this.down || now - this.swungAt < SWING_MS - EARLY) return
      this.swungAt = now
      this.swings += 1
      this.strike(now, false)
    },

    /** The whirl: everybody round you, and a gulp of Corruption. */
    special(_payload, now) {
      if (this.down || now - this.specialAt < SPECIAL.ms - EARLY) return
      this.specialAt = now
      this.whirls += 1
      this.strike(now, true)
    },

    /** Down, and up again on the spot. */
    revive(_payload, now) {
      if (!this.down || ownWay(this.down) || !this.pay(reviveCost(this.down.stage, 'revive'))) return
      this.getUp(now)
    },

    /** Down, and through the wall. */
    skip(_payload, now) {
      if (!this.down || this.down.where || !this.pay(reviveCost(this.down.stage, 'skip'))) return
      this.getUp(now)
      if (this.wave) this.clear(now, false)
    },

    giveUp(_payload, now) {
      if (this.down && !ownWay(this.down)) this.goHome('home', now)
    },

    /** Home by yourself: whatever you cleared is lost. */
    home(_payload, now) {
      if (!this.down) this.goHome('home', now)
    },

    /** Takes scythe `id`, owned, in your hand. */
    use({ id }) {
      if (useScythe(this.profile, id).ok) this.dirty = true
    },

    /** Opens the egg you're standing at. */
    hatch({ id }, now) {
      const p = this.getPosition()
      const egg = eggAt(p.x, p.z, SLACK)
      if (egg < 0 || EGGS[egg].id !== id) return
      const { ok, ...result } = hatchEgg(this.profile, id, this.rand)
      if (!ok) return this.refuse(result)
      this.dirty = true
      this.emit('hatched', result)
      this.quest('hatch', 1, now)
    },

    /** Buys the training zone you're standing in. */
    zone({ index }) {
      const p = this.getPosition()
      if (zoneAt(p.x, p.z, SLACK) !== Number(index)) return
      const result = buyZone(this.profile, Number(index))
      if (!result.ok) return this.refuse(result)
      this.dirty = true
      this.emit('reward', { label: `${result.name} unlocked` })
    },

    /** Takes pet `id` along or leaves it; the three strongest without one. */
    pet({ id }) {
      if ((id ? togglePet(this.profile, id) : bestTeam(this.profile)).ok) this.dirty = true
    },

    /** Puts item `id` on or off; the best ones without one. */
    gear({ id }) {
      if ((id ? toggleItem(this.profile, id) : bestGear(this.profile)).ok) this.dirty = true
    },

    rollAura() {
      const { ok, ...result } = rollAura(this.profile, this.rand)
      if (!ok) return this.refuse(result)
      this.dirty = true
      this.emit('aura', result)
    },

    aura({ id }) {
      if (wearAura(this.profile, id).ok) this.dirty = true
    },

    /** Buys product `sku`, with Wins. */
    buy({ sku }, now) {
      const result = buyProduct(this.profile, sku, now)
      if (!result.ok) return this.refuse(result)
      this.dirty = true
      this.emit('reward', { label: result.name })
    },

    rebirth(_payload, now) {
      this.rebirth(now)
    },

    /** Through the portal to the room's boss, from wherever you are. */
    boss(_payload, now) {
      if (!this.down) this.arena?.join(this, now)
    },

    /** Down into the Rift with whoever is there, and into the fight against each other. */
    rift() {
      if (!this.down) this.arena?.rift.join(this)
    },
    battle(_payload, now) {
      if (!this.down) this.arena?.battle.join(this, now)
    },

    claimDaily(_payload, now) {
      this.reward(claimDaily(this.profile, now))
    },

    claimPlaytime({ index }, now) {
      const result = claimPlaytime(this.profile, this.session, Number(index), now)
      this.reward(result)
      if (result.ok) this.quest('gifts', 1, now)
    },

    claimQuest({ index }, now) {
      this.reward(claimQuest(this.profile, Number(index), now))
    },
  }

  /** Takes `price` Wins, or says how many are missing. */
  pay(price) {
    if (this.profile.wins < price) {
      this.refuse({ need: price - this.profile.wins })
      return false
    }
    this.profile.wins -= price
    this.dirty = true
    return true
  }

  // --- Fighting ----------------------------------------------------------------------

  /** One swing: Corruption for you, and what it hits. */
  strike(now, special) {
    const { profile } = this
    const p = this.getPosition()
    const zone = zoneAt(p.x, p.z)
    const open = isZoneOpen(profile, zone)
    const hits = []
    if (this.wave && !isAway(p.x)) {
      const reach = (special ? SPECIAL.reach : REACH) + SLACK
      const base = hitDamage(profile, now) * (special ? SPECIAL.damage : 1)
      for (const f of this.wave.foes) {
        if (f.hp <= 0 || Math.hypot(f.x - p.x, f.z - p.z) > reach + girth(f)) continue
        const damage = isFoe(f) ? Math.round(base * (1 + this.rand() * DAMAGE_SPREAD)) : 1
        f.hp = Math.max(0, f.hp - damage)
        hits.push([f.id, damage, f.hp])
      }
    }
    const { gain, from, level } = addSwings(profile, special ? SPECIAL.gain : 1, now, open ? zone : -1)
    profile.stats.swings += 1
    // (Of the room's boss: how many hits that was.)
    const boss = isAway(p.x) ? (this.arena?.struck(this, special, now, hits) ?? 0) : 0
    this.emit('swung', { gain, corruption: profile.corruption, level, from, special, hits, boss })
    this.quest('swing', 1, now)
    if (profile.stats.swings >= FIRST_SWINGS) this.tutorial('swung')
    if (open) this.tutorial('trained')
    if (inRift(p.x)) this.arena?.rift.paid(this, hits, now)
    else for (const [id, , hp] of hits) if (hp <= 0) this.felled(this.wave.foes[id], now)
    if (profile.passes.autoRebirth && canRebirth(profile) && !this.wave && !isAway(p.x)) this.rebirth(now)
  }

  /** `foe` is down: what it drops, and the way on once it was the last. */
  felled(foe, now) {
    const { wave } = this
    if (!wave) return
    const kind = foe.kind === 'chest' ? (foe.golden ? 'rare' : 'chest') : foe.boss ? 'boss' : foe.golden ? 'golden' : 'foe'
    this.loot(kind, wave.stage, foe, now)
    if (foe.kind === 'chest') return
    this.count(foe, now)
    if (this.open === wave.stage && !foesLeft(wave)) this.clear(now, true)
  }

  /** One more of them down. */
  count(foe, now) {
    this.profile.stats.kills += 1
    this.quest('kill', 1, now)
    if (!foe.boss) return
    this.profile.stats.bosses += 1
    this.quest('boss', 1, now)
  }

  /** One in the Rift, by your hand: it drops what one in your best stage would. */
  felledTogether(kind, foe, now) {
    this.count(foe, now)
    this.loot(kind, Math.max(0, this.profile.stats.best - 1), foe, now)
  }

  loot(kind, stage, { x, z }, now) {
    const { profile } = this
    const { swings, wins: share, item: chance } = LOOT[kind]
    const { gain, from, level } = addSwings(profile, swings, now)
    const wins = share ? Math.max(1, Math.round(padWins(profile, stage, now) * share)) : 0
    if (wins) addWins(profile, wins)
    const item = this.rand() < chance * luckOf(profile) ? dropItem(profile, stage, this.rand) : undefined
    this.emit('loot', { from: kind, gain, corruption: profile.corruption, wins, total: profile.wins, item, x, z, level, was: from })
    if (!item) return
    this.dirty = true
    this.quest('item', 1, now)
  }

  /** The wave is beaten: the wall opens, and there may be a chest. */
  clear(now, fought) {
    const { profile, wave } = this
    const { stage } = wave
    for (const f of wave.foes) f.hp = 0
    this.open = stage + 1
    profile.stats.clears += 1
    if (this.open > profile.stats.best) {
      profile.stats.best = this.open
      this.dirty = true
    }
    let chest
    if (fought && this.rand() < CHEST.chance * luckOf(profile)) {
      chest = createChest(wave, this.rand() < CHEST.rare)
      wave.foes.push(chest)
    }
    this.emit('cleared', { stage, open: this.open, chest })
    this.quest('clear', 1, now)
    this.tutorial('cleared')
  }

  /** `amount` off your health, from anything. */
  hurt(amount, now) {
    if (this.down) return
    this.health = Math.max(0, this.health - amount)
    this.hurtAt = now
    this.emit('hurt', { hp: Math.ceil(this.health), max: maxHealth(this.profile) })
    if (this.health > 0) return
    if (this.arena?.fell(this, now)) return
    const stage = this.wave?.stage ?? 0
    this.down = { stage, until: now + REVIVE.ms }
    this.emit('died', { stage, ms: REVIVE.ms, revive: reviveCost(stage, 'revive'), skip: reviveCost(stage, 'skip') })
  }

  getUp(now) {
    this.down = null
    this.health = maxHealth(this.profile)
    // A moment to get your breath back.
    for (const f of this.wave?.foes ?? []) {
      f.wind = 0
      f.rest = 2
    }
    this.hurtAt = now
    this.emit('revived', { hp: this.health, max: this.health })
  }

  /** Puts you somewhere else, every wave behind you forgotten but the first `open`. */
  place(x, z, yaw, why, open = 0) {
    this.open = open
    this.wave = null
    this.stand = -1
    this.down = null
    this.health = maxHealth(this.profile)
    this.onPlace({ x, y: 0, z })
    this.sendWave()
    this.emit('place', { x, y: 0, z, yaw, why, hp: this.health, max: this.health })
  }

  goHome(why) {
    this.place(SPAWN.x + (this.rand() - 0.5) * 5, SPAWN.z + (this.rand() - 0.5) * 2, Math.PI, why)
  }

  rebirth(now) {
    const result = applyRebirth(this.profile, now)
    if (!result.ok) return
    this.dirty = true
    this.emit('rebirth', result)
    this.tutorial('rebirth')
    if (this.open || this.wave) this.goHome('rebirth', now)
  }

  // --- Granted by the host, never by a client message --------------------------------

  /** A rewarded ad the host has verified with Boxity. */
  grantAdReward(placement, now) {
    const result = applyAdReward(this.profile, this.session, placement, now)
    this.reward(result)
    if (this.dirty) this.sendProfile()
    return result
  }

  /** Something a quest might be about. */
  quest(kind, amount, now) {
    const { quests } = this.profile
    if (!quests.list.some((q) => q.kind === kind && q.done < q.goal)) return
    const finished = countQuest(this.profile, kind, amount)
    this.questNews = true
    if (finished) this.sendQuests(now, finished)
  }

  sendQuests(now, finished) {
    this.questNews = false
    this.questNewsAt = now
    this.emit('quests', { quests: this.profile.quests, finished })
  }

  /** Says how many Wins are missing, if that's all that was wrong. */
  refuse({ need }) {
    if (need) this.emit('refused', { reason: 'wins', need })
  }

  reward(result) {
    if (!result?.ok) return
    this.dirty = true
    this.emit('reward', { label: result.label })
  }

  // --- Simulation ------------------------------------------------------------------

  /** Runs `dt` seconds. */
  tick(dt, now) {
    const { profile } = this
    const p = this.getPosition()
    profile.stats.playtime += dt

    if (this.down) {
      if (now >= this.down.until) this.goHome('home', now)
    } else if (!isAway(p.x)) {
      const stage = stageAt(p.z)
      if (stage >= 0) this.tickStage(stage, p, dt, now)
      else this.tickLobby(p, dt, now)
    }
    this.heal(dt, now)

    if (refreshQuests(profile, now)) this.dirty = true
    if (this.questNews && now - this.questNewsAt > QUEST_NEWS_MS) this.sendQuests(now)
    if (this.dirty) this.sendProfile()
  }

  tickStage(stage, p, dt, now) {
    if (stage === this.open && stage < STAGES.length && this.wave?.stage !== stage) {
      this.wave = createWave(stage, this.rand, knob('goldenRush'))
      this.sendWave()
    }
    if (this.wave) {
      stepWave(this.wave, dt, p.x, p.z, (foe) => this.hurt(blowOf(foe, STAGES[this.wave.stage].rec, this.profile.corruption), now))
      if (this.down) return
    }
    // On a pad: the Wins are yours, and home you go.
    const pad = padAt(p.x, p.z)
    if (pad < 0 || pad >= this.open) return
    const result = takeWins(this.profile, pad, now)
    this.dirty = true
    this.goHome('won', now)
    this.emit('won', result)
    this.tutorial('won')
  }

  tickLobby(p, dt, now) {
    // Walking onto a scythe buys it, or takes it in your hand.
    const stand = standAt(p.x, p.z)
    if (stand !== this.stand) {
      this.stand = stand
      if (stand >= 0) this.stepOn(SCYTHES[stand + 1].id)
    }
    const zone = zoneAt(p.x, p.z)
    if (isZoneOpen(this.profile, zone) && now - this.swungAt < 1500) this.quest('train', dt / 60, now)
    const portal = portalAt(p.x, p.z)
    if (portal) this.through(portal.id, now)
  }

  /** Where each of the lobby's portals takes you. */
  through(id, now) {
    if (id === 'boss') this.arena?.join(this, now)
    // (At the friends' one a card asks what you want.)
    else if (id === 'friends') return
    else if (id === 'stages') {
      // Past the last of the old stages it goes straight up to the first of the new ones.
      // (That far in, between the pads: none of the dark floor before it is in sight.)
      const high = this.profile.stats.best >= HEAVEN
      this.place(0, high ? stageStart(HEAVEN) - 7 : LOBBY.minZ - 3, Math.PI, 'portal', high ? HEAVEN : 0)
    }
    else {
      // The zone that pays the most of those open to you.
      const best = ZONES.reduce((a, zone, i) => (isZoneOpen(this.profile, i) && zone.mult > ZONES[a].mult ? i : a), 0)
      const { x, z } = beforeZone(best, 3)
      this.place(x, z, Math.PI / 2, 'portal')
    }
  }

  stepOn(id) {
    const { profile } = this
    if (profile.scythes.includes(id)) {
      if (useScythe(profile, id).ok) this.dirty = true
      return
    }
    const result = buyScythe(profile, id)
    if (!result.ok) return this.refuse(result)
    this.dirty = true
    this.emit('bought', { id })
    this.tutorial('scythe')
  }

  heal(dt, now) {
    const max = maxHealth(this.profile)
    if (this.down || this.health >= max || now - this.hurtAt < HEAL.after) return
    this.health = Math.min(max, this.health + max * HEAL.share * dt)
    if (now - this.healNewsAt < 400 && this.health < max) return
    this.healNewsAt = now
    this.emit('healed', { hp: Math.ceil(this.health), max })
  }
}
