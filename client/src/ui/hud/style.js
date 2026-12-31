/**
 * Shared HUD styling. Sizes are in reference-layout pixels (a 1920x1080 screen) and
 * scaled by the --px CSS variable, so the whole HUD keeps its proportions on any screen.
 */

/** `u(48)` -> a CSS length equal to 48 reference pixels. */
export const u = (n) => `calc(var(--px) * ${n})`

/** For lettering only (see index.css). */
export const GRADIENTS = {
  gold: 'linear-gradient(180deg, #fff3a0 0%, #ffd23a 50%, #ffab1a 100%)',
  /** Along the line, as LEVEL UP! has it. */
  rainbow: 'linear-gradient(90deg, #c77dff 0%, #6f8cff 18%, #4fd8ff 34%, #5dff8a 50%, #ffe45c 66%, #ff9a4c 82%, #ff6ad5 100%)',
  pink: 'linear-gradient(180deg, #ffc4f6 0%, #e88cff 55%, #b06cff 100%)',
}

/** Buttons, cards and bars: flat, like toy bricks (and like index.css asks for). */
export const COLORS = {
  yellow: '#ffc928',
  purple: '#9450e6',
  tan: '#d98638',
  blue: '#3f86ee',
  magenta: '#b3155c',
  red: '#e6454f',
  orange: '#ee8a34',
  cyan: '#3fc6f5',
  green: '#6fd62a',
  pink: '#e0218a',
  grey: '#8f93a6',
  slate: '#4b4468',
  gold: '#f0b428',
}

/** What every button and bar is outlined with. */
export const INK = '#17121f'
export const line = (n = 4) => `${u(n)} solid ${INK}`

/** The studded face of a brick, from a colour. */
export const brick = (face) => ({ backgroundColor: face, backgroundImage: 'var(--studs)' })

/** The dark see-through plate behind numbers, and behind the guide. */
export const PLATE = 'rgba(24, 18, 34, 0.66)'
/** The solid dark bar behind the level. */
export const BAR = '#221c30'
