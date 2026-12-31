import { foePen, HEAD } from './foePen'

/**
 * What those who stand in your way look like: the video's own up to Stage 12 (thugs in black
 * masks, ghouls, ronin in hats, acolytes, shade monks and their bosses), then ours. Golden ones
 * keep what is drawn with `keep`: hats, hoods, faces, weapons.
 */

const KEEP = { keep: true }
const LIT = { keep: true, glow: true }
const Y = HEAD.y
/** Where a hand holds something, from the shoulder. */
const HAND = -0.62
const SIDES = [1, -1]
const flip = (points, s) => points.map(([x, y]) => [x * s, y])

/** The body everybody has. */
function person(p, { skin, top, arm = skin, cuff, leg, shoe, belt, head = skin }) {
  p.brick('body', 0, 1.44, 0, 0.98, 0.98, 0.5, top)
  if (belt) p.brick('body', 0, 1.02, 0, 1.03, 0.14, 0.55, belt)
  if (head) p.round('body', 0, Y, 0, [[0, 0], [0.24, 0], [HEAD.r, 0.07], [HEAD.r, 0.52], [0.23, 0.6], [0, 0.6]], head, { sides: 12, keep: head !== skin })
  for (const a of ['armL', 'armR']) {
    p.brick(a, 0, -0.25, 0, 0.47, 0.98, 0.48, arm)
    if (cuff) p.brick(a, 0, -0.45, 0, 0.53, 0.26, 0.54, cuff)
  }
  for (const l of ['legL', 'legR']) {
    p.brick(l, 0, -0.48, 0, 0.47, 0.95, 0.48, leg)
    if (shoe) p.brick(l, 0, -0.84, 0.03, 0.52, 0.24, 0.58, shoe)
  }
}

// --- Faces ----------------------------------------------------------------------------------

/** Eyes that mean it. */
function eyes(p, { y = 0.33, white = '#ffffff', dark = '#14121b', look = {} } = {}) {
  for (const s of SIDES) {
    p.mark(flip([[0.05, y - 0.05], [0.18, y - 0.06], [0.2, y + 0.05], [0.05, y - 0.005]], s), white, look)
    p.mark(flip([[0.075, y - 0.05], [0.13, y - 0.055], [0.13, y + 0.02], [0.075, y]], s), dark, { lift: 0.026 })
    p.mark(flip([[0.03, y], [0.22, y + 0.07], [0.23, y + 0.11], [0.03, y + 0.045]], s), dark, { lift: 0.03 })
  }
}
const slits = (p, color, y = 0.32, look) => {
  for (const s of SIDES) p.mark(flip([[0.05, y - 0.03], [0.17, y - 0.02], [0.23, y + 0.09], [0.1, y + 0.03]], s), color, { glow: true, ...look })
}
const smirk = (p, dark = '#14121b') => p.mark([[-0.09, 0.125], [0.03, 0.1], [0.12, 0.13], [0.16, 0.18], [0.1, 0.155], [0.02, 0.13]], dark)
/** All its teeth. */
function grin(p, { y = 0.14, wide = 0.15, dark = '#14121b', white = '#ffffff', look = {} } = {}) {
  p.mark([[-wide * 0.7, y - 0.05], [wide * 0.7, y - 0.05], [wide, y + 0.045], [-wide, y + 0.045]], dark, look)
  p.mark([[-wide * 0.62, y - 0.03], [wide * 0.62, y - 0.03], [wide * 0.85, y + 0.025], [-wide * 0.85, y + 0.025]], white, { lift: 0.026, ...look })
  for (const x of [-0.5, 0, 0.5]) p.mark([[x * wide - 0.007, y - 0.032], [x * wide + 0.007, y - 0.032], [x * wide + 0.007, y + 0.027], [x * wide - 0.007, y + 0.027]], dark, { lift: 0.032 })
}

// --- Worn -----------------------------------------------------------------------------------

/** A hood open in front, down over the neck. `point` is how far its tip stands up. */
function hood(p, color, { point = 0.12, rim, open = 1.9, dark = '#0d0b14' } = {}) {
  p.round('body', 0, Y, -0.02, [[0.4, -0.06], [0.4, 0.3], [0.35, 0.52], [0.31, 0.5], [0.34, 0.28], [0.34, -0.06]], color, { open, sides: 10, ...KEEP })
  p.round('body', 0, Y, -0.02, [[0.4, 0.46], [0.36, 0.6], [0.2, 0.7], [0, 0.7 + point]], color, { sides: 10, ...KEEP })
  p.round('body', 0, Y - 0.1, 0, [[0.5, 0], [0.47, 0.1], [0.33, 0.16]], dark, { sides: 10, ...KEEP })
  if (!rim) return
  for (const s of SIDES) {
    const a = open / 2
    const [x, z] = [Math.sin(a) * 0.4 * s, Math.cos(a) * 0.4 - 0.02]
    p.bar('body', [[x * 0.55, Y - 0.02, 0.38, 0.03], [x, Y + 0.08, z + 0.02, 0.03], [x, Y + 0.32, z + 0.02, 0.03], [x * 0.8, Y + 0.48, 0.3, 0.03], [0, Y + 0.56, 0.37, 0.03]], rim, { sides: 4, ...LIT })
  }
}

/** Ragged cloth down the back. */
function cape(p, color, { long = 1.5, wide = 0.52, marks } = {}) {
  const foot = 1.9 - long
  const rags = [[wide * 1.15, foot + 0.12], [wide * 0.8, foot], [wide * 0.5, foot + 0.2], [wide * 0.15, foot - 0.04], [-wide * 0.2, foot + 0.18], [-wide * 0.6, foot], [-wide * 0.85, foot + 0.16], [-wide * 1.15, foot + 0.06]]
  p.plate('body', 0, 0, -0.49, [[-wide * 0.85, 1.9], [...rags[7]], ...rags.slice(0, 7).reverse(), [wide * 0.85, 1.9]], 0.05, color, { turn: [0.11, 0, 0], ...KEEP })
  if (!marks) return
  for (const [x, y, h] of [[-0.34, 0.62, 0.42], [0, 0.55, 0.55], [0.34, 0.62, 0.42], [-0.18, 1.2, 0.34], [0.18, 1.2, 0.34]]) {
    p.plate('body', 0, 0, -0.53, [[x - 0.1, y], [x, y - 0.1], [x + 0.1, y], [x + 0.03, y + h * 0.5], [x + 0.05, y + h], [x - 0.05, y + h * 0.6]], 0.02, marks, { turn: [0.11, 0, 0], ...LIT })
  }
}

