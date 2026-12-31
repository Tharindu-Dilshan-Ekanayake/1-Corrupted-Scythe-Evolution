import { CircleGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three'

import { EGGS, PETS, SCYTHES, ZONES } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { ARCH, beforeZone, BOARD, EGG_STANDS, GATE, LEADERBOARDS, LOBBY, PEN, PORTALS, ROAD, SCYTHE_STANDS, SHELF, SHOW, SHOWS, SPAWN, STAGE, STREET, ZONE_SPOTS } from '@shared/world'

import { getQuality } from '../../store/quality'
import { eggGeometry } from '../eggs'
import { STYLE, SWIRL_AT } from '../materials'
import { petGeometry } from '../pets/models'
import { PALETTE } from '../sceneStyle'
import { FOR_SALE, scytheGeometry } from '../scythes/models'
import { ICONS } from '../text/glyphs'
import { pave } from './paving'
import { pens } from './pens'
import { crystals, GREEN, house, parasol, PLATE, tree, WIDE_DISC } from './shapes'

const { SMOOTH, GLOW, TILES, LAWN } = STYLE

/** Off what it lies on (m): anything flat. */
export const PROUD = 0.05
/** Width of the dark kerbs. */
const KERB = 0.6

export const BOARD_LOOKS = {
  wins: { title: 'Most Wins', frame: '#4a2fc0', face: '#241a5c', trim: '#ffd21f' },
  rebirths: { title: 'Most Rebirths', frame: '#8a28d8', face: '#3a1460', trim: '#ff6ae0' },
  playtime: { title: 'Most Playtime', frame: '#2a4aa0', face: '#16264e', trim: '#3fd8ff' },
}

const ROW = SHELF.flat + SHELF.stairs

/** The road out to the training zones goes here (z). */
const WAY = 0
/** The low wall round the lobby, the hill behind it, and the high wall behind that (m). */
const EDGE = { h: 2.2, thick: 1.1, deep: 9.5, high: 7.6 }
/** The lobby is two halves, cut here (z), so that the one behind you isn't drawn. */
export const HALVES = 22
/** The portal furthest west. */
const LAST = PORTALS[PORTALS.length - 1]

/** The floor: purple paving with dark kerbs over a lime lawn, wider in steps where you arrive. */
function ground() {
  const { minX, maxX, minZ, maxZ } = LOBBY
  const kerb = ([x0, x1, z0, z1]) => [x0 - KERB, x1 + KERB, z0 - KERB, z1 + KERB]
  const half = PEN.size / 2
  const [first, last] = [ZONE_SPOTS[0], ZONE_SPOTS[ZONE_SPOTS.length - 1]]
  const paths = [
    [-ROAD, ROAD, minZ, LAST.z + 4.4],
    // Before the scythes, and out in steps from there.
    [SHELF.x - ROW, -ROAD, SHELF.minZ, SHELF.maxZ],
    [ROAD, 10, 2.8, 11.5],
    // Out to the training zones and along them, straight to the free one.
    [ROAD, STREET.from, WAY - 2.8, WAY + 2.8],
    [STREET.from, STREET.to, minZ, first.z + half + 1.4],
    [ROAD, STREET.from, first.z - 2.4, first.z + 2.4],
    // One wide square before the portals, nothing on it but the eggs along its far edge.
    [minX, -ROAD, SHELF.maxZ, LAST.z + 4.4],
  ]
  return pave(
    [minX, maxX, minZ, maxZ],
    [
      { at: [minX, maxX, minZ, maxZ], color: PALETTE.lawn, style: LAWN },
      ...paths.map((at) => ({ at: kerb(at), color: PALETTE.kerb })),
      ...paths.map((at) => ({ at, color: PALETTE.plaza, style: TILES })),
      // Under the pens, one strip. (Every edge here is cut right across the lobby: small squares are thin boxes on top instead.)
      { at: [STREET.to, maxX, last.z - half - 0.5, first.z + half + 0.5], color: PALETTE.kerbDark },
      // Under the platform with the scythes nobody sees it.
      { at: [minX, SHELF.x - ROW, SHELF.minZ, SHELF.maxZ], hole: true },
    ],
  )
}

/** Three rows of scythes, each up a few steps from the last. Their pads are in buildSigns. */
function shelf(set, props) {
  const deep = SHELF.maxZ - SHELF.minZ
  const middle = (SHELF.maxZ + SHELF.minZ) / 2
  for (let row = 1; row < 3; row += 1) {
    const from = SHELF.x - row * ROW
    set.addOn((LOBBY.minX + from) / 2, (row - 1) * SHELF.rise, middle, from - LOBBY.minX, SHELF.rise, deep, PALETTE.plaza, TILES)
    for (let k = 0; k < 2; k += 1) {
      const w = SHELF.stairs / 3
      set.addOn(from + SHELF.stairs - (k + 1.5) * w, (row - 1) * SHELF.rise, middle, w, (SHELF.rise / 3) * (k + 1), deep, k ? '#4c3fb8' : PALETTE.kerb)
    }
    set.addOn(from - 0.3, row * SHELF.rise, middle, 0.6, 0.06, deep, PALETTE.kerb, SMOOTH)
  }
  // Dark steps at both ends, as high as the row beside them.
  for (const z of [SHELF.minZ, SHELF.maxZ]) {
    for (let row = 0; row < 3; row += 1) {
      const from = SHELF.x - row * ROW + (row ? SHELF.stairs : 0)
      const to = row < 2 ? from - ROW - (row ? 0 : -SHELF.stairs) : LOBBY.minX
      set.addOn((from + to) / 2, 0, z, from - to, row * SHELF.rise + 0.7, 0.9, PALETTE.kerbDark)
      set.addOn(from - 0.5, row * SHELF.rise + 0.7, z, 1, 0.7, 1, PALETTE.lamp, GLOW)
    }
  }
  for (const { index, place } of FOR_SALE) {
    props.transform = place
    // (Small, and fifteen of them: the simpler ones will do on every level.)
    props.addPainted(scytheGeometry(index, true))
  }
  props.transform = null
}

/** The white castle gate: beyond it, the stages. */
function castle(set) {
  const z = (STAGE.z0 + LOBBY.minZ) / 2
  const deep = LOBBY.minZ - STAGE.z0
  const front = LOBBY.minZ + 1
  const { castle: white, castleDark: grey } = PALETTE
  const TALL = 17
  const lean = 0.05
  for (const s of [-1, 1]) {
    const x = s * (GATE.half + 4.4)
    // Two high towers, leaning out a little, wider at the foot.
    set.add(x + s * 0.5, TALL / 2 - 0.3, z, 7.4, TALL + 0.6, deep + 1.4, white, STYLE.STUDS, 0, 0, -s * lean)
    set.addOn(x, 0, z, 8.8, 2.4, deep + 3, grey)
    set.addOn(x + s * 0.1, 2.4, z, 8.2, 1.2, deep + 2.2, white)
    const at = (y) => x + s * 0.5 + s * (y - TALL / 2) * lean
    set.addOn(at(TALL), TALL - 0.6, z, 9, 1.6, deep + 3, grey)
    for (const a of [-3.5, 0, 3.5]) for (const b of [-1, 1]) set.addOn(at(TALL) + a, TALL + 1, z + b * (deep / 2 + 0.6), 2, 1.8, 1.8, white)
    // Slits for windows, one over the other.
    for (const [a, y] of [[-1.6, 5.6], [1.5, 8.6], [-1.4, 13]]) set.add(at(y) + a, y, front - 0.2, 0.7, 1.9, 0.3, '#3a4270', SMOOTH, 0, 0, -s * lean)
    set.add(at(11), 11, front - 0.26, 7.5, 0.5, 0.2, grey, SMOOTH, 0, 0, -s * lean)
    for (const y of [4.4, 7.2, 14.4]) set.add(at(y) + (y > 10 ? -2 : 2), y, front - 0.24, 1.9, 0.9, 0.16, grey, SMOOTH, 0, 0, -s * lean)
  }
  set.addOn(0, 12.6, z, GATE.half * 2 + 2, 3.4, deep - 1, white)
  set.addOn(0, 12, z, GATE.half * 2 + 2, 0.8, deep, grey)
  set.addOn(0, 16, z, GATE.half * 2 + 2, 0.7, deep, grey)
  for (const a of [-6.6, -3.3, 0, 3.3, 6.6]) for (const b of [-1, 1]) set.addOn(a, 16.7, z + b * (deep / 2 - 0.8), 1.8, 1.5, 1.5, white)
  // Two brackets under the beam.
  for (const s of [-1, 1]) set.add(s * (GATE.half - 1.3), 10.7, z + 1, 1.1, 4.4, 1.6, grey, SMOOTH, 0, 0, s * -0.7)
  set.addOn(0, -0.3, z, GATE.half * 2, 0.3, deep, PALETTE.plaza, TILES)
}

/** Painted on the ground where you arrive: what's which way. */
function paint(text, x, z, word, way) {
  const fill = '#ffe45c'
  text.flat({ at: [x, PROUD, z], up: [0, 0, -1], lines: [{ text: word, size: 0.9, fill }] })
  text.arrow({ at: [x + way * 1.1, PROUD, z - 2], right: [0, 0, way], up: [way, 0, 0], size: 2, fill })
}

/** Two stands by the gate: a giant of the best scythe on red, one of the best pet on ice. */
function shows(set, props) {
  const [a, b] = SHOWS
  const s = SHOW.size
  for (const [{ x, z }, foot, top] of [[a, '#8e1022', '#ff2438'], [b, '#5ab4e8', '#eafaff']]) {
    set.addOn(x, 0, z, s, SHOW.h * 0.6, s, foot)
    set.addOn(x, SHOW.h * 0.6, z, s - 0.9, SHOW.h * 0.4, s - 0.9, top, GLOW)
  }
  crystals(props, b.x - 1.8, SHOW.h, b.z - 1.7, 0.8, '#8fe8ff')
  crystals(props, b.x + 2.1, SHOW.h, b.z - 2.1, 0.45, '#8fe8ff')
  crystals(props, a.x - 2.1, SHOW.h, a.z - 2, 0.5, '#ff5a6a')
  const turned = (yaw) => new Quaternion().setFromEuler(new Euler(0, yaw, 0))
  props.transform = new Matrix4().compose(new Vector3(a.x - 0.4, SHOW.h + 2.3, a.z), new Quaternion().setFromEuler(new Euler(0, 1.2, 0.16)), new Vector3(1.85, 1.85, 1.85))
  props.addPainted(scytheGeometry(SCYTHES.length - 1, getQuality().roughScythes))
  const pet = petGeometry(PETS[PETS.length - 1].id, getQuality().roughPets).clone()
  // (What its legs and wings turn about: this one stands still.)
  pet.deleteAttribute('aJoint')
  props.transform = new Matrix4().compose(new Vector3(b.x, SHOW.h, b.z), turned(0.5), new Vector3(2.5, 2.5, 2.5))
  props.addPainted(pet)
  props.transform = null
  pet.dispose()
}

function eggs(set, props, text) {
  EGG_STANDS.forEach(({ x, z }, i) => {
    const egg = EGGS[i]
    // A round plate, dark on top, with light all round its edge.
    props.add(PLATE, { position: [x, 0.2, z], scale: [1.8, 0.4, 1.8], color: egg.color, style: GLOW })
    props.add(PLATE, { position: [x, 0.3, z], scale: [1.55, 0.28, 1.55], color: '#231c58' })
    props.transform = new Matrix4().makeScale(1.02, 1.02, 1.02).setPosition(x, 1.72, z)
    props.addPainted(eggGeometry(egg.id))
    props.transform = null
    text.billboard({
      at: [x, 4.5, z],
      fade: 46,
      lines: [
        { text: egg.name, size: 0.75, fill: egg.color },
        { text: `${ICONS.trophy}${formatNumber(egg.price)}`, size: 0.8, fill: '#ffe04a' },
      ],
    })
  })
}

/** What each portal says, its light, its two colours of stone and the crystals at its feet. */
const PORTAL_LOOKS = {
  stages: { name: 'STAGES', light: '#2f8cff', stone: ['#1f5ae0', '#ffd21f'], glow: '#3fd8ff' },
  training: { name: 'TRAINING', light: '#b030ff', stone: ['#6a1fd0', '#3a1480'], glow: '#ff6ae0' },
  friends: { name: 'FRIENDS', light: '#1fd06a', stone: ['#1fa050', '#ffd21f'], glow: '#8dff5c' },
  boss: { name: 'BOSS', light: '#ff1c2c', stone: ['#c4182e', '#2a1420'], glow: '#ff5a6a' },
}

/** The way to a portal: a strip of its colour with a bright edge, and arrows on it. */
function lane(set, text, x, from, to, color, edge) {
  // (In two where the lobby is.)
  const strip = (w, h, a, b, ...look) => {
    for (const [p, q] of a < HALVES ? [[a, HALVES], [HALVES, b]] : [[a, b]]) set.addOn(x, 0, (p + q) / 2, w, h, q - p, ...look)
  }
  strip(4.1, PROUD, from, to, edge, GLOW)
  strip(3.4, PROUD * 2, from + 0.35, to - 0.35, color)
  for (let at = to - 2.4; at > from + 1.4; at -= 4.4) text.arrow({ at: [x, PROUD * 3, at], right: [-1, 0, 0], up: [0, 0, 1], size: 2.2, fill: '#ffffff' })
}

/** All of them in a row, each light of its own colour going round and round in a ring of big stones. */
function portals(set, props, swirl, text) {
  const { y, r } = SWIRL_AT
  const disc = new CircleGeometry(r, 32)
  for (const { id, x, z: middle } of PORTALS) {
    const z = middle + ARCH
    const { name, light, stone, glow } = PORTAL_LOOKS[id]
    swirl.add(disc, { position: [x, y, z - 0.2], rotation: [0, Math.PI, 0], color: light, style: STYLE.SWIRL })
    const n = 12
    for (let i = 0; i < n; i += 1) {
      const a = ((i + 0.5) / n) * Math.PI * 2
      const big = i % 2 === 0
      set.add(x + Math.cos(a) * (r + 0.7), y + Math.sin(a) * (r + 0.7), z, big ? 1.95 : 1.6, 2.25, big ? 1.7 : 1.3, stone[i % 2], STYLE.STUDS, 0, 0, a)
      if (!big) set.add(x + Math.cos(a) * (r + 0.65), y + Math.sin(a) * (r + 0.65), z - 0.71, 0.45, 1.1, 0.14, glow, GLOW, 0, 0, a)
    }
    // A cube of light on top, and what it stands on.
    set.addOn(x, y + r + 1.6, z, 1.1, 1.1, 1.1, id === 'stages' ? PALETTE.gold : glow, GLOW)
    set.addOn(x, 0, z, 9.4, 0.6, 2.5, PALETTE.kerbDark)
    for (const s of [-1, 1]) {
      set.addOn(x + s * 3.6, 0.6, z, 1.8, 1.4, 2, '#4a5c94')
      crystals(props, x + s * 4.7, 0, z - 1.4, 0.42, glow)
    }
    lane(set, text, x, id === 'stages' ? 13.4 : 23, middle - 3, stone[0], glow)
    text.billboard({ at: [x, 11.7, z], fade: 60, lines: [{ text: name, size: 1.2, fill: glow }] })
  }
  disc.dispose()
}

/** Where you arrive: a white square with a dark burst in it and a pink light in the middle. */
function arrival(set, props) {
  const { x, z } = SPAWN
  set.add(x, PROUD / 2, z, 6.8, PROUD, 6.8, '#ffffff', SMOOTH)
  const n = 18
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2
    const long = [1.9, 1.4, 1.7][i % 3]
    set.add(x + Math.sin(a) * (0.95 + long / 2), PROUD + 0.03, z + Math.cos(a) * (0.95 + long / 2), 0.32, 0.06, long, '#1c1040', SMOOTH, a)
  }
  props.add(WIDE_DISC, { position: [x, PROUD + 0.05, z], scale: [1.35, 0.08, 1.35], color: '#8a28e8', style: GLOW })
  props.add(WIDE_DISC, { position: [x, PROUD + 0.09, z], scale: [1, 0.08, 1], color: '#ff7af0', style: GLOW })
}

