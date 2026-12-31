import assert from 'node:assert/strict'
import { test } from 'node:test'

import { Arena } from '../../shared/arena.js'
import { AD_REWARDS, AURAS, AWAY, BATTLE, BOSS, HEAVEN, RIFT, corruptionAt, DAILY_REWARDS, DAY_MS, EGGS, FIRST_SWINGS, GEAR_SLOTS, ITEMS, levelCost, levelOf, PASSES, PETS, PLAYTIME_REWARDS, nextPrize, PRODUCTS, REBIRTH_PRIZE, rebirthLevel, rebirthMultiplier, REVIVE, SCYTHES, SPECIAL, STAGES, SWING_MS, WALK_SPEED, ZONES } from '../../shared/balance.js'
import { blowOf, createWave, foesLeft, stepWave } from '../../shared/combat.js'
import { EMOTES, emoteId } from '../../shared/emotes.js'
import { addSwings, applyAdReward, applyRebirth, bestTeam, buyProduct, buyScythe, buyZone, canRebirth, claimAway, claimDaily, claimPlaytime, claimQuest, countQuest, createProfile, createSession, dropItem, dropsOf, guideDone, hatchEgg, isZoneOpen, levelStatus, luckOf, maxHealth, normalizeProfile, padWins, petBonus, refreshQuests, rollAura, swingGain, takeWins, toggleItem, togglePet, useScythe } from '../../shared/logic.js'
import { createMover, stepMover } from '../../shared/mover.js'
import { PlayerSession } from '../../shared/session.js'
import { ARENA, BATTLE_AT, beforeZone, EGG_STANDS, eggAt, GATE, groundAt, inArena, inBattle, inRift, RIFT_AT, keepInside, LOBBY, PAD, padAt, padZ, PEN, PORTAL, portalAt, PORTALS, ROAD, SCYTHE_STANDS, SHELF, SOLIDS, SPAWN, STAGE, stageAt, stageStart, standAt, wallZ, ZONE_SPOTS, zoneAt } from '../../shared/world.js'

const NOW = 1_800_000_000_000
/** Somebody past the guide. */
const done = (p) => Object.assign(p, { tutorialStep: 99 })

// --- Numbers -------------------------------------------------------------------------------

test('levels take what they take in the video', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(levelCost), [8, 30, 68, 120, 188, 302, 461, 674])
  assert.deepEqual([levelOf(0), levelOf(7), levelOf(8), levelOf(38), levelOf(1e300)], [1, 1, 2, 3, 1000])
  for (const n of [2, 9, 40, 250]) assert.deepEqual([levelOf(corruptionAt(n)), levelOf(corruptionAt(n) * (1 - 1e-9) - 1)], [n, n - 1])
  assert.deepEqual([0, 1, 2, 3].map(rebirthLevel), [3, 10, 15, 20])
  assert.deepEqual([0, 1, 2, 3].map(rebirthMultiplier), [1, 2, 5, 10])
})

test('scythes, stages, zones and eggs only ever get better', () => {
  for (let i = 1; i < SCYTHES.length; i += 1) assert.ok(SCYTHES[i].price > SCYTHES[i - 1].price && SCYTHES[i].add > SCYTHES[i - 1].add, SCYTHES[i].id)
  for (let i = 1; i < STAGES.length; i += 1) assert.ok(STAGES[i].rec > STAGES[i - 1].rec && STAGES[i].wins > STAGES[i - 1].wins, `stage ${i + 1}`)
  for (let i = 1; i < ZONES.length; i += 1) assert.ok(ZONES[i].mult > ZONES[i - 1].mult)
  for (let i = 1; i < EGGS.length; i += 1) assert.ok(EGGS[i].price > EGGS[i - 1].price)
  for (const e of EGGS) assert.ok(e.pets.every(([id]) => PETS.some((p) => p.id === id)))
  assert.equal(new Set(EGGS.flatMap((e) => e.pets.map(([id]) => id))).size, PETS.length)
  assert.ok(Math.abs(AURAS.reduce((a, b) => a + b.chance, 0) - 100) < 0.01)
  for (let i = 0; i < STAGES.length; i += 1) assert.ok(dropsOf(i).length)
})

test('a swing is worth more with a better scythe, zone, pets, rebirths and boosts', () => {
  const p = createProfile('a', 'A')
  assert.equal(swingGain(p, NOW), 1)
  p.scythes.push('fang')
  assert.ok(useScythe(p, 'fang').ok)
  assert.equal(swingGain(p, NOW), 10)
  assert.deepEqual([swingGain(p, NOW, 0), swingGain(p, NOW, 1)], [15, 10], 'the first zone is open, the second still closed')
  p.rebirths = 1
  assert.equal(swingGain(p, NOW, 0), 30, 'x2 for the rebirth, x1.5 for the farm')
  p.pets = { imp: 1 }
  p.team = ['imp']
  assert.equal(swingGain(p, NOW, 0), 60)
  p.passes.corruptionX2 = true
  p.boosts.corruption = NOW + 1000
  assert.equal(swingGain(p, NOW, 0), 240)
  assert.equal(swingGain(p, NOW + 2000, 0), 120)
  assert.equal(useScythe(p, 'void').ok, false)
})

