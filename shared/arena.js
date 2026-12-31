import { BOSS, BOSSES, DUEL, REACH, SPECIAL } from './balance.js'
import { addSwings, addWins, applyGrant, dropItem, winsOf } from './logic.js'
import { ARENA, inArena, inRing } from './world.js'

/** How big the boss is: how much further off it can still be hit. */
export const BOSS_GIRTH = 5
/** The least time between two pieces of news about the boss's health (ms). */
const NEWS_MS = 300

/**
 * What a whole room does together: the boss that comes every few minutes, and duels in the
 * ring. The room has one of these for all its sessions; offline there's one for just you.
 *
 * `emitAll(type, payload)` tells everybody:
 * - 'boss' { up, kind, hp, max, ms }  `ms` until it comes (or, `up`, until it goes)
 * - 'blast' { x, z, ms, r }  a blast on its way
 * - 'duel' { phase: 'ready' | 'fight' | 'over', a, b, hp, ms, winner? }
 * Each session hears for itself: 'bossEnd' { won, wins, item }, 'duelEnd' { won, wins, streak }.
 */
export class Arena {
  constructor({ now, emitAll, rand = Math.random }) {
    this.emitAll = emitAll
    this.rand = rand
    /** session -> id, for as long as they're in the room. */
    this.members = new Map()
    this.bossCount = 0
    this.next = now + BOSS.first
    /** { hp, max, until, fighters: session -> hits, blastIn } */
    this.boss = null
    this.blasts = []
    this.newsAt = 0
    this.news = false
    /** { a, b, hp: [a, b], phase, until } */
    this.duel = null
    /** Who won last in the ring has to leave it before the next. */
    this.resting = new Set()
    this.paidAt = new Map()
  }

  get kind() {
    return BOSSES[this.bossCount % BOSSES.length].id
  }

  add(session, id) {
    this.members.set(session, id)
    session.arena = this
  }

  remove(session) {
    this.left(session)
    this.members.delete(session)
    this.resting.delete(session)
    this.paidAt.delete(session)
  }

  bossNews(now) {
    const { boss } = this
    return boss ? { up: true, kind: this.kind, hp: boss.hp, max: boss.max, ms: boss.until - now } : { up: false, kind: this.kind, hp: 0, max: 0, ms: this.next - now }
  }

  tell(now) {
    this.news = false
    this.newsAt = now
    this.emitAll('boss', this.bossNews(now))
  }

  // --- The boss ------------------------------------------------------------------------

  /** Into the arena, if there's anybody to fight. */
  join(session, now) {
    const { boss } = this
    if (!boss || inArena(session.getPosition().x)) return
    if (this.duel && (this.duel.a === session || this.duel.b === session)) return
    if (!boss.fighters.has(session)) {
      boss.fighters.set(session, 0)
      if (boss.fighters.size > 1) {
        boss.max += BOSS.hits
        boss.hp += BOSS.hits
      }
      this.tell(now)
    }
    const a = this.rand() * Math.PI * 2
    session.place(ARENA.x + Math.sin(a) * 20, ARENA.z + Math.cos(a) * 20, a + Math.PI, 'boss')
  }

  /** `session` has swung, wherever they are. */
  struck(session, special, now) {
    if (this.duel?.phase === 'fight' && (this.duel.a === session || this.duel.b === session)) this.duelHit(session, special, now)
    const { boss } = this
    const p = session.getPosition()
    if (!boss?.fighters.has(session) || !inArena(p.x)) return
    if (Math.hypot(p.x - ARENA.x, p.z - ARENA.z) > (special ? SPECIAL.reach : REACH) + BOSS_GIRTH) return
    const hits = special ? BOSS.special : 1
    boss.fighters.set(session, boss.fighters.get(session) + hits)
    boss.hp -= hits
    this.news = true
    if (boss.hp <= 0) this.endBoss(true, now)
  }

  endBoss(won, now) {
    const { boss } = this
    this.boss = null
    this.blasts.length = 0
    this.next = now + BOSS.every
    for (const [session, hits] of boss.fighters) {
      const there = this.members.has(session)
      if (!there) continue
      if (inArena(session.getPosition().x)) session.goHome('bossEnd')
      if (!won || hits < BOSS.share) {
        session.emit('bossEnd', { won: false })
        continue
      }
      const { profile } = session
      const { wins } = applyGrant(profile, BOSS.prize, now)
      addSwings(profile, 40, now)
      const item = this.rand() < 0.6 ? dropItem(profile, Math.max(0, profile.stats.best - 1), this.rand) : undefined
      profile.stats.bosses += 1
      session.quest('boss', 1, now)
      session.sendProfile()
      session.emit('bossEnd', { won: true, wins, item })
    }
    this.bossCount += 1
    this.tell(now)
  }

