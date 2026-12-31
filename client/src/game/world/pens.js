import { Matrix4 } from 'three'

import { ZONES } from '@shared/balance'
import { beforeZone, PEN, ZONE_SPOTS } from '@shared/world'

import { BlockSet } from '../blocks'
import { STYLE } from '../materials'
import { PALETTE } from '../sceneStyle'
import { crystals, DISC, SPIKE } from './shapes'

const { SMOOTH, STUDS, GLOW } = STYLE

/** The training zones: a pad with a rim of light, a fence on three sides, and something to swing at. */

/** They're drawn this big, and made as small as the lobby has room for. */
const DRAWN = 9.2
const SCALE = PEN.size / DRAWN

/** Floor, posts and rails of each, in the order of ZONES. */
const PEN_LOOKS = {
  farm: { floor: '#7ed836', post: '#a5672f', rail: '#d08a48' },
  boxing: { floor: '#7ab8ff', post: '#e2323f', rail: '#ffffff' },
  dojo: { floor: '#d89a58', post: '#7a3a20', rail: '#3a2430' },
  forge: { floor: '#4a4458', post: '#2c2838', rail: '#ff8a2a' },
  crystal: { floor: '#4a8ad8', post: '#2a4a9c', rail: '#8ff4ff' },
  knight: { floor: '#a8b0cc', post: '#565e84', rail: '#ffd23a' },
  golem: { floor: '#8a9a5c', post: '#6a6e78', rail: '#a8acb8' },
  colossus: { floor: '#6a2434', post: '#2a1420', rail: '#ff4a5e' },
  dragon: { floor: '#4a1a80', post: '#220a40', rail: '#ff5ae8' },
}