function boards(set, props) {
  for (const { id, x, z, face } of LEADERBOARDS) {
    const look = BOARD_LOOKS[id]
    const top = BOARD.y + BOARD.h
    set.addOn(x, 0, z, BOARD.w + 1.4, 0.7, 2.4, look.frame)
    set.addOn(x, 0.7, z, BOARD.w + 0.9, 0.5, 1.8, PALETTE.dark)
    set.addOn(x, 1.2, z, BOARD.w + 0.6, BOARD.h + 0.5, 0.9, look.frame)
    set.add(x, BOARD.y + BOARD.h / 2, z + face * 0.46, BOARD.w, BOARD.h, 0.06, look.face, SMOOTH)
    set.addOn(x, top + 0.3, z, BOARD.w + 1.2, 0.5, 1.3, PALETTE.dark)
    set.addOn(x, top + 0.8, z, BOARD.w + 0.8, 0.3, 1, look.trim, GLOW)
    crystals(props, x, top + 1, z, 0.42, look.trim)
  }
}

/** A stretch of the edge along x: a low wall with a dark coping, the hill behind it, and a high wall. `out` is 1 for south. */
function stretch(set, x0, x1, z, out, { deep = EDGE.deep, high = EDGE.high } = {}) {
  const x = (x0 + x1) / 2
  const w = x1 - x0
  set.addOn(x, -0.5, z + out * EDGE.thick * 0.5, w, EDGE.h + 0.5, EDGE.thick, PALETTE.brick, STYLE.CHECKER)
  set.addOn(x, EDGE.h, z + out * EDGE.thick * 0.5, w, 0.6, EDGE.thick + 0.7, PALETTE.kerb)
  set.addOn(x, 0, z + out * (EDGE.thick + deep / 2), w, EDGE.h, deep, PALETTE.lip, LAWN)
  set.addOn(x, 0, z + out * (EDGE.thick + deep + 0.8), w, high, 1.6, PALETTE.brickDark, STYLE.STUDS)
  set.addOn(x, high, z + out * (EDGE.thick + deep + 0.8), w, 0.7, 2.3, PALETTE.lip)
}

