import { Group, Vector2, Vector3 } from 'three'

import { PET_SLOTS } from '@shared/balance'

import { pose, strikePose, WHIRL_S } from './poses'

/**
 * Everybody on screen: how they stand and move their arms and legs, the scythe in their hand
 * and the pets behind them. Plain objects changed every frame; Player.jsx and RemotePlayers.jsx
 * move them, and one call here (`animate`) turns that into a pose.
 *
 * An avatar is one mesh with one texture (bake.js). Its arms and legs turn in the vertex
 * shader by the four angles in `limbs`, so twelve players are twelve draw calls, not seventy.
 */

/** Drawn before the world: what they cover never has to be shaded. */
export const FIRST = -1

/** Head to foot, in metres. */
export const TALL = 2.6

export function createAvatar({ local = false } = {}) {
  const root = new Group()
  const body = new Group()
  root.add(body)
  return {
    local,
    root,
    body,
    /** Where the right arm turns, and how high the top of the head is: see bake.js. */
    shoulder: new Vector3(-0.8, 1.7, 0.16),
    tall: TALL,
    /** Left arm, right arm, left leg, right leg: turned forward (x) and out to the side (y). */
    limbs: [new Vector2(), new Vector2(), new Vector2(), new Vector2()],
    x: 0,
    y: 0,
    z: 0,
    yaw: Math.PI,
    /** Metres a second. */
    speed: 0,
    /** 'idle' | 'walk' | 'jump' | 'dead' */
    anim: 'idle',
    stride: 0,
    phase: 0,
    emote: '',
    emoteAge: 0,
    posed: 0,
    /** Seconds since the last swing and whirl, and which way that swing goes (1 = from right to left). */
    swung: 9,
    whirled: 9,
    side: 1,
    /** The scythe they carry (balance.js), and how it lies in the hand (poses.js). */
    scythe: 'farm',
    grip: 0,
    twist: 0,
    aura: '',
    /** Where its blade is, for the glow round it. */
    blade: new Vector3(),
    visible: true,
    /** Ids of the pets along, and where each is; `shown` is how long the one drawn there is (m). */
    team: [],
    pets: Array.from({ length: PET_SLOTS }, () => ({ x: 0, z: 0, yaw: 0, phase: 0, pace: 0, placed: false, shown: 0 })),
  }
}

/** Everyone there is to draw. */
export const avatars = new Set()

export function setEmote(avatar, id) {
  avatar.emote = id
  if (!id) return
  avatar.lastEmote = id
  avatar.emoteAge = 0
}

/** Starts a swing: each the other way round from the last. */
export function swingArms(avatar) {
  avatar.side = avatar.swung < 0.8 ? -avatar.side : 1
  avatar.swung = 0
}
export function whirlArms(avatar) {
  avatar.whirled = 0
}

const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt))

/** One frame of `avatar`, which has just been put at (x, y, z). */
export function animate(avatar, dt) {
  const { root, body, limbs, anim } = avatar
  root.visible = avatar.visible
  const going = anim === 'walk' ? Math.min(1, 0.35 + avatar.speed / 12) : 0
  avatar.stride = ease(avatar.stride, going, 10, dt)
  avatar.phase += (4 + avatar.speed * 0.85) * dt * (going > 0 ? 1 : 0)
  avatar.swung += dt
  avatar.whirled += dt
  avatar.emoteAge += dt
  avatar.posed = ease(avatar.posed, avatar.emote && avatar.swung > 0.4 && avatar.whirled > WHIRL_S ? 1 : 0, 9, dt)
  strikePose(avatar)
  // The scythe turns over in the hand rather than jumping.
  const quick = avatar.swung < 0.4 || avatar.whirled < WHIRL_S ? 40 : 12
  avatar.grip = ease(avatar.grip, pose.grip, quick, dt)
  avatar.twist = ease(avatar.twist, pose.twist, quick, dt)

  root.position.set(avatar.x, avatar.y, avatar.z)
  root.rotation.y = avatar.yaw
  body.position.set(pose.side, pose.lift, pose.ahead)
  body.rotation.set(pose.lean, pose.turn, pose.tilt)
  body.scale.set(pose.wide, pose.tall, pose.wide)
  for (let i = 0; i < 4; i += 1) limbs[i].set(pose.limbs[i * 2], pose.limbs[i * 2 + 1])
}
