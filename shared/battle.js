import { BATTLE, REACH, SPECIAL } from './balance.js'
import { applyGrant, maxHealth } from './logic.js'
import { BATTLE_AT, inBattle } from './world.js'

/**
 * Friends against friends: everybody for themselves, in an arena of their own. Only those who come in fight, every
 * hit takes the same share of your health whatever your level, and falling costs nothing: you're back after a moment.
 *
 * Those in it hear:
 * - 'battle' { phase: 'wait' | 'ready' | 'fight' | 'over', ms, you, list: [id, knockouts, health share, down][] }
 * - 'smack' { hits: [id, share of health][] }  whom your swing hit
 * - 'push' { x, z }  somebody hit you: this way you go
 * - 'ko' { by, ms }  you're down, by whom, and until when
 * - 'battleEnd' { won, winner, knockouts, wins }
 */
export class Battle {
  constructor(arena) {
    this.arena = arena
    /** session -> { score, hits, safe, by, back }: `safe` until when nobody can hit them, `back` when they get up. */
    this.members = new Map()
    this.phase = 'wait'
    this.until = 0
    this.newsAt = 0
    this.news = false
  }

  id(session) {
    return this.arena.members.get(session)
  }

  tell(now) {
    this.news = false
    this.newsAt = now
    const list = [...this.members].map(([s, m]) => [this.id(s), m.score, Math.round((s.health / maxHealth(s.profile)) * 100) / 100, Boolean(s.down)])
    const ms = this.phase === 'wait' ? 0 : Math.max(0, this.until - now)
    for (const session of this.members.keys()) session.emit('battle', { phase: this.phase, ms, you: this.id(session), list })
  }

  begin(phase, ms, now) {
    this.phase = phase
    this.until = now + ms
    this.news = true
  }

  /** On the ring, looking in: the `k`th of `n`. */
  put(session, k, n, now) {
    const a = (k / n) * Math.PI * 2
    const out = BATTLE_AT.r * 0.62
    session.place(BATTLE_AT.x + Math.sin(a) * out, BATTLE_AT.z + Math.cos(a) * out, a + Math.PI, 'battle')
    const m = this.members.get(session)
    m.safe = now + BATTLE.safe
    m.back = 0
    this.news = true
  }

  join(session, now) {
    if (this.members.has(session)) return
    this.members.set(session, { score: 0, hits: 0, safe: 0, by: null, back: 0 })
    this.put(session, this.arena.rand() * 8, 8, now)
  }

  leave(session) {
    if (this.members.delete(session)) this.news = true
  }

  /** `session` has swung: whoever is in front of them, or all round for the whirl. */
  struck(session, special, now) {
    const me = this.members.get(session)
    if (!me || this.phase !== 'fight') return
    const p = session.getPosition()
    const reach = (special ? SPECIAL.reach * 0.7 : REACH) + 0.8
    const hits = []
    for (const [other, m] of this.members) {
      if (other === session || other.down || now < m.safe) continue
      const q = other.getPosition()
      const dx = q.x - p.x
      const dz = q.z - p.z
      const far = Math.hypot(dx, dz)
      if (far > reach) continue
      // (Close up it's a hit whichever way you look.)
      if (!special && far > 2 && Number.isFinite(p.rotY) && (dx * Math.sin(p.rotY) + dz * Math.cos(p.rotY)) / far < BATTLE.front) continue
      const share = special ? BATTLE.special : BATTLE.hit
      m.by = session
      me.hits += 1
      hits.push([this.id(other), share])
      other.emit('push', { x: far > 0.01 ? dx / far : 0, z: far > 0.01 ? dz / far : 1 })
      other.hurt(maxHealth(other.profile) * share, now)
    }
    if (!hits.length) return
    me.safe = 0
    this.news = true
    session.emit('smack', { hits })
  }

  /** No health left: a point for whoever did it. True if they're ours. */
  fell(session, now) {
    const m = this.members.get(session)
    if (!m) return false
    const by = this.members.get(m.by)
    if (by) by.score += 1
    m.back = now + BATTLE.down
    session.down = { stage: 0, until: Infinity, where: 'battle' }
    session.emit('ko', { by: this.id(m.by) ?? null, ms: BATTLE.down })
    this.news = true
    if (by && by.score >= BATTLE.goal) this.end(now)
    return true
  }

  end(now) {
    const most = Math.max(...[...this.members.values()].map((m) => m.score))
    const winners = [...this.members].filter(([, m]) => m.score === most && most > 0).map(([s]) => s)
    for (const [session, m] of this.members) {
      const won = winners.includes(session)
      let wins = 0
      if (m.hits) {
        wins = applyGrant(session.profile, won ? BATTLE.prize : BATTLE.share, now).wins
        if (won) session.profile.stats.battles += 1
        session.quest('battle', 1, now)
        session.sendProfile()
      }
      session.emit('battleEnd', { won, winner: winners.length === 1 ? this.id(winners[0]) : null, knockouts: m.score, wins })
    }
    this.begin('over', BATTLE.rest, now)
  }

  tick(_dt, now) {
    if (!this.members.size) {
      this.phase = 'wait'
      return
    }
    for (const session of [...this.members.keys()]) if (!this.arena.members.has(session) || !inBattle(session.getPosition().x)) this.leave(session)
    const n = this.members.size
    if (n < 2) {
      if (this.phase !== 'wait') this.begin('wait', 0, now)
    } else if (this.phase === 'wait' || (this.phase === 'over' && now >= this.until)) {
      this.begin('ready', BATTLE.ready, now)
      let k = 0
      for (const [session, m] of this.members) {
        Object.assign(m, { score: 0, hits: 0, by: null })
        this.put(session, k, n, now)
        k += 1
      }
    } else if (this.phase === 'ready' && now >= this.until) this.begin('fight', BATTLE.ms, now)
    else if (this.phase === 'fight' && now >= this.until) this.end(now)

    for (const [session, m] of this.members) {
      if (session.down && now >= m.back) this.put(session, this.arena.rand() * 8, 8, now)
    }
    // (Health comes back by itself, too.)
    if (this.news || (this.phase === 'fight' && now - this.newsAt > 1000)) if (now - this.newsAt >= 150) this.tell(now)
  }
}
