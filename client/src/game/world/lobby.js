import { CircleGeometry, Euler, Matrix4, Quaternion, Vector3 } from 'three'

import { EGGS, PETS, SCYTHES, ZONES } from '@shared/balance'
import { formatNumber } from '@shared/format'
import { ARCH, beforeZone, BOARD, EGG_STANDS, GATE, LEADERBOARDS, LOBBY, PEN, PILLARS, PORTAL, PORTALS, RING, ROAD, SCYTHE_STANDS, SHELF, SHOW, SHOWS, SPAWN, STAGE, STREET, ZONE_SPOTS } from '@shared/world'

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
const KERB = 0.8

export const BOARD_LOOKS = {
  wins: { title: 'Most Wins', frame: '#4a2fc0', face: '#241a5c', trim: '#ffd21f' },
  rebirths: { title: 'Most Rebirths', frame: '#8a28d8', face: '#3a1460', trim: '#ff6ae0' },
  playtime: { title: 'Most Playtime', frame: '#2a4aa0', face: '#16264e', trim: '#3fd8ff' },
}

const ROW = SHELF.flat + SHELF.stairs

/** The road out to the training zones goes here (z). */
const WAY = 13
/** The low wall round the lobby, the hill behind it, and the high wall behind that (m). */
const EDGE = { h: 2.8, thick: 1.4, deep: 15, high: 11.5 }
/** The lobby is two halves, cut here (z), so that the one behind you isn't drawn. */
export const HALVES = 34

/** The floor: purple paving with dark kerbs over a lime lawn, wider in steps where you arrive. */
function ground() {
  const { minX, maxX, minZ, maxZ } = LOBBY
  const kerb = ([x0, x1, z0, z1]) => [x0 - KERB, x1 + KERB, z0 - KERB, z1 + KERB]
  const half = PEN.size / 2
  const [first, last] = [ZONE_SPOTS[0], ZONE_SPOTS[ZONE_SPOTS.length - 1]]
  const end = PORTALS[0].z - 4.4
  const paths = [
    [-ROAD, ROAD, minZ, PORTAL.z + 6],
    // Before the scythes, and out in steps from there.
    [SHELF.x - ROW, -ROAD, SHELF.minZ, SHELF.maxZ],
    [-14, -ROAD, SHELF.minZ - 5, SHELF.minZ],
    [ROAD, 19, 17, 25],
    [ROAD, 14, 25, 31],
    // Out to the training zones and along them, straight to the free one, to the ring, and along the portals.
    [ROAD, STREET.from, WAY - 4, WAY + 4],
    [STREET.from, STREET.to, minZ, first.z + half + 2],
    [ROAD, STREET.from, first.z - 3.4, first.z + 3.4],
    [ROAD, RING.x, RING.z - 3.4, RING.z + 3.4],
    [PORTAL.x - 7.4, -ROAD, end, PORTAL.z + 6],
  ]
  return pave(
    [minX, maxX, minZ, maxZ],
    [
      { at: [minX, maxX, minZ, maxZ], color: PALETTE.lawn, style: LAWN },
      ...paths.map((at) => ({ at: kerb(at), color: PALETTE.kerb })),
      ...paths.map((at) => ({ at, color: PALETTE.plaza, style: TILES })),
      // Under the pens, one strip. (Every edge here is cut right across the lobby: small squares are thin boxes on top instead.)
      { at: [STREET.to, maxX, last.z - half - 0.6, first.z + half + 0.6], color: PALETTE.kerbDark },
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
      set.addOn((from + to) / 2, 0, z, from - to, row * SHELF.rise + 0.9, 1, PALETTE.kerbDark)
      set.addOn(from - 0.5, row * SHELF.rise + 0.9, z, 1.2, 0.8, 1.2, PALETTE.lamp, GLOW)
    }
  }
  for (const { index, place } of FOR_SALE) {
    props.transform = place
    props.addPainted(scytheGeometry(index, getQuality().roughScythes))
  }
  props.transform = null
}

