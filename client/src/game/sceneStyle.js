/**
 * The scene's whole look in one place: a blue sky over a purple stone plaza, lime lawns, red
 * brick walls and a white castle gate; behind it the stages, each in its own colours.
 *
 * Colours are sRGB hex, exactly as you would pick them in an image editor.
 *
 * Light intensities are three.js physical units: a light of intensity PI (~3.14) lights
 * a surface facing it to its full colour. The sky fill plus the sun add up to a little
 * over that on the ground, which keeps the colours vivid without tone mapping.
 */

/** (skyColor and fogColor in shared/knobs.js start from the same two.) */
export const SKY = {
  top: '#2f9df0',
  /** At eye level. Fog uses the same colour, so far walls melt into the sky. */
  horizon: '#b4e4fa',
}
/** What the sky turns to further in, from stage `from` on (0 = the first). */
export const DEEP_SKIES = [
  { from: 21, top: '#f0a040', horizon: '#ffe6b4' },
  { from: 18, top: '#5cb4ff', horizon: '#f4f8ff' },
  { from: 15, top: '#1a0838', horizon: '#5a1f9a' },
  { from: 12, top: '#5a1020', horizon: '#f08a6a' },
  { from: 8, top: '#5a8ee0', horizon: '#dcecff' },
  { from: 5, top: '#38b0e8', horizon: '#c4f4dc' },
  { from: 2, top: '#3a90e4', horizon: '#c0dcf4' },
]

/** And over the places for friends, by `zone.away`. */
export const FAR_SKIES = {
  rift: { top: '#12062e', horizon: '#4a2a9a' },
  battle: { top: '#3a8ef0', horizon: '#ffe2b0' },
}

export const LIGHTS = {
  hemiSky: '#f0f2ff',
  hemiGround: '#9a90b8',
  hemiIntensity: 2.1,
  sunColor: '#fff4dc',
  sunIntensity: 1.75,
  /** From the south-west and high up: what you face looking north is in the light. */
  sunDirection: [-0.42, 0.78, 0.55],
  shadowSoftness: 2,
  shadowIntensity: 0.5,
}

export const PALETTE = {
  lawn: '#aef022',
  /** Grass along the tops of walls. */
  lip: '#46c832',
  brick: '#c0593a',
  /** The plaza, and the dark kerbs round everything on it. */
  plaza: '#9484ea',
  kerb: '#3b2f9e',
  kerbDark: '#2a2274',
  castle: '#e4eafa',
  castleDark: '#b9c4e4',
  timber: '#6b3f24',
  plaster: '#fff6e4',
  roofRed: '#f2542e',
  roofBlue: '#2a4aa0',
  glass: '#5fd4ff',
  gold: '#ffd21f',
  dark: '#241f3a',
  stone: '#a9aec6',
  wood: '#b9793a',
  trunk: '#7a4a24',
  leaf: '#5ed83a',
  leafDark: '#45bd2c',
  brickDark: '#9a4228',
  violet: '#a53cf2',
  violetDark: '#8a28d8',
  crystal: '#3fd8ff',
  pink: '#ff6ae0',
  lamp: '#ffe45c',
  arrow: '#36c8ff',
}
