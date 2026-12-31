/**
 * Daily quests: three a day, the same three for everyone. What's done of them is kept in the
 * save (`profile.quests`); session.js counts.
 */

/** A day's quests, and what each finished one pays, in the Wins of your best stage. */
export const QUESTS_A_DAY = 3
export const QUEST_PRIZE = { wins: 15, stages: 1.5 }
/** And once all three are claimed: this much on top, with a boost. */
export const QUEST_BONUS = { wins: 50, stages: 4, boost: 'wins', ms: 10 * 60 * 1000 }

const KINDS = {
  swing: { icon: 'corruption', goal: 400, text: (n) => `Swing your scythe ${n} times` },
  kill: { icon: 'skull', goal: 40, text: (n) => `Defeat ${n} enemies` },
  clear: { icon: 'flag', goal: 15, text: (n) => `Beat ${n} stages` },
  boss: { icon: 'boss', goal: 4, text: (n) => `Defeat ${n} bosses` },
  train: { icon: 'damage', goal: 5, text: (n) => `Train ${n} minutes in a training zone` },
  item: { icon: 'items', goal: 8, text: (n) => `Collect ${n} items` },
  hatch: { icon: 'egg', goal: 3, text: (n) => `Hatch ${n} eggs` },
  rift: { icon: 'friends', goal: 5, text: (n) => `Clear ${n} depths of the Rift` },
  gifts: { icon: 'gift', goal: 3, text: (n) => `Open ${n} free gifts` },
}

export const questText = ({ kind, goal }) => KINDS[kind].text(goal)
export const questIcon = ({ kind }) => KINDS[kind].icon

export const noQuests = () => ({ day: -1, list: [], bonus: false })

/** Day `day`'s quests. */
export function rollQuests(day) {
  const kinds = Object.keys(KINDS)
  const list = []
  // Each day picks from what's left; the multipliers only shuffle.
  for (let i = 0, seed = day * 7919 + 13; i < QUESTS_A_DAY; i += 1, seed = (seed * 31 + 17) % 1_000_003) {
    const [kind] = kinds.splice(seed % kinds.length, 1)
    list.push({ kind, goal: KINDS[kind].goal, done: 0, claimed: false })
  }
  return { day, list, bonus: false }
}

/** Saved quests, or none if anything about them is off. */
export function cleanQuests(raw) {
  const good = (q) => q && Object.hasOwn(KINDS, q.kind) && Number.isInteger(q.goal) && q.goal > 0 && Number.isFinite(q.done) && q.done >= 0
  if (!Number.isInteger(raw?.day) || !Array.isArray(raw.list) || raw.list.length !== QUESTS_A_DAY || !raw.list.every(good)) return noQuests()
  return {
    day: raw.day,
    list: raw.list.map(({ kind, goal, done, claimed }) => ({ kind, goal, done: Math.min(goal, done), claimed: claimed === true })),
    bonus: raw.bonus === true,
  }
}

/** Anything to collect: a finished quest, or the bonus for all of them. */
export const questsReady = ({ list, bonus }) => list.some((q) => q.done >= q.goal && !q.claimed) || (list.length > 0 && !bonus && list.every((q) => q.claimed))
