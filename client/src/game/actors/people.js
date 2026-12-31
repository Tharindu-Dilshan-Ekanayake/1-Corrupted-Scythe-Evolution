/**
 * Those who stand in your way, as far as everything needs to know them: how big (1 is your own
 * size), how tall at that size (m), and what they fall apart into. What they look like is in
 * foeLooks.js, fetched with the stages.
 */
export const LOOKS = {
  thug: { size: 1, tall: 2.6, pieces: ['#27345e', '#d9a585', '#15161f', '#5f4a33'] },
  ghoul: { size: 1, tall: 2.6, pieces: ['#93c7ad', '#2f4150', '#1c2732', '#3fae5c'] },
  brute: { size: 1.55, tall: 2.65, pieces: ['#93c7ad', '#26333f', '#b9f5e2', '#3fae5c'] },
  gravekeeper: { size: 2.1, tall: 2.75, pieces: ['#f08a3c', '#f4f1e6', '#26406e', '#6fa3b4'] },
  ronin: { size: 1, tall: 2.65, pieces: ['#8a1f3e', '#efcdb8', '#232131', '#26305c'] },
  captain: { size: 1.55, tall: 2.8, pieces: ['#8a1f3e', '#1f1d2a', '#2fb3b0', '#ffc23a'] },
  shogun: { size: 2.2, tall: 2.9, pieces: ['#a11f34', '#54697c', '#2fb3b0', '#ffc23a', '#17141f'] },
  acolyte: { size: 1, tall: 2.7, pieces: ['#5b3fb4', '#e4e9f3', '#5d4038', '#29306a'] },
  highacolyte: { size: 1.6, tall: 2.85, pieces: ['#3d34a4', '#1b1e3c', '#dfe8f6', '#3dffa0'] },
  monk: { size: 1, tall: 2.75, pieces: ['#2f5296', '#14131c', '#ff7a2a'] },
  warden: { size: 2.2, tall: 2.95, pieces: ['#6f3fdc', '#d5dbe8', '#17151f', '#e8b12e'] },
  knight: { size: 1, tall: 2.75, pieces: ['#c4182e', '#3a3646', '#ffc93a'] },
  crimsonknight: { size: 1.9, tall: 2.95, pieces: ['#c4182e', '#2a2632', '#ffc93a', '#7c0f22'] },
  wraith: { size: 1, tall: 2.8, pieces: ['#241844', '#100b1e', '#ff4fe8'] },
  herald: { size: 1.95, tall: 3.05, pieces: ['#2c1a5c', '#100b1e', '#ff4fe8', '#c9a0ff'] },
  corruptor: { size: 2.3, tall: 3.1, pieces: ['#1a1220', '#3c0f24', '#ff2f4e', '#ff8a3a'] },
  seraph: { size: 1, tall: 2.85, pieces: ['#ffffff', '#ffc93a', '#cfd8f4', '#8fe8ff'] },
  fallenseraph: { size: 1.95, tall: 2.95, pieces: ['#2c2440', '#ffc93a', '#8a5cff', '#f4f0ff'] },
  archon: { size: 1.05, tall: 2.8, pieces: ['#c9d6f4', '#3a62c8', '#ffb52e', '#7fe4ff'] },
  goldenarchon: { size: 2.15, tall: 3, pieces: ['#ffc93a', '#fff3b8', '#b5721a', '#ff8a3a'] },
  firstreaper: { size: 2.35, tall: 3.1, pieces: ['#f4f0ff', '#ffb02e', '#8c1f3c', '#ffe45c'] },
  chest: { size: 1, tall: 2, pieces: ['#a3632c', '#ffd23a', '#c07a38'] },
}
/** The big ones, by the names in STAGES (shared/balance.js). */
const BOSSES = {
  'Ghoul Brute': 'brute',
  Gravekeeper: 'gravekeeper',
  'Ronin Captain': 'captain',
  'Iron Shogun': 'shogun',
  'High Acolyte': 'highacolyte',
  'Stone Warden': 'warden',
  'Crimson Knight': 'crimsonknight',
  'Void Herald': 'herald',
  'The Corruptor': 'corruptor',
  'Fallen Seraph': 'fallenseraph',
  'Golden Archon': 'goldenarchon',
  'The First Reaper': 'firstreaper',
}
export const bossLook = (name) => BOSSES[name]
/** Which of LOOKS foe `f` is. */
export const lookOf = (f) => (f.boss && BOSSES[f.name]) || f.kind
/** The biggest have their name and their health at the top of the screen only, as nothing fits over their heads. */
export const isGiant = (f) => LOOKS[lookOf(f)].size > 1.8
/** Where the top of `f`'s head is (m). */
export const topOf = (f) => {
  const look = LOOKS[lookOf(f)]
  return look.tall * look.size
}

/** A chest: boxes [x, y, z, w, h, d, colour]. */
export const CHEST_BOXES = [
  [0, 0.5, 0, 1.9, 1, 1.3, '#a3632c'],
  [0, 1.24, 0, 1.96, 0.48, 1.36, '#c07a38'],
  [0, 1, 0, 2, 0.14, 1.4, '#ffd23a'],
  [0.72, 0.76, 0, 0.2, 1.54, 1.42, '#ffd23a'],
  [-0.72, 0.76, 0, 0.2, 1.54, 1.42, '#ffd23a'],
  [0, 0.98, 0.7, 0.36, 0.44, 0.12, '#fff0a0'],
]
/** A rare one in place of its own colours: the lighter it was, the lighter the gold. */
export const GOLD = ['#a86a08', '#f2a81c', '#ffcf3a', '#fff0a0']
