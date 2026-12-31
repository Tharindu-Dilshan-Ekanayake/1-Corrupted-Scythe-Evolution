import { BATTLE_AT, RIFT_AT } from '@shared/world'

import { useGame } from '../../store/game'
import { STYLE } from '../materials'
import { Piece } from './Piece'
import { crystals, DISC, SHARD, WIDE_DISC } from './shapes'

/**
 * The two places for friends, each only while you're in it: the Rift, an island of dark stone adrift in the void with
 * light coming through its cracks, and the battle's arena of warm sandstone, half of it red and half blue.
 * Two draw calls each, as the stages.
 */

const { SMOOTH, GLOW, STUDS, CHECKER } = STYLE
const TURN = Math.PI * 2
/** What stands round them is this far behind where you can go: the camera fits in between. */
const EDGE = 1.8
const MINT = '#5dffc8'

const chance = (n) => {
  const v = Math.sin(n * 91.7 + 4.3) * 43758.5453
  return v - Math.floor(v)
}

function buildRift(set, round) {
  const { x, z } = RIFT_AT
  const r = RIFT_AT.r + EDGE
  const around = (a, out) => [x + Math.sin(a) * out, z + Math.cos(a) * out]
  // The island: a rim of light, the floor, and what hangs below.
  round.add(WIDE_DISC, { position: [x, -0.6, z], scale: [r + 1.6, 1, r + 1.6], color: '#7a3cff', style: GLOW })
  round.add(WIDE_DISC, { position: [x, -0.5, z], scale: [r + 1, 1, r + 1], color: '#4a3a92', style: STUDS })
  round.add(DISC, { position: [x, -5.6, z], scale: [r * 0.8, 9, r * 0.8], color: '#2c1f66', style: STUDS })
  // The signs in the middle: a ring in a ring, a star of cracks out of it.
  round.add(WIDE_DISC, { position: [x, -0.42, z], scale: [7.4, 0.94, 7.4], color: MINT, style: GLOW })
  round.add(WIDE_DISC, { position: [x, -0.38, z], scale: [7, 0.94, 7], color: '#33277a', style: STUDS })
  round.add(WIDE_DISC, { position: [x, -0.34, z], scale: [3.1, 0.94, 3.1], color: MINT, style: GLOW })
  round.add(WIDE_DISC, { position: [x, -0.3, z], scale: [2.7, 0.94, 2.7], color: '#1d1450', style: SMOOTH })
  for (let i = 0; i < 9; i += 1) {
    let a = (i / 9) * TURN + 0.2
    let out = 8.4
    for (let k = 0; k < 4; k += 1) {
      // Zigzag, thinner the further out.
      const lean = (k % 2 ? 1 : -1) * 0.5
      const [cx, cz] = around(a, out)
      set.add(cx, 0.03, cz, 0.62 - k * 0.12, 0.07, 4, i % 3 ? '#ff5ae8' : MINT, GLOW, a + lean)
      out += 3.7
      a += lean * 0.09
    }
  }
  // Standing stones round the edge, every one with its own light, and what's left of a wall between them.
  const n = 14
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TURN
    const [sx, sz] = around(a, r + 0.4)
    const tall = 5.5 + chance(i) * 4.5
    set.add(sx, tall / 2, sz, 3, tall, 2, '#5c4ab4', STUDS, a, 0, (chance(i + 20) - 0.5) * 0.16)
    set.add(sx, tall + 0.2, sz, 3.6, 0.9, 2.6, '#7a68dc', STUDS, a, 0, (chance(i + 20) - 0.5) * 0.16)
    const [lx, lz] = around(a, r - 0.72)
    set.add(lx, tall * 0.55, lz, 0.6, tall * 0.5, 0.2, i % 2 ? MINT : '#ff7af0', GLOW, a)
    const [wx, wz] = around(a + TURN / n / 2, r + 0.5)
    set.addOn(wx, 0, wz, 7.4, 1.5 + chance(i + 40) * 1.5, 1.6, '#41348c', STUDS, a + TURN / n / 2)
    if (i % 2) crystals(round, ...at3(around(a + TURN / n / 2, r - 1.3)), 0.62, i % 4 === 1 ? '#ff6af0' : MINT)
    // Pieces of the island that broke away.
    const [fx, fz] = around(a + 0.2, r + 7 + chance(i + 60) * 9)
    const size = 1.8 + chance(i + 80) * 3
    set.add(fx, chance(i + 90) * 15 - 2, fz, size, size * 0.8, size, i % 3 ? '#4a3a92' : '#6a50d0', STUDS, i, i * 0.4)
    round.add(SHARD, { position: [fx, chance(i + 90) * 15 + size, fz], scale: [0.5, 1.3, 0.5], color: i % 2 ? '#ff7af0' : MINT, style: GLOW })
  }
}
const at3 = ([x, z]) => [x, 0, z]

const RED = '#e8344a'
const BLUE = '#2f86f0'

