import { STAGE } from '@shared/world'

import { STYLE } from '../materials'
import { PALETTE } from '../sceneStyle'
import { pave } from './paving'
import { crystals, GREEN, house, lamp, parasol, SHARD, SPIKE, tree, VIOLET } from './shapes'

const { STUDS, SMOOTH, GLOW, TILES, BANDS } = STYLE

/**
 * What the stages look like, after the video's own: a road or a floor of squares between hills that go up in ragged
 * steps, a gate where each begins, big lamps, and what grows up there. Each theme has a floor and hills (`build`) and
 * dresses its stages with `dress(set, props, z, i)`, `z` where stage `i` starts (it runs on to -z). All of it is
 * boxes in the stage's own set and round things in one mesh: two draw calls a stage.
 */

const { half: W } = STAGE
/** How far off the middle props stand: against the hills, out of the way. */
const SIDE = W - 1.3
/** One step of the hills: how high, how deep; how many there are. */
const UP = 1.75
const BACK = 1.5
const TIERS = 6
const MAGENTA = '#e81fd0'

/** Something between 0 and 1 that is the same every time for the same `n`. */
const chance = (n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}
/** How high the hills are `out` metres behind their foot, more or less. */
const heightAt = (out) => Math.max(0, Math.min(TIERS, Math.floor(out / BACK) + 1)) * UP

/**
 * The hills on both sides: steps with a lip of another colour, each in a few pieces that stand out or back and higher
 * or lower than the next, as if they had been stacked by hand. The lowest is straight, with stones along it.
 */
function hills(set, z, long, { rise, cap, seed = 0, stone, lip = 0.55, tiers = TIERS }) {
  let n = seed * 100
  for (const s of [-1, 1]) {
    for (let k = 0; k < tiers; k += 1) {
      const pieces = k ? 4 : 1
      let from = 0
      for (let p = 0; p < pieces; p += 1) {
        n += 1
        const to = p === pieces - 1 ? long : Math.min(long, ((p + 1) / pieces + (chance(n) - 0.5) * 0.12) * long)
        const front = W + k * BACK + (k ? (chance(n + 0.3) - 0.5) * 1.1 : 0)
        const top = UP * (k + 1) + (k ? (chance(n + 0.6) - 0.5) * 0.7 : 0)
        // (As deep as it's seen from above, and the last one on to the horizon.)
        const deep = k === tiers - 1 ? 6 : BACK + 1.4
        const middle = z - (from + to) / 2
        set.addOn(s * (front + deep / 2), 0, middle, deep, top - lip, to - from, rise)
        set.addOn(s * (front + deep / 2 - 0.16), top - lip, middle, deep + 0.32, lip, to - from, cap)
        from = to
      }
    }
    if (!stone) continue
    // Low blocks of stone along the foot, here and there.
    for (let k = 0; k < 6; k += 1) {
      const d = ((k + 0.5 + (chance(seed * 31 + k + s * 7) - 0.5) * 0.6) / 6) * long
      const w = 1.1 + chance(seed + k * 3 + s) * 0.6
      set.addOn(s * (W - w / 2 + 0.2), 0, z - d, w, 0.7 + chance(k + seed * 5 + s) * 0.8, 3.4 + chance(k * 9 + s) * 2.4, stone)
    }
  }
}

/** A floor of squares in two colours, `across` of them wide, each its own piece: nothing painted twice. */
function checker(props, z, long, a, b, across = 7) {
  const w = (W * 2) / across
  const along = Math.round(long / w)
  const d = long / along
  const squares = []
  for (let i = 0; i < across; i += 1) for (let k = 0; k < along; k += 1) if ((i + k) % 2) squares.push({ at: [-W + i * w, i === across - 1 ? W : -W + (i + 1) * w, z - (k + 1) * d, z - k * d], color: b })
  const floor = pave([-W, W, z - long, z], [{ at: [-W, W, z - long, z], color: a }, ...squares])
  props.addPainted(floor)
  floor.dispose()
}

