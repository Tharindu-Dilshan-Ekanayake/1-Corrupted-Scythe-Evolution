import { SCYTHES } from '@shared/balance'
import { isZoneOpen } from '@shared/logic'

/** The card for where you stand: 'egg', 'zone' (a training zone still shut), 'friends' (their portal), or null. E is for its button then. */
export function cardOf({ zone, profile }) {
  if (zone.friends) return 'friends'
  if (zone.egg >= 0) return 'egg'
  return zone.pen >= 0 && !isZoneOpen(profile, zone.pen) ? 'zone' : null
}

/** You have the Wins for the next scythe. */
export const canBuyScythe = ({ scythes, wins }) => wins >= (SCYTHES.find((s) => !scythes.includes(s.id))?.price ?? Infinity)