/** The white castle gate: beyond it, the stages. */
function castle(set) {
  const z = (STAGE.z0 + LOBBY.minZ) / 2
  const deep = LOBBY.minZ - STAGE.z0
  const front = LOBBY.minZ + 1
  const { castle: white, castleDark: grey } = PALETTE
  const TALL = 21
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
    for (const [a, y] of [[-1.6, 6.4], [1.5, 9.4], [-1.4, 12.6], [1.7, 15.8]]) set.add(at(y) + a, y, front - 0.2, 0.7, 1.9, 0.3, '#3a4270', SMOOTH, 0, 0, -s * lean)
    set.add(at(11), 11, front - 0.26, 7.5, 0.5, 0.2, grey, SMOOTH, 0, 0, -s * lean)
    for (const y of [4.6, 7.8, 14.2, 17.4]) set.add(at(y) + (y > 10 ? -2 : 2), y, front - 0.24, 1.9, 0.9, 0.16, grey, SMOOTH, 0, 0, -s * lean)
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
  text.flat({ at: [x, PROUD, z], up: [0, 0, -1], lines: [{ text: word, size: 1.15, fill }] })
  text.arrow({ at: [x + way * 1.4, PROUD, z - 2.6], right: [0, 0, way], up: [way, 0, 0], size: 2.6, fill })
}

/** Two stands by the gate: a giant of the best scythe on red, one of the best pet on ice. */
function shows(set, props) {
  const [a, b] = SHOWS
  const s = SHOW.size
  for (const [{ x, z }, foot, top] of [[a, '#8e1022', '#ff2438'], [b, '#5ab4e8', '#eafaff']]) {
    set.addOn(x, 0, z, s, SHOW.h * 0.6, s, foot)
    set.addOn(x, SHOW.h * 0.6, z, s - 0.9, SHOW.h * 0.4, s - 0.9, top, GLOW)
  }
  crystals(props, b.x - 2.6, SHOW.h, b.z - 2.4, 1.1, '#8fe8ff')
  crystals(props, b.x + 3, SHOW.h, b.z - 3, 0.6, '#8fe8ff')
  crystals(props, a.x - 3, SHOW.h, a.z - 2.8, 0.7, '#ff5a6a')
  const turned = (yaw) => new Quaternion().setFromEuler(new Euler(0, yaw, 0))
  props.transform = new Matrix4().compose(new Vector3(a.x - 0.6, SHOW.h + 3.1, a.z), new Quaternion().setFromEuler(new Euler(0, 1.2, 0.16)), new Vector3(2.5, 2.5, 2.5))
  props.addPainted(scytheGeometry(SCYTHES.length - 1, getQuality().roughScythes))
  const pet = petGeometry(PETS[PETS.length - 1].id, getQuality().roughPets).clone()
  // (What its legs and wings turn about: this one stands still.)
  pet.deleteAttribute('aJoint')
  props.transform = new Matrix4().compose(new Vector3(b.x, SHOW.h, b.z), turned(0.5), new Vector3(3.4, 3.4, 3.4))
  props.addPainted(pet)
  props.transform = null
  pet.dispose()
}

function eggs(set, props, text) {
  EGG_STANDS.forEach(({ x, z }, i) => {
    const egg = EGGS[i]
    // A round plate, dark on top, with light all round its edge.
    props.add(PLATE, { position: [x, 0.24, z], scale: [2.75, 0.48, 2.75], color: egg.color, style: GLOW })
    props.add(PLATE, { position: [x, 0.36, z], scale: [2.45, 0.32, 2.45], color: '#231c58' })
    props.transform = new Matrix4().makeScale(1.4, 1.4, 1.4).setPosition(x, 2.3, z)
    props.addPainted(eggGeometry(egg.id))
    props.transform = null
    text.billboard({
      at: [x, 6.1, z],
      fade: 40,
      lines: [
        { text: egg.name, size: 1, fill: egg.color },
        { text: `${ICONS.trophy}${formatNumber(egg.price)}`, size: 1.05, fill: '#ffe04a' },
      ],
    })
  })
}

/** What each portal says, its light, its two colours of stone and the crystals at its feet. */
const PORTAL_LOOKS = {
  stages: { name: 'STAGES', light: '#2f8cff', stone: ['#1f5ae0', '#ffd21f'], glow: '#3fd8ff' },
  training: { name: 'TRAINING', light: '#b030ff', stone: ['#6a1fd0', '#3a1480'], glow: '#ff6ae0' },
  duel: { name: 'DUELS', light: '#ffc800', stone: ['#ffcf1a', '#2a2430'], glow: '#ffe45c' },
  boss: { name: 'BOSS', light: '#ff1c2c', stone: ['#c4182e', '#2a1420'], glow: '#ff5a6a' },
}

