import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useSyncExternalStore } from 'react'
import { Vector3 } from 'three'

import { scytheById, SCYTHE_INDEX } from '@shared/balance'
import { emoteById } from '@shared/emotes'
import { groundAt } from '@shared/world'

import { sfx } from '../../audio/sfx'
import { onRemotePlayersChange, remotePlayers, roster } from '../../net/remotePlayers'
import { getQuality } from '../../store/quality'
import { animate, setEmote, swingArms, TALL, whirlArms } from '../avatar/avatars'
import { useAvatar } from '../avatar/useAvatar'
import { slash, whirl } from '../fx/arcs'
import { hideNameplatesFrom, NAMEPLATE_POOL_SIZE, placeNameplate } from './nameplates'

/** Remote players are drawn this far in the past, so 10 Hz updates interpolate. */
const INTERP_DELAY_MS = 110

/** Close enough to hear someone's emote (m). */
const EARSHOT = 16
/** Their swings leave light behind them up to here (m). */
const SWINGS_TO = 45

const _v = new Vector3()

function lerpAngle(a, b, t) {
  let d = b - a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return a + d * t
}

/** Interpolates a remote player to `renderTime`. */
function interpolate(r, renderTime) {
  const { snaps } = r
  if (snaps.length === 0) return
  let i = snaps.length - 1
  while (i > 0 && snaps[i - 1].t > renderTime) i -= 1
  const b = snaps[i]
  const a = snaps[Math.max(0, i - 1)]
  const span = b.t - a.t
  const t = span > 0 ? Math.min(1, Math.max(0, (renderTime - a.t) / span)) : 1
  // Sent home: there at once, not gliding across the map.
  const jumped = Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) > 6
  if (jumped) r.position.set(b.x, b.y, b.z)
  else r.position.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
  r.yaw = lerpAngle(a.r, b.r, t)
  // Drop snapshots we've moved past, keeping one to interpolate from.
  while (snaps.length > 2 && snaps[1].t < renderTime) snaps.shift()
}

/** Puts a name tag over `at`, if it's on screen; returns the next free tag. */
function writeNameplate(plate, name, at, distance, maxDistance, camera, size, uid, line) {
  if (plate >= NAMEPLATE_POOL_SIZE) return plate
  if (distance < maxDistance) {
    _v.copy(at).project(camera)
    if (_v.z < 1) {
      const fade = Math.min(1, (maxDistance - distance) / 6)
      placeNameplate(plate, name, (_v.x * 0.5 + 0.5) * size.width, (-_v.y * 0.5 + 0.5) * size.height, fade, uid, line)
      return plate + 1
    }
  }
  placeNameplate(plate, '', null)
  return plate + 1
}

/** One player, dressed as they are; plain until that loads, or if it can't. */
function RemoteAvatar({ player, look }) {
  useAvatar(player.avatar, { equipped: look?.equipped, proportions: look?.proportions })
  return <primitive object={player.avatar.root} />
}

/**
 * Everyone else in the room: moves them by what the network said (their scythes and pets are
 * drawn with yours, by Scythes.jsx and Pets.jsx), and puts their names over them. Nobody past
 * the preset's draw distance is drawn.
 */
export function RemotePlayers() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  // Who is here and what they wear: only changes as people come, go or dress up.
  const players = useSyncExternalStore(onRemotePlayersChange, roster)
  useEffect(() => () => hideNameplatesFrom(0), [])

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    const settings = getQuality()
    const renderTime = performance.now() - INTERP_DELAY_MS
    let plate = 0
    for (const r of remotePlayers.values()) {
      const { avatar } = r
      const { x, z } = r.position
      interpolate(r, renderTime)
      const moved = Math.hypot(r.position.x - x, r.position.z - z)
      r.speed = r.speed * 0.85 + (Math.min(moved, 1) / Math.max(dt, 1e-3)) * 0.15
      avatar.x = r.position.x
      avatar.y = r.position.y
      avatar.z = r.position.z
      avatar.yaw = r.yaw
      avatar.speed = r.speed
      // What they're doing is news from ahead of where they're drawn: their legs go by how they move.
      avatar.anim = r.anim === 'dead' ? 'dead' : r.position.y > groundAt(r.position.x, r.position.z) + 0.25 ? 'jump' : r.speed > 0.8 ? 'walk' : 'idle'

      const distance = camera.position.distanceTo(r.position)
      if (avatar.emote !== r.emote) {
        setEmote(avatar, r.emote)
        if (r.emote && distance < EARSHOT) sfx.emote(r.emote, true)
      }
      avatar.visible = distance < settings.remoteDrawDistance
      const { slash: color } = scytheById(avatar.scythe)
      if (r.owes) {
        r.owes = 0
        swingArms(avatar)
        if (distance < SWINGS_TO) slash(avatar, color, SCYTHE_INDEX[avatar.scythe])
      }
      if (r.whirled) {
        r.whirled = false
        whirlArms(avatar)
        if (distance < SWINGS_TO) whirl(avatar, color)
      }
      animate(avatar, dt)
      if (!avatar.visible) continue
      _v.copy(r.position)
      _v.y += TALL + 0.45
      plate = writeNameplate(plate, r.name, _v, distance, settings.remoteNameDistance, camera, size, r.uid, emoteById(r.emote)?.line)
    }
    hideNameplatesFrom(plate)
  })

  return players.map(({ player, look, key }) => <RemoteAvatar key={key} player={player} look={look} />)
}

export default RemotePlayers