/** Armour on both shoulders, with `spikes` that stand out. */
function shoulders(p, color, { trim, spikes = 3, long = 0.42, tip = color, glow = false } = {}) {
  for (const [part, s] of [['armL', 1], ['armR', -1]]) {
    p.ball(part, s * 0.04, 0.2, 0, 0.36, 0.2, 0.36, color, KEEP)
    if (trim) p.brick(part, s * 0.05, 0.04, 0, 0.58, 0.1, 0.6, trim, KEEP)
    if (trim) p.brick(part, s * 0.05, -0.1, 0, 0.54, 0.1, 0.56, color, KEEP)
    for (let i = 0; i < spikes; i += 1) {
      const a = ((i + 0.5) / spikes - 0.5) * 1.9
      const [y, z] = [Math.cos(a), Math.sin(a)]
      p.bar(part, [[s * 0.14, 0.22 + y * 0.05, z * 0.22, 0.085], [s * (0.2 + long * 0.45), 0.25 + y * long * 0.6, z * (0.26 + long * 0.4), 0.05], [s * (0.2 + long * 0.75), 0.25 + y * long * 1.15, z * (0.26 + long * 0.5), 0]], color, { sides: 4, tip, glow, ...KEEP })
    }
  }
}

/** Two horns on the head, out to `wide` and up to `high`. */
function horns(p, color, { y = 0.5, wide = 0.42, high = 0.5, thick = 0.08, tip = color, forward = 0.05, glow = false } = {}) {
  for (const s of SIDES) {
    p.bar('body', [[s * 0.24, Y + y - 0.05, 0.06, thick], [s * wide * 0.85, Y + y + high * 0.12, forward, thick * 0.85], [s * wide, Y + y + high * 0.5, forward, thick * 0.55], [s * wide * 0.78, Y + y + high, forward * 1.6, 0]], color, { tip, glow, ...KEEP })
  }
}

// --- Held (in the right hand, along +Z) -----------------------------------------------------

const staff = (p, long, thick, color, from = -0.7) => p.bar('armR', [[0, HAND, from, thick], [0, HAND, long, thick]], color, { sides: 5, ...KEEP })

/** A sword: `long` and `wide`, its edge in another colour. */
function sword(p, { long = 1.5, wide = 0.09, blade = '#dbe3ee', edge = '#ffffff', grip = '#1d1a26', guard = '#ffc23a', bend = 0.1, lit = false }) {
  staff(p, 0.24, 0.045, grip, -0.3)
  p.round('armR', 0, HAND, 0.24, [[0, -0.03], [0.07 + wide, -0.03], [0.07 + wide, 0.03], [0, 0.03]], guard, { turn: [Math.PI / 2, 0, 0], sides: 6, ...KEEP })
  const at = (k, u) => [u * wide - bend * k * k, 0.26 + long * k]
  p.plate('armR', 0, HAND, 0, [at(0, -1), at(0, 1), at(0.5, 1), at(0.92, 0.8), at(1, -0.7), at(0.5, -1)], 0.05, blade, { held: true, ...KEEP, glow: lit })
  p.plate('armR', 0, HAND, 0, [at(0, 0.55), at(0, 1.25), at(0.5, 1.25), at(0.92, 1.05), at(0.92, 0.45), at(0.5, 0.55)], 0.035, edge, { held: true, ...KEEP, glow: lit })
}

/** A skull with curved horns, on top of a staff. */
function skullStaff(p, long, color, horn, look = 1) {
  staff(p, long, 0.045, color, -0.95)
  p.ball('armR', 0, HAND, long + 0.12, 0.15 * look, 0.16 * look, 0.17 * look, '#ece4c4', { sides: 7, ...KEEP })
  p.brick('armR', 0, HAND - 0.05, long - 0.05, 0.15 * look, 0.14, 0.12, '#cfc5a0', KEEP)
  for (const s of SIDES) {
    p.ball('armR', s * 0.065 * look, HAND - 0.13 * look, long + 0.11, 0.045, 0.04, 0.05, '#2a1236', { sides: 5, ...KEEP })
    p.bar('armR', [[s * 0.1, HAND, long + 0.18, 0.07 * look], [s * 0.3 * look, HAND, long + 0.2, 0.06 * look], [s * 0.36 * look, HAND, long + 0.42 * look, 0.04 * look], [s * 0.22 * look, HAND, long + 0.6 * look, 0]], horn, { tip: '#b06cff', ...KEEP })
  }
}

/** A blade like a sickle moon, on a pole. */
function scythe(p, { long = 1.35, size = 1, pole, blade, edge }) {
  staff(p, long, 0.05 * Math.sqrt(size), pole, -0.95)
  const outer = []
  const inner = []
  for (let i = 0; i <= 6; i += 1) {
    const a = -0.15 + (i / 6) * 1.95
    outer.push([-Math.sin(a) * 0.95 * size, long - 0.62 * size + Math.cos(a) * 0.86 * size])
    inner.push([-Math.sin(a) * 0.95 * size * (1 - 0.03 * i), long - 0.62 * size + Math.cos(a) * 0.86 * size - Math.cos(a * 0.55) * 0.3 * size * (1 - i / 6)])
  }
  p.plate('armR', 0, HAND, 0, [...outer, ...inner.slice(0, 6).reverse()], 0.07, blade, { held: true, ...KEEP })
  const rim = inner.map(([x, z], i) => [x + (outer[i][0] - x) * 0.32, z + (outer[i][1] - z) * 0.32])
  p.plate('armR', 0, HAND, 0, [...rim.slice(0, 6), ...inner.slice().reverse()], 0.095, edge, { held: true, ...LIT })
}

/** A chopper on a stick, its edge out to the side; `both` sides on a big one. */
function cleaver(p, size, both) {
  staff(p, 0.75 + size * 0.5, 0.045, '#3b2f2a', -0.35)
  for (const s of both ? SIDES : [-1]) {
    const cut = [[0.03, 0.5], [0.34, 0.4], [0.42, 0.62], [0.35, 0.74], [0.44, 0.88], [0.36, 1.08], [0.03, 0.98]].map(([x, z]) => [s * x * size, 0.3 + (z - 0.1) * size])
    p.plate('armR', 0, HAND, 0, cut, 0.07, '#2c8a48', { held: true, ...KEEP })
    const rim = [[0.29, 0.417], [0.34, 0.4], [0.42, 0.62], [0.35, 0.74], [0.44, 0.88], [0.36, 1.08], [0.3, 1.06], [0.36, 0.88], [0.28, 0.74], [0.35, 0.62]].map(([x, z]) => [s * x * size, 0.3 + (z - 0.1) * size])
    p.plate('armR', 0, HAND, 0, rim, 0.095, '#86f7a0', { held: true, ...LIT })
  }
}