test('rebirth: back to nothing, but stronger', () => {
  const p = createProfile('a', 'A')
  assert.equal(applyRebirth(p).ok, false)
  p.corruption = corruptionAt(3)
  p.wins = 9
  assert.ok(canRebirth(p))
  assert.deepEqual(applyRebirth(p), { ok: true, rebirths: 1, multiplier: 2, zone: 'Boxing Zone', prize: null })
  assert.deepEqual([p.corruption, p.wins, levelStatus(p).level, canRebirth(p)], [0, 9, 1, false])
})

test('every rebirth is felt: Corruption, Wins, and now and then a present', () => {
  for (let r = 0; r < 100; r += 1) assert.ok(rebirthMultiplier(r + 1) / rebirthMultiplier(r) > 1.23, `rebirth ${r + 1}`)
  const p = createProfile('a', 'A')
  assert.equal(padWins(p, 5, NOW), STAGES[5].wins)
  Object.assign(p, { rebirths: 4, corruption: corruptionAt(rebirthLevel(4)) })
  p.stats.best = 6
  const { prize } = applyRebirth(p, NOW)
  assert.equal(p.wins, STAGES[5].wins * REBIRTH_PRIZE.grant.stages)
  assert.ok(prize.includes('Wins') && p.boosts.corruption > NOW)
  assert.equal(padWins(p, 5, NOW), STAGES[5].wins * 1.5)
  assert.deepEqual([0, 4, 5, 9].map(nextPrize), [5, 5, 10, 10])
})

test('buying: only with enough Wins, only once', () => {
  const p = createProfile('a', 'A')
  assert.equal(buyScythe(p, 'ember').need, 1)
  p.wins = 6
  assert.ok(buyScythe(p, 'ember').ok)
  assert.equal(buyScythe(p, 'ember').ok, false)
  assert.ok(buyScythe(p, 'shadow').ok)
  assert.deepEqual([p.wins, p.scythe], [0, 'shadow'])
  assert.equal(buyScythe(p, 'constructor').ok, false)
  assert.equal(buyZone(p, 0).ok, false, 'open to everybody')
  assert.deepEqual([0, 1].map((i) => isZoneOpen(createProfile('n', 'N'), i)), [true, false])
  p.wins = ZONES[5].price
  assert.ok(buyZone(p, 5).ok)
  assert.equal(buyZone(p, 5).ok, false)
  for (const sku of Object.keys(PRODUCTS)) {
    p.wins = PRODUCTS[sku].price - 1
    assert.equal(buyProduct(p, sku, NOW).need, 1)
    p.wins += 1
    assert.ok(buyProduct(p, sku, NOW).ok)
    assert.equal(buyProduct(p, sku, NOW).ok, false)
  }
  assert.deepEqual(Object.keys(p.passes).sort(), [...PASSES].sort())
  assert.equal(buyProduct(p, 'toString', NOW).ok, false)
})

test('a pad pays what its stage is worth, every time', () => {
  const p = createProfile('a', 'A')
  const { wins } = STAGES[3]
  assert.deepEqual(takeWins(p, 3, NOW), { stage: 3, wins })
  takeWins(p, 3, NOW)
  assert.deepEqual([p.wins, p.stats.totalWins], [wins * 2, wins * 2])
})

test('eggs, pets and their stars', () => {
  const p = createProfile('a', 'A')
  assert.equal(hatchEgg(p, 'grave').need, 25)
  p.wins = 1e6
  assert.equal(hatchEgg(p, 'grave', () => 0).pet, 'bonepup')
  assert.equal(hatchEgg(p, 'grave', () => 0.6).pet, 'ghostie')
  assert.equal(hatchEgg(p, 'grave', () => 0.9999).pet, 'bat')
  const before = petBonus(p, 'bonepup')
  for (let i = 0; i < 9; i += 1) hatchEgg(p, 'grave', () => 0)
  assert.ok(Math.abs(petBonus(p, 'bonepup') - before * 2) < 1e-9, 'capped at five')
  assert.equal(p.team.length, 3)
  hatchEgg(p, 'shadow', () => 0)
  assert.ok(p.team.includes('raven') && p.team.length === 3, 'a better one takes the place of the weakest')
  assert.ok(togglePet(p, 'raven').ok)
  assert.ok(!p.team.includes('raven'))
  bestTeam(p)
  assert.ok(p.team.includes('raven'))
  assert.equal(togglePet(p, 'constructor').ok, false)
})

test('items: worn at once while there is room, and they help', () => {
  const p = createProfile('a', 'A')
  assert.deepEqual(dropsOf(0).map((i) => i.id), ['bandana', 'knuckles'])
  for (let i = 0; i < 2000; i += 1) dropItem(p, STAGES.length - 1, () => (i * 0.1371) % 1)
  assert.equal(Object.keys(p.items).length, ITEMS.length)
  assert.equal(p.gear.length, GEAR_SLOTS)
  const id = p.gear[0]
  assert.ok(toggleItem(p, id).ok && !p.gear.includes(id))
  Object.assign(p, { items: { beads: 1 }, gear: ['beads'] })
  assert.equal(maxHealth(p), 150)
  p.passes.luck = true
  assert.equal(luckOf(p), 2)
})