/** The same along z. */
function stretchZ(set, z0, z1, x, out) {
  const z = (z0 + z1) / 2
  const d = z1 - z0
  const { h, thick, deep, high } = EDGE
  set.addOn(x + out * thick * 0.5, -0.5, z, thick, h + 0.5, d, PALETTE.brick, STYLE.CHECKER)
  set.addOn(x + out * thick * 0.5, h, z, thick + 0.7, 0.6, d, PALETTE.kerb)
  set.addOn(x + out * (thick + deep / 2), 0, z, deep, h, d, PALETTE.lip, LAWN)
  set.addOn(x + out * (thick + deep + 0.8), 0, z, 1.6, high, d, PALETTE.brickDark, STYLE.STUDS)
  set.addOn(x + out * (thick + deep + 0.8), high, z, 2.3, 0.7, d, PALETTE.lip)
}

/** Round the lobby: low walls you see over, and behind them a green hill with houses, trees and crystals. */
function surroundings(set, props) {
  const { minX, maxX, minZ, maxZ } = LOBBY
  const all = EDGE.thick + EDGE.deep + 1.6
  for (const [z0, z1] of [[minZ - 7, HALVES], [HALVES, maxZ + all]]) {
    stretchZ(set, z0, z1, minX, -1)
    stretchZ(set, z0, z1, maxX, 1)
  }
  stretch(set, minX, maxX, maxZ, 1)
  // Either side of the gate the rock goes up in steps, as in the stages behind it.
  for (const s of [-1, 1]) {
    const from = GATE.half + 7.8
    const to = s < 0 ? -minX : maxX
    stretch(set, ...(s < 0 ? [minX, -from] : [from, maxX]), minZ, -1, { deep: 3.6, high: 7 })
    for (const [a, b, y, d] of [[from, from + 9, 10.4, 5], [from + 9, from + 17, 8.6, 4], [from + 17, to + 13, 9.6, 6]]) {
      set.addOn((s * (a + b)) / 2, 0, minZ - 5 - d / 2, b - a, y, d, PALETTE.brickDark, STYLE.STUDS)
      set.addOn((s * (a + b)) / 2, y, minZ - 5 - d / 2, b - a + 0.4, 0.8, d + 0.6, PALETTE.lip)
    }
    parasol(set, s * (from + 4), 11.1, minZ - 7.6, 0.95)
    tree(set, s * (from + 13), 9.3, minZ - 7.2, 0.8, GREEN)
    parasol(set, s * (to + 3), 10.3, minZ - 8, 0.9)
  }

  const { roofRed: red, roofBlue: blue } = PALETTE
  const h = EDGE.h
  const west = minX - 6.2
  const east = maxX + 6.2
  const south = maxZ + 6.2
  const small = { w: 8, h: 5.4, d: 6 }
  // The forge, right behind the scythes: the biggest of the houses, its fire showing.
  const middle = (SHELF.minZ + SHELF.maxZ) / 2
  house(set, west, h, middle, { roof: red, w: 12.5, h: 5.8, d: 6.4, side: true, face: 1, open: true })
  set.addOn(west - 1, h + 7, middle - 3.8, 1.6, 4.4, 1.6, '#8a8fa8')
  for (const [z, roof] of [[-17, blue], [29, blue]]) house(set, west, h, z, { roof, ...small, side: true, face: 1 })
  for (const [z, roof] of [[-14, red], [8, blue], [31, red]]) house(set, east, h, z, { roof, ...small, side: true, face: -1 })
  for (const [x, roof] of [[-26, red], [5.2, blue], [28, red]]) house(set, x, h, south, { roof, ...small, face: -1 })
  // Trees by turns green and violet, blue crystals between them.
  ;[
    ...[[-26, 1], [-9, 0], [17, 1], [40, 0]].map(([z, k]) => [west - 0.6, z, k]),
    ...[[-25, 0], [-3, 1], [19.5, 0], [42, 1]].map(([z, k]) => [east + 0.6, z, k]),
    ...[[-42, 1], [-15.6, 0], [-5.4, 1], [16, 1], [40, 0]].map(([x, k]) => [x, south + 0.6, k]),
  ].forEach(([x, z, violet]) => (violet ? parasol(set, x, h, z, 1) : tree(set, x, h, z, 0.95, GREEN)))
  for (const [x, z] of [[minX - 3.4, -10.5], [minX - 3.4, 22], [maxX + 3.4, -8], [maxX + 3.4, 14.5], [-35, maxZ + 4], [21.5, maxZ + 4]]) crystals(props, x, h, z, 1)
}

