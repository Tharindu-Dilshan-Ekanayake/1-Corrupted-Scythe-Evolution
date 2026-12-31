/**
 * The game's icon set, hand-drawn as SVG: glossy cartoon style with thick dark outlines,
 * shown as <img> (Icon.jsx) so repeated icons share one decoded picture.
 *
 * Every icon uses a 100x100 viewBox. Gradient ids are prefixed per icon so icons can
 * be inlined side by side without clashing.
 */

import rebirthImage from '../assets/rebirth.webp'
import { auraSvg } from './auraIcon'
import { eggArt } from './eggIcon'
import { petArt } from './petIcon'
import { scytheArt } from './scytheIcon'

const OUT = '#1b1b1f'

/** Icons that are artwork rather than drawn SVG, by name. */
const IMAGE_ICONS = {
  // The game's own rebirth art: pink and ice-blue chasing arrows (150 px, 5 KB).
  rebirth: rebirthImage,
}

const svg = (body, defs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${defs}</defs>${body}</svg>`

/** For paths only: a gradient on a rect or a stroke freezes the game the first time it's drawn. */
const vgrad = (id, stops) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops
    .map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`)
    .join('')}</linearGradient>`

const GOLD = [
  [0, '#fff6a3'],
  [0.45, '#ffcf2e'],
  [1, '#f08c00'],
]

const trophy = svg(
  `<g stroke="${OUT}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M27 24H11c0 19 9 28 22 30" fill="none" stroke-width="13"/>
    <path d="M73 24h16c0 19-9 28-22 30" fill="none" stroke-width="13"/>
  </g>
  <g fill="none" stroke="#ffcf2e" stroke-width="5" stroke-linecap="round">
    <path d="M27 24H11c0 19 9 28 22 30"/><path d="M73 24h16c0 19-9 28-22 30"/>
  </g>
  <g stroke="${OUT}" stroke-width="5" stroke-linejoin="round" fill="url(#tr-g)">
    <path d="M42 62h16l3 15H39z"/>
    <rect x="27" y="76" width="46" height="15" rx="5" fill="#f79a0a"/>
    <path d="M22 12h56v22c0 19-12 30-28 30S22 53 22 34z"/>
  </g>
  <path d="M50 21l4.6 9.4 10.4 1.5-7.5 7.3 1.8 10.3L50 44.6l-9.3 4.9 1.8-10.3-7.5-7.3 10.4-1.5z" fill="#fffbd1" stroke="#d98900" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="M30 18v16c0 8 3 14 8 18" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".75"/>`,
  vgrad('tr-g', GOLD),
)

/** A black line round `fill`: most of what's drawn here. */
const part = (d, fill, width = 5) => `<path d="${d}" fill="${fill}" stroke="${OUT}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`
const line = (d, width = 6, color = OUT) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
/** A line in `color` with a black one round it. */
const rope = (d, color, width = 7) => line(d, width + 9) + line(d, width, color)

/** Scythe `id`, as it is in the game. */
const scytheSvg = (id) => svg(scytheArt(id))
const scythes = scytheSvg('void')
/** Corruption: the scythe that drinks it, in its own light. */
const corruption = svg(`<path d="M50 2c6 14 22 12 30 6-2 14 6 24 18 26-12 8-12 22-4 32-14-2-24 8-24 22-10-10-26-8-34 4 0-14-10-22-24-20 8-12 4-26-10-32 14-4 20-16 16-30 12 8 24 6 32-8z" fill="#a03cff" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/><g transform="translate(17 17) scale(.66)">${line('M74 20L34 92', 17)}${line('M74 20L34 92', 8, '#2a1448')}${part('M80 12C52-2 16 12 6 60c10-10 14-16 18-18l2 10 10-16 6 8 8-14 22 2z', '#ffffff', 7)}</g>`)

