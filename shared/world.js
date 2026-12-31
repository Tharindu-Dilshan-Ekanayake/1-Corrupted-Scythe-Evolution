import { EGGS, SCYTHES, STAGES, ZONES } from './balance.js'

/**
 * Where everything is, for the server's checks and the client's drawing alike. Metres; x is
 * east, z is south, and the stages run off north (-z) behind the castle gate.
 */

export const LOBBY = { minX: -37, maxX: 34, minZ: -26, maxZ: 45.5 }
export const SPAWN = { x: 0, y: 0, z: 8 }
/** How wide the road through the lobby is, to either side. */
export const ROAD = 7

// --- The scythes, on steps up to the west -----------------------------------------------

/** Three rows of six, each higher than the one before; `flat` is how deep a row is, `stairs` the way up to it. */
export const SHELF = { x: -13, flat: 6, stairs: 2, rise: 1.2, minZ: -11.5, maxZ: 17.5, pad: 4.4 }
const ROW = SHELF.flat + SHELF.stairs
/** (The one you start with isn't for sale.) */
export const SCYTHE_STANDS = SCYTHES.slice(1).map((_, i) => {
  const row = Math.floor(i / 6)
  return { x: SHELF.x - row * ROW - SHELF.flat / 2, z: 14.9 - (i % 6) * 4.76, h: row * SHELF.rise }
})
export const SHELF_END = SHELF.x - 3 * ROW + SHELF.stairs

/** How high the floor is at (x, z). */
export function groundAt(x, z) {
  if (x > SHELF.x || x < LOBBY.minX - 1 || z < SHELF.minZ || z > SHELF.maxZ) return 0
  const along = SHELF.x - x
  const row = Math.min(2, Math.floor(along / ROW))
  const into = along - row * ROW - SHELF.flat
  return (row + (row < 2 && into > 0 ? into / SHELF.stairs : 0)) * SHELF.rise
}

// --- The training zones, to the east ---------------------------------------------------------

/** `dummy` is how far behind the middle the thing to swing at stands. */
export const PEN = { size: 6.4, pitch: 7, dummy: 0.56 }
/**
 * All in one straight line along the east wall, in order: the first, free to everybody, at its south end, the last by
 * the north wall. Every one is open to the west, onto the street before them (`STREET`).
 */
export const ZONE_SPOTS = ZONES.map((_, i) => ({ x: LOBBY.maxX - 4, z: 37.5 - i * PEN.pitch }))
export const STREET = { from: LOBBY.maxX - 13, to: LOBBY.maxX - 4 - PEN.size / 2 }
/** The point `ahead` metres from the middle of zone `i` towards its way in. */
export const beforeZone = (i, ahead) => ({ x: ZONE_SPOTS[i].x - ahead, z: ZONE_SPOTS[i].z })

// --- The south: the eggs along the west wall, the portals where the road ends, and the boards -----------------------

/** Right at the edge, out of everybody's way to the portals. */
export const EGG_STANDS = EGGS.map((_, i) => ({ x: LOBBY.minX + 1.9, z: 20.7 + i * 3.8 }))
/** How much of the floor one takes, on its plate. */
export const EGG_SIZE = 3.2
/**
 * Four portals in a row, the first where the road ends: to the stages, to your best training zone, to the
 * room's boss and to what you do with friends (a card asks what). `x` goes west by `PORTAL_PITCH` (the shader that draws their light counts on it).
 */
export const PORTAL_PITCH = 10.4
export const PORTALS = ['stages', 'training', 'boss', 'friends'].map((id, i) => ({ id, x: -i * PORTAL_PITCH || 0, z: 38.6, r: 2.7 }))
/** The way to the room's boss. */
export const PORTAL = PORTALS[2]
/** How far behind its middle the arch of a portal stands. */
export const ARCH = 3.4
/** `y` is how high up its face starts. */
export const BOARD = { w: 5.6, h: 6, y: 1.4 }
export const LEADERBOARDS = [
  { id: 'wins', x: 10.6, z: 43.4, face: -1 },
  { id: 'rebirths', x: 17.8, z: 43.4, face: -1 },
  { id: 'playtime', x: 25, z: 43.4, face: -1 },
]
/** Two stands by the gate, with the best scythe and the best pet there are on them. */
export const SHOWS = [{ id: 'scythe', x: -14, z: -19 }, { id: 'pet', x: -25, z: -19 }]
export const SHOW = { size: 6, h: 0.8 }

// --- The stages ----------------------------------------------------------------------------

/** Half as wide as a stage, how long one is, where the first starts, and what's left behind the last. */
export const STAGE = { half: 15, length: 46, z0: LOBBY.minZ - 7, hall: 34 }
export const GATE = { half: 8 }
/** Where stage `i` starts and ends; the hall with the last pads is "stage" STAGES.length. */
export const stageStart = (i) => STAGE.z0 - i * STAGE.length
export const WORLD_END = stageStart(STAGES.length) - STAGE.hall
/** The see-through wall at the end of stage `i`. */
export const wallZ = (i) => stageStart(i + 1) + 1.5
/** The stage z is in: -1 for the lobby, up to STAGES.length for the hall. */
export const stageAt = (z) => (z > STAGE.z0 ? -1 : Math.min(STAGES.length, Math.floor((STAGE.z0 - z) / STAGE.length)))
/** The yellow pad that pays for stage `i`, just behind its wall, to the right. */
export const PAD = { x: 8.4, w: 6.4, d: 5.4, back: 8 }
export const padZ = (i) => stageStart(i + 1) - PAD.back