/** A road down the middle, a kerb along it, and the ground on both sides. */
function road(set, z, long, stone, side, kerb) {
  const r = 7
  const middle = z - long / 2
  set.add(0, -0.25, middle, r * 2, 0.5, long, stone, TILES)
  for (const s of [-1, 1]) {
    set.add(s * (r + (W - r) / 2), -0.25, middle, W - r, 0.5, long, side)
    set.addOn(s * r, 0, middle, 0.7, 0.12, long, kerb)
  }
}

/** A gate of heavy beams with struts in its corners: the village's, and in stone. */
function arch(set, z, color, dark, { tall = 11, thick = 1.9, cap } = {}) {
  for (const s of [-1, 1]) {
    set.addOn(s * 12.4, 0, z, thick, tall, thick, color)
    set.addOn(s * 12.4, 0, z, thick + 0.9, 1.1, thick + 0.9, dark)
    set.add(s * 10.3, tall - 1.7, z, 1, 5, thick * 0.6, color, SMOOTH, 0, 0, s * -0.8)
  }
  set.addOn(0, tall, z, 31, thick, thick + 0.4, color)
  set.addOn(0, tall + thick, z, 33, 0.6, thick + 1.2, cap ?? dark)
  for (const a of [-9, 0, 9]) set.addOn(a, tall - 0.5, z, 0.9, 0.5, thick + 1.6, dark, SMOOTH)
}

/** A torii: two round-shouldered beams over two posts, `roof` over the upper one. */
function torii(set, z, color, dark, { tall = 11.5, roof } = {}) {
  for (const s of [-1, 1]) {
    set.addOn(s * 12.3, 0, z, 1.9, tall, 1.9, color, SMOOTH)
    set.addOn(s * 12.3, 0, z, 2.7, 1.5, 2.7, dark)
    set.add(s * 15.6, tall + 0.95, z, 5, 1.2, 2.1, color, SMOOTH, 0, 0, s * 0.16)
    set.add(s * 15.8, tall + 1.95, z, 5.4, 0.6, 3, roof ?? dark, STUDS, 0, 0, s * 0.16)
  }
  set.addOn(0, tall - 3.2, z, 27, 1, 1.1, color, SMOOTH)
  set.addOn(0, tall, z, 27, 1.3, 2.1, color, SMOOTH)
  set.addOn(0, tall + 1.3, z, 27, 0.7, 3, roof ?? dark)
  set.addOn(0, tall - 2.3, z, 1.6, 2.4, 0.7, dark, SMOOTH)
}

/** Three big lamps on each side. */
const lamps = (set, z, options) => {
  for (const s of [-1, 1]) for (const d of [8, 23, 38]) lamp(set, s * (SIDE - 0.2), z - d, { tall: 4.7, thick: 0.62, ...options })
}

/** A crack of light zigzagging over the lowest step. */
function crack(set, s, z, color = MAGENTA) {
  for (const [y, d, turn] of [[0.45, 0, 0.7], [0.95, 0.12, -0.7], [1.4, 0.1, 0.7]]) set.add(s * W, y, z + d, 0.2, 0.75, 0.24, color, GLOW, 0, turn)
}

/** A shard of light as tall as you standing on the hills, `out` behind their foot. */
const shard = (props, s, z, out, size = 1, color = MAGENTA) =>
  props.add(SHARD, { position: [s * (W + out), heightAt(out) + 1.3 * size, z], rotation: [0.12, out, s * 0.2], scale: [0.65 * size, 2.3 * size, 0.65 * size], color, style: GLOW })