/** Strength of a hit: a fist's worth of stars. */
const damage = svg(`${part('M50 4l10 22 22-10-8 24 24 8-22 12 14 22-26-4-4 20-14-18-20 16 0-24-24 2 16-18L2 42l26-4-8-24 22 14z', '#ff4a3a')}${part('M50 28l6 14 14-2-8 12 8 12-14-2-6 14-6-14-14 2 8-12-8-12 14 2z', '#ffe45c', 4)}`)
const speed = svg(`${part('M20 60c0-8 6-10 12-10l22-22 24 10-8 22 14 4c8 2 10 14 6 22H28c-6 0-8-6-8-26z', '#ff3a4a')}${part('M18 78h74v10H24c-4 0-6-4-6-10z', '#ffffff')}${line('M46 40l10 6M54 32l10 6', 5, '#ffffff')}${line('M2 46h16M4 62h10M0 76h12', 6, '#ffffff')}`)
const luck = svg(`<g fill="#3fd84a" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"><path d="M50 48C30 44 26 14 42 12c6 0 8 4 8 8 0-4 2-8 8-8 16 2 12 32-8 36z"/><path d="M50 48C30 44 26 14 42 12c6 0 8 4 8 8 0-4 2-8 8-8 16 2 12 32-8 36z" transform="rotate(90 50 48)"/><path d="M50 48C30 44 26 14 42 12c6 0 8 4 8 8 0-4 2-8 8-8 16 2 12 32-8 36z" transform="rotate(180 50 48)"/><path d="M50 48C30 44 26 14 42 12c6 0 8 4 8 8 0-4 2-8 8-8 16 2 12 32-8 36z" transform="rotate(270 50 48)"/></g>${line('M54 52c8 14 14 22 22 42', 7, '#1f8a2e')}`)
/** Swinging by itself: a pointer, clicking. */
const heart = svg(`${part('M50 90C20 68 6 50 8 32c2-20 30-26 42-4 12-22 40-16 42 4 2 18-12 36-42 58z', '#ff3a5a', 6)}${line('M22 38c0-8 6-13 13-13', 6, '#ffb0c0')}`)
const skull = svg(`${part('M50 6c26 0 42 16 42 38 0 14-6 22-16 26v16H24V70C14 66 8 58 8 44 8 22 24 6 50 6z', '#f6f2e6', 6)}<g fill="${OUT}"><circle cx="32" cy="46" r="11"/><circle cx="68" cy="46" r="11"/><path d="M50 56l7 12H43z"/></g>${line('M38 78v8M50 78v8M62 78v8', 5)}`)
/** The room's boss: the reaper's hood and its red eyes. */
const boss = svg(`${part('M50 4c26 4 40 28 42 90H8C10 32 24 8 50 4z', '#3a1f6a', 6)}${part('M50 24c16 4 22 18 20 42l-20 12-20-12c-2-24 4-38 20-42z', '#14081f', 5)}<g fill="#ff2a40"><path d="M36 48l12 6-10 6zM64 48l-12 6 10 6z"/></g>`)
const chest = svg(`${part('M10 48h80v42H10z', '#a8642c', 6)}${part('M10 48c0-24 10-36 24-36h32c14 0 24 12 24 36z', '#c9803c', 6)}${part('M24 14h12v76H24zM64 14h12v76H64z', '#ffd23a', 4)}${line('M10 48h80', 7)}${part('M41 40h18v22H41z', '#fff0a0')}<circle cx="50" cy="50" r="4" fill="${OUT}"/>`)
/** The bag of what they drop. */
const items = svg(`${rope('M34 26c0-20 32-20 32 0', '#8a4a24', 6)}${part('M16 34c0-8 6-12 14-12h40c8 0 14 4 14 12l6 46c0 8-4 12-12 12H22c-8 0-12-4-12-12z', '#2a9c8c', 6)}${part('M14 40h72l2 16H12z', '#8a4a24')}${part('M40 42h20v24H40z', '#ffd23a')}${line('M50 50v8', 6)}`)
const auras = auraSvg('crimson')
/** Two friends, side by side. */
const friends = svg(`${part('M8 92c0-26 10-36 24-36s24 10 24 36z', '#3f86ee', 6)}<circle cx="32" cy="34" r="18" fill="#ffd9a8" stroke="${OUT}" stroke-width="6"/>${part('M46 92c0-28 10-38 24-38s24 10 24 38z', '#6fd62a', 6)}<circle cx="70" cy="30" r="19" fill="#ffe6c0" stroke="${OUT}" stroke-width="6"/><g fill="${OUT}"><circle cx="26" cy="34" r="3.4"/><circle cx="38" cy="34" r="3.4"/><circle cx="64" cy="30" r="3.4"/><circle cx="77" cy="30" r="3.4"/></g>${line('M27 42q5 4 10 0M65 39q6 5 12 0', 3.5)}`)
/** The Rift: a crack of light in a dark stone. */
const rift = svg(`${part('M50 4l34 16 10 32-18 34-30 10-30-12L6 50l12-32z', '#2c1668', 6)}${part('M54 14L36 40l12 8-16 38 34-44-14-8 14-22z', '#7dffd0', 5)}${line('M20 34l10 6M80 62l-12-6', 5, '#ff7af0')}`)
/** Two blades crossed. */
const battle = svg(`${part('M8 6l18 4 46 50-10 10L12 24z', '#e4ecf8')}${part('M92 6l-18 4-46 50 10 10 50-46z', '#ffffff')}${line('M58 76l20-20M42 76L22 56', 12)}${line('M58 76l20-20M42 76L22 56', 5, '#ffc62a')}${rope('M72 70l18 20', '#a3223f', 9)}${rope('M28 70L10 90', '#2f6fd8', 9)}`)
/** On through the wall. */
const skip = svg(part('M8 16l36 34L8 84zM46 16l36 34-36 34zM82 14h12v72H82z', '#ffffff', 6))
/** Out of the arena or the stage: a house. */
const home = svg(`${part('M50 8L6 48h12v42h64V48h12z', '#ffffff', 6)}${part('M40 90V60h20v30z', '#7a5cff')}`)