/** What stands in the middle, by zone, on (x, z), facing the way in (west). */
const DUMMIES = {
  farm(set, props, x, z) {
    // A scarecrow with a target on its chest, between bales of hay.
    set.addOn(x, 0, z, 0.5, 4.4, 0.5, PALETTE.wood, SMOOTH)
    set.addOn(x, 2.9, z, 0.4, 0.4, 4.4, PALETTE.wood, SMOOTH)
    set.addOn(x - 0.1, 1.5, z, 1.2, 1.9, 2, '#3f8cff')
    set.addOn(x - 0.1, 3.4, z, 1.3, 1.4, 1.4, '#ffd97a')
    set.addOn(x - 0.1, 4.8, z, 2.1, 0.25, 2.1, '#c98a34', SMOOTH)
    set.addOn(x - 0.1, 5.05, z, 1.2, 0.7, 1.2, '#c98a34', SMOOTH)
    for (const s of [-0.35, 0.35]) set.add(x - 0.78, 4.3, z + s, 0.08, 0.26, 0.26, PALETTE.dark, SMOOTH)
    target(props, x - 0.75, 2.5, z, 0.7)
    for (const [dx, dz, y] of [[2.4, -3.4, 0], [2.4, 3.2, 0], [2.6, -3.2, 1.5]]) set.addOn(x + dx, y, z + dz, 1.7, 1.5, 2.2, '#f0c040')
  },
  boxing(set, props, x, z) {
    set.addOn(x + 1.6, 0, z, 0.6, 6, 0.6, '#3a4468', SMOOTH)
    set.addOn(x + 0.5, 5.6, z, 2.8, 0.5, 0.5, '#3a4468', SMOOTH)
    props.add(DISC, { position: [x, 2.9, z], scale: [0.95, 3.4, 0.95], color: '#e8283a' })
    props.add(DISC, { position: [x, 2.9, z], scale: [0.98, 0.5, 0.98], color: '#ffffff' })
    props.add(DISC, { position: [x, 4.9, z], scale: [0.1, 1.2, 0.1], color: '#c8ccd8' })
    target(props, x - 0.98, 2.95, z, 0.6)
  },
  dojo(set, props, x, z) {
    props.add(DISC, { position: [x, 1.9, z], scale: [0.62, 3.8, 0.62], color: '#c98a4a' })
    for (const [y, a] of [[1.3, 0.5], [2.2, -0.5], [2.9, 0.4]]) set.add(x - 0.6, y, z, 1.7, 0.28, 0.28, '#8a5428', SMOOTH, a)
    for (const y of [0.8, 3.4]) props.add(DISC, { position: [x, y, z], scale: [0.66, 0.24, 0.66], color: '#e2323f' })
    // A little temple gate behind it.
    for (const s of [-3, 3]) set.addOn(x + 2.6, 0, z + s, 0.6, 5, 0.6, '#d8303c', SMOOTH)
    set.addOn(x + 2.6, 4.2, z, 0.5, 0.5, 7, '#d8303c', SMOOTH)
    set.addOn(x + 2.6, 5, z, 0.9, 0.6, 8.6, '#2c2430', SMOOTH)
  },
  forge(set, props, x, z) {
    set.addOn(x, 0, z, 1.4, 1, 1.4, '#6b3f24')
    set.addOn(x, 1, z, 1, 0.7, 1.1, '#565c70', SMOOTH)
    set.addOn(x, 1.7, z, 1.6, 0.8, 2.6, '#7c849c')
    props.add(SPIKE, { position: [x, 2.1, z + 1.9], rotation: [Math.PI / 2, 0, 0], scale: [0.5, 1.4, 0.4], color: '#7c849c' })
    // The furnace.
    set.addOn(x + 2.7, 0, z, 2, 4, 4.6, '#6a3a30', STYLE.CHECKER)
    set.addOn(x + 1.66, 0.5, z, 0.2, 2, 2.4, '#ff8a1f', GLOW)
    set.addOn(x + 2.8, 4, z + 1.2, 1.2, 2.4, 1.2, '#4a2a24')
  },
  crystal(set, props, x, z) {
    crystals(props, x, 0, z, 1.35, '#5fe8ff')
    crystals(props, x + 2.4, 0, z - 3.2, 0.7, '#c27aff')
    crystals(props, x + 2.4, 0, z + 3.2, 0.7, '#7affc4')
  },
  knight(set, props, x, z) {
    set.addOn(x, 0, z, 1.8, 0.6, 2.2, '#565e84')
    for (const s of [-0.5, 0.5]) set.addOn(x, 0.6, z + s, 0.8, 1.5, 0.8, '#8c98c4', SMOOTH)
    set.addOn(x, 2.1, z, 1.1, 1.8, 2, '#c4cef0')
    for (const s of [-1.4, 1.4]) set.addOn(x, 2.2, z + s, 0.9, 1.7, 0.8, '#8c98c4', SMOOTH)
    set.addOn(x, 3.9, z, 1.3, 1.3, 1.3, '#c4cef0', SMOOTH)
    set.addOn(x - 0.67, 4.4, z, 0.08, 0.28, 1, PALETTE.dark, SMOOTH)
    set.addOn(x, 5.2, z, 1, 0.8, 0.3, '#e2323f', SMOOTH)
    target(props, x - 0.58, 3, z, 0.6)
  },
  golem(set, props, x, z) {
    for (const s of [-0.8, 0.8]) set.addOn(x, 0, z + s, 1.3, 1.6, 1.2, '#8a8e9c')
    set.addOn(x, 1.6, z, 2, 2.6, 3.2, '#a4a8b8')
    for (const s of [-2.2, 2.2]) set.addOn(x - 0.2, 0.7, z + s, 1.2, 3.3, 1.2, '#8a8e9c')
    set.addOn(x - 0.2, 4.2, z, 1.5, 1.2, 1.6, '#a4a8b8')
    for (const s of [-0.4, 0.4]) set.add(x - 0.98, 4.9, z + s, 0.08, 0.3, 0.36, '#ffe04a', GLOW)
    set.add(x - 1.02, 3, z, 0.08, 1, 1, '#ffe04a', GLOW, 0, Math.PI / 4)
    set.addOn(x + 0.6, 4.2, z + 1.2, 1, 0.5, 1.2, '#6cc83a')
  },
  colossus(set, props, x, z) {
    set.addOn(x + 0.6, 0, z, 2.6, 3.8, 4, '#c42438')
    set.addOn(x + 0.4, 3.8, z, 2.8, 2.4, 3, '#e2384a')
    for (const s of [-0.8, 0.8]) set.add(x - 1.04, 5.2, z + s, 0.1, 0.6, 0.7, '#fff36b', GLOW)
    set.add(x - 1.04, 4.4, z, 0.1, 0.4, 1.8, PALETTE.dark, SMOOTH)
    for (const s of [-1, 1]) props.add(SPIKE, { position: [x + 0.4, 6.9, z + s * 1.4], rotation: [s * 0.45, 0, 0], scale: [0.5, 2, 0.5], color: '#fff6e4' })
    for (const s of [-2.8, 2.8]) set.addOn(x, 0, z + s, 1.6, 2.6, 1.5, '#8e1022')
  },
  dragon(set, props, x, z) {
    set.addOn(x + 1.4, 0, z, 2.4, 2.4, 3, '#7a2ad8')
    set.add(x + 0.6, 3.2, z, 1.6, 3, 1.7, '#8c3cf0', STUDS, 0, 0, 0.3)
    set.addOn(x - 0.4, 4, z, 2.6, 1.6, 2, '#a05aff')
    set.addOn(x - 1.6, 4, z, 1.4, 0.8, 1.5, '#8c3cf0', SMOOTH)
    for (const s of [-1, 1]) {
      set.add(x - 0.6, 5.1, z + s * 1.02, 0.6, 0.5, 0.08, '#ff4fe8', GLOW)
      props.add(SPIKE, { position: [x + 0.7, 6.1, z + s * 0.7], rotation: [0, 0, -0.7], scale: [0.3, 1.8, 0.3], color: '#ff9af0' })
      set.add(x + 2, 4.2, z + s * 2.9, 0.25, 3, 3.4, '#c25cff', SMOOTH, 0, s * -0.7)
    }
    for (let i = 0; i < 4; i += 1) props.add(SPIKE, { position: [x + 1.2 + i * 0.5, 4.6 - i * 0.8, z], scale: [0.3, 1, 0.3], color: '#ff4fe8', style: GLOW })
  },
}