// --- The foes -------------------------------------------------------------------------------

function ghoul(p, brute) {
  person(p, { skin: '#93c7ad', top: brute ? '#26333f' : '#2f4150', leg: '#1c2732', belt: '#17202a' })
  // Bandages round its head, one of them loose.
  p.round('body', 0, Y, 0, [[0.345, 0.4], [0.35, 0.5], [0.3, 0.62], [0.16, 0.68], [0, 0.69]], '#e6eee6', { sides: 10, ...KEEP })
  p.round('body', 0, Y, 0, [[0.36, 0.44], [0.36, 0.47]], '#9db3ac', { sides: 10, ...KEEP })
  p.bar('body', [[0.2, Y + 0.45, -0.28, 0.05], [0.3, Y + 0.2, -0.4, 0.05], [0.26, Y - 0.05, -0.42, 0.02]], '#cfdcd4', { sides: 4, ...KEEP })
  p.brick('armL', 0, -0.5, 0, 0.51, 0.16, 0.52, '#e6eee6', KEEP)
  if (brute) {
    // A grin from ear to ear, on a face that shines.
    p.band(0.03, 0.39, 0.33, '#a6f2dc', { glow: true })
    for (const s of SIDES) {
      p.mark(flip([[0.05, 0.24], [0.1, 0.19], [0.17, 0.2], [0.2, 0.27], [0.16, 0.34], [0.08, 0.32]], s), '#0c2b2c', { lift: 0.026 })
      p.mark(flip([[0.1, 0.24], [0.14, 0.24], [0.14, 0.28], [0.1, 0.28]], s), '#eafff8', { lift: 0.034, glow: true })
    }
    grin(p, { y: 0.115, wide: 0.24, dark: '#0c2b2c', look: { lift: 0.028 } })
    p.brick('body', 0, 1.45, 0, 0.16, 1.2, 0.56, '#5a4636', { turn: [0, 0, 0.72], ...KEEP })
    shoulders(p, '#4a5f63', { spikes: 2, long: 0.26, tip: '#dfeee6' })
    cleaver(p, 1.25, true)
    return
  }
  for (const s of SIDES) {
    p.mark(flip([[0.05, 0.26], [0.16, 0.24], [0.2, 0.33], [0.05, 0.3]], s), '#10231f')
    p.mark(flip([[0.09, 0.265], [0.13, 0.26], [0.13, 0.3], [0.09, 0.295]], s), '#f6ff7a', { lift: 0.026, glow: true })
  }
  p.mark([[-0.14, 0.08], [-0.07, 0.125], [0, 0.1], [0.07, 0.13], [0.14, 0.08], [0.14, 0.11], [0.07, 0.165], [0, 0.135], [-0.07, 0.16], [-0.14, 0.11]], '#10231f')
  p.brick('body', 0.2, 1.3, 0.25, 0.26, 0.3, 0.04, '#93c7ad')
  cleaver(p, 0.9)
}

function ronin(p) {
  person(p, { skin: '#efcdb8', top: '#8a1f3e', leg: '#26305c', belt: '#17142a', shoe: '#191a2c' })
  p.round('body', 0, Y + 0.44, 0, [[0.33, 0.02], [0.54, 0], [0.55, 0.05], [0.34, 0.07], [0.33, 0.28], [0.24, 0.34], [0, 0.33]], '#24212e', { sides: 12, ...KEEP })
  p.round('body', 0, Y + 0.44, 0, [[0.355, 0.06], [0.35, 0.14]], '#6e6480', { sides: 12, ...KEEP })
  eyes(p, { y: 0.29 })
  smirk(p)
  // His vest's collar, and the sheath at his side.
  for (const s of SIDES) p.brick('body', s * 0.13, 1.72, 0.245, 0.09, 0.44, 0.06, '#efcdb8', { turn: [0, 0, -s * 0.5] })
  p.bar('body', [[0.52, 1.08, 0.3, 0.05], [0.58, 0.9, -0.75, 0.045]], '#191a2c', KEEP)
  sword(p, { long: 1.35, wide: 0.05 })
}

function captain(p) {
  person(p, { skin: '#efcdb8', top: '#8a1f3e', leg: '#1f284e', belt: '#ffc23a', shoe: '#191a2c', head: '#1f1d2a' })
  // A black helmet over a demon's mask.
  p.round('body', 0, Y, 0, [[0.4, 0.3], [0.38, 0.5], [0.24, 0.66], [0, 0.7]], '#1f1d2a', KEEP)
  p.round('body', 0, Y, -0.02, [[0.38, 0.32], [0.52, 0.06], [0.49, 0.05], [0.35, 0.3]], '#2c2a3a', { open: 1.8, ...KEEP })
  p.band(0.02, 0.3, 0.27, '#f3e3a8')
  slits(p, '#ff3b3b', 0.2, { lift: 0.03 })
  grin(p, { y: 0.085, wide: 0.2, look: { lift: 0.028 } })
  for (const s of SIDES) p.bar('body', [[s * 0.1, Y + 0.06, 0.33, 0.028], [s * 0.115, Y + 0.17, 0.37, 0]], '#ffffff', { sides: 4, ...KEEP })
  horns(p, '#ffc23a', { y: 0.46, wide: 0.5, high: 0.48, thick: 0.07, tip: '#fff0a0' })
  shoulders(p, '#2fb3b0', { trim: '#173f52', spikes: 3, long: 0.4, tip: '#bff7ee' })
  for (const s of SIDES) p.brick('body', s * 0.27, 0.82, 0.27, 0.42, 0.34, 0.07, '#5c1430', { turn: [-0.14, 0, 0] })
  sword(p, { long: 1.55, wide: 0.07, blade: '#ffb52e', edge: '#fff0a0' })
}