test('auras: the better one stays on', () => {
  const p = createProfile('a', 'A')
  assert.equal(rollAura(p, () => 0).need, 10)
  p.wins = 100
  assert.equal(rollAura(p, () => 0.9999).id, 'corrupted')
  assert.equal(rollAura(p, () => 0).id, 'shade')
  assert.deepEqual([p.aura, p.auras, p.wins], ['corrupted', ['corrupted', 'shade'], 80])
})

test('daily rewards: once a day, a missed day starts again', () => {
  const p = createProfile('a', 'A')
  for (let d = 0; d < 8; d += 1) {
    const r = claimDaily(p, NOW + d * DAY_MS)
    assert.ok(r.ok && r.wins >= DAILY_REWARDS[d % 7].wins)
    assert.equal(r.day, d % 7)
    assert.equal(claimDaily(p, NOW + d * DAY_MS).ok, false)
  }
  assert.equal(claimDaily(p, NOW + 20 * DAY_MS).day, 0)
})

test('playtime gifts and ads: when they are ready, and once', () => {
  const p = createProfile('a', 'A')
  const s = createSession(NOW)
  assert.equal(claimPlaytime(p, s, 0, NOW).ok, false)
  p.stats.best = 10
  assert.equal(claimPlaytime(p, s, 0, NOW + PLAYTIME_REWARDS[0].minutes * 60000).wins, STAGES[9].wins * 0.3)
  assert.equal(claimPlaytime(p, s, 0, NOW + 1e9).ok, false)
  assert.equal(claimPlaytime(p, s, 99, NOW).ok, false)
  assert.ok(applyAdReward(p, s, 'corruption-boost', NOW).ok)
  assert.equal(p.boosts.corruption, NOW + AD_REWARDS['corruption-boost'].grant.ms)
  assert.equal(applyAdReward(p, s, 'corruption-boost', NOW + 1000).ok, false)
  assert.equal(applyAdReward(p, s, 'constructor', NOW).ok, false)
})

test('time away pays, up to a point', () => {
  const p = done(createProfile('a', 'A'))
  assert.equal(claimAway(p, NOW), null, 'never been here')
  p.lastSeen = NOW - 60_000
  assert.equal(claimAway(p, NOW), null, 'only just gone')
  p.lastSeen = NOW - 100 * DAY_MS
  const { ms, gain } = claimAway(p, NOW)
  assert.equal(ms, AWAY.most)
  assert.equal(p.corruption, gain)
  assert.equal(claimAway(p, NOW), null)
})

test('daily quests: three a day, then the bonus', () => {
  const p = createProfile('a', 'A')
  assert.equal(refreshQuests(p, NOW), false, 'not during the guide')
  done(p)
  assert.ok(refreshQuests(p, NOW))
  assert.equal(p.quests.list.length, 3)
  assert.equal(claimQuest(p, 3, NOW).ok, false)
  for (const [i, q] of p.quests.list.entries()) {
    assert.equal(claimQuest(p, i, NOW).ok, false)
    assert.equal(countQuest(p, q.kind, 1e9), q)
    assert.ok(claimQuest(p, i, NOW).wins >= 15)
    assert.equal(claimQuest(p, i, NOW).ok, false)
  }
  assert.ok(claimQuest(p, 3, NOW).ok)
  assert.equal(claimQuest(p, 3, NOW).ok, false)
  assert.ok(refreshQuests(p, NOW + DAY_MS))
})

test('saves: anything odd is put right, a good one comes back as it was', () => {
  const fresh = createProfile('a', 'A')
  for (const raw of [null, 5, 'x', {}, { v: 1, wins: 5 }]) assert.deepEqual(normalizeProfile(raw, 'a', 'A'), fresh)
  const odd = normalizeProfile({ v: 1, game: 'scythe', wins: -5, corruption: 'x', scythes: ['nope', 'fang'], scythe: 'void', pets: { nope: 3, bat: -1, constructor: 2 }, team: ['bat'], items: 7, gear: {}, auras: 'x', aura: 'void', zones: ['farm', 'golem'], passes: { luck: 'yes', speed: true }, stats: null, quests: 4, tutorialStep: 1e9 }, 'a', 'A')
  assert.deepEqual([odd.wins, odd.corruption, odd.scythes, odd.scythe, odd.pets, odd.team, odd.items, odd.gear, odd.aura, odd.zones, odd.passes], [0, 0, ['farm', 'fang'], 'farm', {}, [], {}, [], '', ['golem'], { speed: true }])
  const p = done(createProfile('a', 'A'))
  Object.assign(p, { corruption: 5e18, wins: 5e9, rebirths: 2, scythes: ['farm', 'fang'], scythe: 'fang', pets: { bat: 2 }, team: ['bat'], items: { mask: 1 }, gear: ['mask'], auras: ['void'], aura: 'void', tutorialStep: 6 })
  refreshQuests(p, NOW)
  assert.deepEqual(normalizeProfile(JSON.parse(JSON.stringify(p)), 'a', 'A'), p)
})

// --- The world ----------------------------------------------------------------------------------

const clear = (x, z) => SOLIDS.every((s) => x < s.minX - 0.5 || x > s.maxX + 0.5 || z < s.minZ - 0.5 || z > s.maxZ + 0.5)