/** What foes drop, by id. */
const ITEM_SVGS = {
  bandana: svg(`${part('M8 38c20-22 64-22 84 0l-8 18c-22-10-46-10-68 0z', '#e2323f')}${part('M80 50l16 14-6 22-18-28z', '#b81f30')}${line('M28 40l8 4M50 34v8M72 40l-8 4', 5, '#ffffff')}`),
  knuckles: svg(`<g fill="none" stroke="${OUT}" stroke-width="20"><circle cx="24" cy="40" r="10"/><circle cx="42" cy="36" r="10"/><circle cx="60" cy="36" r="10"/><circle cx="78" cy="40" r="10"/></g><g fill="none" stroke="#ffc62a" stroke-width="10"><circle cx="24" cy="40" r="10"/><circle cx="42" cy="36" r="10"/><circle cx="60" cy="36" r="10"/><circle cx="78" cy="40" r="10"/></g>${part('M22 58h58c0 16-12 24-29 24S22 74 22 58z', '#ffc62a')}`),
  bone: svg(`${part('M20 66L66 20c-4-10 10-18 16-6 14 4 6 20-4 18L34 80c4 10-10 18-16 6-14-4-8-22 2-20z', '#f6f2e6', 6)}${line('M44 50l10 10M36 58l8 8', 4, '#a03cff')}`),
  lantern: svg(`${rope('M34 24c0-20 32-20 32 0', '#565e84', 5)}${part('M26 24h48l6 12H20z', '#565e84')}${part('M24 36h52v42H24z', '#7dffb0')}${part('M50 42c8 10 12 16 12 22 0 8-6 12-12 12s-12-4-12-12c0-6 4-12 12-22z', '#ffffff', 4)}${part('M20 78h60v12H20z', '#565e84')}`),
  mask: svg(`${part('M18 34L10 6l24 14M82 34L90 6 66 20', '#fff0c0')}${part('M50 14c26 0 38 14 38 34 0 26-18 46-38 46S12 74 12 48c0-20 12-34 38-34z', '#e2243a', 6)}${part('M22 42l22 8-18 8zM78 42l-22 8 18 8z', '#ffe45c', 4)}${part('M28 68h44l-6 14-6-6-10 8-10-8-6 6z', '#ffffff', 4)}`),
  katana: svg(`${part('M36 58L78 8l10 6-6 18-10-4-4 14-22 22z', '#e4ecf8')}${part('M26 56l20 18-8 8-20-18z', '#ffc62a')}${rope('M26 74L10 92', '#2c2430', 9)}`),
  coin: svg(`<circle cx="50" cy="50" r="42" fill="#ffc62a" stroke="${OUT}" stroke-width="6"/><circle cx="50" cy="50" r="31" fill="#ffe27a" stroke="#d98900" stroke-width="4"/>${part('M42 42h16v16H42z', OUT, 2)}${line('M50 26v8M50 66v8M26 50h8M66 50h8', 6, '#d98900')}`),
  scroll: svg(`${part('M20 20h56v60H20z', '#3a2a5c', 6)}${part('M12 10h72v14H12zM16 76h72v14H16z', '#c9803c')}${line('M32 36c10-6 22 4 32-2M32 48c10-6 22 4 32-2M32 60c10-6 16 2 22 0', 5, '#ff5ae8')}`),
  beads: svg(`<circle cx="50" cy="48" r="30" fill="none" stroke="${OUT}" stroke-width="6"/><g fill="#8c4cff" stroke="${OUT}" stroke-width="4"><circle cx="50" cy="16" r="10"/><circle cx="74" cy="26" r="10"/><circle cx="82" cy="50" r="10"/><circle cx="72" cy="72" r="10"/><circle cx="28" cy="72" r="10"/><circle cx="18" cy="50" r="10"/><circle cx="26" cy="26" r="10"/></g><circle cx="50" cy="80" r="14" fill="#ffd23a" stroke="${OUT}" stroke-width="5"/>`),
  helm: svg(`${part('M50 2l8 16H42z', '#ffd23a')}${part('M50 14c26 0 36 16 36 40v34H60V62H40v26H14V54c0-24 10-40 36-40z', '#c4182e', 6)}${part('M28 46h44v12H28z', OUT, 3)}${line('M50 20v20', 6, '#ffd23a')}`),
  heart: svg(`${part('M50 92C20 70 4 50 8 30c4-20 30-24 42-4 12-20 38-16 42 4 4 20-12 40-42 62z', '#5a22d8', 6)}${part('M50 34l8 16 14 2-12 10 4 16-14-10-14 10 4-16-12-10 14-2z', '#ff4fe8', 4)}`),
  crown: svg(`${part('M8 30l22 20L50 12l20 38 22-20-8 52H16z', '#ffc62a', 6)}<circle cx="50" cy="66" r="9" fill="#ff2fd0" stroke="${OUT}" stroke-width="4"/><circle cx="28" cy="68" r="6" fill="#5cffe0" stroke="${OUT}" stroke-width="4"/><circle cx="72" cy="68" r="6" fill="#5cffe0" stroke="${OUT}" stroke-width="4"/>`),
  feather: svg(`${part('M82 6C50 8 22 30 20 66l-8 24 8 4 9-20c34 0 54-24 53-68z', '#2c2440', 6)}${line('M24 78C32 52 48 34 70 20', 5, '#b98cff')}${line('M40 54l-14-4M52 40l-14-8M38 62l18 6M52 48l18 4', 4, '#6a5a9c')}`),
  halo: svg(`<path d="M50 20c26 0 42 12 42 28S76 78 58 80l4-14c10-2 16-8 16-16 0-10-12-16-28-16S22 40 22 50c0 6 4 12 12 14l-8 12C14 70 8 60 8 48c0-16 16-28 42-28z" fill="#ffd84a" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>${line('M22 40c6-8 16-11 26-11', 5, '#fff7c4')}${part('M40 74l8-8 4 12-8 8z', '#ffd84a')}`),
  sun: svg(`${part('M50 2l9 18 18-10-1 21 21 1-11 18 11 18-21 1 1 21-18-10-9 18-9-18-18 10 1-21-21-1 11-18L3 32l21-1-1-21 18 10z', '#ffb02e', 6)}${part('M50 74C32 62 26 52 28 42c2-11 17-13 22-2 5-11 20-9 22 2 2 10-4 20-22 32z', '#ff4f6a', 5)}${line('M36 44c0-4 2-6 6-6', 4, '#ffd0d8')}`),
}
const itemUnknown = svg(`${part('M16 16h68v68H16z', '#3b4258', 6)}${line('M38 42c0-16 25-16 25 0 0 10-12 9-12 19M51 73v1', 9, '#9aa6c8')}`)

