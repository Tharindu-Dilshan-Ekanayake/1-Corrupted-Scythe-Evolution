/**
 * How each aura looks: a circle of signs on the ground and flames that stand up behind you.
 * Slashes.jsx draws them, ui/auraIcon.js draws the same ones flat. In the order of AURAS
 * (shared/balance.js), each a little more than the last.
 *
 * - `line` and `back`: the circle's lines and what's under them; `flame`: from its edge to its heart
 * - `rays`: thorns round the middle; `star`: points of the star between them (0 = none); `twist`: how far it all winds
 * - `spikes`: how many flames; `soft`: 0 = splinters, 1 = fire; `tall`; `spark`: what rises (SPARK)
 */
export const SPARK = { NONE: 0, SQUARE: 1, BUBBLE: 2, DIAMOND: 3, BOLT: 4 }

export const AURA_LOOKS = {
  shade: { line: '#0b0914', back: '#8f98c4', flame: ['#07060d', '#3a3f60'], rays: 14, star: 0, twist: 0, spikes: 9, soft: 0.15, tall: 0.92, spark: SPARK.NONE },
  frost: { line: '#eaffff', back: '#2a7fd0', flame: ['#58c8ff', '#f2ffff'], rays: 6, star: 6, twist: 0, spikes: 7, soft: 0, tall: 0.92, spark: SPARK.DIAMOND },
  toxic: { line: '#b6ff3a', back: '#14591e', flame: ['#2fae2a', '#d8ff5a'], rays: 8, star: 0, twist: 1.6, spikes: 7, soft: 1, tall: 0.94, spark: SPARK.BUBBLE },
  ember: { line: '#ffb52e', back: '#a8240c', flame: ['#ff4a14', '#ffe066'], rays: 16, star: 0, twist: 0.5, spikes: 6, soft: 1, tall: 0.94, spark: SPARK.SQUARE },
  storm: { line: '#fff79a', back: '#3b3fb8', flame: ['#5a7bff', '#ffffff'], rays: 8, star: 8, twist: 0, spikes: 9, soft: 0.1, tall: 0.96, spark: SPARK.BOLT },
  crimson: { line: '#ff2a44', back: '#2c0410', flame: ['#1c020a', '#ff2440'], rays: 10, star: 5, twist: 0, spikes: 9, soft: 0.25, tall: 0.96, spark: SPARK.SQUARE },
  royal: { line: '#ffe27a', back: '#8a4a06', flame: ['#ffae1a', '#fffbe0'], rays: 24, star: 8, twist: 0, spikes: 7, soft: 0, tall: 0.98, spark: SPARK.DIAMOND },
  void: { line: '#c78bff', back: '#16063c', flame: ['#14042e', '#9a3cff'], rays: 7, star: 0, twist: 3.4, spikes: 8, soft: 0.7, tall: 1, spark: SPARK.DIAMOND },
  corrupted: { line: '#ff5af0', back: '#0c2a5e', flame: ['#1a0426', '#ff3fe0'], rays: 12, star: 6, twist: 0.8, spikes: 11, soft: 0.2, tall: 1.06, spark: SPARK.SQUARE },
}