test('everything is where you can get at it', () => {
  SCYTHE_STANDS.forEach((s, i) => {
    assert.equal(standAt(s.x, s.z), i)
    assert.ok(Math.abs(groundAt(s.x, s.z) - s.h) < 1e-9, `scythe ${i} on its step`)
    assert.ok(clear(s.x, s.z))
  })
  EGG_STANDS.forEach((s, i) => assert.equal(eggAt(s.x + 3, s.z), i))
  ZONE_SPOTS.forEach((s, i) => {
    for (const ahead of [2, 5.5]) {
      const p = beforeZone(i, ahead)
      assert.equal(zoneAt(p.x, p.z), ahead < PEN.size / 2 ? i : -1)
      assert.ok(clear(p.x, p.z), `zone ${i} open at the front`)
    }
    assert.equal(s.x, ZONE_SPOTS[0].x, 'all in one straight line')
    if (i) assert.ok(Math.abs(s.z - ZONE_SPOTS[i - 1].z) < PEN.size + 1.5, `zone ${i} next to the one before`)
  })
  assert.ok(LOBBY.maxX - ZONE_SPOTS[0].x - PEN.size / 2 < 2, 'up against the east wall')
  assert.ok(clear(SPAWN.x, SPAWN.z) && PORTALS.every((s) => clear(s.x, s.z)))
  for (const s of PORTALS) for (let k = 0; k <= 40; k += 1) assert.ok(clear((s.x * k) / 40, 20 + ((s.z - 20) * k) / 40), `nothing in the way to ${s.id}`)
  assert.ok(PORTALS.every((s) => portalAt(s.x, s.z) === s) && !portalAt(SPAWN.x, SPAWN.z) && inArena(ARENA.x))
  assert.deepEqual([standAt(0, 0), eggAt(0, 0), zoneAt(0, 0), stageAt(SPAWN.z)], [-1, -1, -1, -1])
  for (let i = 0; i < STAGES.length; i += 1) {
    assert.equal(stageAt(stageStart(i) - 1), i)
    assert.deepEqual([padAt(PAD.x, padZ(i)), padAt(-PAD.x, padZ(i)), padAt(0, padZ(i))], [i, -1, -1], 'one pad, to the right')
    assert.ok(padZ(i) < wallZ(i))
  }
})

test('nobody walks through a wall, a fence or a wave', () => {
  const walk = (m, x, z, open, seconds = 40) => {
    for (let t = 0; t < seconds * 30; t += 1) {
      const dx = x - m.x
      const dz = z - m.z
      const d = Math.hypot(dx, dz)
      if (d < 0.3) break
      stepMover(m, dx / d, dz / d, false, 1 / 30, WALK_SPEED, open)
    }
    return m
  }
  const north = walk(createMover(0, 0, 0), 0, -900, 0)
  assert.ok(north.z > wallZ(0) && north.z < wallZ(0) + 2, `${north.z}`)
  assert.ok(walk(createMover(0, 0, 0), 0, -2000, 3, 60).z < wallZ(2))
  const beside = walk(createMover(GATE.half + 6, 0, 0), GATE.half + 6, -900, 5)
  assert.ok(beside.z > LOBBY.minZ, 'only through the gate')
  const pen = ZONE_SPOTS[4]
  const m = walk(createMover(pen.x, 0, pen.z + 2.5), pen.x + 20, pen.z + 2.5, 0)
  assert.ok(m.x < pen.x + PEN.size / 2)
  // From where you arrive straight to the first zone, and from each to the next, just along the line.
  const w = createMover(SPAWN.x, 0, SPAWN.z)
  ZONE_SPOTS.forEach((_, i) => {
    for (const ahead of [6.5, 2]) {
      const to = beforeZone(i, ahead)
      walk(w, to.x, to.z, 0, 6)
    }
    assert.equal(zoneAt(w.x, w.z), i, `on foot to zone ${i}`)
    const out = beforeZone(i, 6.5)
    walk(w, out.x, out.z, 0, 3)
  })
  const up = walk(createMover(SHELF.x + 2, 0, 0), SCYTHE_STANDS[12].x, SCYTHE_STANDS[12].z, 0)
  assert.ok(Math.abs(up.y - SCYTHE_STANDS[12].h) < 0.01)
  for (const at of [ARENA, RIFT_AT, BATTLE_AT]) assert.ok(keepInside({ x: at.x + 90, z: 0 }, 0).x < at.x + at.r)
  assert.ok(keepInside({ x: 99, z: 0 }, 0).x < LOBBY.maxX)
})

test('emotes: only known ones get through', () => {
  for (const e of EMOTES) assert.equal(emoteId(e.id), e.id)
  assert.equal(emoteId('constructor'), '')
  assert.equal(emoteId({}), '')
})

test('a wave waits, comes, and hits', () => {
  const wave = createWave(3, () => 0.5)
  assert.equal(wave.foes.filter((f) => f.boss).length, 1)
  const at = wave.foes.map((f) => f.z)
  stepWave(wave, 1, 0, stageStart(3) - 1)
  assert.deepEqual(wave.foes.map((f) => f.z), at)
  let blows = 0
  for (let i = 0; i < 100; i += 1) stepWave(wave, 0.1, 0, stageStart(3) - 15, () => (blows += 1))
  assert.ok(blows > 4 && foesLeft(wave) === 3)
  const f = wave.foes[0]
  assert.ok(blowOf(f, 800, 800) < blowOf(f, 800, 100))
})