/** Egg `id`: the same one as in the lobby. */
const eggSvg = (id) => svg(eggArt(id))

/** Pet `id`: the same blocks as the one that walks behind you. */
const petSvg = (id) => svg(petArt(id))
/** A fox looking at you: the Pets button. */
const pets = svg(
  `<g fill="${OUT}" stroke="${OUT}" stroke-width="11" stroke-linejoin="round"><path d="M12 8h18v12h8v8h24v-8h8V8h18v26h4v36H82v12H68v10H32V82H18V70H8V34h4z"/></g>
  <path d="M12 8h18v12h8v8h24v-8h8V8h18v26h4v36H82v12H18V70H8V34h4z" fill="#ff7a2c"/>
  <path d="M12 8h12v10H12zM76 8h12v10H76z" fill="#8a2f1c"/><path d="M19 18h9v14h-9zM72 18h9v14h-9z" fill="#ffc0a0"/>
  <path d="M43 28h14v18H43z" fill="#d8481c"/><path d="M8 58h24v8h36v-8h24v12H82v12H68v10H32V82H18V70H8z" fill="#fff0da"/>
  <path d="M22 44h16v18H22zM62 44h16v18H62z" fill="#fff"/><path d="M29 46h9v14h-9zM62 46h9v14h-9z" fill="${OUT}"/><path d="M31 47h4v5h-4zM64 47h4v5h-4z" fill="#fff"/>
  <path d="M42 64h16v9H42z" fill="${OUT}"/><path d="M48 73h4v7h-4z" fill="${OUT}"/>`,
)
const petUnknown = svg(
  `<path d="M58 30L80 8l6 34zM42 30L20 8l-6 34z" fill="#3b4258" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/><rect x="14" y="26" width="72" height="66" rx="18" fill="#3b4258" stroke="${OUT}" stroke-width="6"/>
  <path d="M38 50c0-16 25-16 25 0 0 10-12 9-12 19M51 81v1" fill="none" stroke="#9aa6c8" stroke-width="9" stroke-linecap="round"/>`,
)