/** Bamboo, close together, all the way up: `n` on each side. */
function bamboo(set, z, n, seed, from = 0) {
  for (const s of [-1, 1]) {
    for (let k = 0; k < n; k += 1) {
      const out = from + 0.8 + chance(seed + k * 1.7 + s) * (TIERS * BACK - from)
      const x = s * (W + out)
      const base = heightAt(out) - 0.4
      const tall = 9 + chance(seed + k + s * 3) * 6
      const d = ((k + 0.5) / n) * STAGE.length
      set.addOn(x, base, z - d, 0.75, tall, 0.75, ['#5ad838', '#7cec4a', '#49c43a'][k % 3], BANDS)
      if (k % 2) set.add(x - s * 1.1, base + tall * 0.72, z - d, 2.4, 0.3, 0.9, '#46c832', SMOOTH, 0, 0, s * 0.45)
      else set.add(x + s * 0.9, base + tall * 0.9, z - d, 2.6, 0.3, 0.9, '#5ad838', SMOOTH, 0, 0, s * -0.45)
    }
  }
}

export const THEMES = {
  village: {
    build(set, props, z, long, i) {
      road(set, z, long, '#cdd0f2', '#dcc084', '#b4b8d8')
      hills(set, z, long, { rise: '#9a5630', cap: '#52d03a', seed: i, stone: '#aab0cc' })
    },
    dress(set, props, z, i) {
      lamps(set, z, { post: '#5a3420' })
      arch(set, z - 0.8, '#a8642c', '#7a4420')
      // White houses with red roofs, built into the hills.
      for (const [s, d, w] of [[-1, 15, 8.5], [1, 27, 9], [-1, 37, 8]]) house(set, s * (W + 7.4), heightAt(5), z - d - i, { roof: PALETTE.roofRed, w, h: 6.4, d: 6, side: true, face: -s })
      for (const [s, d] of [[1, 9], [-1, 26], [1, 40]]) parasol(set, s * (W + 7.6), heightAt(8) - 0.4, z - d, 1.05)
      for (const [s, d] of [[-1, 5], [1, 17], [-1, 44]]) tree(set, s * (W + 8.6), heightAt(8) - 0.4, z - d, 0.95, GREEN)
      shard(props, 1, z - 34, 0.9, 0.7)
      shard(props, -1, z - 20.5, 0.9, 0.6)
      crack(set, 1, z - 12)
      crack(set, -1, z - 31)
      // Crates by the wall.
      for (const [s, d] of [[-1, 18.5], [1, 31.5]]) {
        set.addOn(s * SIDE, 0, z - d, 1.9, 1.9, 1.9, '#c98a4a')
        set.addOn(s * (SIDE - 0.3), 0, z - d - 2.1, 1.4, 1.4, 1.4, '#b9793a')
        set.addOn(s * SIDE, 1.9, z - d - 0.2, 1.2, 1.2, 1.2, '#dca05c')
      }
    },
  },

  stone: {
    build(set, props, z, long, i) {
      checker(props, z, long, '#98a2d2', '#7f8abc')
      hills(set, z, long, { rise: '#7681ac', cap: '#4ad048', seed: i, stone: '#8c97c0' })
    },
    dress(set, props, z, i) {
      lamps(set, z, { post: '#4a3428', light: '#7dfff0' })
      arch(set, z - 0.8, '#8691bc', '#66719c', { thick: 2.4 })
      for (const s of [-1, 1]) {
        // Pillars of the same stone standing out of the hills, some of them broken.
        for (const [d, tall] of [[13, 13], [17, 8.5], [30, 14.5], [35, 10]]) {
          const x = s * (W + 1.8 + (d % 3) * 0.7)
          set.add(x, tall / 2, z - d, 2.3, tall, 2.3, '#8f9ac6', STUDS, 0, 0, s * (tall > 12 ? -0.05 : 0.07))
          if (tall > 12) set.addOn(x + s * 0.3, tall - 0.3, z - d, 3.1, 0.9, 3.1, '#a4aed6')
        }
        crack(set, s, z - 10)
        crack(set, s, z - 20.5)
        crack(set, s, z - 41)
        shard(props, s, z - (s > 0 ? 24 : 27), 0.9, 0.7)
        shard(props, s, z - 43, 3.8, 0.9)
        for (const d of [4, 22, 44]) parasol(set, s * (W + 8), heightAt(8) - 0.4, z - d, 1, i % 2 ? GREEN : VIOLET)
      }
      if (i > 2) bamboo(set, z, 9, i, 5)
    },
  },

  bamboo: {
    build(set, props, z, long, i) {
      checker(props, z, long, '#f6f8f6', '#90e87a')
      hills(set, z, long, { rise: '#7f8ab0', cap: '#4fdc48', seed: i })
      // A kerb of stone all the way along.
      for (const s of [-1, 1]) set.addOn(s * (W - 0.4), 0, z - long / 2, 1, 0.8, long, '#a2abca')
    },
    dress(set, props, z, i) {
      lamps(set, z, { post: '#4a2c20' })
      torii(set, z - 0.8, '#b8401f', '#6a2414', { roof: i === 6 ? '#4fd044' : undefined })
      if (i % 2) torii(set, z - 24, '#a8481f', '#6a2414', { tall: 13.6 })
      bamboo(set, z, 20, i)
      for (const s of [-1, 1]) {
        shard(props, s, z - (s > 0 ? 6 : 18), 1, 1.35)
        shard(props, s, z - (s > 0 ? 29 : 41), 1, 1.1)
        crack(set, s, z - 13)
        crack(set, s, z - 34)
        // Blocks of blue light at the foot, and stone lanterns.
        set.addOn(s * (W + 0.1), 0, z - (s > 0 ? 18 : 28), 1.4, 1.5, 3.2, '#4fd4f4', STUDS)
        for (const d of [15.5, 31]) {
          const x = s * (SIDE - 0.4)
          set.addOn(x, 0, z - d, 1.5, 0.5, 1.5, '#8a93b4')
          set.addOn(x, 0.5, z - d, 0.6, 1.3, 0.6, '#8a93b4', SMOOTH)
          set.addOn(x, 1.8, z - d, 1.1, 0.9, 1.1, '#fff0a8', GLOW)
          set.addOn(x, 2.7, z - d, 1.9, 0.5, 1.9, '#6c7498')
        }
      }
    },
  },

  snow: {
    build(set, props, z, long, i) {
      road(set, z, long, '#cbd4f6', '#f6f9ff', '#a8b4dc')
      hills(set, z, long, { rise: '#8692c0', cap: '#ffffff', seed: i, stone: '#a4b0d8', lip: 0.7 })
    },
    dress(set, props, z, i) {
      lamps(set, z, { post: '#4a2c30', light: '#ffa0f0' })
      arch(set, z - 0.8, '#7f8cc0', '#5c69a0', { thick: 2.3, cap: '#ffffff' })
      for (const s of [-1, 1]) {
        for (const d of [15.5, 31]) {
          // Slabs standing out of the hills, a banner down each and a lamp beside it.
          const x = s * (W + 1.4)
          set.addOn(x, 0, z - d, 3, 10.5, 4.6, '#97a3d0')
          set.addOn(x, 10.5, z - d, 3.8, 0.9, 5.4, '#ffffff')
          set.addOn(x - s * 1.62, 3.4, z - d, 0.24, 6, 2.3, '#7a2ad8')
          for (const b of [-0.58, 0.58]) set.addOn(x - s * 1.62, 2.5, z - d + b, 0.24, 0.9, 1.1, '#7a2ad8', SMOOTH)
          set.addOn(x - s * 1.8, 6.4, z - d, 0.16, 1.2, 1.2, '#b060ff', GLOW)
          set.addOn(x - s * 1.9, 7.2, z - d - 3, 1.3, 1.5, 1.3, PALETTE.lamp, GLOW)
          set.addOn(x - s * 0.9, 8.7, z - d - 3, 3, 0.4, 0.5, '#4a2c30', SMOOTH)
        }
        for (const d of [6, 21, 26, 42]) {
          // Firs with snow on them.
          const x = s * (W + 7.4 + (d % 2))
          const y = heightAt(7) - 0.4
          set.addOn(x, y, z - d, 1, 2, 1, '#6b4a3a')
          for (const [up, w] of [[1.6, 4.8], [3.5, 3.6], [5.3, 2.2]]) {
            set.addOn(x, y + up, z - d, w, 1.4, w, '#2f8a80')
            set.addOn(x, y + up + 1.4, z - d, w * 0.8, 0.5, w * 0.8, '#ffffff', SMOOTH)
          }
        }
        crack(set, s, z - 11.5)
        crack(set, s, z - 24)
        crack(set, s, z - 41)
        crystals(props, s * (W + 0.8), UP, z - (s > 0 ? 20.5 : 36), 0.8, '#9ff0ff')
      }
      if (i % 2) shard(props, 1, z - 35.5, 1, 1.2)
      else shard(props, -1, z - 20.5, 1, 1.2)
    },
  },

  crimson: {
    build(set, props, z, long, i) {
      checker(props, z, long, '#8a2440', '#6c1830')
      hills(set, z, long, { rise: '#45203c', cap: '#d42e44', seed: i, stone: '#5c2c48' })
    },
    dress(set, props, z) {
      lamps(set, z, { post: '#1c1020', light: '#ff9a3a' })
      torii(set, z - 0.8, '#3a1830', '#ffc62a', { tall: 12.2 })
      // A carpet down the middle.
      set.addOn(0, 0, z - STAGE.length / 2, 6, 0.06, STAGE.length, '#d81f38', SMOOTH)
      for (const s of [-1, 1]) {
        set.addOn(s * 3.2, 0, z - STAGE.length / 2, 0.5, 0.1, STAGE.length, '#ffc62a', SMOOTH)
        for (const d of [15.5, 31]) {
          const x = s * (W + 1.2)
          set.addOn(x, 0, z - d, 3.2, 14.5, 3.6, '#5c2848')
          set.addOn(x, 14.5, z - d, 4.2, 1, 4.6, '#d42e44')
          for (const b of [-1.6, 0, 1.6]) set.addOn(x, 15.5, z - d + b, 4.2, 1.2, 0.8, '#d42e44', SMOOTH)
          set.addOn(x - s * 1.72, 4, z - d, 0.24, 7.6, 2.4, '#ffc62a', SMOOTH)
          set.addOn(x - s * 1.86, 4.6, z - d, 0.2, 6.4, 1.7, '#d81f38')
          set.add(x - s * 2, 8, z - d, 0.16, 1, 1, '#ffe45c', GLOW, 0, Math.PI / 4)
        }
        for (const d of [19.5, 42]) {
          // Braziers.
          const x = s * (SIDE - 0.3)
          set.addOn(x, 0, z - d, 1.1, 1.6, 1.1, '#2a1420')
          set.addOn(x, 1.6, z - d, 1.9, 0.6, 1.9, '#3a1828')
          props.add(SPIKE, { position: [x, 3.2, z - d], scale: [0.7, 2, 0.7], color: '#ffb02e', style: GLOW })
          props.add(SPIKE, { position: [x + 0.3, 2.8, z - d + 0.3], rotation: [0, 0.6, 0.2], scale: [0.5, 1.4, 0.5], color: '#ff5a1f', style: GLOW })
        }
        for (const d of [5, 23, 26.5, 43]) parasol(set, s * (W + 7.8), heightAt(8) - 0.4, z - d, 1, ['#f03a4a', '#b81c34', '#2a1420'])
        for (const d of [11.5, 27, 37]) crack(set, s, z - d, '#ff6a1f')
        shard(props, s, z - (s > 0 ? 9.5 : 35), 1, 1.1, '#ff3a5a')
      }
    },
  },

  abyss: {
    build(set, props, z, long, i) {
      checker(props, z, long, '#351c6a', '#281452')
      // Lines of light down the floor and across it.
      for (const x of [-5.6, 5.6]) set.add(x, 0.03, z - long / 2, 0.4, 0.06, long, '#ff4fe8', GLOW)
      for (let k = 0; k < 4; k += 1) set.add(0, 0.03, z - 5 - k * 11.5, 10.6, 0.06, 0.3, '#a04cff', GLOW)
      hills(set, z, long, { rise: '#221246', cap: '#6a2ad0', seed: i, stone: '#3a1f78' })
    },
    dress(set, props, z, i) {
      lamps(set, z, { post: '#120826', light: '#ff5ae8' })
      arch(set, z - 0.8, '#3a1f86', '#1c0f40', { tall: 11.6, thick: 2.2, cap: '#ff4fe8' })
      for (const s of [-1, 1]) {
        for (let k = 0; k < 5; k += 1) {
          // Blocks adrift over the hills.
          const size = 1.6 + ((k * 5 + i) % 4) * 0.7
          set.add(s * (W + 4 + (k % 3) * 3), 14 + ((k * 7 + i * 3) % 6), z - 4 - k * 9, size, size, size, k % 2 ? '#7a2ad8' : '#4a22a0', k % 2 ? GLOW : STUDS, k, k * 0.7)
        }
        for (const d of [15.5, 31]) {
          // Obelisks with a light in them.
          const x = s * (W + 1.3)
          set.addOn(x, 0, z - d, 3, 9.5, 3, '#2f1868')
          set.addOn(x, 9.5, z - d, 2.2, 2.6, 2.2, '#3f2288')
          set.addOn(x, 12.1, z - d, 1.2, 1.4, 1.2, '#ff5ae8', GLOW)
          set.addOn(x - s * 1.56, 2.6, z - d, 0.2, 5.4, 0.7, '#a04cff', GLOW)
        }
        for (const d of [11, 20, 36, 42]) crack(set, s, z - d, '#ff4fe8')
        crystals(props, s * (W + 0.9), UP, z - (s > 0 ? 25 : 12), 1.1, '#ff4fe8')
        crystals(props, s * (W + 3.8), heightAt(3.8), z - (s > 0 ? 40 : 24), 1.3, '#8a4cff')
      }
    },
  },

  /** White marble and gold over the clouds, and what fell from there: ours, after the video's end. */
  heaven: {
    build(set, props, z, long, i) {
      checker(props, z, long, '#ffffff', '#dfe6ff')
      hills(set, z, long, { rise: '#c9d2f8', cap: '#ffffff', seed: i, stone: '#ffe08a', lip: 0.8 })
      for (const s of [-1, 1]) set.addOn(s * (W - 0.4), 0, z - long / 2, 1, 0.8, long, '#ffc93a')
    },
    dress(set, props, z, i) {
      const late = i > 20
      lamps(set, z, { post: '#d9a02a', light: late ? '#ffb45c' : '#9fe8ff' })
      arch(set, z - 0.8, '#ffffff', '#e8edff', { tall: 11.6, thick: 2.2, cap: '#ffc93a' })
      // A golden way up the middle.
      set.addOn(0, 0, z - STAGE.length / 2, 5.4, 0.06, STAGE.length, late ? '#ff9a3a' : '#ffd84a', SMOOTH)
      for (const s of [-1, 1]) {
        set.addOn(s * 2.95, 0, z - STAGE.length / 2, 0.5, 0.1, STAGE.length, '#ffffff', SMOOTH)
        for (const d of [15.5, 31]) {
          // Columns with golden heads, a banner down each.
          const x = s * (W + 1.4)
          set.addOn(x, 0, z - d, 3.6, 1.4, 3.6, '#ffc93a')
          set.addOn(x, 1.4, z - d, 2.5, 10.6, 2.5, '#f4f6ff', BANDS)
          set.addOn(x, 12, z - d, 3.8, 1.2, 3.8, '#ffc93a')
          set.addOn(x, 13.2, z - d, 1.7, 1.7, 1.7, late ? '#ff8a3a' : '#7fe4ff', GLOW)
          set.addOn(x - s * 1.36, 3.6, z - d, 0.2, 6.6, 1.6, late ? '#b01f3c' : '#4a7cf0', SMOOTH)
          set.add(x - s * 1.5, 7.2, z - d, 0.16, 0.9, 0.9, '#fff0a0', GLOW, 0, Math.PI / 4)
        }
        for (let k = 0; k < 4; k += 1) {
          // Clouds the hills go up into.
          const x = s * (W + 6 + (k % 2) * 3.4)
          const d = 6 + k * 11.5
          const y = heightAt(6 + (k % 2) * 3.4) - 0.3
          set.addOn(x, y, z - d, 5.4, 2.2, 7.4, '#ffffff', SMOOTH)
          set.addOn(x + s * 0.6, y + 2.2, z - d - 0.8, 3.6, 1.6, 4.4, '#ffffff', SMOOTH)
          set.addOn(x - s * 1.8, y, z - d + 2.6, 3, 1.4, 3.4, '#eaf2ff', SMOOTH)
          // Halos adrift over them.
          const ring = [x, 14.5 + ((k * 5 + i) % 4) * 1.3, z - d + 3]
          for (let h = 0; h < 8; h += 1) set.add(ring[0] + Math.sin(h * 0.785) * 1.7, ring[1], ring[2] + Math.cos(h * 0.785) * 1.7, 1.45, 0.36, 0.36, '#ffe45c', GLOW, h * 0.785)
        }
        // What has got in even here.
        for (const d of late ? [10.5, 20, 27, 37, 42] : [20, 37]) crack(set, s, z - d, '#a03cff')
        crystals(props, s * (W + 0.9), UP, z - (s > 0 ? 24.5 : 11.5), 0.9, late ? '#ff8a3a' : '#8fe8ff')
        shard(props, s, z - (s > 0 ? 40 : 26), 1, 1, '#a03cff')
      }
    },
  },

  /** The hall behind the last wall. */
  crown: {
    build(set, props, z, long) {
      checker(props, z, long, '#fff4c4', '#ffd23a')
      hills(set, z, long, { rise: '#8a5ae0', cap: '#ffd23a', seed: 18 })
      set.addOn(0, 0, z - long - 1, W * 2 + 20, 16, 2, '#6a3ac8', STYLE.CHECKER)
    },
    dress(set, props, z) {
      const back = z - STAGE.hall + 7
      for (const [w, y] of [[14, 0], [10, 1.2], [6, 2.4]]) set.addOn(0, y, back, w, 1.2, w * 0.7, '#ffffff')
      // The cup of cups.
      set.addOn(0, 3.6, back, 3, 1, 3, '#7a4a18', SMOOTH)
      set.addOn(0, 4.6, back, 1.2, 1.6, 1.2, '#ff9f12', SMOOTH)
      set.addOn(0, 6.2, back, 4.6, 4, 4.6, '#ffc21f')
      set.addOn(0, 10.2, back, 5.4, 0.8, 5.4, '#fff0a0', GLOW)
      for (const s of [-1, 1]) {
        set.addOn(s * 3.3, 7, back, 1.6, 0.7, 0.9, '#ffb01f', SMOOTH)
        set.addOn(s * 3.8, 7.6, back, 0.7, 2, 0.9, '#ffb01f', SMOOTH)
        set.addOn(s * 3.3, 9.4, back, 1.6, 0.7, 0.9, '#ffb01f', SMOOTH)
        crystals(props, s * 11, 0, back, 1.5, '#ff6ae0')
      }
    },
  },
}

/** Which theme stage `i` (0-23, and 24 for the hall) has. */
export const themeOf = (i) => THEMES[i < 2 ? 'village' : i < 5 ? 'stone' : i < 8 ? 'bamboo' : i < 12 ? 'snow' : i < 15 ? 'crimson' : i < 18 ? 'abyss' : i < 24 ? 'heaven' : 'crown']