// --- A session ---------------------------------------------------------------------------------

function play(profile = createProfile('a', 'A'), rand = () => 0.5) {
  const pos = { ...SPAWN }
  const events = []
  const all = []
  let now = NOW
  const session = new PlayerSession(profile, { now, emit: (type, payload) => events.push([type, structuredClone(payload)]), getPosition: () => pos, onPlace: (p) => Object.assign(pos, p), rand })
  const arena = new Arena({ now, emitAll: (type, payload) => all.push([type, structuredClone(payload)]), rand })
  arena.add(session, 'me')
  return {
    profile, pos, events, session, arena, all,
    at(x, z) {
      Object.assign(pos, { x, y: groundAt(x, z), z })
      return this
    },
    wait(s) {
      for (let i = 0; i < Math.round(s * 10); i += 1) {
        now += 100
        arena.tick(0.1, now)
        session.tick(0.1, now)
      }
      return this
    },
    send(type, payload) {
      session.handle(type, payload, now)
      return this
    },
    swing(n = 1) {
      for (let i = 0; i < n; i += 1) this.send('swing').wait(0.3)
      return this
    },
    /** Goes to stage `i` and fights until the wall is open. */
    fight(i, most = 400) {
      this.at(0, stageStart(i) - 3).wait(0.2)
      for (let n = 0; n < most && session.open <= i && !session.down; n += 1) {
        const foe = session.wave.foes.find((f) => f.hp > 0)
        this.at(foe.x, foe.z + 2).swing()
      }
      return this
    },
    got: (type) => events.filter(([t]) => t === type).map(([, p]) => p),
    told: (type) => all.filter(([t]) => t === type).map(([, p]) => p),
    get now() {
      return now
    },
  }
}

test('the whole guide, by the rules', () => {
  const g = play()
  const p = g.profile
  g.swing(FIRST_SWINGS)
  assert.deepEqual([p.corruption, p.tutorialStep], [FIRST_SWINGS, 1])
  // Nobody needs a rebirth for the first zone.
  g.at(beforeZone(0, 2).x, beforeZone(0, 2).z).swing(1)
  assert.deepEqual([p.rebirths, g.got('swung').at(-1).gain, p.tutorialStep], [0, 2, 2])
  g.fight(0)
  assert.deepEqual([g.session.open, p.stats.best, p.tutorialStep], [1, 1, 3])
  g.at(PAD.x, padZ(0)).wait(0.2)
  assert.equal(g.got('won')[0].wins, 1)
  assert.deepEqual([p.wins, p.tutorialStep, g.session.open], [1, 4, 0])
  assert.ok(Math.hypot(g.pos.x - SPAWN.x, g.pos.z - SPAWN.z) < 6, 'and home')
  g.at(SCYTHE_STANDS[0].x, SCYTHE_STANDS[0].z).wait(0.2)
  assert.deepEqual([p.wins, p.scythe, p.tutorialStep], [0, 'ember', 5])
  g.swing(30)
  g.send('rebirth')
  assert.equal(p.rebirths, 1)
  assert.ok(guideDone(p))
  g.at(beforeZone(0, 2).x, beforeZone(0, 2).z).swing(1)
  assert.equal(g.got('swung').at(-1).gain, 6)
  g.wait(0.2)
  assert.equal(p.quests.list.length, 3)
})

test('swings have a rhythm, whirls a longer one', () => {
  const g = play()
  for (let i = 0; i < 20; i += 1) g.send('swing')
  assert.equal(g.got('swung').length, 1)
  g.wait(SWING_MS / 1000 + 0.1).send('swing').send('special').send('special')
  assert.deepEqual(g.got('swung').map((s) => s.gain), [1, 1, SPECIAL.gain])
  assert.deepEqual([g.session.swings, g.session.whirls], [2, 1])
})

test('pads pay only for what is cleared, and there is one a stage', () => {
  const p = done(createProfile('a', 'A'))
  p.corruption = 1e6
  const g = play(p)
  g.at(0, stageStart(0) - 5).wait(0.2).at(PAD.x, padZ(0)).wait(0.5)
  assert.equal(g.got('won').length, 0)
  g.fight(0).fight(1).at(-PAD.x, padZ(1)).wait(0.2)
  assert.equal(g.got('won').length, 0, 'nothing to the left')
  g.at(PAD.x, padZ(1)).wait(0.2)
  assert.deepEqual(g.got('won'), [{ stage: 1, wins: STAGES[1].wins }])
  g.fight(0).at(PAD.x, padZ(0)).wait(0.2)
  assert.equal(g.got('won').length, 2)
})