function shogun(p) {
  person(p, { skin: '#efcdb8', top: '#a11f34', cuff: '#54697c', leg: '#1b1f38', belt: '#ffc23a', shoe: '#2c3340' })
  // The great helmet, its neck guard in two steps.
  p.round('body', 0, Y, 0, [[0.41, 0.38], [0.4, 0.52], [0.27, 0.7], [0.08, 0.76], [0, 0.82]], '#54697c', KEEP)
  p.round('body', 0, Y, 0, [[0.4, 0.38], [0.5, 0.36], [0.48, 0.42], [0.4, 0.45]], '#8ba2b4', KEEP)
  p.round('body', 0, Y, -0.02, [[0.4, 0.38], [0.52, 0.2], [0.49, 0.18], [0.37, 0.36]], '#2f8f92', { open: 1.7, ...KEEP })
  p.round('body', 0, Y, -0.02, [[0.44, 0.24], [0.64, 0], [0.6, -0.02], [0.41, 0.22]], '#54697c', { open: 1.9, ...KEEP })
  horns(p, '#ffc23a', { y: 0.5, wide: 0.58, high: 0.62, thick: 0.095, tip: '#fff3b8', forward: 0.2 })
  p.ball('body', 0, Y + 0.56, 0.38, 0.12, 0.12, 0.05, '#ff3b3b', LIT)
  eyes(p, { y: 0.28 })
  grin(p, { y: 0.13, wide: 0.19 })
  shoulders(p, '#201c2a', { trim: '#2fb3b0', spikes: 4, long: 0.55, tip: '#3fd8d0' })
  // Plates over his chest and his legs.
  p.brick('body', 0, 1.6, 0.02, 0.86, 0.12, 0.55, '#54697c', KEEP)
  p.brick('body', 0, 1.38, 0.02, 0.86, 0.12, 0.55, '#54697c', KEEP)
  for (const s of SIDES) for (const [y, c] of [[0.86, '#7c1628'], [0.68, '#54697c']]) p.brick('body', s * 0.28, y, 0.29 + (0.86 - y) * 0.25, 0.46, 0.2, 0.07, c, { turn: [-0.2, 0, 0] })
  sword(p, { long: 1.75, wide: 0.1, blade: '#231f30', edge: '#9a86ff', guard: '#ffc23a' })
}

function acolyte(p) {
  person(p, { skin: '#e4e9f3', top: '#5b3fb4', leg: '#29306a', belt: '#3b2a86', shoe: '#1f2450' })
  // A leather cap, down over the ears.
  p.round('body', 0, Y, 0, [[0.355, 0.36], [0.35, 0.5], [0.25, 0.65], [0.08, 0.72], [0, 0.8]], '#5d4038', KEEP)
  p.round('body', 0, Y, 0, [[0.36, 0.05], [0.36, 0.4], [0.32, 0.4], [0.32, 0.05]], '#4c332d', { open: 2.1, ...KEEP })
  p.round('body', 0, Y, 0, [[0.37, 0.36], [0.375, 0.42]], '#8a6152', KEEP)
  eyes(p, { y: 0.28 })
  grin(p, { y: 0.12, wide: 0.13 })
  p.brick('body', 0, 1.8, 0, 0.72, 0.12, 0.56, '#7d5fe0')
  p.brick('body', 0, 0.8, 0.25, 0.3, 0.36, 0.05, '#7d5fe0')
  skullStaff(p, 1.05, '#2a2338', '#4a2a6e')
}

function highAcolyte(p) {
  person(p, { skin: '#dfe8f6', top: '#3d34a4', cuff: '#2a2478', leg: '#20244e', belt: '#3dffa0', head: '#dfe8f6' })
  hood(p, '#1b1e3c', { rim: '#3dffa0', point: 0.2 })
  // A face of cold stone, and tears that shine.
  eyes(p, { y: 0.27, white: '#3dffa0', look: { glow: true } })
  p.mark([[-0.11, 0.08], [0, 0.1], [0.11, 0.08], [0.1, 0.105], [0, 0.125], [-0.1, 0.105]], '#14121b')
  for (const s of SIDES) p.mark(flip([[0.1, 0.05], [0.12, 0.05], [0.125, 0.2], [0.095, 0.2]], s), '#3dffa0', { glow: true })
  // Its robe hangs open over the legs.
  for (const s of SIDES) p.brick('body', s * 0.32, 0.72, 0.24, 0.42, 0.56, 0.08, '#3d34a4', { turn: [-0.1, 0, s * 0.06] })
  cape(p, '#1b1e3c', { long: 1.55, wide: 0.56 })
  p.brick('body', 0, 1.5, 0.25, 0.14, 0.8, 0.05, '#1b1e3c', KEEP)
  p.ball('body', 0, 1.72, 0.29, 0.1, 0.1, 0.06, '#3dffa0', LIT)
  skullStaff(p, 1.25, '#17152a', '#3c2468', 1.35)
}

function monk(p) {
  person(p, { skin: '#2f5296', top: '#2f5296', leg: '#24407a', belt: '#1a2c58', head: '#f0d5c2' })
  hood(p, '#17151f', { point: 0.16, open: 1.75 })
  eyes(p, { y: 0.28 })
  smirk(p)
  // Points all along the hem of its hood, like claws.
  for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) p.bar('body', [[x, 1.86, 0.27 - Math.abs(x) * 0.15, 0.05], [x * 1.1, 1.68, 0.31 - Math.abs(x) * 0.1, 0]], '#17151f', { sides: 4, ...KEEP })
  cape(p, '#17151f', { marks: '#ff7a2a' })
  for (const a of ['armL', 'armR']) for (const y of [-0.42, -0.58]) p.brick(a, 0, y, 0, 0.52, 0.09, 0.53, '#17151f', KEEP)
}

