import { Room } from '@colyseus/core'

import { Arena } from '../../../shared/arena.js'
import { AD_REWARDS } from '../../../shared/balance.js'
import { emoteId } from '../../../shared/emotes.js'
import { levelStatus, walkSpeed } from '../../../shared/logic.js'
import { PlayerSession } from '../../../shared/session.js'
import { groundAt, isAway, keepInside, SPAWN } from '../../../shared/world.js'
import { resolveIdentity, verifyAdReward } from '../bloxityApi.js'
import { reportLeaver } from '../bloxityLeaderboards.js'
import { carryOverGuest, lastSaves, loadProfile, saveProfile } from '../db.js'
import { knobNews, onKnobsChange } from '../events.js'
import { getLeaderboards } from '../leaderboards.js'
import { activePlayers, liveRooms } from '../registry.js'
import { GameState, PlayerState } from './schema.js'

/** Players per room. ROOM_SIZE in .github/workflows/deploy.yml must say the same. */
export const MAX_CLIENTS = 12
const RECONNECT_SECONDS = 20
/** Everybody is saved this often; whoever gained something worth having (`worthSaving`), this soon after. */
const AUTOSAVE_MS = 5000
const SOON_MS = 2000
/** State patches to clients, and the rules' simulation, per second. */
const PATCH_HZ = 15
const SIM_HZ = 10
/** Allowance on top of max speed for a position update to be accepted. */
const MOVE_SLACK = 2.5
/** Close code used when the same player joins somewhere else (4000-4010 are Colyseus's own). */
const DUPLICATE_LOGIN = 4100
/** Names this server process in save ownership; Legion sets POD_NAME per pod. */
const POD = process.env.POD_NAME || `local-${process.pid}`

/** What other players may be told someone is doing. */
const ANIMS = ['idle', 'walk', 'jump', 'dead']
/** The highest anybody jumps (m). */
const MAX_HIGH = 5

/** Changes with whatever a player would miss: Wins, what's bought, hatched, rolled, claimed or cleared. */
const worthSaving = ({ wins, rebirths, scythes, zones, auras, team, passes, daily, tutorialStep, stats }) =>
  [wins, rebirths, scythes.length, zones.length, auras.length, team.join(), Object.keys(passes).length, daily.day, tutorialStep, stats.totalWins, stats.best, stats.depth, stats.hatched, stats.rolls].join('|')

