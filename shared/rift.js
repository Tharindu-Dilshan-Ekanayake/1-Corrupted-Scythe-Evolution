import { FOE, FOES, GOLDEN_CHANCE, REACH, RIFT, SPECIAL } from './balance.js'
import { girth, stepFoes } from './combat.js'
import { addSwings, applyGrant, dropItem, hitDamage, reviveCost } from './logic.js'
import { inRift, RIFT_AT } from './world.js'

/** What comes at depth `depth`: which kind, and the big one's name at every fifth. */
export function riftFoes(depth) {
  const { kind, boss } = RIFT.kinds[Math.floor((depth - 1) / RIFT.boss) % RIFT.kinds.length]
  return { kind, boss: depth % RIFT.boss === 0 ? boss : null }
}

/** Where whoever goes in first starts: half as deep as they've been, just after a big one. */
export const riftStart = (best) => Math.floor(best / 2 / RIFT.boss) * RIFT.boss + 1

/** The wave of `depth` for `players` of you, health counted in hits, on a ring round the middle. */
export function createRiftWave(depth, players, rand = Math.random) {
  const { kind, boss } = riftFoes(depth)
  const count = Math.min(RIFT.most, 3 + Math.floor(depth / 8) + (players - 1))
  const hits = RIFT.hits + depth * RIFT.deeper
  const turn = rand() * Math.PI * 2
  return Array.from({ length: count }, (_, k) => {
    const big = Boolean(boss) && k === 0
    const golden = !big && rand() < GOLDEN_CHANCE
    const max = Math.round(big ? hits * RIFT.big * (0.5 + players / 2) : hits * (golden ? FOE.golden : 1))
    const a = turn + (k / count) * Math.PI * 2
    const out = RIFT_AT.r - 4
    return {
      id: k, kind, name: big ? boss : `${golden ? 'Golden ' : ''}${FOES[kind].name}`, golden, boss: big, max, hp: max,
      x: RIFT_AT.x + Math.sin(a) * out, z: RIFT_AT.z + Math.cos(a) * out, yaw: a + Math.PI, wind: 0, rest: rand() * 0.6, struck: 0,
    }
  })
}

const near = (p, q, r) => Math.hypot(p.x - q.x, p.z - q.z) < r
const tenth = (n) => Math.round(n * 10) / 10

/** Keeps a foe on the island. */
function keepOn(f) {
  const dx = f.x - RIFT_AT.x
  const dz = f.z - RIFT_AT.z
  const far = Math.hypot(dx, dz)
  const most = RIFT_AT.r - 1.2
  if (far <= most) return
  f.x = RIFT_AT.x + (dx / far) * most
  f.z = RIFT_AT.z + (dz / far) * most
}

/**
 * The Rift: everybody in it fights the same foes, one depth after another, each harder than the last. Every
 * hit counts the same, so friends of any level help. Whoever falls is got up again by a friend who
 * stands beside them, or is sent home after a while.
 *
 * Those in it hear:
 * - 'rift' { depth, foes, wait }  a new depth: who's there (none yet: `wait` ms until they come)
 * - 'riftAt' { foes: [id, x, z, hp, wind, rest][], down: [id, share][] }  five times a second
 * - 'riftClear' { depth, wins, best, item }
 * - 'riftEnd' { depth, wins, best }  once they're out: how deep they got, what it paid
 */
export class Rift {
  constructor(arena) {
    this.arena = arena
    /** session -> { hits, wins, deepest, from, until, help }, `until` when they're sent home once down. */
    this.members = new Map()
    this.empty()
  }

  empty() {
    this.depth = 0
    this.foes = null
    /** Seconds until the next depth starts. */
    this.wait = 0
    this.newsAt = 0
  }

  tell(type, payload) {
    for (const session of this.members.keys()) session.emit(type, payload)
  }

  news() {
    return { depth: this.depth, foes: this.foes ?? [], wait: this.foes ? 0 : Math.round(this.wait * 1000) }
  }

  join(session) {
    if (this.members.has(session)) return
    if (!this.members.size) {
      this.empty()
      this.depth = riftStart(session.profile.stats.depth)
      this.wait = RIFT.rest
    }
    const a = this.arena.rand() * Math.PI * 2
    this.members.set(session, { hits: 0, wins: 0, deepest: 0, from: session.profile.stats.depth, until: 0, help: 0 })
    session.place(RIFT_AT.x + Math.sin(a) * 5, RIFT_AT.z + Math.cos(a) * 5, a, 'rift')
    session.emit('rift', this.news())
  }

  /** `session` is out: what it came to. */
  leave(session, told = true) {
    const m = this.members.get(session)
    if (!m) return
    this.members.delete(session)
    if (told) session.emit('riftEnd', { depth: m.deepest, wins: m.wins, best: session.profile.stats.depth > m.from })
    if (!this.members.size) this.empty()
  }