test('too weak: down, then up again for Wins, or home', () => {
  const p = done(createProfile('a', 'A'))
  p.corruption = 1e6
  const g = play(p).fight(0).fight(1).fight(2).fight(3)
  p.corruption = 20
  const lose = (i) => {
    g.at(0, stageStart(i) - 20)
    for (let n = 0; n < 200 && !g.session.down; n += 1) g.wait(0.1)
  }
  lose(4)
  assert.equal(g.got('died').length, 1)
  assert.ok(g.session.down)
  const { revive } = g.got('died')[0]
  assert.equal(revive, STAGES[4].wins * REVIVE.revive)
  g.swing(3)
  p.wins = 0
  g.send('revive')
  assert.ok(g.session.down && g.got('refused').length)
  p.wins = 1000
  g.send('revive')
  assert.deepEqual([g.session.down, p.wins], [null, 1000 - revive])
  p.corruption = 20
  lose(4)
  assert.ok(g.session.down)
  const wins = p.wins
  g.send('skip')
  assert.deepEqual([g.session.open, p.wins], [5, wins - STAGES[4].wins * REVIVE.skip])
  p.corruption = 20
  lose(5)
  g.wait(REVIVE.ms / 1000 + 1)
  assert.deepEqual([g.session.open, g.session.down], [0, null])
  assert.ok(g.pos.z > 0)
})

test('health comes back when nobody hits you', () => {
  const g = play(done(createProfile('a', 'A')))
  g.session.hurt(60, NOW)
  g.wait(2)
  assert.equal(g.session.health, 40)
  g.wait(8)
  assert.equal(g.session.health, 100)
})

test('eggs and zones: only standing there', () => {
  const p = done(createProfile('a', 'A'))
  p.wins = 1e9
  const g = play(p)
  g.send('hatch', { id: 'grave' }).send('zone', { index: 5 })
  assert.deepEqual([p.stats.hatched, p.zones], [0, []])
  g.at(EGG_STANDS[0].x + 3, EGG_STANDS[0].z).send('hatch', { id: 'void' }).send('hatch', { id: 'grave' })
  assert.equal(p.stats.hatched, 1)
  g.at(beforeZone(5, 2).x, beforeZone(5, 2).z).send('zone', { index: 5 }).swing()
  assert.deepEqual(p.zones, ['knight'])
  assert.equal(g.got('swung')[0].gain, Math.round(ZONES[5].mult * 1.2))
})

test('bad messages do nothing', () => {
  const g = play()
  const before = structuredClone(g.profile)
  for (const type of ['constructor', 'toString', 'hatch', 'pet', 'gear', 'aura', 'buy', 'use', 'zone', 'rebirth', 'revive', 'skip', 'giveUp', 'claimQuest', 'claimPlaytime', 'rollAura', 'boss'])
    for (const payload of [undefined, null, { id: 'constructor', sku: '__proto__', index: 'x' }, { id: {}, index: -1 }]) g.send(type, payload)
  delete before.lastSeen
  const after = structuredClone(g.profile)
  delete after.lastSeen
  assert.deepEqual(after, before)
})

// --- Together -------------------------------------------------------------------------------------

test('the boss: comes, takes hits, pays, and comes again', () => {
  const p = done(createProfile('a', 'A'))
  const g = play(p, () => 0.4)
  g.send('boss').wait(BOSS.first / 1000 - 1)
  assert.equal(g.arena.boss, null)
  g.wait(2)
  assert.ok(g.arena.boss)
  g.send('boss')
  assert.ok(inArena(g.pos.x))
  const wins = p.wins
  g.at(ARENA.x, ARENA.z + BOSS.from + 6).swing()
  assert.equal(g.got('swung').at(-1).boss, 0, 'too far off')
  for (let i = 0; i < BOSS.hits + 5 && !g.arena.boss.dying; i += 1) g.at(ARENA.x + (i % 2 ? 11 : -11), ARENA.z).swing()
  assert.ok(g.arena.boss.dying && inArena(g.pos.x), 'it goes down while you watch')
  g.wait(BOSS.dying / 1000 + 0.2)
  assert.equal(g.arena.boss, null)
  assert.ok(g.got('bossEnd')[0].won && p.wins > wins)
  assert.ok(!inArena(g.pos.x))
  g.wait(BOSS.every / 1000 + 1)
  assert.ok(g.arena.boss)
  g.wait(BOSS.up / 1000 + 1)
  assert.equal(g.arena.boss, null, 'gone if nobody beats it')
})

test('the boss goes through its moves; standing still hurts, stepping aside and jumping do not', () => {
  const start = () => {
    const g = play(done(createProfile('a', 'A')), () => 0.5)
    return g.wait(BOSS.first / 1000 + 1).send('boss')
  }
  const lazy = start()
  lazy.wait(20)
  const hurts = lazy.got('hurt').length
  assert.ok(hurts >= 3 && lazy.got('died').length === 0, `hurt ${hurts} times`)
  assert.deepEqual(lazy.told('bossAct').slice(0, 4).map((a) => a.act), BOSS.moves.slice(0, 4))

  // Out of every circle, and up as each wave comes by.
  const quick = start()
  let t = 0
  for (; t < 60 && quick.arena.boss; t += 0.1) {
    const { blasts, waves } = quick.arena.fight
    let { x, z } = quick.pos
    for (let k = 0; k < 40 && blasts.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.3); k += 1) {
      const a = k * 0.7
      x = ARENA.x + Math.sin(a) * (9 + (k % 4) * 4)
      z = ARENA.z + Math.cos(a) * (9 + (k % 4) * 4)
    }
    const far = Math.hypot(x - ARENA.x, z - ARENA.z)
    const up = waves.some((w) => w.at < quick.now + 150 && Math.abs(((quick.now - w.at) / 1000) * BOSS.wave.speed - far) < 3)
    Object.assign(quick.pos, { x, z, y: up ? 1.5 : 0 })
    quick.wait(0.1)
  }
  assert.equal(quick.got('hurt').length, 0)

  // Dizzy: twice as much.
  const g = start()
  for (let i = 0; i < 300 && !(g.arena.boss.dizzy > g.now); i += 1) g.wait(0.1)
  g.at(ARENA.x, ARENA.z + 11).swing()
  assert.equal(g.got('swung').at(-1).boss, BOSS.dizzy.times)
})