/** A chunky cog for Settings. */
const settingsTeeth = Array.from({ length: 8 }, (_, i) => `<rect x="42" y="6" width="16" height="20" rx="4" transform="rotate(${i * 45} 50 50)"/>`).join('')
const settings = svg(
  `<g fill="url(#se-g)" stroke="${OUT}" stroke-width="5" stroke-linejoin="round">${settingsTeeth}<circle cx="50" cy="50" r="31"/></g>
  <g fill="url(#se-g)">${settingsTeeth}</g>
  <circle cx="50" cy="50" r="27" fill="url(#se-g)"/>
  <circle cx="50" cy="50" r="12" fill="#2c344d" stroke="${OUT}" stroke-width="5"/>
  <path d="M30 40c3-7 9-12 16-13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`,
  vgrad('se-g', [
    [0, '#e8eef6'],
    [1, '#9aa6b8'],
  ]),
)

const close = svg(
  `<path d="M24 24l52 52M76 24L24 76" stroke="${OUT}" stroke-width="22" stroke-linecap="round"/>
  <path d="M24 24l52 52M76 24L24 76" stroke="#fff" stroke-width="11" stroke-linecap="round"/>`,
)

const arrowDown = svg(
  `<path d="M36 8h28v40h20L50 90 16 48h20z" fill="#ffffff" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>`,
)

const check = svg(
  `<path d="M16 52l22 22 46-48" fill="none" stroke="${OUT}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M16 52l22 22 46-48" fill="none" stroke="#5cf064" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>`,
)

const SPEAKER = `<path d="M14 38h16l22-18v60L30 62H14z" fill="url(#sp-g)" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M20 44h8" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`
const SPEAKER_GRADIENT = vgrad('sp-g', [
  [0, '#ffffff'],
  [1, '#c7d3e3'],
])

const sound = svg(
  `${SPEAKER}
  <path d="M62 38c6 7 6 17 0 24M72 30c11 11 11 29 0 40" fill="none" stroke="${OUT}" stroke-width="12" stroke-linecap="round"/>
  <path d="M62 38c6 7 6 17 0 24M72 30c11 11 11 29 0 40" fill="none" stroke="#7fe2ff" stroke-width="5" stroke-linecap="round"/>`,
  SPEAKER_GRADIENT,
)

const soundOff = svg(
  `${SPEAKER}
  <path d="M62 38l22 24M84 38L62 62" stroke="${OUT}" stroke-width="13" stroke-linecap="round"/>
  <path d="M62 38l22 24M84 38L62 62" stroke="#ff5a5a" stroke-width="6" stroke-linecap="round"/>`,
  SPEAKER_GRADIENT,
)


/** A chunky lightning bolt, glossy yellow with a white shine. */
const bolt = svg(
  `<path d="M58 6L18 56h24l-8 38 48-54H56z" fill="url(#bo-g)" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M52 16L28 48" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>`,
  vgrad('bo-g', [
    [0, '#fffbd0'],
    [0.45, '#ffd21f'],
    [1, '#ff8a00'],
  ]),
)

