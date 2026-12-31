import { BOSS, BOSSES, REACH, SPECIAL } from './balance.js'
import { addSwings, applyGrant, dropItem } from './logic.js'
import { ARENA, inArena } from './world.js'

/** How big the boss is: how much further off it can still be hit. From the pink ring round it you reach it. */
export const BOSS_GIRTH = 6.4
/** The least time between two pieces of news about the boss's health (ms). */
const NEWS_MS = 300
/** Feet higher than this are over a wave, or over a blast (m). */
const OVER_WAVE = 0.3
const OVER_BLAST = 1.2
/** You've jumped a wave if you were in the air at any time from when it reached you until then (ms): the news of your jump takes a while. */
const LATE = 300

/** How far out a wave is, `ms` after it was let go (m). */
export const waveAt = (ms) => (ms / 1000) * BOSS.wave.speed

/**
 * The room's boss (arena.js): it comes every few minutes and goes through its moves (`BOSS.moves`) one after another.
 * Each shows what's coming well before it lands:
 * - 'slam': a blow at where somebody stands: out of the red circle
 * - 'wave': a ring runs outwards over the whole arena: jump over it
 * - 'rain': things fall all over the place: between the red circles
 * - 'dizzy': it's worn out, and every hit counts double
 *
 * Whoever falls is up again in the arena in a moment. `emitAll` tells everybody:
 * - 'boss' { up, kind, hp, max, ms }  `ms` until it comes (or, `up`, until it goes)
 * - 'bossAct' { act, ms, r?, spots?: [x, z, ms][] }  what it does now, how long until it lands (or how long it's dizzy, or 'dying')
 * Each session hears for itself: 'ko' { by, ms }, 'bossEnd' { won, wins, item }.
 */
export class BossFight {
  constructor(arena, now) {
    this.arena = arena
    this.count = 0
    this.next = now + BOSS.first
    /** { hp, max, until, fighters: session -> { hits, back, safe }, move, actAt, dizzy, dying } */
    this.boss = null
    /** { x, z, at, r, hit }, and { at, met: session -> when it reached them }. */
    this.blasts = []
    this.waves = []
    this.newsAt = 0
    this.changed = false
  }

  get kind() {
    return BOSSES[this.count % BOSSES.length].id
  }

  news(now) {
    const { boss } = this
    return boss ? { up: true, kind: this.kind, hp: Math.max(0, boss.hp), max: boss.max, ms: boss.until - now } : { up: false, kind: this.kind, hp: 0, max: 0, ms: this.next - now }
  }

  tell(now) {
    this.changed = false
    this.newsAt = now
    this.arena.emitAll('boss', this.news(now))
  }

  /** Into the arena, if there's anybody to fight. */
  join(session, now) {
    const { boss } = this
    if (!boss || boss.dying || inArena(session.getPosition().x)) return
    if (!boss.fighters.has(session)) {
      if (boss.fighters.size) {
        boss.max += BOSS.more
        boss.hp += BOSS.more
      } else boss.actAt = now + BOSS.look
      boss.fighters.set(session, { hits: 0, back: 0, safe: 0 })
      this.tell(now)
    }
    this.put(session, now)
  }

  /** Before the boss, looking at it, with a moment in which nothing hurts. */
  put(session, now) {
    const a = (this.arena.rand() - 0.5) * 1.6
    const f = this.boss.fighters.get(session)
    f.back = 0
    f.safe = now + BOSS.safe
    session.place(ARENA.x + Math.sin(a) * BOSS.from, ARENA.z + Math.cos(a) * BOSS.from, a + Math.PI, 'boss')
  }

  /** `session` has swung in the arena. Returns how many hits that was. */
  struck(session, special, now) {
    const { boss } = this
    const p = session.getPosition()
    const f = boss?.fighters.get(session)
    if (!f || boss.dying) return 0
    if (Math.hypot(p.x - ARENA.x, p.z - ARENA.z) > (special ? SPECIAL.reach : REACH) + BOSS_GIRTH) return 0
    const dealt = (special ? BOSS.special : 1) * (now < boss.dizzy ? BOSS.dizzy.times : 1)
    f.hits += dealt
    boss.hp -= dealt
    this.changed = true
    if (boss.hp > 0) return dealt
    // It goes down while they watch; then they have what's theirs, and go home.
    boss.dying = now + BOSS.dying
    this.blasts.length = this.waves.length = 0
    this.tell(now)
    this.arena.emitAll('bossAct', { act: 'dying', ms: BOSS.dying })
    return dealt
  }

