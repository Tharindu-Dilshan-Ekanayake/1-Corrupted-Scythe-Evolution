import { Battle } from './battle.js'
import { BossFight } from './boss.js'
import { Rift } from './rift.js'
import { inArena, inBattle, inRift } from './world.js'

/**
 * What a whole room does together: the boss that comes every few minutes (boss.js), the Rift (rift.js) and the fights between
 * friends (battle.js). The room has one of these for all its sessions; offline there's one for just you.
 *
 * `emitAll(type, payload)` tells everybody:
 * - 'friends' { rift, depth, battle }  how many are in the Rift and how deep, and how many in the battle
 * - and what boss.js says
 */
export class Arena {
  constructor({ now, emitAll, rand = Math.random }) {
    this.emitAll = emitAll
    this.rand = rand
    /** session -> id, for as long as they're in the room. */
    this.members = new Map()
    this.fight = new BossFight(this, now)
    this.rift = new Rift(this)
    this.battle = new Battle(this)
    this.friends = ''
  }

  /** The boss that's up, or null. */
  get boss() {
    return this.fight.boss
  }

  add(session, id) {
    this.members.set(session, id)
    session.arena = this
  }

  remove(session) {
    this.members.delete(session)
    this.rift.leave(session, false)
    this.battle.leave(session)
  }

  bossNews(now) {
    return this.fight.news(now)
  }

  /** Who is with friends now, for the card at their portal and those who may want to join. */
  friendsNews() {
    return { rift: this.rift.members.size, depth: this.rift.depth, battle: this.battle.members.size }
  }

  /** Back after a lost connection: how it stands where they are. */
  resume(session, now) {
    if (this.rift.members.has(session)) session.emit('rift', this.rift.news())
    if (this.battle.members.has(session)) this.battle.tell(now)
  }

  /** Into the arena, if there's anybody to fight. */
  join(session, now) {
    this.fight.join(session, now)
  }

  /** `session` has swung, wherever they are: whom they hit in the Rift goes into `hits`; returns how many hits it was for the boss. */
  struck(session, special, now, hits) {
    const { x } = session.getPosition()
    if (inArena(x)) return this.fight.struck(session, special, now)
    if (inRift(x)) this.rift.struck(session, special, now, hits)
    else if (inBattle(x)) this.battle.struck(session, special, now)
    return 0
  }

  /** `session` has no health left. True if that's settled here. */
  fell(session, now) {
    const { x } = session.getPosition()
    if (inRift(x)) return this.rift.fell(session, now)
    if (inBattle(x)) return this.battle.fell(session, now)
    return inArena(x) && this.fight.fell(session, now)
  }

  tick(dt, now) {
    this.fight.tick(now)
    this.rift.tick(dt, now)
    this.battle.tick(dt, now)
    const friends = this.friendsNews()
    const key = `${friends.rift} ${friends.depth} ${friends.battle}`
    if (key === this.friends) return
    this.friends = key
    this.emitAll('friends', friends)
  }
}