/** The stage that the pad you're on pays for, or -1. */
export function padAt(x, z) {
  const stage = stageAt(z) - 1
  if (stage < 0 || Math.abs(z - padZ(stage)) > PAD.d / 2 || Math.abs(x - PAD.x) > PAD.w / 2) return -1
  return stage
}

// --- The arena, off on its own --------------------------------------------------------------

export const ARENA = { x: 500, z: 0, r: 27 }
export const inArena = (x) => x > 300 && x < 700
/** The two places for friends: the Rift, where you fight side by side, and the arena where you fight each other. */
export const RIFT_AT = { x: 900, z: 0, r: 25 }
export const inRift = (x) => x > 700 && x < 1100
export const BATTLE_AT = { x: 1300, z: 0, r: 21 }
export const inBattle = (x) => x > 1100
/** Off in any of the three, away from the lobby and the stages; and which one it is. */
export const isAway = (x) => x > 300
export const islandAt = (x) => (inBattle(x) ? BATTLE_AT : inRift(x) ? RIFT_AT : ARENA)

// --- Walls -----------------------------------------------------------------------------------

/** What you can't walk through, as boxes on the floor: { minX, maxX, minZ, maxZ }. */
const box = (x, z, w, d) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 })
const inside = PEN.size / 2
export const SOLIDS = [
  // The end of the shelves, and their sides.
  ...[SHELF.minZ, SHELF.maxZ].map((z) => box((SHELF.x + SHELF_END) / 2, z, SHELF.x - SHELF_END, 1)),
  ...EGG_STANDS.map((s) => box(s.x, s.z, EGG_SIZE, EGG_SIZE)),
  ...LEADERBOARDS.map((b) => box(b.x, b.z, BOARD.w + 1.4, 2.4)),
  // The pens: a fence on three sides, and the dummy in the middle.
  ...ZONE_SPOTS.flatMap(({ x, z }, i) => {
    const dummy = beforeZone(i, -PEN.dummy)
    return [
      box(x, z - inside, PEN.size, 0.5),
      box(x, z + inside, PEN.size, 0.5),
      box(x + inside, z, 0.5, PEN.size),
      box(dummy.x, dummy.z, 1.1, 1.1),
    ]
  }),
  ...SHOWS.map((s) => box(s.x, s.z, SHOW.size, SHOW.size)),
  // Either side of the gate.
  { minX: GATE.half, maxX: LOBBY.maxX + 4, minZ: STAGE.z0, maxZ: LOBBY.minZ },
  { minX: LOBBY.minX - 4, maxX: -GATE.half, minZ: STAGE.z0, maxZ: LOBBY.minZ },
  // The arches of the portals.
  ...PORTALS.map((s) => box(s.x, s.z + ARCH, 9.8, 1.6)),
]

/** The portal you're in, or undefined. */
export const portalAt = (x, z) => PORTALS.find((s) => Math.hypot(x - s.x, z - s.z) < s.r)

/** The furthest north you may stand with the first `open` stages cleared. */
export const northOf = (open) => (open >= STAGES.length ? WORLD_END + 1 : wallZ(open) + 0.9)

/**
 * Keeps { x, z } inside the world: the lobby, the way through the gate, the stages as far as
 * they're `open`, or the island they're on. Changes it in place.
 */
export function keepInside(p, open, r = 0.75) {
  if (isAway(p.x)) {
    const at = islandAt(p.x)
    const dx = p.x - at.x
    const dz = p.z - at.z
    const far = Math.hypot(dx, dz)
    if (far > at.r - r) {
      p.x = at.x + (dx / far) * (at.r - r)
      p.z = at.z + (dz / far) * (at.r - r)
    }
    return p
  }
  // (The walls beside the gate are among the SOLIDS.)
  const [west, east] = p.z > STAGE.z0 ? [LOBBY.minX, LOBBY.maxX] : [-STAGE.half, STAGE.half]
  p.x = Math.min(east - r, Math.max(west + r, p.x))
  p.z = Math.min(LOBBY.maxZ - r, Math.max(northOf(open), p.z))
  return p
}

const nearest = (list, x, z, reach) => {
  let best = -1
  let least = reach
  for (let i = 0; i < list.length; i += 1) {
    const d = Math.max(Math.abs(x - list[i].x), Math.abs(z - list[i].z))
    if (d < least) {
      least = d
      best = i
    }
  }
  return best
}
/** The scythe's pad you're on (0 = the first for sale), the egg you're at, and the pen you're in, or -1. */
export const standAt = (x, z) => nearest(SCYTHE_STANDS, x, z, SHELF.pad / 2)
export const eggAt = (x, z, slack = 0) => nearest(EGG_STANDS, x, z, 4 + slack)
export const zoneAt = (x, z, slack = 0) => nearest(ZONE_SPOTS, x, z, PEN.size / 2 + slack)