/** Rings of red and white, facing west. */
function target(props, x, y, z, r) {
  for (const [size, color, out] of [[1, '#ffffff', 0], [0.7, '#e8283a', 0.05], [0.36, '#ffffff', 0.1]]) props.add(DISC, { position: [x - out, y, z], rotation: [0, 0, Math.PI / 2], scale: [r * size, 0.1, r * size], color })
}

/** One pen on its own, its middle at 0 and its way in to the west. */
function pen(set, props, { id, color: light }) {
  const { floor, post, rail } = PEN_LOOKS[id]
  const half = DRAWN / 2
  set.addOn(0, 0, 0, DRAWN, 0.05, DRAWN, floor)
  // The pad: a rim of light round where you train.
  const rim = DRAWN - 2.2
  for (const s of [-1, 1]) {
    set.addOn(0, 0.05, (s * rim) / 2, rim + 0.4, 0.08, 0.4, light, GLOW)
    set.addOn((s * rim) / 2, 0.05, 0, 0.4, 0.08, rim - 0.4, light, GLOW)
  }
  for (const [a, b] of [[-half, -half], [half, -half], [-half, half], [half, half], [0, -half], [0, half], [half, 0]]) set.addOn(a, 0, b, 0.8, 2.5, 0.8, post)
  for (const b of [-half, half]) set.addOn(-half, 2.5, b, 0.7, 0.7, 0.7, PALETTE.lamp, GLOW)
  for (const y of [0.7, 1.6]) {
    for (const s of [-1, 1]) set.addOn(0, y, s * half, DRAWN, 0.34, 0.3, rail, SMOOTH)
    set.addOn(half, y, 0, 0.3, 0.34, DRAWN, rail, SMOOTH)
  }
  DUMMIES[id](set, props, PEN.dummy / SCALE, 0)
}

export function pens(set, props, text) {
  ZONES.forEach((zone, i) => {
    const { x, z } = ZONE_SPOTS[i]
    const own = new BlockSet()
    props.transform = new Matrix4().makeScale(SCALE, SCALE, SCALE).setPosition(x, 0, z)
    pen(own, props, zone)
    set.mergeAt(own, x, z, SCALE)
    // Its number, on the floor where you walk in.
    const at = beforeZone(i, PEN.size / 2 - 1.2)
    text.flat({ at: [at.x, 0.1, at.z], right: [0, 0, 1], up: [1, 0, 0], lines: [{ text: `${i + 1}`, size: 2.1 }] })
  })
  props.transform = null
}