/** Four of them in a row, each light of its own colour going round and round in a ring of big stones. */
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
      set.add(x + Math.cos(a) * (r + 0.95), y + Math.sin(a) * (r + 0.95), z, big ? 2.7 : 2.2, 3.1, big ? 2.2 : 1.7, stone[i % 2], STYLE.STUDS, 0, 0, a)
      if (!big) set.add(x + Math.cos(a) * (r + 0.9), y + Math.sin(a) * (r + 0.9), z - 0.92, 0.6, 1.5, 0.16, glow, GLOW, 0, 0, a)
    }
    // A cube of light on top, and what it stands on.
    set.addOn(x, y + r + 2.2, z, 1.5, 1.5, 1.5, id === 'stages' ? PALETTE.gold : glow, GLOW)
    set.addOn(x, 0, z, 12.6, 0.8, 3.2, PALETTE.kerbDark)
    for (const s of [-1, 1]) {
      set.addOn(x + s * 4.9, 0.8, z, 2.4, 1.8, 2.6, '#4a5c94')
      crystals(props, x + s * 6.6, 0, z - 1.6, 0.6, glow)
    }
    text.billboard({ at: [x, 15.6, z], fade: 90, lines: [{ text: name, size: 1.6, fill: glow }] })
  }
  disc.dispose()
  // Where the road ends.
  for (const { x, z } of PILLARS) {
    set.addOn(x, 0, z, 2.4, 1, 2.4, PALETTE.kerbDark)
    set.addOn(x, 1, z, 1.7, 4.6, 1.7, '#5a55d8')
    set.addOn(x, 5.6, z, 2.3, 0.8, 2.3, PALETTE.kerb)
    set.addOn(x, 6.4, z, 1.1, 1.1, 1.1, PALETTE.crystal, GLOW)
  }
}

/** Where two fight it out: a purple floor in a pink rim. */
function ring(props, text) {
  const { x, z, r } = RING
  props.add(WIDE_DISC, { position: [x, 0, z], scale: [r, 0.28, r], color: PALETTE.pink, style: GLOW })
  props.add(WIDE_DISC, { position: [x, 0, z], scale: [r - 0.9, 0.36, r - 0.9], color: '#7a3cf0', style: GLOW })
  props.add(WIDE_DISC, { position: [x, 0, z], scale: [r - 1.7, 0.44, r - 1.7], color: '#b0a6e8' })
  text.billboard({
    at: [x, 7.4, z],
    fade: 60,
    lines: [
      { text: 'DUEL RING', size: 1.7, fill: '#ff9af0' },
      { text: 'Two step in, one walks out!', size: 0.85 },
    ],
  })
}

/** Where you arrive: a white square with a dark burst in it and a pink light in the middle. */
function arrival(set, props) {
  const { x, z } = SPAWN
  set.add(x, PROUD / 2, z, 9, PROUD, 9, '#ffffff', SMOOTH)
  const n = 18
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2
    const long = [2.6, 1.9, 2.3][i % 3]
    set.add(x + Math.sin(a) * (1.2 + long / 2), PROUD + 0.03, z + Math.cos(a) * (1.2 + long / 2), 0.42, 0.06, long, '#1c1040', SMOOTH, a)
  }
  props.add(WIDE_DISC, { position: [x, PROUD + 0.05, z], scale: [1.75, 0.08, 1.75], color: '#8a28e8', style: GLOW })
  props.add(WIDE_DISC, { position: [x, PROUD + 0.09, z], scale: [1.3, 0.08, 1.3], color: '#ff7af0', style: GLOW })
}

function boards(set, props) {
  for (const { id, x, z, face } of LEADERBOARDS) {
    const look = BOARD_LOOKS[id]
    set.addOn(x, 0, z, BOARD.w + 2.6, 0.9, 3.4, look.frame)
    set.addOn(x, 0.9, z, BOARD.w + 1.4, 0.7, 2.5, PALETTE.dark)
    set.addOn(x, 1.6, z, BOARD.w + 0.8, BOARD.h + 0.7, 1.1, look.frame)
    set.add(x, 1.95 + BOARD.h / 2, z + face * 0.56, BOARD.w, BOARD.h, 0.06, look.face, SMOOTH)
    set.addOn(x, 2.3 + BOARD.h, z, BOARD.w + 2, 0.7, 1.7, PALETTE.dark)
    set.addOn(x, 3 + BOARD.h, z, BOARD.w + 1.2, 0.35, 1.4, look.trim, GLOW)
    crystals(props, x, 3.3 + BOARD.h, z, 0.55, look.trim)
  }
}