/** The shop: a pink crate with a handle. */
const shop = svg(
  `<path d="M30 40L62 8l12 8-20 30" fill="none" stroke="${OUT}" stroke-width="13" stroke-linejoin="round"/>
  <path d="M30 40L62 8l12 8-20 30" fill="none" stroke="#ff6a94" stroke-width="5" stroke-linejoin="round"/>
  <path d="M8 34l42-14 42 14-7 44-35 16-35-16z" fill="url(#sh-g)" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M8 34l42 16 42-16M50 50v44" fill="none" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M8 34l42-14 42 14-42 16z" fill="#7a1236" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>
  <path d="M20 50l4 24M34 56l2 26" stroke="#ff9ab8" stroke-width="5" stroke-linecap="round" opacity=".7"/>`,
  vgrad('sh-g', [
    [0, '#ff4f80'],
    [1, '#b8174c'],
  ]),
)

/** A tear-off calendar; the day's number is written on it by the HUD. */
const calendar = svg(
  `<rect x="10" y="16" width="80" height="78" rx="12" fill="#ffffff" stroke="${OUT}" stroke-width="6"/>
  <path d="M10 28c0-7 5-12 12-12h56c7 0 12 5 12 12v14H10z" fill="url(#cl-r)" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <g fill="#e6edf5" stroke="${OUT}" stroke-width="4"><rect x="24" y="6" width="9" height="20" rx="4"/><rect x="45" y="6" width="9" height="20" rx="4"/><rect x="66" y="6" width="9" height="20" rx="4"/></g>`,
  vgrad('cl-r', [
    [0, '#ff6b6b'],
    [1, '#d91c3a'],
  ]),
)

const gift = svg(
  `<rect x="14" y="44" width="72" height="48" rx="6" fill="#e0302f" stroke="${OUT}" stroke-width="6"/>
  <rect x="8" y="30" width="84" height="20" rx="6" fill="#ff5a4a" stroke="${OUT}" stroke-width="6"/>
  <path d="M42 30h16v62H42z" fill="#ffd52a" stroke="${OUT}" stroke-width="5"/>
  <path d="M50 30C36 30 22 24 26 13s20-3 24 17c4-20 20-28 24-17s-10 17-24 17z" fill="#ffd52a" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M22 54v28" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>`,
)

const lock = svg(
  `<path d="M28 46V32c0-28 44-28 44 0v14" fill="none" stroke="${OUT}" stroke-width="16"/>
  <path d="M28 46V32c0-28 44-28 44 0v14" fill="none" stroke="#dfe6ef" stroke-width="7"/>
  <rect x="16" y="44" width="68" height="48" rx="10" fill="#ffbe35" stroke="${OUT}" stroke-width="6"/>
  <path d="M50 60v14" stroke="${OUT}" stroke-width="9" stroke-linecap="round"/>`,
)

/** Daily quests: a list, two of three ticked. */
const quest = svg(
  `<rect x="14" y="14" width="72" height="80" rx="10" fill="#b9763a" stroke="${OUT}" stroke-width="6"/>
  <rect x="24" y="24" width="52" height="60" rx="4" fill="#fffaf0" stroke="${OUT}" stroke-width="4"/>
  <rect x="36" y="6" width="28" height="18" rx="6" fill="#dfe6ef" stroke="${OUT}" stroke-width="5"/>
  <path d="M52 40h16M52 56h16M52 72h16" stroke="#8a93a6" stroke-width="6" stroke-linecap="round"/>
  <path d="M31 39l5 5 8-9M31 55l5 5 8-9" fill="none" stroke="#21b83c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M32 72h9" stroke="#ff6a3a" stroke-width="7" stroke-linecap="round"/>`,
)

/** A stage to reach: the chequered flag. */
const flag = svg(
  `<path d="M20 8v86" stroke="${OUT}" stroke-width="13" stroke-linecap="round"/><path d="M20 8v86" stroke="#d9a25a" stroke-width="5" stroke-linecap="round"/>
  <path d="M24 12c22-10 40 10 66 0v46c-26 10-44-10-66 0z" fill="#ffffff" stroke="${OUT}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M27 14c5-2 9-2 13-2v14c-4 0-8 0-13 2zM56 14c5 2 10 3 16 3v14c-6 0-11-1-16-3zM40 26c5 0 10 1 16 2v14c-6-2-11-3-16-3zM72 31c5 0 10-1 15-2v14c-5 2-10 2-15 2zM27 42c5-2 9-3 13-3v14c-4 0-8 0-13 2zM56 42c5 2 10 3 16 3v14c-6 0-11-1-16-4z" fill="${OUT}"/>`,
)