function warden(p) {
  person(p, { skin: '#d5dbe8', top: '#6f3fdc', leg: '#262a4c', belt: '#9a78f0', shoe: '#3a3d5c' })
  p.brick('body', 0, 0.9, 0, 1.06, 0.16, 0.56, '#8a63ea')
  // Black straps across, a ring where they meet.
  for (const z of [0.27, -0.27]) for (const s of SIDES) p.brick('body', 0, 1.55, z, 1.24, 0.085, 0.06, '#17151f', { turn: [0, 0, s * 0.5], ...KEEP })
  p.round('body', 0, 1.55, 0.3, [[0.09, -0.03], [0.14, -0.03], [0.14, 0.03], [0.09, 0.03], [0.09, -0.03]], '#e6ebf5', { turn: [Math.PI / 2, 0, 0], sides: 10, ...KEEP })
  shoulders(p, '#201d2a', { spikes: 5, long: 0.3 })
  // A bowl of a helmet, with golden ears and a beak.
  p.round('body', 0, Y, 0, [[0.38, 0.32], [0.4, 0.46], [0.3, 0.64], [0, 0.72]], '#4a3a86', KEEP)
  p.round('body', 0, Y, 0, [[0.4, 0.33], [0.43, 0.38], [0.41, 0.43]], '#e8b12e', KEEP)
  p.plate('body', 0, Y + 0.36, 0.38, [[-0.16, 0.1], [0, -0.1], [0.16, 0.1], [0.07, 0.36], [0, 0.46], [-0.07, 0.36]], 0.07, '#e8b12e', { turn: [-0.32, 0, 0], ...KEEP })
  for (const s of SIDES) p.plate('body', s * 0.36, Y + 0.38, 0, flip([[-0.1, 0], [0.14, 0.06], [0.24, 0.4], [0.17, 0.78], [0, 0.46]], s), 0.09, '#e8b12e', { turn: [0, s * 0.35, 0], ...KEEP })
  for (const s of SIDES) p.plate('body', s * 0.36, Y + 0.4, 0.005, flip([[0, 0.05], [0.11, 0.1], [0.17, 0.38], [0.13, 0.62], [0.03, 0.4]], s), 0.11, '#6a4a10', { turn: [0, s * 0.35, 0], ...KEEP })
  eyes(p, { y: 0.24, white: '#54c8ff', look: { glow: true } })
  smirk(p)
  // A slab of stone for a sword.
  staff(p, 0.3, 0.06, '#2a2734', -0.35)
  p.brick('armR', 0, HAND, 0.34, 0.56, 0.12, 0.12, '#8a8fa3', KEEP)
  p.plate('armR', 0, HAND, 0, [[-0.17, 0.38], [0.17, 0.38], [0.2, 1.1], [0.16, 1.2], [0.22, 1.55], [0.02, 2.05], [-0.2, 1.65], [-0.16, 1.0], [-0.2, 0.9]], 0.12, '#c9cedb', { held: true, ...KEEP })
  p.plate('armR', 0, HAND, 0, [[-0.04, 0.45], [0.04, 0.45], [0.05, 1.5], [0, 1.72], [-0.05, 1.5]], 0.145, '#8e95a8', { held: true, ...KEEP })
}

function knight(p, great) {
  const dark = great ? '#2a2632' : '#3a3646'
  person(p, { skin: '#7c0f22', top: '#c4182e', cuff: dark, leg: '#5a0d1c', shoe: dark, belt: '#ffc93a', head: dark })
  p.round('body', 0, Y, 0, [[0.36, 0], [0.38, 0.3], [0.35, 0.5], [0.2, 0.66], [0, 0.7]], dark, { sides: 8, ...KEEP })
  p.band(0.24, 0.31, 0.26, '#ffd84a', { r: 0.36, lift: 0.03, glow: true })
  p.mark([[-0.035, 0.02], [0.035, 0.02], [0.035, 0.24], [-0.035, 0.24]], '#ffc93a', { r: 0.36, lift: 0.03 })
  // The breastplate and its cross.
  p.brick('body', 0, 1.58, 0.03, 0.9, 0.6, 0.54, '#e02c42')
  p.brick('body', 0, 1.56, 0.3, 0.09, 0.44, 0.05, '#ffc93a', KEEP)
  p.brick('body', 0, 1.64, 0.3, 0.32, 0.09, 0.055, '#ffc93a', KEEP)
  if (great) {
    horns(p, '#f6e6c8', { y: 0.36, wide: 0.66, high: 0.6, thick: 0.1, tip: '#ff4a5c' })
    shoulders(p, '#8e1022', { trim: '#ffc93a', spikes: 4, long: 0.48, tip: '#ff5a6c' })
    cape(p, '#7c0f22', { long: 1.7, wide: 0.6 })
    for (const s of SIDES) p.brick('body', s * 0.28, 0.78, 0.28, 0.44, 0.4, 0.08, '#8e1022', { turn: [-0.16, 0, 0] })
    sword(p, { long: 1.85, wide: 0.17, blade: '#c4182e', edge: '#ff8a8a', bend: 0, grip: '#17141c', lit: true })
    return
  }
  p.bar('body', [[0, Y + 0.66, 0.12, 0.07], [0, Y + 0.84, -0.08, 0.11], [0, Y + 0.74, -0.34, 0.09], [0, Y + 0.4, -0.5, 0]], '#ff3048', { tip: '#ff8a5a', ...KEEP })
  shoulders(p, dark, { trim: '#c4182e', spikes: 0 })
  sword(p, { long: 1.4, wide: 0.09, blade: '#ff4a5c', edge: '#ffc0c0', bend: 0, lit: true })
}

function wraith(p) {
  person(p, { skin: '#241844', top: '#241844', leg: '#160f2c', cuff: '#3a2470', head: '#0b0716' })
  hood(p, '#33206a', { point: 0.3, open: 1.8, dark: '#1c1238' })
  slits(p, '#ff4fe8', 0.27)
  cape(p, '#1c1238', { long: 1.65, wide: 0.56 })
  // Its robe ends in rags.
  for (const [x, z, t] of [[0.32, 0.26, 0], [-0.32, 0.26, 0], [0, 0.28, 0]]) p.plate('body', x, 0, z, [[-0.2, 1], [-0.17, 0.42], [-0.05, 0.56], [0.03, 0.34], [0.12, 0.52], [0.2, 0.4], [0.2, 1]], 0.05, x ? '#241844' : '#33206a', { turn: [t, 0, 0] })
  p.plate('body', 0, 1.5, 0.28, [[0, -0.16], [0.1, 0], [0, 0.16], [-0.1, 0]], 0.05, '#ff4fe8', LIT)
  scythe(p, { pole: '#4a3290', blade: '#2a1c5c', edge: '#ff4fe8', size: 0.8 })
}

/** Splinters of light in a fan behind the head. */
function halo(p, color, n, long) {
  for (let i = 0; i < n; i += 1) {
    const a = (i / (n - 1) - 0.5) * 2.9
    const far = 0.52 + (i % 2) * 0.05
    p.plate('body', Math.sin(a) * far, Y + 0.32 + Math.cos(a) * far, -0.22, [[-0.055, 0], [0, -0.1], [0.055, 0], [0, long * (i % 2 ? 0.7 : 1)]], 0.05, color, { turn: [0, 0, -a], ...LIT })
  }
}

