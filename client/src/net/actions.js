/**
 * Player intents. The UI never changes game state itself: it calls one of these, the
 * authority (the Colyseus room, or the offline stand-in) validates it, and the result
 * comes back as an updated profile or an event.
 */

let transport = null

/** Installs the active connection: `{ send(type, payload) }`. */
export function setTransport(next) {
  transport = next
}

export function send(type, payload) {
  if (!transport) return
  transport.send(type, payload)
}

export const actions = {
  swing: () => send('swing'),
  special: () => send('special'),
  /** Down: up again for Wins, on through the wall for more, or home. */
  revive: () => send('revive'),
  skip: () => send('skip'),
  giveUp: () => send('giveUp'),
  home: () => send('home'),
  /** Takes a scythe you own in your hand. */
  use: (id) => send('use', { id }),
  /** Opens egg `id`, standing at it. */
  hatch: (id) => send('hatch', { id }),
  /** Buys the training zone you're standing in. */
  zone: (index) => send('zone', { index }),
  /** Takes pet `id` along or leaves it; without one, the three strongest. */
  pet: (id) => send('pet', { id }),
  /** Puts item `id` on or off; without one, the best. */
  gear: (id) => send('gear', { id }),
  rollAura: () => send('rollAura'),
  /** Shows aura `id`; '' for none. */
  aura: (id) => send('aura', { id }),
  /** Buys `sku` (balance.js PRODUCTS) with Wins. */
  buy: (sku) => send('buy', { sku }),
  rebirth: () => send('rebirth'),
  /** To the room's boss, from wherever you are. */
  boss: () => send('boss'),
  /** Into the Rift, side by side with whoever is there; and into the fight against each other. */
  rift: () => send('rift'),
  battle: () => send('battle'),
  claimDaily: () => send('claimDaily'),
  claimPlaytime: (index) => send('claimPlaytime', { index }),
  /** Collects today's quest `index`, or the bonus after the last. */
  claimQuest: (index) => send('claimQuest', { index }),
  /** A rewarded ad Bloxity says was watched; the server verifies the token. */
  adReward: (placement, rewardToken) => send('adReward', { placement, rewardToken }),
}
