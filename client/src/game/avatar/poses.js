/**
 * How a body holds itself: walking, swinging a scythe, lying down and each emote
 * (shared/emotes.js). Only angles for the arms and legs the shader turns anyway
 * (avatarMaterial.js) and a move of the whole body, so none of it costs a draw call or a
 * triangle, on any graphics level.
 */

/**
 * The pose being worked out. `limbs`: for the left arm, right arm, left leg and right leg how
 * far each is turned back (-x is forward and up: -1.57 straight ahead) and out to its side.
 * `grip`: how far the scythe is tipped in the right hand (0 = the shaft up along the arm, PI =
 * on out of it), `twist` which way its blade looks.
 */
export const pose = { limbs: new Float32Array(8), side: 0, lift: 0, ahead: 0, lean: 0, turn: 0, tilt: 0, tall: 1, wide: 1, grip: 0, twist: 0 }

function set(aL, aLo, aR, aRo, lL = 0, lLo = 0, lR = 0, lRo = 0) {
  const { limbs } = pose
  limbs[0] = aL
  limbs[1] = aLo
  limbs[2] = aR
  limbs[3] = aRo
  limbs[4] = lL
  limbs[5] = lLo
  limbs[6] = lR
  limbs[7] = lRo
}

const { sin, cos, abs, PI } = Math

/** How long a swing takes to go through and to come to rest, and a whirl (s). */
const SWING_S = 0.2
const REST_S = 0.42
export const WHIRL_S = 0.62

/** The arm the scythe is in, at rest: bent up, the shaft standing beside you. */
const HOLD = -0.75
const HOLD_OUT = -0.22
const GRIP = 1.02
const TWIST = -0.7

const EMOTES = {
  hi(t) {
    set(0.1, 0.08, -0.1, -2.6 - sin(t * 11) * 0.35)
    pose.tilt = sin(t * 5.5) * 0.06
  },
  laugh(t) {
    const j = abs(sin(t * 12))
    set(-0.9, 0.35, -0.9, -0.35)
    pose.lean = -0.25 + j * 0.2
    pose.lift = j * 0.12
  },
  dance(t) {
    const a = sin(t * 8)
    set(-1.4 + a * 1.2, 0.5, -1.4 - a * 1.2, -0.5, a * 0.5, 0, -a * 0.5, 0)
    pose.side = a * 0.25
    pose.lift = abs(cos(t * 8)) * 0.22
    pose.tilt = a * 0.12
    pose.turn = sin(t * 4) * 0.5
  },
  roll(t) {
    const c = (t % 1.1) / 1.1
    set(-2.9, 0.2, -2.9, -0.2, -0.5, 0, -0.5, 0)
    pose.lean = c * c * (3 - 2 * c) * PI * 2
    pose.lift = sin(c * PI) * 1.9 + (1 - cos(pose.lean)) * 0.9
  },
  cry(t) {
    const sob = abs(sin(t * 6))
    set(-2.5, -0.45, -2.5, 0.45)
    pose.lean = 0.3 + sob * 0.12
    pose.lift = sob * 0.04
  },
  angry(t) {
    const s = sin(t * 14)
    set(-1.2 + s * 0.6, 0.2, -1.2 - s * 0.6, -0.2, Math.min(0, s) * 0.9, 0, Math.min(0, -s) * 0.9, 0)
    pose.lean = 0.15
    pose.side = sin(t * 46) * 0.035
  },
  sleep(t) {
    // Flat on its back.
    set(-0.15, 0.35, -0.15, -0.35, 0, 0.12, 0, -0.12)
    pose.lean = -PI / 2
    pose.lift = 0.45
    pose.tall = 1 + sin(t * 1.8) * 0.02
  },
  toot(t) {
    const push = Math.max(0, sin((t - 0.35) * 4.5))
    set(0.5, 0.3, 0.5, -0.3, -0.35, 0.1, -0.35, -0.1)
    pose.lean = 0.45 + push * 0.12
    pose.lift = push * 0.18
  },
}

const _plain = new Float32Array(8)

/** The scythe sweeping round in front, the whole body with it; `k` (0-1) through, `side` which way. */
function sweep(avatar) {
  const t = avatar.swung
  const { side, stride, phase } = avatar
  const k = Math.min(1, t / SWING_S)
  const through = 1 - (1 - k) ** 2
  const rest = t < SWING_S ? 0 : (t - SWING_S) / (REST_S - SWING_S)
  const step = sin(phase) * stride
  pose.turn = side * (-1.25 + through * 2.6) * (1 - rest)
  pose.lean = 0.16 * (1 - rest)
  pose.ahead = sin(k * PI) * 0.25
  set(0.5, 0.45, -1.42 + (HOLD + 1.42) * rest, -0.55 * (1 - rest) + HOLD_OUT * rest, step * 0.8 - 0.25, 0.08, -step * 0.8 + 0.25, -0.08)
  if (rest > 0.5) return
  pose.grip = PI
  pose.twist = side * (PI / 2)
}

/** Round and round with it held out. */
function spin(avatar) {
  const k = avatar.whirled / WHIRL_S
  pose.turn = (1 - (1 - k) ** 2) * PI * 4
  pose.lift = sin(k * PI) * 1.1
  pose.lean = 0.1
  set(-1.2, 1.2, -1.2, -0.7, -0.35, 0.25, 0.35, -0.25)
  pose.grip = PI
  pose.twist = PI / 2
}

/** Works out `avatar`'s pose into `pose`. */
export function strikePose(avatar) {
  const { anim, stride, phase, posed } = avatar
  pose.side = pose.lift = pose.ahead = pose.lean = pose.turn = pose.tilt = 0
  pose.tall = pose.wide = 1
  pose.grip = GRIP
  pose.twist = TWIST
  if (anim === 'dead') {
    // Flat on the back.
    set(-0.2, 0.7, -0.2, -0.7, 0, 0.2, 0, -0.2)
    pose.lean = -PI / 2
    pose.lift = 0.3
    pose.grip = PI / 2
    return
  }
  if (avatar.whirled < WHIRL_S) {
    spin(avatar)
    return
  }
  const step = sin(phase) * stride
  if (avatar.swung < REST_S) sweep(avatar)
  else if (anim === 'jump') set(-2.6, 0.3, -1.3, -0.4, 0.5, 0, -0.5, 0)
  else {
    const breath = sin(performance.now() / 700) * 0.03 * (1 - stride)
    set(-step * 0.9, 0.05 + breath, HOLD + step * 0.16, HOLD_OUT - breath, step * 0.9, 0, -step * 0.9, 0)
    pose.lift = abs(cos(phase)) * 0.1 * stride
    pose.lean = stride * 0.1
  }
  const emote = posed > 0.02 && EMOTES[avatar.emote || avatar.lastEmote]
  if (!emote) return
  _plain.set(pose.limbs)
  const { lift, lean } = pose
  emote(avatar.emoteAge)
  for (let i = 0; i < 8; i += 1) pose.limbs[i] = _plain[i] + (pose.limbs[i] - _plain[i]) * posed
  pose.side *= posed
  pose.turn *= posed
  pose.tilt *= posed
  pose.lift = lift + (pose.lift - lift) * posed
  pose.lean = lean + (pose.lean - lean) * posed
}