function herald(p) {
  person(p, { skin: '#d9c8ff', top: '#2c1a5c', cuff: '#c9a0ff', leg: '#160f2c', belt: '#ff4fe8', head: '#efe6ff' })
  hood(p, '#100b1e', { point: 0.1, rim: '#ff4fe8' })
  halo(p, '#ff7af0', 9, 0.42)
  slits(p, '#ff4fe8', 0.27)
  p.mark([[-0.012, 0.03], [0.012, 0.03], [0.02, 0.2], [-0.02, 0.2]], '#5a2ea8')
  shoulders(p, '#3a2470', { trim: '#c9a0ff', spikes: 3, long: 0.42, tip: '#ff9af5' })
  cape(p, '#100b1e', { long: 1.7, wide: 0.62 })
  for (const s of SIDES) p.brick('body', s * 0.3, 0.7, 0.26, 0.44, 0.6, 0.08, '#2c1a5c', { turn: [-0.12, 0, s * 0.06] })
  p.plate('body', 0, 1.5, 0.28, [[0, -0.24], [0.13, 0], [0, 0.24], [-0.13, 0]], 0.07, '#ff4fe8', LIT)
  // A ball of the void held by claws.
  staff(p, 1.15, 0.055, '#4a3290', -0.95)
  p.ball('armR', 0, HAND, 1.45, 0.2, 0.2, 0.2, '#ff7af0', LIT)
  for (const s of SIDES) p.bar('armR', [[0, HAND, 1.12, 0.06], [s * 0.28, HAND, 1.28, 0.055], [s * 0.3, HAND, 1.56, 0.04], [s * 0.14, HAND, 1.8, 0]], '#c9a0ff', KEEP)
}

function corruptor(p) {
  person(p, { skin: '#2a1a26', top: '#1a1220', cuff: '#3c0f24', leg: '#140d18', shoe: '#3c0f24', belt: '#ff2f4e', head: '#120b14' })
  slits(p, '#ff2f4e', 0.3)
  slits(p, '#ff8a3a', 0.18, { r: 0.36 })
  grin(p, { y: 0.06, wide: 0.17, white: '#ff5a5a', look: { glow: true } })
  p.round('body', 0, Y, 0, [[0.37, 0.42], [0.36, 0.55], [0.2, 0.66], [0, 0.68]], '#1a1220', KEEP)
  horns(p, '#1a1220', { y: 0.46, wide: 0.72, high: 0.72, thick: 0.13, tip: '#ff2f4e', forward: 0.16 })
  horns(p, '#1a1220', { y: 0.58, wide: 0.34, high: 0.42, thick: 0.07, tip: '#ff8a3a', forward: 0.02 })
  shoulders(p, '#2a1420', { trim: '#ff2f4e', spikes: 5, long: 0.6, tip: '#ff4a5e' })
  cape(p, '#3c0f24', { long: 1.75, wide: 0.66, marks: '#ff2f4e' })
  // The corruption shows through its chest.
  p.ball('body', 0, 1.55, 0.24, 0.17, 0.17, 0.09, '#ff4a4a', LIT)
  for (const [x, y, t] of [[0.27, 1.72, -0.9], [-0.27, 1.72, 0.9], [0.24, 1.32, 0.8], [-0.24, 1.32, -0.8], [0, 1.24, 0]]) p.plate('body', x, y, 0.265, [[-0.035, -0.14], [0.035, -0.02], [0.015, 0.16], [-0.03, 0.04]], 0.04, '#ff2f4e', { turn: [0, 0, t], ...LIT })
  for (const s of SIDES) p.brick('body', s * 0.29, 0.74, 0.27, 0.44, 0.48, 0.08, '#2a1420', { turn: [-0.14, 0, s * 0.05] })
  scythe(p, { long: 1.55, pole: '#2a1420', blade: '#1a1220', edge: '#ff2f4e', size: 1.25 })
}

/** Wings on the back: `n` feathers a side, the uppermost the longest. */
function wings(p, color, tip, { n = 5, long = 1.25, y = 1.78, up = 1, from = 0.95 } = {}) {
  for (const s of SIDES) {
    p.bar('body', [[s * 0.1, y, -0.3, 0.1], [s * 0.55, y + 0.3 * up, -0.4, 0.09], [s * 0.95, y + 0.36 * up, -0.44, 0.03]], color, { sides: 5, ...KEEP })
    for (let i = 0; i < n; i += 1) {
      const a = from - i * 0.34
      const size = long * (1 - i * 0.11)
      const [x, h] = [s * (0.92 - i * 0.17), y + (0.36 - i * 0.05) * up]
      p.plate('body', x, h, -0.42 - i * 0.012, [[-0.1, 0], [0.1, 0], [0.13, size * 0.55], [0, size], [-0.12, size * 0.5]], 0.045, i % 2 ? tip : color, { turn: [0, 0, -s * (Math.PI / 2 - a * up)], ...KEEP })
    }
  }
}

/** A ring of light over the head; `broken` ones have a piece missing. */
function ringOver(p, color, { r = 0.33, y = 0.86, broken = 0, tilt = 0.12 } = {}) {
  p.round('body', 0, Y + y, -0.02, [[r - 0.06, 0], [r, 0], [r, 0.06], [r - 0.06, 0.06], [r - 0.06, 0]], color, { sides: 14, open: broken, turn: [tilt, broken ? 0.7 : 0, 0], ...LIT })
}

function seraph(p) {
  person(p, { skin: '#eef2ff', top: '#ffffff', cuff: '#ffc93a', leg: '#cfd8f4', belt: '#ffc93a', shoe: '#d9a02a', head: '#ffe9d2' })
  wings(p, '#ffffff', '#d5def8', { n: 5, long: 1.15 })
  ringOver(p, '#ffe45c')
  // Hair of gold, and a blindfold.
  p.round('body', 0, Y, 0, [[0.345, 0.38], [0.35, 0.5], [0.24, 0.65], [0, 0.69]], '#ffce5c', KEEP)
  p.round('body', 0, Y, 0, [[0.36, 0.1], [0.36, 0.42], [0.33, 0.42], [0.33, 0.1]], '#ffce5c', { open: 2.4, ...KEEP })
  p.band(0.24, 0.38, 1.2, '#4a7cf0')
  slits(p, '#bff2ff', 0.29, { lift: 0.032 })
  smirk(p)
  p.brick('body', 0, 1.62, 0.27, 0.2, 0.5, 0.05, '#ffc93a', KEEP)
  p.plate('body', 0, 1.6, 0.31, [[0, -0.15], [0.1, 0], [0, 0.15], [-0.1, 0]], 0.05, '#8fe8ff', LIT)
  for (const s of SIDES) p.brick('body', s * 0.27, 0.74, 0.25, 0.44, 0.5, 0.06, '#ffffff', { turn: [-0.08, 0, s * 0.05] })
  sword(p, { long: 1.5, wide: 0.1, blade: '#bff2ff', edge: '#ffffff', guard: '#ffc93a', bend: 0, lit: true })
}