  /** `session` has swung: into `hits` as in a stage, [id, damage as shown, hits left]. */
  struck(session, special, now, hits) {
    const m = this.members.get(session)
    if (!m || !this.foes) return
    const p = session.getPosition()
    const reach = (special ? SPECIAL.reach : REACH) + 1.5
    const strength = special ? SPECIAL.damage : 1
    const shown = Math.round(hitDamage(session.profile, now) * strength)
    for (const f of this.foes) {
      if (f.hp <= 0 || !near(f, p, reach + girth(f))) continue
      f.hp = Math.max(0, f.hp - strength)
      m.hits += 1
      hits.push([f.id, shown, f.hp])
    }
  }

  /** Whoever is down in `hits` pays the one who did it. After 'swung', so that it's seen first. */
  paid(session, hits, now) {
    if (!this.foes) return
    for (const [id, , hp] of hits) {
      if (hp > 0) continue
      const f = this.foes[id]
      session.felledTogether(f.boss ? 'boss' : f.golden ? 'golden' : 'foe', f, now)
    }
    if (this.foes.every((f) => f.hp <= 0)) this.clear(now)
  }

  clear(now) {
    const { depth } = this
    const big = depth % RIFT.boss === 0
    for (const [session, m] of this.members) {
      const { profile } = session
      const { hits } = m
      m.hits = 0
      // Whoever only looked on gets nothing.
      if (!hits) continue
      const { wins } = applyGrant(profile, big ? RIFT.bossPrize : RIFT.prize, now)
      addSwings(profile, big ? 40 : 10, now)
      const item = big && this.arena.rand() < 0.6 ? dropItem(profile, Math.max(0, profile.stats.best - 1), this.arena.rand) : undefined
      m.wins += wins
      m.deepest = depth
      // One deeper at a time, however strong the friends who took you along.
      const best = depth > profile.stats.depth
      if (best) profile.stats.depth += 1
      session.quest('rift', 1, now)
      session.sendProfile()
      session.emit('riftClear', { depth, wins, best, item })
    }
    this.depth += 1
    this.foes = null
    this.wait = RIFT.rest
    this.tell('rift', this.news())
  }

  /** No health left: down until a friend comes, or the time is up. True if they're ours. */
  fell(session, now) {
    const m = this.members.get(session)
    if (!m) return false
    const ms = this.members.size > 1 ? RIFT.down : RIFT.alone
    m.until = now + ms
    m.help = 0
    const stage = Math.max(0, session.profile.stats.best - 1)
    session.down = { stage, until: Infinity, where: 'rift' }
    session.emit('died', { stage, ms, revive: reviveCost(stage, 'revive'), where: 'rift', friends: this.members.size > 1 })
    // Nobody left to help: a short while for whoever wants to get up for Wins, then home.
    if ([...this.members.keys()].every((s) => s.down)) {
      for (const [other, o] of this.members) {
        if (o.until <= now + RIFT.alone) continue
        o.until = now + RIFT.alone
        other.emit('died', { stage: other.down.stage, ms: RIFT.alone, revive: reviveCost(other.down.stage, 'revive'), where: 'rift', friends: false, again: true })
      }
    }
    return true
  }

  tick(dt, now) {
    if (!this.members.size) return
    for (const session of [...this.members.keys()]) {
      if (!this.arena.members.has(session)) this.leave(session, false)
      else if (!inRift(session.getPosition().x)) this.leave(session)
    }
    if (!this.members.size) return
    const up = [...this.members.keys()].filter((s) => !s.down)
    this.help(up, dt, now)

    if (!this.foes) {
      this.wait -= dt
      if (this.wait > 0 || !up.length) return
      this.foes = createRiftWave(this.depth, this.members.size, this.arena.rand)
      for (const m of this.members.values()) m.hits = 0
      this.tell('rift', this.news())
      return
    }
    if (up.length) {
      const hurt = (1 + (this.depth - 1) * RIFT.harder) * RIFT.hit
      const target = (f) => {
        let best = null
        let least = Infinity
        for (const s of up) {
          const p = s.getPosition()
          const far = Math.hypot(p.x - f.x, p.z - f.z)
          if (far < least && !s.down) {
            least = far
            best = s
          }
        }
        return best
      }
      stepFoes(this.foes, dt, (f) => target(f)?.getPosition(), (f) => target(f)?.hurt((f.boss ? FOE.bossHit : FOE.hit) * hurt, now), keepOn)
    }
    if (now - this.newsAt < 200) return
    this.newsAt = now
    const down = [...this.members].filter(([s]) => s.down).map(([s, m]) => [this.arena.members.get(s), tenth(m.help / RIFT.help)])
    this.tell('riftAt', { foes: this.foes.map((f) => [f.id, tenth(f.x), tenth(f.z), f.hp, tenth(f.wind), tenth(f.rest)]), down })
  }

  /** Those who are down: up again by a friend, or home. */
  help(up, dt, now) {
    for (const [session, m] of [...this.members]) {
      if (!session.down) continue
      const p = session.getPosition()
      m.help = up.some((s) => near(s.getPosition(), p, RIFT.near)) ? m.help + dt : Math.max(0, m.help - dt)
      if (m.help >= RIFT.help) session.getUp(now)
      else if (now >= m.until) session.goHome('rift')
    }
  }
}