/** Unambiguous characters for lobby codes people read out to each other. */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const makeCode = (length = 5) =>
  Array.from({ length }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('')

const cleanName = (name) =>
  String(name || 'Player')
    .replace(/[^\p{L}\p{N} _.-]/gu, '')
    .trim()
    .slice(0, 20) || 'Player'

/**
 * One lobby: up to 12 players sharing a world. All game rules run in each player's
 * PlayerSession; the room handles networking, position validation, persistence and
 * the small shared state other players render from.
 */
export class GameRoom extends Room {
  maxClients = MAX_CLIENTS
  autoDispose = true

  /**
   * sessionId -> { session, name, playerId, verified, owner, lastPos, lastPosAt,
   *                kicked?, reconnection?, adPending? }
   * `owner` claims the player's save for this session (see db.js); `verified` says
   * Boxity vouched for the id (see bloxityApi.js).
   */
  members = new Map()

  onCreate(options = {}) {
    this.setState(new GameState())
    if (options.private) {
      // A short code friends can type instead of the long generated room id.
      this.roomId = makeCode()
      this.state.code = this.roomId
      this.state.isPrivate = true
      this.setPrivate(true)
    }
    this.setPatchRate(1000 / PATCH_HZ)
    this.setSimulationInterval((dt) => this.tick(dt / 1000), 1000 / SIM_HZ)
    this.updateListing()
    liveRooms.add(this)

    /** What they do together: the room's boss, the Rift, the battle (shared/arena.js). */
    this.arena = new Arena({ now: Date.now(), emitAll: (type, payload) => this.broadcast(type, payload) })

    // Everything the client can ask for goes through the player's session.
    this.onMessage('*', (client, type, payload) => {
      if (type === 'pos') return this.handlePosition(client, payload)
      if (type === 'look') return this.handleLook(client, payload)
      // Boxity rewards: checked with Boxity by the server, never granted on the client's word.
      if (type === 'adReward') return this.handleAdReward(client, payload)
      const member = this.members.get(client.sessionId)
      if (!member) return
      this.guard(type, () => {
        member.session.handle(String(type), payload || {}, Date.now())
        this.syncPlayer(client.sessionId)
      })
    })

    // A Boxity event started or ended: everyone hears of it at once.
    this.offKnobs = onKnobsChange(() => this.broadcast('knobs', knobNews()))
    this.autosave = setInterval(() => this.saveAll(), AUTOSAVE_MS)
  }

  /**
   * Who is joining. Join options are `{ playerId, name, token, gameSlug }`, `token`
   * being the Boxity SDK's game token (null for guests). A token is verified with
   * Boxity and its account id becomes the save key; without one the player is a guest.
   * See resolveIdentity for the details. Throwing refuses the join.
   */
  async onAuth(_client, options) {
    const identity = await resolveIdentity(options)
    return { ...identity, name: cleanName(identity.name || options?.name) }
  }

  async onJoin(client, _options, auth) {
    const { playerId, name, verified = false, carriedFrom = [] } = client.auth || auth

    // Same account joining again (a refresh, a new tab, a reconnect the old session
    // hasn't noticed yet): the newest connection wins. The old one is saved and removed
    // at once, even when it's only a seat held open for a reconnect - otherwise a
    // frozen copy of the player would stand in the lobby until that ran out.
    const existing = activePlayers.get(playerId)
    if (existing) await existing.room.evict(existing.client, 'You joined from another window.')

    const now = Date.now()
    const owner = `${POD}:${client.sessionId}`
    // An account's first visit brings along what it played as a guest (once only).
    if (verified && carriedFrom.length) {
      const from = await carryOverGuest(playerId, carriedFrom, name)
      if (from) console.log(`[room] carried guest ${from} into ${playerId}`)
    }
    const profile = await loadProfile(playerId, name, owner)

    const player = new PlayerState()
    const spawnX = SPAWN.x + (Math.random() - 0.5) * 6
    const spawnZ = SPAWN.z + (Math.random() - 0.5) * 2
    // `uid` lets clients match Boxity chat to players; only a verified id is shown.
    Object.assign(player, { name, uid: verified ? playerId : '', x: spawnX, y: 0, z: spawnZ, rotY: Math.PI, anim: 'idle', emote: '', swings: 0, whirls: 0 })
    this.state.players.set(client.sessionId, player)

    const member = {
      name,
      playerId,
      verified,
      owner,
      lastPos: { x: spawnX, y: 0, z: spawnZ },
      lastPosAt: now,
      worth: worthSaving(profile),
      savedAt: now,
    }
    const session = new PlayerSession(profile, {
      now,
      emit: (type, payload) => client.send(type, payload),
      getPosition: () => player,
      // The game moved them: from here on that's where they are.
      onPlace: ({ x, y, z }) => {
        Object.assign(player, { x, y, z, anim: 'idle' })
        Object.assign(member.lastPos, { x, y, z })
        member.lastPosAt = Date.now()
      },
    })
    this.arena.add(session, client.sessionId)

    member.session = session
    this.members.set(client.sessionId, member)
    activePlayers.set(playerId, { room: this, client })

    client.send('knobs', knobNews())
    session.sendProfile()
    client.send('spawn', { x: spawnX, z: spawnZ, now })
    client.send('leaderboards', getLeaderboards())
    client.send('boss', this.arena.bossNews(now))
    client.send('friends', this.arena.friendsNews())
    session.welcome(now)
    this.syncPlayer(client.sessionId)
    this.updateListing()
  }

  /** Dropped without saying goodbye (mobile network blip): hold the seat. */
  async onDrop(client) {
    const member = this.members.get(client.sessionId)
    if (!member || member.kicked) return
    // They may well turn up on another pod next, and that one loads what's saved.
    this.save(client.sessionId)
    member.reconnection = this.allowReconnection(client, RECONNECT_SECONDS)
    try {
      await member.reconnection
    } catch {
      // Window expired, or the player came back as a new session (evict); onLeave
      // cleans up.
    } finally {
      member.reconnection = null
    }
  }

  onReconnect(client) {
    const member = this.members.get(client.sessionId)
    if (!member) return
    activePlayers.set(member.playerId, { room: this, client })
    member.session.emit = (type, payload) => client.send(type, payload)
    client.send('knobs', knobNews())
    member.session.resume()
    const { x, y, z } = member.lastPos
    client.send('correct', { x, y, z })
    client.send('boss', this.arena.bossNews(Date.now()))
    client.send('friends', this.arena.friendsNews())
    this.arena.resume(member.session, Date.now())
  }

  async onLeave(client) {
    const member = this.members.get(client.sessionId)
    this.state.players.delete(client.sessionId)
    if (member) {
      if (activePlayers.get(member.playerId)?.client === client) activePlayers.delete(member.playerId)
      this.arena.remove(member.session)
      this.members.delete(client.sessionId)
      if (!member.kicked) {
        if (member.verified) reportLeaver(member.playerId, member.session.profile)
        await saveProfile(member.session.profile, member.owner)
      }
    }
    this.updateListing()
  }

  /**
   * The pod is going away (a deploy, or scaling in): save everyone, then close with
   * SERVER_SHUTDOWN, which sends each client back through the matchmaker to a pod
   * that's staying.
   */
  async onBeforeShutdown() {
    lastSaves()
    await this.saveAll()
    super.onBeforeShutdown()
  }

  async onDispose() {
    clearInterval(this.autosave)
    this.offKnobs?.()
    liveRooms.delete(this)
    await this.saveAll()
  }

  // --- Helpers -----------------------------------------------------------------------

  /**
   * Saves and removes a player who has joined again elsewhere: gone from everyone's
   * view at once, and a seat held for their reconnect let go rather than left to run
   * out.
   */
  async evict(client, reason, save = true) {
    const member = this.members.get(client.sessionId)
    this.state.players.delete(client.sessionId)
    if (member && !member.kicked) {
      member.kicked = true
      this.arena.remove(member.session)
      if (save) await saveProfile(member.session.profile, member.owner)
      member.reconnection?.reject(new Error('replaced by a new session'))
    }
    try {
      client.send('kicked', { reason })
      client.leave(DUPLICATE_LOGIN)
    } catch {
      // Already disconnected (the held-seat case).
    }
  }

  saveAll() {
    return Promise.all([...this.members.keys()].map((id) => this.save(id)))
  }

  /** Saves one player. If they've gone on somewhere else meanwhile, this session is over: nothing it earned would count. */
  async save(sessionId) {
    const member = this.members.get(sessionId)
    if (!member || member.kicked) return
    member.savedAt = Date.now()
    member.worth = worthSaving(member.session.profile)
    if ((await saveProfile(member.session.profile, member.owner)) !== 'taken' || this.members.get(sessionId) !== member) return
    const client = this.clients.find((c) => c.sessionId === sessionId)
    if (client) await this.evict(client, 'You joined from another window.', false)
  }

  /** One player's trouble mustn't bring the server down for everybody. */
  guard(what, run) {
    try {
      run()
    } catch (err) {
      console.error(`[room] ${what} failed`, err)
    }
  }

  updateListing() {
    this.setMetadata({
      players: this.clients.length,
      isPrivate: Boolean(this.state.isPrivate),
      region: process.env.REGION || 'default',
    })
  }

  /** Copies the public bits of a profile into the synced state (only what changed). */
  syncPlayer(sessionId) {
    const member = this.members.get(sessionId)
    const player = this.state.players.get(sessionId)
    if (!member || !player) return
    const { session } = member
    const p = session.profile
    const { level } = levelStatus(p)
    const pets = p.team.join(',')
    if (player.rebirths !== p.rebirths) player.rebirths = p.rebirths
    if (player.level !== level) player.level = level
    if (player.scythe !== p.scythe) player.scythe = p.scythe
    if (player.aura !== p.aura) player.aura = p.aura
    if (player.pets !== pets) player.pets = pets
    // (Counters: whoever sees one go up plays the swing.)
    player.swings = session.swings & 255
    player.whirls = session.whirls & 255
    if (session.down) player.anim = 'dead'
  }

  /**
   * Position reports, ~10 Hz from each client: `{ x, y, z, r: heading, a: anim, e: emote }`.
   * Accepted if you could have walked there since the last one, no further north than the
   * waves you've cleared; otherwise the client is put back.
   */
  handlePosition(client, msg) {
    const member = this.members.get(client.sessionId)
    const player = this.state.players.get(client.sessionId)
    if (!member || !player || !msg) return
    if (![msg.x, msg.y, msg.z].every(Number.isFinite)) return
    const { session, lastPos: last } = member
    const now = Date.now()
    const { x, z } = keepInside({ x: msg.x, z: msg.z }, session.open, 0.7)
    const floor = isAway(x) ? 0 : groundAt(x, z)
    const y = Math.min(floor + MAX_HIGH, Math.max(floor, msg.y))
    const reach = walkSpeed(session.profile) * Math.max(0.05, (now - member.lastPosAt) / 1000) + MOVE_SLACK
    if (Math.hypot(x - last.x, z - last.z) > reach) {
      this.correct(client, player, last)
      return
    }
    last.x = player.x = x
    last.y = player.y = y
    last.z = player.z = z
    member.lastPosAt = now
    player.rotY = Number(msg.r) || 0
    player.anim = session.down ? 'dead' : ANIMS.includes(msg.a) ? msg.a : 'idle'
    player.emote = emoteId(msg.e)
  }

  correct(client, player, to) {
    player.x = to.x
    player.y = to.y
    player.z = to.z
    client.send('correct', { x: to.x, y: to.y, z: to.z })
  }

  /**
   * 'adReward' `{ placement, rewardToken }`: the client watched a rewarded ad. Paid
   * only once Boxity confirms the token, and only within the placement's cooldown
   * (applyAdReward); one check at a time per player.
   */
  async handleAdReward(client, msg) {
    const member = this.members.get(client.sessionId)
    const placement = String(msg?.placement || '')
    const rewardToken = msg?.rewardToken
    if (!member || member.adPending || !AD_REWARDS[placement]) return
    if (typeof rewardToken !== 'string' || !rewardToken || rewardToken.length > 4096) return
    member.adPending = true
    try {
      if (!(await verifyAdReward(rewardToken, placement))) return
      // Still here after the wait?
      if (this.members.get(client.sessionId) !== member || member.kicked) return
      member.session.grantAdReward(placement, Date.now())
      this.syncPlayer(client.sessionId)
    } finally {
      member.adPending = false
    }
  }

  /**
   * What a player's avatar wears, so everyone else can dress them the same. Purely
   * cosmetic, so trusted as sent, but kept to a small object of short strings and
   * plain numbers.
   */
  handleLook(client, msg) {
    const player = this.state.players.get(client.sessionId)
    if (!player || !msg || typeof msg !== 'object') return
    const clean = (obj, keep) => {
      const out = {}
      if (!obj || typeof obj !== 'object') return out
      for (const [key, value] of Object.entries(obj).slice(0, 24)) {
        if (key.length > 24) continue
        if (keep(value)) out[key] = value
      }
      return out
    }
    const look = JSON.stringify({
      equipped: clean(msg.equipped, (v) => (typeof v === 'string' && v.length <= 40) || (Number.isFinite(v) && Math.abs(v) < 1e12)),
      // Boxity's ranges: legOffsetX -0.7 to 5, armLength from 0.05, the rest within 0.3 to 2.6.
      proportions: clean(msg.proportions, (v) => Number.isFinite(v) && v >= -1 && v <= 6),
    })
    if (look.length <= 2048 && look !== player.look) player.look = look
  }

  tick(dt) {
    const now = Date.now()
    this.guard('the arena', () => this.arena.tick(dt, now))
    for (const [sessionId, member] of this.members) {
      this.guard(`the game of ${member.playerId}`, () => {
        // (Nobody is fought while the connection is down.)
        if (!member.reconnection) member.session.tick(dt, now)
        this.syncPlayer(sessionId)
      })
      if (now - member.savedAt > SOON_MS && member.worth !== worthSaving(member.session.profile)) this.save(sessionId)
    }
  }
}