function fallenSeraph(p) {
  person(p, { skin: '#d9d2f4', top: '#2c2440', cuff: '#ffc93a', leg: '#1c162c', belt: '#8a5cff', shoe: '#ffc93a', head: '#efe8ff' })
  wings(p, '#2c2440', '#8a5cff', { n: 5, long: 1.45, y: 1.86 })
  wings(p, '#1c162c', '#5a3cb0', { n: 4, long: 1.15, y: 1.35, up: -0.7 })
  ringOver(p, '#ffb02e', { r: 0.4, broken: 1.5, tilt: 0.3 })
  p.round('body', 0, Y, 0, [[0.345, 0.38], [0.36, 0.5], [0.24, 0.66], [0, 0.7]], '#f4f0ff', KEEP)
  p.round('body', 0, Y, 0, [[0.37, -0.1], [0.37, 0.42], [0.33, 0.42], [0.33, -0.1]], '#f4f0ff', { open: 2.3, ...KEEP })
  eyes(p, { y: 0.28, white: '#c78aff', look: { glow: true } })
  for (const s of SIDES) p.mark(flip([[0.1, 0.02], [0.13, 0.02], [0.14, 0.2], [0.09, 0.2]], s), '#8a5cff', { glow: true })
  shoulders(p, '#ffc93a', { trim: '#2c2440', spikes: 3, long: 0.4, tip: '#fff3b8' })
  p.brick('body', 0, 1.58, 0.03, 0.88, 0.5, 0.54, '#3c3058')
  p.plate('body', 0, 1.56, 0.32, [[0, -0.26], [0.14, 0], [0, 0.26], [-0.14, 0]], 0.06, '#c78aff', LIT)
  for (const s of SIDES) p.brick('body', s * 0.29, 0.72, 0.26, 0.44, 0.58, 0.07, '#2c2440', { turn: [-0.12, 0, s * 0.06] })
  // A spear of black light.
  staff(p, 1.4, 0.05, '#ffc93a', -1.05)
  p.plate('armR', 0, HAND, 0, [[-0.05, 1.3], [-0.24, 1.55], [0, 2.4], [0.24, 1.55], [0.05, 1.3]], 0.07, '#8a5cff', { held: true, ...LIT })
}

function archon(p, great) {
  // Silver, so that a golden one stands out; the big one is all gold.
  const gold = great ? '#ffc93a' : '#c9d6f4'
  const dark = great ? '#b5721a' : '#ffb52e'
  const light = great ? '#ff8a3a' : '#7fe4ff'
  person(p, { skin: gold, top: great ? '#fff3d0' : '#3a62c8', cuff: gold, leg: great ? '#e8dcc0' : '#2c4aa0', shoe: gold, belt: dark, head: gold })
  // A helmet with no face, a slot of light down it.
  p.round('body', 0, Y, 0, [[0.36, -0.02], [0.39, 0.25], [0.36, 0.5], [0.2, 0.68], [0, 0.72]], gold, { sides: 8 })
  p.mark([[-0.03, 0.04], [0.03, 0.04], [0.03, 0.42], [-0.03, 0.42]], light, { r: 0.37, lift: 0.035, glow: true })
  p.band(0.27, 0.34, 0.6, light, { r: 0.37, lift: 0.035, glow: true })
  for (const s of SIDES) p.plate('body', s * 0.37, Y + 0.3, -0.04, flip([[-0.02, -0.1], [0.12, 0], [great ? 0.42 : 0.3, 0.5], [0.05, 0.28]], s), 0.07, '#fff3b8', { turn: [0, s * 0.3, 0], ...KEEP })
  p.brick('body', 0, 1.6, 0.03, 0.96, 0.6, 0.58, gold)
  p.brick('body', 0, 1.6, 0.33, 0.5, 0.09, 0.04, dark, KEEP)
  p.ball('body', 0, 1.6, 0.33, 0.13, 0.13, 0.07, light, LIT)
  shoulders(p, gold, { trim: dark, spikes: great ? 4 : 1, long: great ? 0.5 : 0.25, tip: '#fff3b8' })
  for (const s of SIDES) p.brick('body', s * 0.28, 0.76, 0.27, 0.44, 0.44, 0.08, great ? '#b01f3c' : '#4a7cf0', { turn: [-0.12, 0, 0] })
  if (great) {
    halo(p, '#ffe45c', 11, 0.55)
    cape(p, '#b01f3c', { long: 1.7, wide: 0.64, marks: '#ffc93a' })
  }
  // A hammer of light.
  staff(p, 1.15, 0.055, dark, -0.5)
  p.brick('armR', 0, HAND, 1.2, great ? 0.95 : 0.7, 0.42, 0.42, '#fff3b8', KEEP)
  for (const s of SIDES) p.brick('armR', s * (great ? 0.5 : 0.38), HAND, 1.2, 0.12, 0.5, 0.5, light, LIT)
}

function firstReaper(p) {
  person(p, { skin: '#fff3d8', top: '#f4f0ff', cuff: '#ffb02e', leg: '#d8d0ea', belt: '#ffb02e', shoe: '#ffb02e', head: '#1a1020' })
  hood(p, '#f4f0ff', { point: 0.42, rim: '#ffb02e', open: 1.8, dark: '#ffe9b0' })
  slits(p, '#ff5a2e', 0.29)
  slits(p, '#ffb02e', 0.17, { r: 0.36 })
  grin(p, { y: 0.05, wide: 0.16, white: '#ffb02e', look: { glow: true } })
  halo(p, '#ffe45c', 9, 0.62)
  wings(p, '#f4f0ff', '#ffb02e', { n: 4, long: 1.5, y: 1.9 })
  shoulders(p, '#ffb02e', { trim: '#8c1f3c', spikes: 3, long: 0.55, tip: '#fff3b8' })
  p.ball('body', 0, 1.56, 0.25, 0.19, 0.19, 0.1, '#ff6a2e', LIT)
  for (const [x, y, t] of [[0.29, 1.74, -0.9], [-0.29, 1.74, 0.9], [0.25, 1.32, 0.8], [-0.25, 1.32, -0.8]]) p.plate('body', x, y, 0.265, [[-0.035, -0.14], [0.035, -0.02], [0.015, 0.16], [-0.03, 0.04]], 0.04, '#ffb02e', { turn: [0, 0, t], ...LIT })
  for (const [x, c] of [[0.32, '#f4f0ff'], [-0.32, '#f4f0ff'], [0, '#8c1f3c']]) p.plate('body', x, 0, x ? 0.29 : 0.33, [[-0.2, 1], [-0.17, 0.4], [-0.05, 0.54], [0.03, 0.32], [0.12, 0.5], [0.2, 0.38], [0.2, 1]], 0.05, c)
  scythe(p, { long: 1.6, pole: '#fff3d8', blade: '#ffb02e', edge: '#fff7c4', size: 1.35 })
}

