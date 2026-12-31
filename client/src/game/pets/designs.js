/**
 * The twelve pets, built of little blocks. Each is a list of boxes that models.js makes solid
 * and ui/petIcon.js draws as its icon, so change one here and both follow.
 *
 * Counted in blocks (`size` metres each): x to its side, y up from the ground, z ahead.
 */

/** What a box hangs on: `wing`s flap, `leg`s step, the `head` nods and the `tail` wags. */
export const PART = { BODY: 0, HEAD: 1, WING: 2, WING_FAR: 3, LEG: 4, LEG_FAR: 5, TAIL: 6 }
const { BODY, HEAD, WING, LEG, TAIL } = PART
/** The same part on the other side. */
const FAR = [0, 1, 3, 2, 5, 4, 6]

const WHITE = '#ffffff'
const NIGHT = '#1a1326'

/**
 * Collects boxes. `at` is a box's middle; `glow`: lit by itself; `turn`: tilted about its middle
 * [x, y, z]; `fine`: a detail that `rough` pets go without.
 */
function kit() {
  const boxes = []
  let part = BODY
  let joint = [0, 0, 0]
  const put = (at, size, color, { glow = false, turn = null, fine = false } = {}) => boxes.push({ part, joint, at, size, color, glow, turn, fine })
  /** A box and its mirror image. */
  const both = (at, size, color, options = {}) => {
    put(at, size, color, options)
    const mine = [part, joint]
    part = FAR[part]
    joint = [-joint[0], joint[1], joint[2]]
    put([-at[0], at[1], at[2]], size, color, { ...options, turn: options.turn && [options.turn[0], -options.turn[1], -options.turn[2]] })
    ;[part, joint] = mine
  }
  /** Hangs what `draw` puts on `p`, which turns about `at`. */
  const on = (p, at, draw) => {
    part = p
    joint = at
    draw()
    part = BODY
    joint = [0, 0, 0]
  }
  return {
    boxes,
    put,
    both,
    on,
    /** Two bright eyes, their pupils towards the nose, under a heavy lid. `z` is the face. */
    eyes(x, y, z, { w = 2, h = 2.4, white = '#e6d8bc', pupil = NIGHT, lid = null, glow = true, slit = false } = {}) {
      both([x, y, z], [w, h, 0.6], white, { glow })
      both([x - w * 0.14, y - h * 0.07, z + 0.3], [w * (slit ? 0.3 : 0.5), h * (slit ? 0.85 : 0.62), 0.5], pupil)
      if (lid) both([x, y + h / 2, z + 0.25], [w + 0.4, 0.8, 0.8], lid)
    },
    /** Four legs: each `w` wide and `top` high at `x`, `front` and `back`, with a paw. */
    legs({ x, front, back, top, w = 1.6, color, paw, claws = null }) {
      for (const [z, p] of [[front, LEG], [back, FAR[LEG]]]) {
        on(p, [x, top, z], () => {
          both([x, top / 2 + 0.7, z], [w, top, w + 0.1], color)
          both([x, 0.6, z + 0.3], [w + 0.4, 1.2, w + 1], paw)
          if (claws) for (const c of [-0.55, 0.55]) both([x + c, 0.35, z + w / 2 + 1], [0.5, 0.7, 0.8], claws.color, { glow: claws.glow, fine: true })
        })
      }
    },
  }
}