/** A stretch of the edge along x: a low wall with a dark coping, the hill behind it, and a high wall. `out` is 1 for south. */
function stretch(set, x0, x1, z, out, { deep = EDGE.deep, high = EDGE.high } = {}) {
  const x = (x0 + x1) / 2
  const w = x1 - x0
  set.addOn(x, -0.5, z + out * EDGE.thick * 0.5, w, EDGE.h + 0.5, EDGE.thick, PALETTE.brick, STYLE.CHECKER)
  set.addOn(x, EDGE.h, z + out * EDGE.thick * 0.5, w, 0.6, EDGE.thick + 0.7, PALETTE.kerb)
  set.addOn(x, 0, z + out * (EDGE.thick + deep / 2), w, EDGE.h, deep, PALETTE.lip, LAWN)
  set.addOn(x, 0, z + out * (EDGE.thick + deep + 1), w, high, 2, PALETTE.brickDark, STYLE.STUDS)
  set.addOn(x, high, z + out * (EDGE.thick + deep + 1), w, 0.9, 2.8, PALETTE.lip)
}

/** The same along z. */
function stretchZ(set, z0, z1, x, out) {
  const z = (z0 + z1) / 2
  const d = z1 - z0
  const { h, thick, deep, high } = EDGE
  set.addOn(x + out * thick * 0.5, -0.5, z, thick, h + 0.5, d, PALETTE.brick, STYLE.CHECKER)
  set.addOn(x + out * thick * 0.5, h, z, thick + 0.7, 0.6, d, PALETTE.kerb)
  set.addOn(x + out * (thick + deep / 2), 0, z, deep, h, d, PALETTE.lip, LAWN)
  set.addOn(x + out * (thick + deep + 1), 0, z, 2, high, d, PALETTE.brickDark, STYLE.STUDS)
  set.addOn(x + out * (thick + deep + 1), high, z, 2.8, 0.9, d, PALETTE.lip)
}

/** Round the lobby: low walls you see over, and behind them a green hill with houses, trees and crystals. */
function surroundings(set, props) {
  const { minX, maxX, minZ, maxZ } = LOBBY
  const all = EDGE.thick + EDGE.deep + 2
  for (const [z0, z1] of [[minZ - 7, HALVES], [HALVES, maxZ + all]]) {
    stretchZ(set, z0, z1, minX, -1)
    stretchZ(set, z0, z1, maxX, 1)
  }
  stretch(set, minX, maxX, maxZ, 1)
  // Either side of the gate the rock goes up in steps, as in the stages behind it.
  for (const s of [-1, 1]) {
    const from = GATE.half + 7.8
    const to = s < 0 ? -minX : maxX
    stretch(set, ...(s < 0 ? [minX, -from] : [from, maxX]), minZ, -1, { deep: 3.6, high: 9 })
    for (const [x, w, y, d] of [[from + 5, 11, 13, 5], [from + 15, 10, 11, 4], [to + 4, 24, 12, 6]]) {
      set.addOn(s * x, 0, minZ - 5 - d / 2, w, y, d, PALETTE.brickDark, STYLE.STUDS)
      set.addOn(s * x, y, minZ - 5 - d / 2, w + 0.5, 0.9, d + 0.6, PALETTE.lip)
    }
    parasol(set, s * (from + 5), 13.8, minZ - 7.6, 1.2)
    tree(set, s * (from + 15), 11.8, minZ - 7.4, 1, GREEN)
    parasol(set, s * (to - 1), 12.8, minZ - 8, 1.1)
  }

  const { roofRed: red, roofBlue: blue } = PALETTE
  const h = EDGE.h
  const west = minX - 9.4
  const east = maxX + 9.4
  const south = maxZ + 9.4
  // The forge, right behind the scythes: the biggest of the houses, its fire showing.
  const middle = (SHELF.minZ + SHELF.maxZ) / 2
  house(set, west, h, middle, { roof: red, w: 17, h: 7.4, d: 9, side: true, face: 1, open: true })
  set.addOn(west - 1, h + 9, middle - 5.2, 2.2, 6, 2.2, '#8a8fa8')
  for (const [z, roof, w] of [[-24, red, 10], [45, blue, 11]]) house(set, west, h, z, { roof, w, h: 7, side: true, face: 1 })
  for (const [z, roof, w] of [[-31, red, 10], [-4, blue, 11], [24, red, 10], [52, blue, 11]]) house(set, east, h, z, { roof, w, h: 7, side: true, face: -1 })
  for (const [x, roof, w] of [[-52, blue, 10], [8, red, 11], [31, blue, 10], [55, red, 10]]) house(set, x, h, south, { roof, w, h: 7, face: -1 })
  // Trees by turns green and violet, blue crystals between them.
  ;[
    ...[[-37, 1], [-10, 0], [24, 1], [32, 0], [58, 1]].map(([z, k]) => [west - 1, z, k]),
    ...[[-43, 0], [-18, 1], [10, 0], [38, 1], [66, 0]].map(([z, k]) => [east + 1, z, k]),
    ...[[-66, 1], [-40, 0], [-23, 1], [-7, 0], [19.5, 1], [43, 0], [68, 1]].map(([x, k]) => [x, south + 1, k]),
  ].forEach(([x, z, violet]) => (violet ? parasol(set, x, h, z, 1.35) : tree(set, x, h, z, 1.25, GREEN)))
  for (const [x, z] of [[minX - 5, -15.5], [minX - 5, 36.5], [maxX + 5, -23], [maxX + 5, 16], [maxX + 5, 44], [-31, maxZ + 6], [-15, maxZ + 6], [38, maxZ + 6]]) crystals(props, x, h, z, 1.5)
}

