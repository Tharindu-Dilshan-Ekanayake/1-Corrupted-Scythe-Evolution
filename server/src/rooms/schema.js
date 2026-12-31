import { schema, t } from '@colyseus/schema'

/**
 * Synced state, kept deliberately small: only what other players need to draw you.
 * Everything private (Corruption, Wins, passes, boosts...) goes to its owner alone as
 * 'profile' messages, never through the shared state.
 */
export const PlayerState = schema(
  {
    name: t.string(),
    /** Their verified Boxity account id ('' for guests), so chat can be matched to them. */
    uid: t.string(),
    x: t.float32(),
    y: t.float32(),
    z: t.float32(),
    /** Which way they face. */
    rotY: t.float32(),
    /** 'idle' | 'walk' | 'jump' | 'dead' */
    anim: t.string(),
    /** The emote they're doing (shared/emotes.js), '' for none. */
    emote: t.string(),
    /** What their Bloxity avatar wears, as JSON `{ equipped, proportions }` ('' = base). */
    look: t.string(),
    /** The scythe in their hand (balance SCYTHES), and the glow round their feet (AURAS, '' = none). */
    scythe: t.string(),
    aura: t.string(),
    /** Swings and whirls so far, counting round at 256: one more is one to play. */
    swings: t.uint8(),
    whirls: t.uint8(),
    /** The pets with them (balance PETS), as 'a,b,c'. */
    pets: t.string(),
    rebirths: t.uint16(),
    level: t.uint16(),
  },
  'PlayerState',
)

export const GameState = schema(
  {
    /** sessionId -> player */
    players: t.map(PlayerState),
    /** Short code for private lobbies ('' for public ones). */
    code: t.string(),
    isPrivate: t.boolean(),
  },
  'GameState',
)