/** The emotes' faces, flat colours only. */
const face = (color, features) =>
  svg(`<circle cx="50" cy="51" r="44" fill="${color}" stroke="${OUT}" stroke-width="6"/>
  <path d="M22 48c3-9 9-15 17-18" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>${features}`)
const EYES = `<g fill="${OUT}"><circle cx="37" cy="52" r="6"/><circle cx="63" cy="52" r="6"/></g>`
const SHUT = line('M30 54c3-6 11-6 14 0M56 54c3-6 11-6 14 0')
const MOUTH = `<path d="M30 63h40c0 14-9 22-20 22s-20-8-20-22z" fill="#8c1230" stroke="${OUT}" stroke-width="5" stroke-linejoin="round"/>`
const EMOTE_SVGS = {
  hi: face('#8fe04c', `${EYES}${line('M36 68c7 9 21 9 28 0')}`),
  laugh: face('#ffd63a', `${SHUT}${MOUTH}<path d="M38 80c7-7 17-7 24 0-7 6-17 6-24 0z" fill="#ff6f8d"/>`),
  dance: face('#ff8ad0', `${EYES}${MOUTH}${line('M84 34V60M84 34l10 4', 5)}<ellipse cx="80" cy="61" rx="7" ry="5" fill="${OUT}"/>`),
  roll: face('#66c6ff', `${line('M44 52a7 7 0 1 1-7-7a4 4 0 1 1 0 7M70 52a7 7 0 1 1-7-7a4 4 0 1 1 0 7', 4)}<circle cx="50" cy="73" r="8" fill="#8c1230" stroke="${OUT}" stroke-width="5"/>`),
  cry: face('#7fb2ff', `${SHUT}${line('M36 78c7-10 21-10 28 0')}<path d="M32 60c-8 11-6 18 0 18s8-7 0-18zM68 60c-8 11-6 18 0 18s8-7 0-18z" fill="#e3f4ff" stroke="${OUT}" stroke-width="3"/>`),
  angry: face('#ff5a4a', `${EYES}${line('M27 40l17 8M73 40l-17 8', 7)}${line('M34 76l8-7 8 7 8-7 8 7')}`),
  sleep: face('#b79bff', `${line('M30 53c4 5 10 5 14 0M56 53c4 5 10 5 14 0')}<circle cx="50" cy="72" r="6" fill="#4b2a96" stroke="${OUT}" stroke-width="4"/>${line('M74 24h14L74 40h14', 9)}${line('M74 24h14L74 40h14', 4, '#fff')}`),
  toot: face('#b6d64a', `${line('M30 52h14')}<circle cx="63" cy="52" r="6" fill="${OUT}"/>${line('M38 72c8 6 18 4 24-4')}<g fill="#e9f7b0" stroke="${OUT}" stroke-width="4"><circle cx="84" cy="80" r="11"/><circle cx="70" cy="88" r="8"/></g>`),
}

/** Icons that come in sets: `<set>:<id>`. */
const SETS = { scythe: scytheSvg, egg: eggSvg, pet: petSvg, item: (id) => ITEM_SVGS[id], aura: auraSvg, emote: (id) => EMOTE_SVGS[id] }

export const ICON_SVGS = { friends, rift, battle, trophy, wins: trophy, corruption, scythes, damage, speed, luck, heart, skull, boss, chest, items, itemUnknown, auras, skip, home, egg: eggSvg('shadow'), pets, petUnknown, bolt, shop, calendar, gift, lock, settings, close, arrowDown, check, sound, soundOff, quest, flag }

const urlCache = new Map()

/** `data:` URL for an icon name, or `scythe:<id>`, `egg:<id>`, `pet:<id>`, `item:<id>`, `aura:<id>` or `emote:<id>`. */
export function iconUrl(name) {
  if (IMAGE_ICONS[name]) return IMAGE_ICONS[name]
  let url = urlCache.get(name)
  if (url) return url
  const [kind, id] = name.split(':')
  const markup = id ? SETS[kind](id) : ICON_SVGS[name]
  if (!markup) return null
  url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  urlCache.set(name, url)
  return url
}
