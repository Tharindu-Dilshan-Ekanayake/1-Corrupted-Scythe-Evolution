import { Vector3 } from 'three'

import { AURAS, PET_INDEX, PET_SLOTS, SCYTHE_INDEX } from '@shared/balance'
import { emoteId } from '@shared/emotes'

import { avatars, createAvatar } from '../game/avatar/avatars'

/**
 * Other players, as the network last described them. Network callbacks write here;
 * the renderer reads it each frame and interpolates between snapshots, drawing
 * everyone ~110 ms in the past so 10 Hz updates still move smoothly.
 */

/** sessionId -> remote player */
export const remotePlayers = new Map()

const MAX_SNAPSHOTS = 24
const AURA_IDS = new Set(AURAS.map((a) => a.id))

const listeners = new Set()
/** Calls `fn` when someone joins, leaves, dresses up or takes other pets or another scythe; returns the undo. */
export function onRemotePlayersChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
/** Who is here and what they wear, as a new list whenever that changes. */
let list = []
export const roster = () => list
function changed() {
  list = [...remotePlayers.values()].map((r) => ({ player: r, look: r.look, scythe: r.avatar.scythe, team: r.avatar.team, key: r.sessionId }))
  for (const fn of listeners) fn()
}

/** How far counter `now` (0-255, round and round) has gone up since `before`. */
const since = (now, before) => (now - before + 256) % 256

export function upsertRemotePlayer(sessionId, state) {
  let r = remotePlayers.get(sessionId)
  let news = false
  if (!r) {
    r = {
      sessionId,
      name: '',
      /** Their verified Bloxity user id ('' for guests): matches Bloxity chat to them. */
      uid: '',
      snaps: [],
      position: new Vector3(state.x, state.y, state.z),
      yaw: state.rotY,
      speed: 0,
      anim: 'idle',
      emote: '',
      petsKey: '',
      swings: state.swings || 0,
      whirls: state.whirls || 0,
      /** Swings and whirls still to be shown. */
      owes: 0,
      whirled: false,
      /** Their avatar's outfit, parsed from `look`; `lookKey` is the raw string. */
      look: null,
      lookKey: '',
      avatar: createAvatar(),
    }
    avatars.add(r.avatar)
    remotePlayers.set(sessionId, r)
    news = true
  }
  r.name = state.name
  r.uid = state.uid || ''
  r.anim = state.anim
  r.emote = emoteId(state.emote)
  const { avatar } = r
  const swings = state.swings || 0
  const whirls = state.whirls || 0
  // (More than one at a time after a hiccup: show the last.)
  if (since(swings, r.swings) > 0) r.owes = 1
  if (since(whirls, r.whirls) > 0) r.whirled = true
  r.swings = swings
  r.whirls = whirls
  avatar.aura = AURA_IDS.has(state.aura) ? state.aura : ''
  if (state.pets !== r.petsKey) {
    r.petsKey = state.pets
    avatar.team = String(state.pets || '').split(',').filter((id) => Object.hasOwn(PET_INDEX, id)).slice(0, PET_SLOTS)
    news = true
  }
  if (state.look !== r.lookKey) {
    r.lookKey = state.look
    try {
      r.look = state.look ? JSON.parse(state.look) : null
    } catch {
      r.look = null
    }
    news = true
  }
  const scythe = Object.hasOwn(SCYTHE_INDEX, state.scythe) ? state.scythe : 'farm'
  if (scythe !== avatar.scythe) {
    avatar.scythe = scythe
    news = true
  }
  const last = r.snaps[r.snaps.length - 1]
  if (!last || last.x !== state.x || last.y !== state.y || last.z !== state.z || last.r !== state.rotY) {
    r.snaps.push({ t: performance.now(), x: state.x, y: state.y, z: state.z, r: state.rotY })
    if (r.snaps.length > MAX_SNAPSHOTS) r.snaps.shift()
  }
  if (news) changed()
}

export function removeRemotePlayer(sessionId) {
  const r = remotePlayers.get(sessionId)
  if (!r) return
  avatars.delete(r.avatar)
  remotePlayers.delete(sessionId)
  changed()
}

export function clearRemotePlayers() {
  for (const id of [...remotePlayers.keys()]) removeRemotePlayer(id)
}