/**
 * The lobby: boxes into `set`, round things into `props`, the portals' light into `swirl`,
 * words that never change into `text`. Returns the ground, a geometry of its own.
 */
export function buildLobby(set, props, swirl, text) {
  const [first] = ZONE_SPOTS
  surroundings(set, props)
  castle(set)
  shelf(set, props)
  pens(set, props, text)
  shows(set, props)
  paint(text, 4.4, WAY + 2.4, 'TRAINING', 1)
  paint(text, -4.4, WAY + 2.4, 'SCYTHES', -1)
  paint(text, 11, first.z + 1, 'FREE PAD', 1)
  // Along the street of the zones, to the free one at its end.
  const street = (STREET.from + STREET.to) / 2
  for (const z of [14, 26]) {
    text.flat({ at: [street - 0.8, PROUD, z], right: [0, 0, 1], up: [1, 0, 0], lines: [{ text: 'FREE PAD', size: 1, fill: '#ffe45c' }] })
    text.arrow({ at: [street + 1.2, PROUD, z], right: [-1, 0, 0], up: [0, 0, 1], size: 2, fill: '#ffe45c' })
  }
  // To the eggs, for whoever comes down the road.
  text.flat({ at: [-10.4, PROUD, 20.9], right: [-1, 0, 0], up: [0, 0, 1], lines: [{ text: 'PET EGGS', size: 1, fill: '#ffe45c' }] })
  text.arrow({ at: [-15.2, PROUD, 20.9], right: [0, 0, -1], up: [-1, 0, 0], size: 2, fill: '#ffe45c' })
  eggs(set, props, text)
  portals(set, props, swirl, text)
  arrival(set, props)
  boards(set, props)
  return ground()
}

