/**
 * How each aura looks: a circle of signs on the ground and a blaze of soft light that licks up round you.
 * Slashes.jsx draws them, ui/auraIcon.js draws the same ones flat. In the order of AURAS
 * (shared/balance.js), each a little more than the last.
 *
 * - `line` and `back`: the circle's lines and what's under them; `flame`: from its edge to its heart
 * - `rays`: thorns round the middle; `star`: points of the star between them (0 = none); `twist`: how far it all winds
 * - `licks`: how many tongues the blaze has; `tall`; `spark`: what rises (SPARK)
 * Always light and round: dark or thin ones look like grass growing out of whoever wears them.
 */
export const SPARK = { NONE: 0, SQUARE: 1, BUBBLE: 2, DIAMOND: 3, BOLT: 4 }

export const AURA_LOOKS = {
  shade: { line: '#0b0914', back: '#8f98c4', flame: ['#4a4f8c', '#aab4f0'], rays: 14, star: 0, twist: 0, licks: 3, tall: 0.92, spark: SPARK.NONE },
  frost: { line: '#eaffff', back: '#2a7fd0', flame: ['#3fb0ff', '#d6fbff'], rays: 6, star: 6, twist: 0, licks: 3, tall: 0.92, spark: SPARK.DIAMOND },
  toxic: { line: '#b6ff3a', back: '#14591e', flame: ['#35c930', '#e2ff6a'], rays: 8, star: 0, twist: 1.6, licks: 3, tall: 0.94, spark: SPARK.BUBBLE },
  ember: { line: '#ffb52e', back: '#a8240c', flame: ['#ff4a14', '#ffd84a'], rays: 16, star: 0, twist: 0.5, licks: 4, tall: 0.94, spark: SPARK.SQUARE },
  storm: { line: '#fff79a', back: '#3b3fb8', flame: ['#5a7bff', '#e6f0ff'], rays: 8, star: 8, twist: 0, licks: 4, tall: 0.96, spark: SPARK.BOLT },
  crimson: { line: '#ff2a44', back: '#2c0410', flame: ['#e0142e', '#ff8a6a'], rays: 10, star: 5, twist: 0, licks: 4, tall: 0.96, spark: SPARK.SQUARE },
  royal: { line: '#ffe27a', back: '#8a4a06', flame: ['#ffae1a', '#fff6b0'], rays: 24, star: 8, twist: 0, licks: 4, tall: 0.98, spark: SPARK.DIAMOND },
  void: { line: '#c78bff', back: '#16063c', flame: ['#7a34ff', '#d8a8ff'], rays: 7, star: 0, twist: 3.4, licks: 4, tall: 1, spark: SPARK.DIAMOND },
  corrupted: { line: '#ff5af0', back: '#0c2a5e', flame: ['#d92cff', '#ffb4fa'], rays: 12, star: 6, twist: 0.8, licks: 5, tall: 1.06, spark: SPARK.SQUARE },
}