  end(won, now) {
    const { arena, boss } = this
    this.boss = null
    this.blasts.length = this.waves.length = 0
    this.next = now + BOSS.every
    for (const [session, { hits }] of boss.fighters) {
      if (!arena.members.has(session)) continue
      if (inArena(session.getPosition().x)) session.goHome('bossEnd')
      if (!won || hits < BOSS.share) {
        session.emit('bossEnd', { won: false })
        continue
      }
      const { profile } = session
      const { wins } = applyGrant(profile, BOSS.prize, now)
      addSwings(profile, 40, now)
      const item = arena.rand() < 0.6 ? dropItem(profile, Math.max(0, profile.stats.best - 1), arena.rand) : undefined
      profile.stats.bosses += 1
      session.quest('boss', 1, now)
      session.sendProfile()
      session.emit('bossEnd', { won: true, wins, item })
    }
    this.count += 1
    this.tell(now)
  }

  /** `session` has no health left: on the ground for a moment, then up again. */
  fell(session, now) {
    const f = this.boss?.fighters.get(session)
    if (!f) return false
    f.back = now + BOSS.down
    session.down = { stage: 0, until: Infinity, where: 'arena' }
    session.emit('ko', { by: null, ms: BOSS.down })
    return true
  }

  /** Its next move, against those who are there and on their feet. */
  act(there, now) {
    const { boss, arena } = this
    const { rand } = arena
    const act = BOSS.moves[boss.move % BOSS.moves.length]
    boss.move += 1
    const { warn, rest } = BOSS[act]
    let ms = warn
    let spots
    if (act === 'slam') {
      // At one of every three of them, wherever they stand now.
      const from = Math.floor(rand() * there.length)
      spots = Array.from({ length: Math.min(4, Math.ceil(there.length / 3)) }, (_, i) => {
        const p = there[(from + i * 3) % there.length].getPosition()
        return [p.x, p.z, warn]
      })
    } else if (act === 'rain') {
      spots = Array.from({ length: BOSS.rain.drops }, (_, i) => {
        // The first by somebody, so that nobody may just stand there; the rest all round.
        const p = i ? null : there[Math.floor(rand() * there.length)].getPosition()
        const a = ((i + rand() * 0.8) / BOSS.rain.drops) * Math.PI * 2
        const out = 8 + rand() * (ARENA.r - 11)
        return [p?.x ?? ARENA.x + Math.sin(a) * out, p?.z ?? ARENA.z + Math.cos(a) * out, warn + i * BOSS.rain.apart]
      })
      ms += BOSS.rain.drops * BOSS.rain.apart
    } else if (act === 'wave') this.waves.push({ at: now + warn, met: new Map() })
    else {
      ms = BOSS.dizzy.ms
      boss.dizzy = now + ms
    }
    for (const [x, z, after] of spots ?? []) this.blasts.push({ x, z, at: now + after, r: BOSS[act].radius, hit: BOSS[act].hit })
    boss.actAt = now + ms + rest
    arena.emitAll('bossAct', { act, ms: act === 'rain' ? warn : ms, r: BOSS[act].radius, spots })
  }

  hurt(session, hit, now) {
    if (now >= this.boss.fighters.get(session).safe) session.hurt(hit, now)
  }

  tick(now) {
    const { boss, arena } = this
    if (!boss) {
      if (now < this.next || !arena.members.size) return
      this.boss = { hp: BOSS.hits, max: BOSS.hits, until: now + BOSS.up, fighters: new Map(), move: 0, actAt: now + BOSS.look, dizzy: 0, dying: 0 }
      this.tell(now)
      return
    }
    if (boss.dying ? now >= boss.dying : now >= boss.until) {
      this.end(boss.dying > 0, now)
      return
    }
    if (boss.dying) return
    const there = []
    for (const [session, f] of boss.fighters) {
      if (!arena.members.has(session) || !inArena(session.getPosition().x)) continue
      if (!session.down) there.push(session)
      else if (f.back && now >= f.back) this.put(session, now)
    }
    if (now >= boss.actAt && there.length) this.act(there, now)

    for (let i = this.blasts.length - 1; i >= 0; i -= 1) {
      const { x, z, at, r, hit } = this.blasts[i]
      if (now < at) continue
      this.blasts.splice(i, 1)
      for (const session of there) {
        const p = session.getPosition()
        if (p.y < OVER_BLAST && Math.hypot(p.x - x, p.z - z) < r) this.hurt(session, hit, now)
      }
    }
    for (let i = this.waves.length - 1; i >= 0; i -= 1) {
      const { at, met } = this.waves[i]
      if (now < at) continue
      const out = waveAt(now - at)
      for (const session of there) {
        const p = session.getPosition()
        const when = met.get(session)
        if (when === Infinity) continue
        if (when === undefined && Math.hypot(p.x - ARENA.x, p.z - ARENA.z) > out) continue
        if (when === undefined) met.set(session, now)
        if (p.y > OVER_WAVE) met.set(session, Infinity)
        else if (now - met.get(session) >= LATE) {
          met.set(session, Infinity)
          this.hurt(session, BOSS.wave.hit, now)
        }
      }
      if (out > ARENA.r + BOSS.wave.speed * (LATE / 1000 + 0.2)) this.waves.splice(i, 1)
    }
    if (this.changed && now - this.newsAt > NEWS_MS) this.tell(now)
  }
}