test('whoever falls before the boss is up again in the arena, unhurt for a moment', () => {
  const g = play(done(createProfile('a', 'A')), () => 0.5)
  g.wait(BOSS.first / 1000 + 1).send('boss').wait(BOSS.safe / 1000 + 0.1)
  g.session.hurt(1000, g.now)
  assert.deepEqual([g.got('died').length, g.got('ko').length, inArena(g.pos.x)], [0, 1, true])
  g.send('giveUp').send('revive')
  assert.ok(g.session.down)
  g.wait(BOSS.down / 1000 + 0.2)
  assert.ok(!g.session.down && g.session.health === 100 && inArena(g.pos.x))
  assert.ok(g.arena.boss)
  g.send('home')
  assert.ok(!inArena(g.pos.x), 'home whenever you like')
  g.at(PORTAL.x, PORTAL.z).wait(0.2)
  assert.ok(inArena(g.pos.x), 'back through the portal')
})

test('the other portals: to Stage 1, to your best zone', () => {
  const p = done(createProfile('a', 'A'))
  const g = play(p)
  const [stages, training] = PORTALS
  g.at(stages.x, stages.z).wait(0.2)
  assert.ok(Math.abs(g.pos.x) < GATE.half && g.pos.z < LOBBY.minZ, 'in the gate')
  g.at(training.x, training.z).wait(0.2)
  assert.equal(zoneAt(g.pos.x, g.pos.z), 0)
  p.rebirths = 100
  g.at(training.x, training.z).wait(0.2)
  assert.equal(zoneAt(g.pos.x, g.pos.z), 4, 'the best that opens with rebirths')
})

/** `n` friends in one room, all past the guide: { g: [{ session, pos, profile, got, swing }], arena, wait }. */
function friends(n, rand = () => 0.5) {
  let now = NOW
  const arena = new Arena({ now, emitAll: () => {}, rand })
  const g = Array.from({ length: n }, (_, i) => {
    const profile = done(createProfile(`p${i}`, `P${i}`))
    const pos = { x: 0, y: 0, z: 8, rotY: 0 }
    const events = []
    const session = new PlayerSession(profile, { now, emit: (type, payload) => events.push([type, payload]), getPosition: () => pos, onPlace: (at) => Object.assign(pos, at), rand })
    arena.add(session, `s${i}`)
    return { session, pos, profile, got: (type) => events.filter(([t]) => t === type).map(([, p]) => p), swing: () => session.handle('swing', {}, now) }
  })
  const wait = (seconds) => {
    for (let t = 0; t < seconds; t += 0.1) {
      now += 100
      arena.tick(0.1, now)
      for (const { session } of g) if (arena.members.has(session)) session.tick(0.1, now)
    }
  }
  return { g, arena, wait, send: (i, type) => g[i].session.handle(type, {}, now) }
}

test('the Rift: friends fight the same foes, of any level, and each depth pays those who hit', () => {
  const { g, arena, wait, send } = friends(3)
  const [a, b, c] = g
  a.profile.corruption = 1e12
  a.profile.stats.best = 10
  for (let i = 0; i < 3; i += 1) send(i, 'rift')
  assert.ok(g.every((p) => inRift(p.pos.x)) && arena.friendsNews().rift === 3)
  wait(RIFT.rest + 0.2)
  const { foes } = arena.rift
  assert.equal(foes.length, 5, 'more of them for more of you')
  const beat = () => {
    for (let k = 0; k < 400 && arena.rift.foes; k += 1) {
      const f = arena.rift.foes.find((o) => o.hp > 0)
      for (const p of [a, b]) {
        Object.assign(p.pos, { x: f.x, z: f.z })
        p.session.health = 100
        p.swing()
      }
      c.session.health = 100
      wait(0.3)
    }
  }
  const before = foes[0].hp
  Object.assign(b.pos, { x: foes[0].x, z: foes[0].z })
  b.swing()
  assert.equal(foes[0].hp, before - 1, 'a hit is a hit, whoever it is from')
  beat()
  assert.deepEqual(g.map((p) => p.profile.stats.depth), [1, 1, 0], 'who only looked on gets nothing')
  assert.ok(a.got('riftClear')[0].wins >= Math.round(STAGES[9].wins * RIFT.prize.stages) && b.got('riftClear')[0].wins >= 1)
  const one = swingGain(createProfile('x', 'X'), NOW)
  assert.equal(swingGain({ ...createProfile('x', 'X'), scythe: 'watcher', stats: { depth: 10 } }, NOW), Math.round(25 * (1 + 10 * RIFT.power)) * one)
  for (let d = 2; d <= RIFT.boss; d += 1) {
    wait(RIFT.rest + 0.2)
    if (d === RIFT.boss) assert.equal(arena.rift.foes.filter((f) => f.boss).length, 1)
    beat()
  }
  assert.equal(a.profile.stats.depth, RIFT.boss)
  send(0, 'home')
  wait(0.2)
  assert.deepEqual([a.got('riftEnd').length, a.got('riftEnd')[0].depth, a.got('riftEnd')[0].best, arena.friendsNews().rift], [1, RIFT.boss, true, 2])
})