function thug(p) {
  person(p, { skin: '#d9a585', top: '#27345e', leg: '#1d2546', belt: '#141a33', head: '#15161f' })
  // A black mask with a slit for the eyes, tied behind.
  p.round('body', 0, Y, 0, [[0.335, 0.4], [0.33, 0.52], [0.22, 0.65], [0, 0.69]], '#15161f', KEEP)
  p.round('body', 0, Y - 0.05, 0, [[0.36, 0], [0.355, 0.24], [0.33, 0.3]], '#1e202c', KEEP)
  p.band(0.24, 0.42, 0.3, '#eab997')
  eyes(p, { y: 0.32, look: { lift: 0.024 } })
  p.ball('body', 0, Y + 0.38, -0.36, 0.08, 0.08, 0.07, '#15161f', { sides: 6, ...KEEP })
  for (const s of SIDES) p.bar('body', [[s * 0.03, Y + 0.36, -0.38, 0.05], [s * 0.16, Y + 0.18, -0.52, 0.05], [s * 0.2, Y - 0.08, -0.56, 0]], '#15161f', { sides: 4, ...KEEP })
  p.brick('body', 0.24, 1.6, 0.25, 0.24, 0.24, 0.04, '#354677')
  for (const a of ['armL', 'armR']) p.brick(a, 0, -0.58, 0, 0.51, 0.14, 0.52, '#15161f', KEEP)
  // A club cut from a branch.
  p.bar('armR', [[0, HAND, -0.32, 0.05], [0, HAND, 0.2, 0.06], [0.02, HAND, 0.7, 0.12], [0, HAND, 1.15, 0.19], [0, HAND, 1.45, 0.17], [0, HAND, 1.56, 0]], '#4c3a28', { sides: 7, tip: '#7a5f42', ...KEEP })
  for (const [x, y, z] of [[0.15, 0.02, 0.95], [-0.17, 0.03, 1.2], [0.04, -0.17, 1.25]]) p.ball('armR', x, HAND + y, z, 0.06, 0.06, 0.07, '#8b6f4e', { sides: 5, ...KEEP })
}

const DRAW = {
  thug,
  ghoul,
  brute: (p) => ghoul(p, true),
  gravekeeper,
  ronin,
  captain,
  shogun,
  acolyte,
  highacolyte: highAcolyte,
  monk,
  warden,
  knight,
  crimsonknight: (p) => knight(p, true),
  wraith,
  herald,
  corruptor,
  seraph,
  fallenseraph: fallenSeraph,
  archon,
  goldenarchon: (p) => archon(p, true),
  firstreaper: firstReaper,
}

function gravekeeper(p) {
  person(p, { skin: '#6fa3b4', top: '#26406e', leg: '#182a4a', belt: '#5a4636', shoe: '#142038', head: null })
  // An orange hood tied under a skull.
  p.round('body', 0, Y, 0, [[0.44, -0.08], [0.43, 0.3], [0.36, 0.58], [0.2, 0.74], [0, 0.78]], '#f08a3c', { sides: 12, ...KEEP })
  p.ball('body', 0, Y + 0.36, 0.3, 0.29, 0.29, 0.2, '#f4f1e6', { sides: 10, ...KEEP })
  p.brick('body', 0, Y + 0.09, 0.4, 0.3, 0.16, 0.16, '#f4f1e6', KEEP)
  for (const s of SIDES) {
    p.ball('body', s * 0.115, Y + 0.37, 0.445, 0.09, 0.105, 0.06, '#5c1420', { sides: 7, ...KEEP })
    p.ball('body', s * 0.115, Y + 0.36, 0.495, 0.03, 0.03, 0.025, '#ff5a3c', { sides: 5, ...LIT })
  }
  p.plate('body', 0, Y + 0.2, 0.49, [[-0.04, 0], [0.04, 0], [0, 0.08]], 0.05, '#5c1420', KEEP)
  for (const x of [-0.075, 0, 0.075]) p.brick('body', x, Y + 0.07, 0.485, 0.022, 0.1, 0.02, '#5c1420', KEEP)
  p.ball('body', 0, Y - 0.1, 0.36, 0.09, 0.07, 0.07, '#ffa85c', { sides: 6, ...KEEP })
  for (const s of SIDES) p.bar('body', [[0, Y - 0.1, 0.38, 0.05], [s * 0.12, Y - 0.28, 0.4, 0.06], [s * 0.15, Y - 0.42, 0.36, 0]], '#f08a3c', { sides: 4, ...KEEP })
  p.brick('body', 0, 1.45, 0, 0.13, 1.16, 0.56, '#5a4636', { turn: [0, 0, -0.75], ...KEEP })
  for (const a of ['armL', 'armR']) p.brick(a, 0, -0.42, 0, 0.53, 0.2, 0.54, '#e6eee6', KEEP)
  // A crooked branch, and the light he keeps on it.
  p.bar('armR', [[0, HAND, -0.95, 0.06], [0.02, HAND, 0.2, 0.075], [0.04, HAND, 0.9, 0.1], [-0.05, HAND, 1.3, 0.13], [-0.3, HAND, 1.5, 0.12], [-0.54, HAND, 1.42, 0.07], [-0.58, HAND, 1.24, 0.02]], '#5d4a3a', { sides: 6, tip: '#80694f', ...KEEP })
  p.ball('armR', -0.57, HAND, 0.9, 0.15, 0.15, 0.18, '#6dff7a', { sides: 7, ...LIT })
  for (const [z, r] of [[1.12, 0.17], [0.7, 0.14]]) p.brick('armR', -0.57, HAND, z, r * 2, r * 2, 0.09, '#e8c12e', KEEP)
  for (const s of SIDES) p.brick('armR', -0.57 + s * 0.15, HAND, 0.9, 0.035, 0.05, 0.4, '#5b3fb4', KEEP)
}

const made = new Map()

/** Look `id` (people.js) as a geometry, made once; `golden` for a golden one. */
export function foeGeometry(id, golden = false) {
  const key = golden ? `${id}*` : id
  if (!made.has(key)) {
    const pen = foePen(golden)
    DRAW[id](pen)
    made.set(key, pen.done())
  }
  return made.get(key)
}