function buildBattle(set, round, text) {
  const { x, z } = BATTLE_AT
  const r = BATTLE_AT.r + EDGE
  const around = (a, out) => [x + Math.sin(a) * out, z + Math.cos(a) * out]
  const ring = BATTLE_AT.r * 0.62
  // Sand, and what's painted on it.
  round.add(WIDE_DISC, { position: [x, -0.5, z], scale: [r + 2, 1, r + 2], color: '#f0cf8c', style: STUDS })
  round.add(WIDE_DISC, { position: [x, -0.44, z], scale: [ring + 0.9, 0.96, ring + 0.9], color: '#ffffff', style: SMOOTH })
  round.add(WIDE_DISC, { position: [x, -0.4, z], scale: [ring + 0.4, 0.96, ring + 0.4], color: '#e8bd74', style: STUDS })
  round.add(WIDE_DISC, { position: [x, -0.36, z], scale: [3.7, 0.96, 3.7], color: '#ffffff', style: SMOOTH })
  round.add(WIDE_DISC, { position: [x, -0.32, z], scale: [3.2, 0.96, 3.2], color: '#ffb02e', style: GLOW })
  // Two blades crossed in the middle.
  for (const s of [-1, 1]) {
    set.add(x, 0.2, z, 0.5, 0.06, 5, '#ffffff', SMOOTH, s * 0.785)
    set.add(x - s * 1.25, 0.24, z - 1.25, 1.3, 0.06, 0.4, '#8a4a1c', SMOOTH, s * 0.785)
  }
  // The wall, and three rows for those who look on: red to the east, blue to the west.
  const n = 24
  for (let i = 0; i < n; i += 1) {
    const a = ((i + 0.5) / n) * TURN
    const own = Math.sin(a) > 0 ? RED : BLUE
    const put = (out, y, h, d, color, style, extra = 0.3) => {
      const [px, pz] = around(a, out)
      set.addOn(px, y, pz, ((out + d / 2) * TURN) / n + extra, h, d, color, style, a)
    }
    put(r + 0.9, 0, 3, 1.6, '#d99a56', CHECKER)
    put(r + 0.9, 3, 0.6, 2, '#fff0c8', SMOOTH)
    put(r + 0.05, 1.1, 0.8, 0.2, own, GLOW)
    for (let k = 0; k < 3; k += 1) {
      put(r + 2.8 + k * 2.2, 0, 3.4 + k * 1.6, 2.2, k % 2 ? '#e2a866' : '#cc8c4a', STUDS)
      // Whoever has come to see it: blocks of all colours with a head on.
      for (const s of [-1, 1]) {
        const n0 = i * 6 + k * 2 + s
        if (chance(n0) < 0.14) continue
        const [cx, cz] = around(a + s * 0.066 + (chance(n0 + 9) - 0.5) * 0.04, r + 2.8 + k * 2.2)
        const y = 3.4 + k * 1.6
        const up = chance(n0 + 30) * 0.5
        set.addOn(cx, y, cz, 1.1, 1 + up, 0.8, chance(n0 + 50) < 0.6 ? own : ['#ffd23a', '#ffffff', '#5ad06a'][n0 % 3] ?? '#ffd23a', SMOOTH, a)
        set.addOn(cx, y + 1 + up, cz, 0.75, 0.75, 0.75, ['#ffd9a8', '#c98a5c', '#f4c49a'][Math.abs(n0) % 3], SMOOTH, a)
        // Some throw their arms up.
        if (up > 0.3) for (const h of [-1, 1]) set.addOn(cx + Math.cos(a) * h * 0.7, y + 0.9 + up, cz - Math.sin(a) * h * 0.7, 0.3, 1.1, 0.3, '#f4c49a', SMOOTH, a)
      }
    }
    if (i % 4) continue
    // Towers with a flag and a fire on them.
    const [tx, tz] = around(a - TURN / n / 2, r + 1.2)
    set.addOn(tx, 0, tz, 2.6, 7.4, 2.6, '#c07c3c', STUDS, a)
    set.addOn(tx, 7.4, tz, 3.4, 0.9, 3.4, '#fff0c8', SMOOTH, a)
    set.addOn(tx, 8.3, tz, 1.5, 1.5, 1.5, '#ff9a1f', GLOW, a)
    const [bx, bz] = around(a - TURN / n / 2, r - 0.2)
    set.addOn(bx, 2.6, bz, 1.7, 4.2, 0.2, own, SMOOTH, a)
    set.add(bx, 5, bz, 0.9, 0.9, 0.34, '#ffffff', GLOW, a, 0, Math.PI / 4)
  }
  text.billboard({ at: [x, 13, z - r - 4], fade: 0, lines: [{ text: 'BATTLE', size: 3.6, fill: '#ffe14a' }] })
}

export function Friends() {
  const away = useGame((s) => s.zone.away)
  if (away === 'rift') return <Piece build={buildRift} />
  return away === 'battle' ? <Piece build={buildBattle} /> : null
}

export default Friends