test('down in the Rift: a friend beside you gets you up; alone you go home', () => {
  const { g, arena, wait, send } = friends(2)
  const [a, b] = g
  send(0, 'rift')
  send(1, 'rift')
  a.session.hurt(1e6, NOW)
  assert.ok(a.session.down && a.got('died')[0].where === 'rift')
  Object.assign(b.pos, { x: a.pos.x + 15, z: a.pos.z })
  wait(1)
  assert.ok(a.session.down)
  Object.assign(b.pos, { x: a.pos.x + 2, z: a.pos.z })
  wait(RIFT.help + 0.3)
  assert.ok(!a.session.down && a.got('revived').length === 1)
  // Both down: nobody waits the whole time for a friend who can't come.
  a.session.hurt(1e6, NOW + 5000)
  b.session.hurt(1e6, NOW + 5000)
  assert.ok(a.got('died').at(-1).ms === RIFT.alone && !a.got('died').at(-1).friends)
  a.session.getUp(NOW + 5000)
  b.session.getUp(NOW + 5000)
  arena.remove(b.session)
  a.session.hurt(1e6, NOW + 9000)
  wait(RIFT.alone / 1000 + 6)
  assert.ok(!inRift(a.pos.x) && !a.session.down)
  assert.equal(arena.rift.members.size, 0)
})

test('friends against friends: level counts for nothing, five knockouts win, falling costs nothing', () => {
  const { g, arena, wait, send } = friends(2)
  const [a, b] = g
  a.profile.corruption = 1e30
  a.profile.stats.best = 5
  send(0, 'battle')
  wait(1)
  assert.equal(arena.battle.phase, 'wait', 'nobody to fight yet')
  send(1, 'battle')
  wait(0.3)
  assert.ok(inBattle(b.pos.x) && arena.battle.phase === 'ready')
  a.swing()
  wait(BATTLE.ready / 1000 + 0.2)
  assert.deepEqual([arena.battle.phase, b.session.health], ['fight', 100])
  const { wins } = b.profile
  // Facing them hits, looking away doesn't.
  Object.assign(b.pos, { x: a.pos.x, z: a.pos.z + 4 })
  a.pos.rotY = Math.PI
  a.swing()
  assert.equal(b.session.health, 100)
  wait(0.3)
  a.pos.rotY = 0
  a.swing()
  assert.ok(Math.abs(b.session.health - 100 * (1 - BATTLE.hit)) < 0.01, 'the same share, whoever hits')
  for (let k = 0; k < 400 && arena.battle.phase === 'fight'; k += 1) {
    if (!b.session.down) Object.assign(b.pos, { x: a.pos.x, z: a.pos.z + 3 })
    a.swing()
    wait(0.3)
  }
  const [won, lost] = [a.got('battleEnd')[0], b.got('battleEnd')[0]]
  assert.deepEqual([won.won, won.knockouts, won.winner, lost.won], [true, BATTLE.goal, 's0', false])
  assert.equal(b.got('ko').length, BATTLE.goal)
  assert.ok(won.wins >= STAGES[4].wins * BATTLE.prize.stages && b.profile.wins >= wins, 'nothing taken from who lost')
  assert.equal(a.profile.stats.battles, 1)
  wait(BATTLE.rest / 1000 + 0.3)
  assert.equal(arena.battle.phase, 'ready', 'and again')
  send(1, 'home')
  wait(0.3)
  assert.ok(arena.battle.phase === 'wait' && !inBattle(b.pos.x))
})

test('nobody fights in the lobby, and Heaven is one step away once you have been there', () => {
  const { g, wait, send } = friends(2)
  const [a, b] = g
  Object.assign(b.pos, { x: 1, z: 8 })
  a.swing()
  assert.equal(b.session.health, 100)
  a.profile.stats.best = HEAVEN
  Object.assign(a.pos, { x: PORTALS[0].x, z: PORTALS[0].z })
  wait(0.2)
  assert.equal(stageAt(a.pos.z), HEAVEN, 'in the stage itself, under its own sky')
  Object.assign(a.pos, { z: stageStart(HEAVEN) - 3 })
  wait(0.2)
  assert.deepEqual([a.session.open, a.session.wave.stage], [HEAVEN, HEAVEN])
  Object.assign(b.pos, { x: PORTALS[3].x, z: PORTALS[3].z })
  send(1, 'nothing')
  wait(0.2)
  assert.ok(!inRift(b.pos.x) && !inBattle(b.pos.x), 'the card asks first')
})