/**
 * The lobby: boxes into `set`, round things into `props`, the portals' light into `swirl`,
 * words that never change into `text`. Returns the ground, a geometry of its own.
 */
export function buildLobby(set, props, swirl, text) {
  surroundings(set, props)
  castle(set)
  shelf(set, props)
  pens(set, props, text)
  shows(set, props)
  paint(text, 6, WAY, 'TRAINING', 1)
  paint(text, -6, WAY, 'SCYTHES', -1)
  paint(text, 14, ZONE_SPOTS[0].z + 1.4, 'FREE PAD', 1)
  // Along the street of the zones, to the free one at its end.
  for (const z of [21, 31]) {
    text.flat({ at: [(STREET.from + STREET.to) / 2 - 1, PROUD, z], right: [0, 0, 1], up: [1, 0, 0], lines: [{ text: 'FREE PAD', size: 1.3, fill: '#ffe45c' }] })
    text.arrow({ at: [(STREET.from + STREET.to) / 2 + 1.6, PROUD, z], right: [-1, 0, 0], up: [0, 0, 1], size: 2.6, fill: '#ffe45c' })
  }
  eggs(set, props, text)
  portals(set, props, swirl, text)
  ring(props, text)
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
    set.addOn(x, h + 0.1, z, s - 0.7, 0.1, s - 0.7, color, style)
    for (const a of [-1, 1]) for (const b of [-1, 1]) set.addOn(x + (a * (s - 0.7)) / 2, h + 0.1, z + (b * (s - 0.7)) / 2, 0.7, 0.45, 0.7, PALETTE.gold, GLOW)
    const top = state === 'held' ? { text: 'EQUIPPED', fill: '#ffffff' } : state === 'owned' ? { text: 'OWNED', fill: '#7dff6a' } : { text: `${state === 'locked' ? ICONS.lock : ''}${ICONS.trophy}${formatNumber(price)}`, fill: '#ffe45c' }
    text.billboard({
      at: [x + 2.3, h + 1.25, z],
      fade: 32,
      lines: [
        { ...top, size: 1.05 },
        { text: `+${formatNumber(add)}`, size: 0.8, fill: '#e4e0ff' },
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
      at: [x, 6, z],
      // (The free one shows from where you arrive.)
      fade: i ? 44 : 80,
      lines: [
        { text: `${i + 1}. ${i || rebirths ? zone.name : 'START HERE!'}`, size: 0.95 },
        { text: `x${zone.mult} Corruption`, size: 1.15, fill: zone.color },
        ...(open ? (i ? [] : [{ text: 'Trains by itself!', size: 0.8 }]) : [{ text: zone.price ? `${ICONS.lock}${ICONS.trophy}${formatNumber(zone.price)}` : `${ICONS.lock}${ICONS.rebirth}${zone.rebirths}`, size: 0.9, fill: '#ffffff' }]),
      ],
    })
  })
}