/** How a pad looks: what's yours, what you hold, what you could buy, and the rest. */
const PADS = {
  held: ['#ffffff', GLOW],
  owned: ['#2fd84a', GLOW],
  open: ['#ffe81f', GLOW],
  locked: ['#e81f30', STYLE.STUDS],
}

/** Which pad each scythe for sale has, as one string: it only changes when a pad does. */
export const padKey = ({ scythes, scythe, wins }) =>
  SCYTHES.slice(1).map(({ id, price }) => (id === scythe ? 'held' : scythes.includes(id) ? 'owned' : price <= wins ? 'open' : 'locked')).join()

/** The pads under the scythes, and what's written over them. */
export function buildPads(set, text, key) {
  key.split(',').forEach((state, i) => {
    const { x, z, h } = SCYTHE_STANDS[i]
    const s = SHELF.pad
    const [color, style] = PADS[state]
    const { price, add } = SCYTHES[i + 1]
    set.addOn(x, h, z, s, 0.1, s, PALETTE.kerbDark, SMOOTH)
    set.addOn(x, h + 0.1, z, s - 0.55, 0.1, s - 0.55, color, style)
    for (const a of [-1, 1]) for (const b of [-1, 1]) set.addOn(x + (a * (s - 0.55)) / 2, h + 0.1, z + (b * (s - 0.55)) / 2, 0.55, 0.36, 0.55, PALETTE.gold, GLOW)
    const top = state === 'held' ? { text: 'EQUIPPED', fill: '#ffffff' } : state === 'owned' ? { text: 'OWNED', fill: '#7dff6a' } : { text: `${state === 'locked' ? ICONS.lock : ''}${ICONS.trophy}${formatNumber(price)}`, fill: '#ffe45c' }
    text.billboard({
      at: [x + 1.8, h + 1, z],
      fade: 26,
      lines: [
        { ...top, size: 0.8 },
        { text: `+${formatNumber(add)}`, size: 0.62, fill: '#e4e0ff' },
      ],
    })
  })
}

/** What stands over the training zones: open to you or not. */
export function buildZoneSigns(text, { zones, rebirths }) {
  ZONES.forEach((zone, i) => {
    const { x, z } = beforeZone(i, 1.5)
    const open = zone.price ? zones.includes(zone.id) : rebirths >= zone.rebirths
    text.billboard({
      // (Low enough to stay under the hint at the top of the screen.)
      at: [x, 4.6, z],
      // (The free one shows from where you arrive.)
      fade: i ? 30 : 60,
      lines: [
        { text: `${i + 1}. ${i || rebirths ? zone.name : 'START HERE!'}`, size: 0.72 },
        { text: `x${zone.mult} Corruption`, size: 0.88, fill: zone.color },
        ...(open ? (i ? [] : [{ text: 'Trains by itself!', size: 0.62 }]) : [{ text: zone.price ? `${ICONS.lock}${ICONS.trophy}${formatNumber(zone.price)}` : `${ICONS.lock}${ICONS.rebirth}${zone.rebirths}`, size: 0.7, fill: '#ffffff' }]),
      ],
    })
  })
}