const DESIGNS = {
  /** A little skeleton of a dog, blue lights in its skull, with a red scarf. */
  bonepup({ put, both, on, legs }) {
    const [bone, old, dark, light] = ['#f6f1e0', '#d3c8ac', '#3b3348', '#6fe8ff']
    legs({ x: 1.9, front: 2.3, back: -2.7, top: 3.6, w: 1.1, color: old, paw: bone })
    put([0, 4.7, -0.3], [2, 2, 6.4], dark)
    put([0, 6, -0.3], [1.1, 0.9, 6.8], bone)
    for (const z of [1.7, -0.2, -2.1]) put([0, 4.7, z], [4.2, 3, 0.9], bone)
    put([0, 4.8, -3.6], [3, 2.2, 1], old, { fine: true })
    on(TAIL, [0, 6, -3.8], () => {
      put([0, 7.1, -4.4], [0.9, 2.8, 0.9], bone, { turn: [-0.35, 0, 0] })
      both([0.65, 8.6, -4.9], [1.2, 1.2, 1.2], bone)
    })
    put([0, 6.1, 3], [3.8, 1.4, 2], '#e8303f')
    put([1.3, 4.7, 3.8], [1.2, 2, 0.6], '#b81a30', { turn: [0, 0, 0.2], fine: true })
    on(HEAD, [0, 6.6, 3], () => {
      put([0, 9.2, 3.6], [6.2, 4.8, 5], bone)
      put([0, 11.8, 3.4], [4.2, 0.8, 3.6], bone)
      put([0, 7.8, 6.7], [3.8, 2.4, 2.4], bone)
      put([0, 6.4, 5.8], [3.2, 0.8, 3.6], old)
      put([0, 8.9, 7.8], [1.5, 1, 0.7], dark)
      for (const x of [0.5, 1.4]) both([x, 6.8, 7.8], [0.5, 0.7, 0.5], WHITE, { fine: true })
      both([1.65, 9.7, 6.1], [2, 2.2, 0.5], dark)
      both([1.55, 9.6, 6.4], [0.9, 1.1, 0.4], light, { glow: true })
      both([3.7, 9.6, 3], [1.1, 3.8, 2.4], old, { turn: [0, 0, 0.22] })
      put([-1.6, 11.5, 5.6], [0.5, 1.7, 0.8], dark, { turn: [0, 0, 0.5], fine: true })
    })
  },

  /** A round sheet of a ghost, waving. */
  ghostie({ put, both, on }) {
    const [sheet, shade, hem, ink] = ['#f4faff', '#cfe4ff', '#8fc2ff', '#26304f']
    put([0, 6.4, 0], [7, 6, 5.8], sheet)
    put([0, 9.9, 0], [5.4, 1.2, 4.4], sheet)
    both([3.8, 6.4, 0], [0.9, 4.4, 4.2], shade)
    put([0, 6.4, -3.2], [5, 4.4, 0.8], shade)
    put([0, 6.6, 3.1], [5.2, 4.6, 0.7], sheet)
    // Its ragged end, longer and shorter.
    ;[[-2.5, 1.6, 2.6], [0, 1.9, 1.7], [2.5, 1.6, 2.3], [-2.4, -1.7, 1.8], [0.1, -1.9, 3], [2.4, -1.7, 2.7]].forEach(([x, z, long]) => {
      put([x, 3.5 - long / 2, z], [2, long, 1.9], shade)
      put([x, 3.3 - long, z], [1.5, 0.8, 1.4], hem, { glow: true, fine: true })
    })
    put([0.2, 11, -0.4], [2, 1.2, 1.8], sheet)
    put([1, 12, -0.6], [1.2, 1.1, 1.2], shade)
    both([1.5, 7.5, 3.5], [1.6, 2.5, 0.5], ink)
    both([1.15, 8.2, 3.8], [0.7, 0.8, 0.4], WHITE, { fine: true })
    put([0, 5.4, 3.5], [1.5, 1.6, 0.5], ink)
    put([0, 5, 3.8], [0.9, 0.6, 0.3], '#ff7a9c', { fine: true })
    both([2.7, 5.9, 3.4], [1.1, 0.8, 0.5], '#ff9fc4')
    on(WING, [3.9, 6, 0.8], () => {
      both([4.9, 5.8, 1], [2, 1.7, 1.8], sheet)
      both([6.1, 6.3, 1.1], [1, 1.3, 1.4], shade)
    })
  },

  /** The one in every grave: big tired eyes, two teeth, red ears. */
  bat({ put, both, on, eyes }) {
    const [fur, dark, light] = ['#4f3282', '#2f1d54', '#6d4aa8']
    put([0, 5.4, 0], [6.6, 4.4, 5], fur)
    put([0, 7.9, 0], [7, 0.9, 5.4], light)
    put([0, 2.9, 0.2], [4.6, 1, 4], dark)
    both([1.9, 9.8, -0.3], [1.9, 3.2, 1.6], dark)
    both([2.2, 11.7, -0.5], [1.2, 0.9, 1.3], fur, { fine: true })
    both([1.8, 9.7, 0.6], [1.1, 2.5, 0.5], '#ff4658')
    eyes(1.6, 5.7, 2.6, { w: 2.4, h: 2.8, lid: '#6b4326' })
    both([0.8, 3.6, 2.7], [0.8, 1.2, 0.7], WHITE)
    put([0, 4.6, 2.7], [0.8, 0.6, 0.6], dark, { fine: true })
    both([1.2, 2, 0.2], [0.8, 0.9, 1.2], light, { fine: true })
    on(WING, [3.2, 6, -0.6], () => {
      both([4.7, 6.5, -0.6], [3, 2.4, 1.2], dark)
      both([5, 4.8, -0.6], [1.6, 1.5, 0.9], fur)
      both([7.2, 7.4, -0.7], [2.4, 2.8, 1], fur)
      both([7.4, 5.5, -0.7], [1.3, 1.4, 0.8], dark, { fine: true })
      both([9.1, 8.1, -0.8], [1.6, 2, 0.9], dark)
      both([6.3, 9.1, -0.7], [0.7, 1, 0.8], '#ffb0a8', { fine: true })
    })
  },

  /** Black, with a violet sheen on its feathers. */
  raven({ put, both, on, eyes }) {
    const [black, deep, sheen, beak] = ['#2e3658', '#1b2038', '#6a5cf0', '#ffb02e']
    put([0, 5.2, -0.5], [4.6, 4.4, 5.8], black)
    put([0, 4.2, 2.3], [3.2, 2.6, 0.9], sheen)
    on(HEAD, [0, 7.2, 1.8], () => {
      put([0, 9, 2], [4.8, 4, 4.4], black)
      put([0, 11.3, 0.9], [1.5, 1.3, 2.6], sheen)
      put([0, 12, -0.9], [1.1, 1.1, 2], sheen, { turn: [0.4, 0, 0] })
      put([0, 8.9, 5], [2.2, 1.3, 2.2], beak)
      put([0, 8.4, 6.4], [1.4, 1.5, 1], '#ff8a12')
      put([0, 7.8, 4.7], [1.7, 0.7, 1.6], '#d9760f')
      eyes(1.6, 9.7, 4.2, { w: 1.5, h: 1.6, white: '#fff3c8', lid: deep })
    })
    on(WING, [2.2, 6.6, -0.4], () => {
      both([3.9, 6.8, -0.6], [3.2, 1.2, 4.8], black)
      both([6.4, 7.1, -1], [2.4, 1, 4.2], sheen)
      both([8.5, 7.4, -1.6], [2.2, 0.9, 3.2], deep)
      for (const [x, z] of [[3.4, -3.6], [6, -3.8], [8.4, -3.8]]) both([x, 6.7, z], [1.3, 0.7, 1.8], deep, { fine: true })
    })
    on(TAIL, [0, 5.6, -3.2], () => {
      put([0, 5.8, -4.6], [3.4, 0.9, 3.2], deep)
      both([1.3, 5.7, -6.7], [1.2, 0.7, 1.6], sheen)
      put([0, 5.7, -6.9], [1.1, 0.7, 2.2], black, { fine: true })
    })
    both([1.2, 2.5, 0], [0.7, 1.4, 0.7], beak)
    both([1.2, 1.7, 0.6], [1.4, 0.6, 2], beak)
  },

  /** Stripes of violet light, eyes you see in the dark. */
  shadecat({ put, both, on, legs, eyes }) {
    const [fur, dark, light, pink] = ['#46327a', '#2b1e4e', '#b45cff', '#ff8fd8']
    legs({ x: 1.6, front: 2.3, back: -2.5, top: 3.4, w: 1.5, color: fur, paw: '#8f70d8' })
    put([0, 4.9, -0.1], [4.4, 3.2, 6.8], fur)
    for (const z of [1, -0.8, -2.6]) put([0, 5.1, z], [4.9, 3.4, 0.7], light, { glow: true })
    put([0, 6, 3.2], [3.8, 1, 2], '#ff3f8f')
    put([0, 5.1, 4.5], [1.3, 1.3, 1], '#ffd23a', { fine: true })
    on(HEAD, [0, 6.6, 3], () => {
      put([0, 9, 3.8], [6.6, 5, 4.8], fur)
      both([2.1, 12.2, 3.5], [2.1, 1.8, 1.6], fur)
      both([2.5, 13.5, 3.5], [1.2, 1.2, 1.3], dark)
      both([2, 12, 4.3], [1.2, 1.4, 0.5], pink)
      put([0, 7.6, 6.3], [3, 1.8, 0.8], '#c4b0f4')
      put([0, 8.4, 6.7], [1, 0.7, 0.6], pink)
      eyes(1.8, 9.5, 6.1, { w: 2, h: 2.3, white: '#d8ff5c', slit: true })
      put([0, 10.8, 6.1], [0.8, 1.6, 0.5], light, { glow: true })
      both([4, 7.9, 5.9], [2.2, 0.3, 0.3], '#c4b0f4', { fine: true, turn: [0, 0, 0.15] })
    })
    on(TAIL, [0, 6, -3.4], () => {
      put([0, 6.3, -4.2], [1.3, 1.3, 2.2], fur)
      put([0, 8, -5], [1.3, 3, 1.3], fur)
      put([0, 10, -4.6], [1.5, 1.6, 1.8], dark)
      put([0, 11.2, -3.9], [1.3, 1.2, 1.7], light, { glow: true })
    })
  },

  /** Up to no good, with a fork to prove it. */
  imp({ put, both, on, eyes }) {
    const [red, deep, black, gold] = ['#ee3b4c', '#a81c38', '#2c0f1c', '#ffc02e']
    on(LEG, [1.2, 3, 0], () => {
      both([1.2, 2.1, 0], [1.6, 2.6, 1.7], deep)
      both([1.2, 0.6, 0.3], [1.9, 1.2, 2.4], black)
    })
    put([0, 4.9, 0], [4.2, 3.6, 3.2], red)
    put([0, 4.8, 1.6], [2.8, 2.6, 0.6], '#ff9a78')
    on(FAR[LEG], [2.5, 6.2, 0], () => {
      both([2.8, 5, 0.3], [1.2, 2.6, 1.4], red)
      both([2.9, 3.8, 0.8], [1.4, 1.2, 1.6], black)
      put([4.1, 5.4, 1.2], [0.5, 8.6, 0.5], '#7a4a2c')
      put([4.1, 9.7, 1.2], [2.8, 0.6, 0.6], gold)
      for (const x of [2.95, 4.1, 5.25]) put([x, 10.7, 1.2], [0.5, 1.7, 0.5], gold)
    })
    on(HEAD, [0, 6.6, 0], () => {
      put([0, 9.2, 0.2], [6.6, 5, 5], red)
      both([2.4, 12.3, 0.2], [1.7, 1.6, 1.7], black)
      both([3.1, 13.6, 0.1], [1.2, 1.5, 1.2], '#5c2a3c')
      both([2.7, 14.7, 0.1], [0.8, 1, 0.8], gold, { glow: true })
      both([4, 9.6, -0.2], [1.9, 1.5, 1], deep, { turn: [0, 0, 0.45] })
      eyes(1.7, 9.8, 2.6, { w: 2, h: 1.9, white: '#ffe84a' })
      both([1.7, 11.1, 2.8], [2.6, 0.8, 0.8], black, { turn: [0, 0, 0.3] })
      put([0, 7.8, 2.7], [4, 1.4, 0.4], black)
      both([0.6, 8.1, 2.9], [0.8, 0.8, 0.4], WHITE, { fine: true })
      both([1.6, 7.9, 2.9], [0.6, 1.1, 0.4], WHITE)
    })
    on(WING, [1.4, 5.8, -1.7], () => {
      both([3.1, 7, -2], [3.2, 2.4, 0.7], black)
      both([5.3, 8.2, -2.2], [1.8, 2.8, 0.7], deep)
      both([6.6, 9.4, -2.3], [1, 1.8, 0.6], black)
    })
    on(TAIL, [0, 4, -1.6], () => {
      put([0, 3.8, -2.8], [0.8, 0.8, 2.6], deep)
      put([0, 5, -4], [0.8, 2.6, 0.8], deep)
      put([0, 6.8, -4], [2.2, 1.3, 1], black)
      put([0, 7.8, -4], [1, 1, 0.8], black, { fine: true })
    })
  },

  /** All tail. */
  bloodfox({ put, both, on, legs, eyes }) {
    const [fur, deep, cream, dark] = ['#ff6d28', '#d8401a', '#fff0da', '#40191f']
    legs({ x: 1.6, front: 2.2, back: -2.6, top: 3.4, w: 1.5, color: fur, paw: dark })
    put([0, 4.9, -0.2], [4.4, 3.4, 6.6], fur)
    put([0, 6.8, -0.4], [2.2, 0.6, 5.4], deep)
    put([0, 4.8, 3.2], [3.2, 3, 0.9], cream)
    on(HEAD, [0, 6.6, 2.8], () => {
      put([0, 9, 3.8], [7, 4.6, 4.8], fur)
      both([2.7, 7.6, 5], [2.4, 2.4, 3.2], cream)
      put([0, 7.6, 7.1], [3, 2, 2.2], cream)
      put([0, 8.8, 6.9], [1.9, 0.7, 2], fur)
      put([0, 8.7, 8.2], [1.4, 1.1, 0.8], dark)
      eyes(2, 9.8, 6.1, { w: 1.8, h: 2, white: WHITE, pupil: dark })
      both([2.4, 12.4, 3.3], [2.2, 2.6, 1.5], fur)
      both([2.7, 14, 3.3], [1.3, 1.1, 1.2], dark)
      both([2.3, 12.2, 4], [1.2, 1.8, 0.5], '#ffb49c')
      put([0, 10.7, 6.2], [1.3, 1.4, 0.5], '#c4142c')
    })
    on(TAIL, [0, 5.8, -3.4], () => {
      put([0, 6.4, -4.6], [2.2, 2.2, 2.6], fur)
      put([0, 8.2, -6.2], [3.6, 3.8, 3.2], fur)
      put([0, 8.2, -7.9], [2.4, 2.6, 0.8], deep, { fine: true })
      put([0, 10.7, -6.8], [2.8, 1.8, 2.6], cream)
      put([0, 12, -6.9], [1.5, 1, 1.5], cream)
    })
  },

  /** The mane makes it look twice as big. */
  crimsonwolf({ put, both, on, legs }) {
    const [fur, deep, pale, dark] = ['#c01c36', '#74102c', '#ffc6b4', '#2c0d18']
    legs({ x: 1.8, front: 2.6, back: -3, top: 3.8, w: 1.8, color: fur, paw: dark, claws: { color: pale } })
    put([0, 5.4, -0.8], [4.8, 3.8, 6.6], fur)
    put([0, 6.4, 2], [6.4, 5.2, 3], deep)
    put([0, 5.4, 3.6], [3.4, 3.4, 1], pale)
    both([2.6, 9.3, 1.6], [1.5, 1.8, 1.8], deep, { turn: [0, 0, -0.35] })
    put([0, 9.5, 1], [1.8, 1.8, 2], deep)
    put([0, 7.7, -1.2], [1.8, 1.2, 1.8], deep)
    put([0, 7.6, -3.2], [1.4, 0.9, 1.5], deep)
    on(HEAD, [0, 7.8, 3.2], () => {
      put([0, 9.7, 4.6], [5.8, 4.4, 4.4], fur)
      put([0, 8.7, 7.7], [3.2, 2, 2.8], pale)
      put([0, 9.9, 7.4], [2.1, 0.7, 2.6], fur)
      put([0, 9.7, 9], [1.4, 1, 0.8], dark)
      put([0, 7.3, 7.2], [2.6, 0.8, 2.4], deep)
      both([1.15, 7.4, 8.7], [0.6, 1.2, 0.6], WHITE)
      both([1.8, 10.4, 6.7], [1.8, 1.3, 0.6], '#ffe84a', { glow: true })
      both([1.6, 10.3, 7], [0.7, 0.9, 0.4], dark)
      both([1.9, 11.4, 6.9], [2.4, 0.8, 0.8], dark, { turn: [0, 0, 0.3] })
      both([3.2, 8.9, 4.2], [1.1, 2.8, 2.6], deep)
      both([2.1, 12.9, 3.9], [1.9, 2.4, 1.4], fur)
      both([2.3, 14.4, 3.9], [1.1, 1, 1.1], dark)
      both([2, 12.7, 4.6], [1, 1.6, 0.5], pale, { fine: true })
    })
    on(TAIL, [0, 6.6, -4], () => {
      put([0, 7, -5.1], [2, 2, 2.4], fur)
      put([0, 8.5, -6.8], [3, 3.2, 3], deep)
      put([0, 10.4, -7.6], [1.9, 1.6, 2], pale)
    })
  },

  /** Cracked black rock with a fire in it. */
  hellhound({ put, both, on, legs }) {
    const [rock, black, lava, hot] = ['#3a262e', '#1d1116', '#ff6a14', '#ffd23a']
    const lit = { glow: true }
    legs({ x: 1.9, front: 2.6, back: -3, top: 3.8, w: 1.9, color: rock, paw: black, claws: { color: lava, glow: true } })
    put([0, 5.5, -0.4], [5, 4, 7.4], rock)
    // The fire showing through its sides.
    both([2.55, 5.9, 1.3], [0.4, 2.8, 0.6], lava, lit)
    both([2.55, 5, -0.2], [0.4, 0.6, 2.6], hot, lit)
    both([2.55, 5.8, -2], [0.4, 2.6, 0.6], lava, lit)
    put([0, 7.2, 2.4], [5.6, 2, 1.8], '#8c1626')
    for (const x of [1.4, 2.6]) both([x, 8.5, 2.4], [0.7, 1, 0.7], '#e8dcc4', { fine: true })
    for (const [z, tall] of [[0.6, 2.4], [-1.2, 1.9], [-3, 1.5]]) {
      put([0, 7.4 + tall / 2, z], [1.6, tall, 1.4], lava, lit)
      put([0, 7.6 + tall, z - 0.3], [0.9, tall * 0.7, 0.8], hot, lit)
    }
    on(HEAD, [0, 7.8, 3.2], () => {
      put([0, 9.7, 4.6], [6, 4.4, 4.6], rock)
      put([0, 9, 7.8], [3.4, 2.2, 2.8], rock)
      put([0, 9.9, 9], [1.4, 0.8, 0.8], black)
      put([0, 7.7, 7.4], [3, 0.7, 2.6], hot, lit)
      put([0, 7, 7.4], [2.8, 0.9, 2.5], black)
      both([1.25, 7.8, 9], [0.6, 1.3, 0.6], WHITE)
      both([1.9, 10.4, 6.8], [2, 1.3, 0.6], hot, lit)
      both([1.9, 11.4, 7], [2.6, 0.9, 0.9], black, { turn: [0, 0, 0.32] })
      put([0, 11.3, 6.7], [0.6, 1.6, 0.6], lava, { glow: true, fine: true })
      both([2.6, 12.7, 4.4], [1.6, 1.7, 1.6], '#e8dcc4')
      both([3.5, 13.9, 4.1], [1.3, 1.6, 1.3], '#c9b48e')
      both([3.4, 15.1, 4.5], [0.8, 1.2, 0.8], lava, lit)
      both([3.5, 10.4, 3.6], [1.6, 1.4, 1.2], black, { turn: [0, 0, 0.3] })
    })
    on(TAIL, [0, 6.8, -4], () => {
      put([0, 7, -5], [1.6, 1.6, 2.2], rock)
      put([0, 8.6, -6.2], [2.2, 2.6, 2.2], lava, lit)
      put([0, 10.6, -6.6], [1.4, 2, 1.4], hot, lit)
    })
  },

  /** It never blinks. */
  voideye({ put, both, on }) {
    const [shell, deep, white, pink] = ['#5a26d0', '#2f1380', '#f6efff', '#ff4fd8']
    const lit = { glow: true }
    put([0, 7, 0], [7, 7, 5.8], shell)
    put([0, 7, -0.2], [5, 8.6, 4.4], deep)
    put([0, 7, -0.2], [8.6, 5, 4.4], deep)
    put([0, 7, -3.3], [4.8, 4.8, 1.2], deep)
    put([0, 7, 2.9], [5.8, 5.8, 0.9], white)
    put([0, 7, 3.3], [4.4, 4.4, 1], white)
    put([0, 7, 3.7], [3.4, 3.4, 0.9], pink, lit)
    put([0, 7, 4], [2.3, 2.3, 0.8], '#8a1ae0')
    put([0, 7, 4.3], [1.1, 1.9, 0.7], '#12061f')
    put([-1, 8, 4.4], [0.8, 0.8, 0.4], WHITE, lit)
    both([2.2, 5.2, 3.5], [1.3, 0.35, 0.3], '#ff5a7a', { turn: [0, 0, -0.5], fine: true })
    put([0, 10.1, 3], [6.6, 1.3, 1.6], deep)
    put([0, 3.9, 2.8], [5.4, 0.9, 1.2], deep)
    put([0, 12, 0], [1.4, 2, 1.4], pink, lit)
    both([3.1, 11.2, 0], [1.3, 2.2, 1.3], pink, { glow: true, turn: [0, 0, -0.6] })
    put([0, 7, -4.4], [1.4, 1.4, 1.8], pink, lit)
    on(WING, [4, 7.6, -0.8], () => {
      both([5.6, 8.2, -1], [2.8, 2.2, 0.8], shell)
      both([7.6, 9.2, -1.1], [1.9, 2.8, 0.7], deep)
      both([8.9, 10.6, -1.2], [1, 1.8, 0.6], pink, lit)
    })
    on(TAIL, [0, 3.2, 0], () => {
      both([1.8, 2, 0.5], [1.1, 2.4, 1.1], shell)
      both([1.8, 0.7, 0.5], [0.8, 0.9, 0.8], pink, { glow: true, fine: true })
      put([0, 1.4, -0.8], [1.2, 3.6, 1.2], deep)
      put([0, -0.7, -0.8], [0.9, 1, 0.9], pink, lit)
    })
  },

  /** A small reaper of its own. */
  wraithling({ put, both, on }) {
    const [robe, dark, trim, light] = ['#2b1f58', '#170f34', '#5a43a8', '#5cffe0']
    const lit = { glow: true }
    put([0, 5.4, 0], [5, 4, 4.2], robe)
    ;[[-1.7, 1.2, 2.4], [0, 1.4, 1.6], [1.7, 1.2, 2.9], [-1.6, -1.3, 1.9], [0, -1.4, 3.2], [1.6, -1.3, 2.2]].forEach(([x, z, long]) => {
      put([x, 3.7 - long / 2, z], [1.5, long, 1.6], dark)
      put([x, 3.5 - long, z], [1, 0.8, 1.1], light, { glow: true, fine: true })
    })
    both([2.9, 6.6, 0], [1.5, 1.8, 3.4], trim)
    put([0, 6.9, 2.3], [1.4, 1.3, 0.8], light, lit)
    put([0, 10.2, -0.2], [6.6, 5.4, 5.2], robe)
    put([0, 13.3, -0.8], [4.6, 1, 3.8], robe)
    put([0, 13.2, -3], [2.6, 1.8, 1.6], trim)
    put([0, 12.2, -4.2], [1.4, 1.4, 1.6], robe)
    put([0, 9.9, 2.4], [4.6, 3.9, 0.5], '#07030f')
    put([0, 12.3, 2.7], [6, 1, 1.2], trim)
    both([2.8, 9.8, 2.7], [1, 4.2, 1.2], trim)
    both([1.15, 10.2, 2.7], [1.3, 1.6, 0.4], light, lit)
    both([0.5, 8.7, 2.7], [0.5, 0.5, 0.3], light, { glow: true, fine: true })
    on(LEG, [3.2, 6.4, 0], () => {
      both([3.5, 5.4, 1], [1.5, 1.6, 2.6], robe)
      both([3.5, 5.2, 2.6], [1.1, 1.1, 1.1], light, lit)
      // Its scythe.
      put([3.9, 7, 3.2], [0.6, 11.4, 0.6], '#8a6ad8')
      put([5.3, 12.7, 3.2], [3.6, 1.2, 0.6], light, lit)
      put([7.4, 12.1, 3.2], [1.6, 1.1, 0.5], light, lit)
      put([8.3, 11, 3.2], [0.9, 1.6, 0.5], '#d8fff6', lit)
    })
  },

  /** After the video's own dragon: long neck, white horns, a back full of spikes. */
  voiddragon({ put, both, on, legs, eyes }) {
    const [scale, deep, belly, pink, horn] = ['#4a20a8', '#28105c', '#b85cf4', '#ff3fe0', '#f6eeff']
    const lit = { glow: true }
    legs({ x: 2.4, front: 2.8, back: -3.2, top: 4.2, w: 2.1, color: scale, paw: deep, claws: { color: horn } })
    put([0, 6, -0.3], [5.2, 4.4, 8.2], scale)
    put([0, 4.2, 0], [3.6, 1.4, 7], belly)
    put([0, 9, 3.4], [3.8, 4.6, 3.4], scale)
    put([0, 8.2, 5.1], [2.6, 5, 0.8], belly)
    for (const y of [7, 8.8]) put([0, y, 5.4], [2.8, 0.4, 0.5], deep, { fine: true })
    both([2.65, 6.6, -0.4], [0.4, 1.2, 1.2], pink, { glow: true, turn: [0.78, 0, 0], fine: true })
    // Down its back.
    for (const [y, z, tall] of [[11, 1.4, 2.6], [9.2, -0.8, 2.6], [8.9, -3, 2.1]]) put([0, y, z], [0.9, tall, 1.5], pink, { glow: true, turn: [-0.45, 0, 0] })
    on(HEAD, [0, 11, 3.8], () => {
      put([0, 13.2, 4.8], [5.2, 4.2, 4.8], scale)
      put([0, 12.6, 8.3], [4, 2.2, 3], scale)
      both([1.1, 14, 9], [1.1, 0.7, 1.1], deep)
      put([0, 11, 7.7], [3.4, 0.9, 3.2], deep)
      for (const [z, long] of [[9.2, 1.4], [7.8, 1]]) both([1.6, 11.5, z], [0.6, long, 0.6], horn)
      eyes(1.7, 14.3, 7.2, { w: 1.7, h: 1.6, white: '#ffe6ff', pupil: '#5a0a7a', slit: true })
      both([1.8, 15.4, 7.2], [2.2, 0.8, 1], deep, { turn: [0, 0, 0.28] })
      both([1.7, 16.2, 3.6], [1.2, 2.6, 1.2], horn, { turn: [-0.5, 0, -0.1] })
      both([2, 18, 2.2], [0.8, 2.2, 0.8], horn, { turn: [-0.8, 0, -0.1] })
      both([3.3, 13.4, 3.2], [2, 2, 0.8], pink, { glow: true, turn: [0, 0.4, 0.3] })
      put([0, 15.8, 3], [0.9, 1.8, 1.8], pink, { glow: true, turn: [-0.4, 0, 0] })
      both([2.5, 11.6, 10.4], [0.4, 0.4, 3], pink, { glow: true, turn: [0.25, 0.3, 0], fine: true })
    })
    on(WING, [2.4, 8, -0.8], () => {
      both([4.4, 9.4, -0.9], [4.4, 1.1, 1.1], deep)
      both([4.5, 7.9, -0.9], [3.4, 2.4, 0.5], belly)
      both([7.2, 11, -1], [1.2, 3.8, 1], deep)
      both([7, 8.7, -0.9], [2, 2.2, 0.5], belly)
      both([8.6, 10.4, -1], [1.8, 2.8, 0.5], belly)
      both([7.2, 13.3, -1], [0.7, 1.2, 0.7], horn)
    })
    on(TAIL, [0, 6.6, -4.2], () => {
      put([0, 6.4, -5.4], [3.4, 3.2, 3], scale)
      put([0, 6.8, -7.8], [2.4, 2.4, 2.6], scale)
      put([0, 7.9, -9.5], [1.7, 1.9, 2], deep)
      put([0, 8.7, -6.6], [0.8, 1.8, 1.2], pink, { glow: true, turn: [-0.45, 0, 0] })
      put([0, 9.6, -10.4], [2.6, 2.4, 1.3], pink, lit)
    })
  },
}

/** How big a block of each is (m), and who hovers, how high (m). */
const SIZE = { crimsonwolf: 0.09, hellhound: 0.093, wraithling: 0.09, voiddragon: 0.105 }
const HOVER = { ghostie: 0.35, bat: 0.75, raven: 0.7, voideye: 0.6, wraithling: 0.35 }
export const petSize = (id) => SIZE[id] ?? 0.085
export const petHover = (id) => HOVER[id] ?? 0

/** Every box of pet `id`. */
export function petBoxes(id) {
  const k = kit()
  DESIGNS[id](k)
  return k.boxes
}
