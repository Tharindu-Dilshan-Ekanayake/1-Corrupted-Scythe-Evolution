import { create } from 'zustand'

import { TUTORIAL } from '@shared/balance'
import { knobValues } from '@shared/knobs'
import { createProfile, createSession, guideDone } from '@shared/logic'

/**
 * Everything the UI renders from. Written by the network layer (profile, events) and
 * the 10 Hz game ticker (where you are, your fight) - never from a frame loop.
 *
 * Components must select narrowly (`useGame((s) => s.profile.wins)`), so a swing
 * re-renders the level bar and nothing else.
 */

/** Players in one room (server/src/rooms/GameRoom.js MAX_CLIENTS). */
export const MAX_PLAYERS = 12

let ids = 0
/** A number of its own for everything that's shown once: its key, and so its animation, is new each time. */
const next = () => (ids += 1)

/** Lines of loot on screen at once. */
const MAX_LOOT = 3

export const useGame = create((set) => ({
  /** Authoritative copy of the player's save, as last sent by the server. */
  profile: createProfile('local', 'Player'),
  /** Per-connection state: session start, claimed playtime rewards. */
  session: createSession(Date.now()),
  /** True once the first real profile has arrived. */
  profileLoaded: false,
  /** True once the 3D scene is up; non-essential start-up work waits for it. */
  playable: false,
  /** True once you stand in a room (or play offline): the loading screen stays until then. */
  arrived: false,

  net: {
    /** 'connecting' | 'online' | 'offline' | 'replaced' */
    mode: 'connecting',
    lobbyId: null,
    /** Short code friends join with, for private lobbies. */
    code: null,
    isPrivate: false,
    players: 1,
    maxPlayers: MAX_PLAYERS,
    message: null,
  },
  leaderboards: null,
  /** What a Boxity event may change (shared/knobs.js), as it is now. */
  knobs: knobValues(),

  /** Where you are: at which scythe, egg or training pen, in which stage (-1 = none), at the friends' portal, or `away`: 'arena', 'rift' or 'battle' ('' = in none). */
  /** Where the server last put you, { x, z }: what's there has to be there at once (world/Stages.jsx). */
  landed: null,
  zone: { stand: -1, egg: -1, pen: -1, stage: -1, friends: false, away: '' },
  /** Stages cleared, foes left in the one you're at (-1: nobody to fight), and its boss. */
  fight: { open: 0, left: -1, boss: null },
  health: { hp: 100, max: 100 },
  /** You're down: { stage, until (Date.now()), revive, skip }. */
  down: null,
  /** The room's boss: { up, kind, hp, max, at }, `at` when it comes or goes (Date.now()). */
  boss: null,
  /** Its last move (shared/boss.js): { act, at, id }, `at` when it lands, or for 'dizzy' when that's over (Date.now()). */
  bossAct: null,
  /** Who is with friends now: how many in the Rift and how deep, how many in the battle. */
  friends: { rift: 0, depth: 0, battle: 0 },
  /** The Rift you're in: { depth, kind, boss, at }, `at` when they come (Date.now()), 0 once they're there. */
  rift: null,
  /** The battle you're in: { phase, at, you, list: [{ id, score, share, down }] }. */
  battle: null,
  /** Knocked out in it, up again in a moment: { by }. */
  ko: null,

  /** Which modal panel is open: 'rebirth' | 'daily' | 'gifts' | 'store' | ... */
  panel: null,
  /** What your scythe drank while you were gone: { ms, gain, from, to }. */
  away: null,

  /** The opening film is running (game/film.js). */
  film: false,
  /** An egg just opened: { egg, pet, isNew, count }. */
  hatched: null,
  /** An aura just rolled: { id, isNew }. */
  rolled: null,
  /** The big words in the middle: { kind: 'clear' | 'scythe' | 'rebirth' | 'won' | 'boss' | 'victory' | 'defeat', ... }. */
  banner: null,
  /** The last level-up: { to, id }. */
  levelUp: null,
  /** What was just picked up, newest first: [{ id, from, wins, gain, item }]. */
  loot: [],
  /** A quest just finished. */
  questDone: null,
  /** A short line at the top: { text, id }. */
  toast: null,

  // --- Actions -----------------------------------------------------------------

  setProfile: (profile, session) => set((s) => ({ profile, session: session || s.session, profileLoaded: true })),
  patchProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
  setNet: (patch) => set((s) => ({ net: { ...s.net, ...patch } })),
  setKnobs: (knobs) => set({ knobs }),
  setZone: (zone) => set({ zone }),
  setLanded: (landed) => set({ landed }),
  setFight: (fight) => set({ fight }),
  setHealth: (health) => set({ health }),
  setDown: (down) => set({ down }),
  setBoss: (boss) => set({ boss }),
  setBossAct: (bossAct) => set({ bossAct }),
  setFriends: (friends) => set({ friends }),
  setRift: (rift) => set({ rift }),
  setBattle: (battle) => set({ battle }),
  setKo: (ko) => set({ ko }),
  setPlayable: () => set({ playable: true }),
  setArrived: (arrived) => set({ arrived }),
  setLeaderboards: (leaderboards) => set({ leaderboards }),

  openPanel: (panel) => set({ panel }),
  closePanel: () => set({ panel: null }),
  togglePanel: (panel) => set((s) => ({ panel: s.panel === panel ? null : panel })),

  setAway: (away) => set({ away, panel: 'away' }),
  setFilm: (film) => set({ film }),
  setHatched: (hatched) => set({ hatched: hatched && { ...hatched, id: next() } }),
  setRolled: (rolled) => set({ rolled: rolled && { ...rolled, key: next() } }),
  showBanner: (banner) => set({ banner: { ...banner, key: next() } }),
  clearBanner: () => set({ banner: null }),
  showLevelUp: (to) => set({ levelUp: { to, id: next() } }),
  clearLevelUp: () => set({ levelUp: null }),
  addLoot: (line) => set((s) => ({ loot: [{ ...line, id: next() }, ...s.loot].slice(0, MAX_LOOT) })),
  dropLoot: (id) => set((s) => ({ loot: s.loot.filter((l) => l.id !== id) })),
  showQuestDone: (quest) => set({ questDone: { ...quest, id: next() } }),
  clearQuestDone: () => set({ questDone: null }),
  showToast: (text) => set({ toast: { text, id: next() } }),
  clearToast: () => set({ toast: null }),
}))

/** Non-reactive snapshot for timers and non-React code. */
export const getGame = () => useGame.getState()

/**
 * The guide's step for a new player, or null: when it's over, and until the save has
 * arrived - somebody who has played before mustn't be greeted as if they were new.
 */
export const guideStep = (s) => (s.profileLoaded && TUTORIAL[s.profile.tutorialStep]) || null
export const guideOver = (s) => guideDone(s.profile)
/** Something has the whole screen. */
export const busyScreen = (s) => s.film || s.hatched !== null || s.rolled !== null || s.down !== null
