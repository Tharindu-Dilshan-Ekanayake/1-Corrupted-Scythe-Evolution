import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'

import { walkSpeed } from '@shared/logic'
import { stepMover, turnTo } from '@shared/mover'
import { ARENA, inArena } from '@shared/world'

import { sfx } from '../audio/sfx'
import { useBloxity } from '../bloxity/BloxityContext'
import { shareLook } from '../net/connection'
import { getGame, useGame } from '../store/game'
import { animate, avatars } from './avatar/avatars'
import { useAvatar } from './avatar/useAvatar'
import { keepEmote, playEmote } from './emotes'
import { keepSwinging, special, stepFight, swing } from './fight'
import { footsteps } from './footsteps'
import { stepFlying } from './fx/flying'
import { runtime } from './runtime'
import useKeyboard from './useKeyboard'

/** Left alone this long (ms), you start dancing by yourself, for DANCE_MS. */
const BORED_MS = 14000
const DANCE_MS = 3200
/** How quickly you turn to where the swing button points (per second). */
const AIM = 16

/**
 * You: moved by your keys or the joystick, relative to the camera, swinging your scythe.
 *
 * No physics engine: shared/mover.js walks a circle among boxes, so there are no rigid bodies
 * at all. Reads and writes `runtime`; never touches React state per frame.
 *
 * @param {{ onAvatarReady?: () => void }} props
 */
export function Player({ onAvatarReady }) {
  const keys = useKeyboard()
  const held = useRef(false)
  /** The mouse button is down on the game. */
  const mouse = useRef(false)
  /** When you last did anything. */
  const busyAt = useRef(0)
  const gl = useThree((s) => s.gl)

  const { avatar: equipped, proportions } = useBloxity()
  const { avatar } = runtime
  useAvatar(avatar, { equipped, proportions, local: true, onReady: onAvatarReady })
  useEffect(() => shareLook(equipped, proportions), [equipped, proportions])

  const aura = useGame((s) => s.profile.aura)
  const team = useGame((s) => s.profile.team)
  useEffect(() => {
    avatar.aura = aura || ''
    avatar.team = team
  }, [avatar, aura, team])

  useEffect(() => {
    avatars.add(avatar)
    return () => avatars.delete(avatar)
  }, [avatar])

  // Click or tap to swing, hold the mouse to go on; E whirls.
  useEffect(() => {
    const el = gl.domElement
    const onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      mouse.current = e.pointerType === 'mouse'
      swing()
    }
    const onUp = () => {
      mouse.current = false
    }
    const onKey = (e) => {
      if (e.code === 'KeyE' && !e.repeat && !(e.target instanceof HTMLInputElement)) special()
    }
    el.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('blur', onUp)
    window.addEventListener('keydown', onKey)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('blur', onUp)
      window.removeEventListener('keydown', onKey)
    }
  }, [gl])

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    const { avatar: me, player, input, camera, fight, boss } = runtime
    const m = player.mover
    const k = keys.current
    const now = performance.now()
    const { down: fallen, ko, profile } = getGame()
    const down = fallen || ko
    const free = !player.frozen && !down

    const pressed = k.jump || input.jump
    const jump = pressed && !held.current && free
    held.current = pressed

    let side = 0
    let ahead = 0
    if (free) {
      side = (k.right ? 1 : 0) - (k.left ? 1 : 0) + input.joyX
      ahead = (k.forward ? 1 : 0) - (k.backward ? 1 : 0) + input.joyY
      const l = Math.hypot(side, ahead)
      if (l > 1) {
        side /= l
        ahead /= l
      }
    }
    const sin = Math.sin(camera.yaw)
    const cos = Math.cos(camera.yaw)
    const event = stepMover(m, -sin * ahead + cos * side, -cos * ahead - sin * side, jump, dt, walkSpeed(profile), fight.open)
    // Turned by the swing button: you strike where you look, unless you're walking somewhere.
    if (free && input.aim && !side && !ahead) turnTo(m, camera.yaw + Math.PI, AIM, dt)
    // Before the room's boss you turn to it as you swing.
    else if (free && boss.up && !side && !ahead && now - player.swungAt < 300 && inArena(m.x)) turnTo(m, Math.atan2(ARENA.x - m.x, ARENA.z - m.z), AIM, dt)
    if (event === 'jump') sfx.jump()
    else if (event === 'land') sfx.jumpLand()
    footsteps(m, dt)
    const anim = down ? 'dead' : m.air ? 'jump' : m.speed > 0.6 ? 'walk' : 'idle'

    player.position.set(m.x, m.y, m.z)
    player.speed = m.speed
    player.anim = anim
    me.x = m.x
    me.y = m.y
    me.z = m.z
    me.yaw = m.yaw
    me.speed = m.speed
    me.anim = anim
    if (free) keepSwinging(mouse.current || input.swing || k.swing)
    stepFight(dt)
    stepFlying(dt)
    animate(me, dt)

    if (anim !== 'idle' || me.swung < 1 || !free || !busyAt.current) busyAt.current = now
    else if (now - busyAt.current > BORED_MS) {
      busyAt.current = now
      if (!me.emote) playEmote('dance', { ms: DANCE_MS, still: true, quiet: true })
    }
    keepEmote(now, m.speed > 0.6 || m.air, !free || me.swung < 0.3)
  })

  return <primitive object={avatar.root} />
}

export default Player
