import { Vector3 } from 'three'

import { createMover } from '@shared/mover'
import { SPAWN } from '@shared/world'

import { createAvatar } from './avatar/avatars'

/**
 * Per-frame mutable state shared between systems.
 *
 * Deliberately outside React and zustand: it changes every frame, nothing should
 * re-render because of it, and every reader lives in a `useFrame` or a timer. UI that
 * needs a slow-changing derivative of it (which stand the player is at, say) gets it
 * from the 10 Hz game ticker, which is the only thing that copies from here into the
 * store.
 */
export const runtime = {
  player: {
    /** Where your feet are. */
    position: new Vector3(SPAWN.x, SPAWN.y, SPAWN.z),
    /** How you move (shared/mover.js); Player.jsx steps it. */
    mover: createMover(SPAWN.x, SPAWN.y, SPAWN.z),
    speed: 0,
    /** 'idle' | 'walk' | 'jump' | 'dead' */
    anim: 'idle',
    /** Input is ignored while a moment plays, and behind the loading screen. */
    frozen: true,
    /** Your emote goes on until then (performance.now()); `emoteStill` = only while you stand still. */
    emoteUntil: 0,
    emoteStill: false,
    /** When you last swung and whirled (performance.now()). */
    swungAt: -1e9,
    whirledAt: -1e9,
  },

  /** You, as you're drawn. */
  avatar: createAvatar({ local: true }),

  /**
   * Your fight (fight.js): `open` stages are cleared, `wave` is who waits in the one you're at
   * (shared/combat.js), or null.
   */
  fight: { open: 0, wave: null },

  /** The room's boss while you're in its arena, and the blasts and waves on their way: see fight.js. */
  boss: {
    up: false,
    kind: 'reaper',
    share: 1,
    hitAt: -1e9,
    /** What it's doing: a move of shared/boss.js since `from`, landing after `ms` at (x, z). */
    act: { name: '', from: 0, ms: 1, x: 0, z: 0 },
  },
  blasts: [],
  /** When each ring that runs out over the arena was let go, or will be (performance.now()). */
  waves: [],

  /** Friends down in the Rift, [id, how far they're helped up][], and the health of those in the battle, id -> share. */
  fallen: [],
  health: new Map(),

  /** Input besides the keys, written by the on-screen joystick and buttons. -1..1, +y = forward. */
  input: {
    joyX: 0,
    joyY: 0,
    jump: false,
    /** Held: swing after swing. */
    swing: false,
    /** The finger on the swing button is turning you: you face where the camera looks. */
    aim: false,
    /** It's at the edge of the screen, with no way further: turn on by yourself, -1 left to 1 right. */
    turn: 0,
  },

  camera: {
    yaw: 0,
    pitch: 0.36,
    distance: 11,
    /** Set to jump the camera straight to its target next frame. */
    snap: false,
    /** When the player last turned the camera by hand (performance.now()). */
    touchedAt: 0,
    /** A shake after a hard hit, dying down (0-1). */
    shake: 0,
  },
}

/** Puts you at (x, y, z), facing `yaw` (north without one), the camera behind you. */
export function placePlayer(x, y, z, { yaw = Math.PI, keepView = false } = {}) {
  const { player, avatar, camera } = runtime
  const m = player.mover
  Object.assign(m, { x, y, z, vx: 0, vy: 0, vz: 0, yaw, speed: 0, air: false })
  player.position.set(x, y, z)
  player.speed = 0
  avatar.x = x
  avatar.y = y
  avatar.z = z
  avatar.yaw = yaw
  if (!keepView) camera.yaw = yaw - Math.PI
  camera.snap = true
}