  tickBoss(dt, now) {
    const { boss } = this
    if (!boss) {
      if (now < this.next || !this.members.size) return
      this.boss = { hp: BOSS.hits, max: BOSS.hits, until: now + BOSS.up, fighters: new Map(), blastIn: BOSS.blast.every + 1 }
      this.tell(now)
      return
    }
    if (now >= boss.until) {
      this.endBoss(false, now)
      return
    }
    const there = [...boss.fighters.keys()].filter((s) => this.members.has(s) && inArena(s.getPosition().x))
    boss.blastIn -= dt
    if (boss.blastIn <= 0 && there.length) {
      boss.blastIn = BOSS.blast.every
      // At one of every four, wherever they stand now.
      for (let i = 0; i < Math.ceil(there.length / 4) + 1; i += 1) {
        const p = there[Math.floor(this.rand() * there.length)].getPosition()
        const off = i ? 5 : 0
        const blast = { x: p.x + (this.rand() - 0.5) * off, z: p.z + (this.rand() - 0.5) * off, at: now + BOSS.blast.warn * 1000 }
        this.blasts.push(blast)
        this.emitAll('blast', { x: blast.x, z: blast.z, ms: BOSS.blast.warn * 1000, r: BOSS.blast.radius })
      }
    }
    for (let i = this.blasts.length - 1; i >= 0; i -= 1) {
      const blast = this.blasts[i]
      if (now < blast.at) continue
      this.blasts.splice(i, 1)
      for (const session of there) {
        const p = session.getPosition()
        if (p.y < 1.2 && Math.hypot(p.x - blast.x, p.z - blast.z) < BOSS.blast.radius) session.hurt(BOSS.blast.hit, now)
      }
    }
    if (this.news && now - this.newsAt > NEWS_MS) this.tell(now)
  }

  // --- Duels ------------------------------------------------------------------------------

  duelNews(now, winner) {
    const { a, b, hp, phase, until } = this.duel
    this.emitAll('duel', { phase, a: this.members.get(a), b: this.members.get(b), hp: [...hp], ms: until - now, winner: winner && this.members.get(winner) })
  }

  duelHit(session, special, now) {
    const { duel } = this
    const mine = session === duel.a ? 0 : 1
    const p = session.getPosition()
    const q = (mine ? duel.a : duel.b).getPosition()
    if (Math.hypot(p.x - q.x, p.z - q.z) > (special ? SPECIAL.reach : REACH) + 1) return
    const [low, high] = DUEL.hit
    const damage = special ? DUEL.special : low + Math.floor(this.rand() * (high - low + 1))
    duel.hp[1 - mine] = Math.max(0, duel.hp[1 - mine] - damage)
    if (duel.hp[1 - mine] <= 0) this.endDuel(session, now)
    else this.duelNews(now)
  }

  endDuel(winner, now) {
    const { duel } = this
    const loser = winner === duel.a ? duel.b : duel.a
    duel.phase = 'over'
    this.duelNews(now, winner)
    this.duel = null
    for (const session of [duel.a, duel.b]) this.resting.add(session)
    winner.duelStreak = (winner.duelStreak || 0) + 1
    loser.duelStreak = 0
    const { profile } = winner
    let wins = 0
    // (Not for the same two hitting each other over and over.)
    if (now - (this.paidAt.get(winner) ?? -Infinity) > DUEL.paidEvery) {
      this.paidAt.set(winner, now)
      wins = Math.round(winsOf(profile, DUEL.prize) * (1 + Math.min(10, winner.duelStreak - 1) * DUEL.streak))
      addWins(profile, wins)
    }
    profile.stats.duels += 1
    winner.sendProfile()
    winner.emit('duelEnd', { won: true, wins, streak: winner.duelStreak })
    loser.emit('duelEnd', { won: false })
  }

  tickDuel(now) {
    const { duel } = this
    for (const session of this.resting) {
      const p = session.getPosition()
      if (!inRing(p.x, p.z, 0.5)) this.resting.delete(session)
    }
    if (!duel) {
      const ready = [...this.members.keys()].filter((s) => {
        const p = s.getPosition()
        return !this.resting.has(s) && !s.down && inRing(p.x, p.z)
      })
      if (ready.length < 2) return
      const [a, b] = ready
      this.duel = { a, b, hp: [DUEL.health, DUEL.health], phase: 'ready', until: now + DUEL.ready }
      this.duelNews(now)
      return
    }
    // Out of the ring is out of the duel.
    const pa = duel.a.getPosition()
    const pb = duel.b.getPosition()
    const outA = !this.members.has(duel.a) || !inRing(pa.x, pa.z, 1.2)
    const outB = !this.members.has(duel.b) || !inRing(pb.x, pb.z, 1.2)
    if (duel.phase === 'ready') {
      if (outA || outB) {
        duel.phase = 'over'
        this.duelNews(now)
        this.duel = null
      } else if (now >= duel.until) {
        duel.phase = 'fight'
        duel.until = now + DUEL.ms
        this.duelNews(now)
      }
      return
    }
    if (outA) this.endDuel(duel.b, now)
    else if (outB) this.endDuel(duel.a, now)
    else if (now >= duel.until) this.endDuel(duel.hp[0] >= duel.hp[1] ? duel.a : duel.b, now)
  }

  // --- For the sessions ----------------------------------------------------------------------

  /** `session` has no health left. True if that's settled here: back to the lobby, and the portal is still there. */
  fell(session) {
    if (!inArena(session.getPosition().x)) return false
    session.goHome('fell')
    return true
  }

  /** `session` is leaving wherever they are, or the room. */
  left(session) {
    if (this.duel && (this.duel.a === session || this.duel.b === session)) {
      const other = this.duel.a === session ? this.duel.b : this.duel.a
      if (this.duel.phase === 'fight') this.endDuel(other, this.now ?? 0)
      else this.duel = null
    }
  }

  tick(dt, now) {
    this.now = now
    this.tickBoss(dt, now)
    this.tickDuel(now)
  }
}

