import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import { normalizeProfile } from '../../shared/logic.js'

/**
 * Persistence, behind one small async API with two backends:
 *
 * - MongoDB when MONGODB_URI is set: Bloxity Legion gives every game (and channel) its
 *   own managed database, shared by all of the game's pods.
 * - Otherwise one SQLite file through Node's built-in driver, for local development.
 *
 * Profiles are stored whole as JSON, with the leaderboard numbers copied alongside so
 * the boards are plain indexed queries.
 *
 * Saves are owned. Loading a profile claims it for the session that loaded it
 * (`owner`), and a save from any other owner is dropped: when a player refreshes, or
 * is moved to another pod, the session they left can never write stale progress over
 * the one they're playing in now.
 *
 * Nothing earned is let go of: a save that fails is tried again until the database takes it (`saveProfile`),
 * nobody's save is loaded while an older one of theirs is still on its way, a save that can't be read is put
 * aside instead of written over, and each player's last few days are kept (`backups`).
 *
 * A guest save copied into an account (`carriedTo`) is marked so it is copied once only,
 * and drops off the in-game boards (the account has it now).
 */

const DB_PATH = process.env.DB_PATH || fileURLToPath(new URL('../data/scythe.db', import.meta.url))

/** Copies of a save kept beside it: one a day at most, and this many. */
const BACKUPS = 3
const BACKUP_MS = 20 * 60 * 60 * 1000
/** A failed save is tried again after this long, then twice as long each time, up to the second (ms). */
const RETRY_MS = 500
const RETRY_MOST_MS = 15_000
/** Closing down, saves that still fail are given up after this long. */
const CLOSING_MS = 20_000
/** Whoever joins waits this long for an earlier save of theirs to land. */
const LOAD_WAIT_MS = 10_000

const BOARDS = { rebirths: 'rebirths', wins: 'totalWins', playtime: 'playtime' }

const leaderboardFields = (profile) => ({
  name: profile.name,
  rebirths: profile.rebirths,
  totalWins: profile.stats.totalWins,
  playtime: profile.stats.playtime,
  updatedAt: profile.lastSeen,
})

/** A guest's saved profile (JSON), re-keyed as account `accountId`'s, under its name. */
function rehome(data, accountId, name) {
  let raw = null
  try {
    raw = JSON.parse(data)
  } catch {
    // A corrupt guest save carries nothing; the account starts fresh.
  }
  const profile = normalizeProfile(raw, accountId, name)
  profile.lastSeen = Date.now()
  return profile
}

/** `backups` ([{ at, data }], newest first) with `data` in front, or null if today's is there. `force`: whatever the time. */
function withBackup(backups, data, force) {
  const list = Array.isArray(backups) ? backups : []
  if (!data || list[0]?.data === data || (!force && Date.now() - (list[0]?.at ?? 0) < BACKUP_MS)) return null
  return [{ at: Date.now(), data }, ...list].slice(0, BACKUPS)
}

async function openMongo(uri) {
  const { MongoClient } = await import('mongodb')
  // A save counts once most of the database's copies have it. (Timeouts: a connection that hangs is a save that failed.)
  const client = new MongoClient(uri, { maxPoolSize: 10, w: 'majority', serverSelectionTimeoutMS: 8000, socketTimeoutMS: 20_000 })
  await client.connect()
  // The database named in the URI: the one Legion scoped to this game.
  const db = client.db()
  // Its own name: a database that held another game's saves mustn't fill these boards.
  const profiles = db.collection('scythe_players')
  await Promise.all(Object.values(BOARDS).map((field) => profiles.createIndex({ [field]: -1 })))
  return mongoStore(profiles, () => client.close())
}

/** The store over a MongoDB collection (tests bring their own). */
export function mongoStore(profiles, close = async () => {}) {
  return {
    async load(id, owner) {
      // Claimed even with nothing saved yet: a session left a moment ago mustn't make the save its own.
      const claim = () => profiles.findOneAndUpdate({ _id: id }, { $set: { owner } }, { upsert: true, returnDocument: 'after' })
      const doc = await claim().catch((err) => {
        // (Two at once: the other made it.)
        if (err?.code === 11000) return claim()
        throw err
      })
      return { data: doc?.data ?? null, backups: doc?.backups }
    },
    async keep(id, backups) {
      await profiles.updateOne({ _id: id }, { $set: { backups } })
    },
    async save(profile, owner) {
      try {
        // Matches only while `owner` still owns it; if someone else took it over the
        // upsert collides on _id instead of overwriting their progress.
        await profiles.updateOne(
          { _id: profile.id, owner },
          { $set: { owner, data: JSON.stringify(profile), ...leaderboardFields(profile) } },
          { upsert: true },
        )
        return true
      } catch (err) {
        if (err?.code === 11000) return false
        throw err
      }
    },
    async top(limit) {
      const out = {}
      for (const [board, field] of Object.entries(BOARDS)) {
        const docs = await profiles
          .find({ carriedTo: null, data: { $type: 'string' } }, { projection: { name: 1, [field]: 1 } })
          .sort({ [field]: -1 })
          .limit(limit)
          .toArray()
        out[board] = docs.map((d) => ({ name: d.name, value: d[field] ?? 0 }))
      }
      return out
    },
    async carry(accountId, guestId, name) {
      if (await profiles.findOne({ _id: accountId, data: { $type: 'string' } }, { projection: { _id: 1 } })) return false
      // Claim the guest save first: whatever happens next, it can't be copied twice.
      const guest = await profiles.findOneAndUpdate(
        { _id: guestId, carriedTo: null, data: { $type: 'string' } },
        { $set: { carriedTo: accountId, carriedAt: Date.now() } },
        { returnDocument: 'after' },
      )
      if (!guest) return false
      const profile = rehome(guest.data, accountId, name)
      try {
        // (Only where nothing is saved: otherwise this collides on _id.)
        await profiles.updateOne(
          { _id: accountId, data: null },
          { $set: { owner: null, data: JSON.stringify(profile), ...leaderboardFields(profile) } },
          { upsert: true },
        )
        return true
      } catch (err) {
        // The account got a save of its own meanwhile: leave the guest save unused.
        await profiles.updateOne({ _id: guestId, carriedTo: accountId }, { $unset: { carriedTo: '', carriedAt: '' } })
        if (err?.code === 11000) return false
        throw err
      }
    },
    close,
  }
}

async function openSqlite(path) {
  const { DatabaseSync } = await import('node:sqlite')
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      data TEXT NOT NULL,
      rebirths INTEGER NOT NULL DEFAULT 0,
      total_wins REAL NOT NULL DEFAULT 0,
      playtime REAL NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS profiles_rebirths ON profiles (rebirths DESC);
    CREATE INDEX IF NOT EXISTS profiles_wins ON profiles (total_wins DESC);
    CREATE INDEX IF NOT EXISTS profiles_playtime ON profiles (playtime DESC);
  `)
  // Older files lack these.
  const has = db.prepare('PRAGMA table_info(profiles)').all().map((c) => c.name)
  for (const column of ['carried_to', 'owner', 'backups']) if (!has.includes(column)) db.exec(`ALTER TABLE profiles ADD COLUMN ${column} TEXT`)
  const columns = { rebirths: 'rebirths', wins: 'total_wins', playtime: 'playtime' }

  // (A row whose `data` is empty is only claimed: nothing saved yet.)
  return {
    async load(id, owner = null) {
      db.prepare(
        `INSERT INTO profiles (id, name, data, updated_at, owner) VALUES (?, '', '', 0, ?)
         ON CONFLICT(id) DO UPDATE SET owner = excluded.owner`,
      ).run(id, owner)
      const row = db.prepare('SELECT data, backups FROM profiles WHERE id = ?').get(id)
      return { data: row.data || null, backups: row.backups ? JSON.parse(row.backups) : [] }
    },
    async keep(id, backups) {
      db.prepare('UPDATE profiles SET backups = ? WHERE id = ?').run(JSON.stringify(backups), id)
    },
    async save(profile, owner = null) {
      const f = leaderboardFields(profile)
      const { changes } = db.prepare(
        `INSERT INTO profiles (id, name, data, rebirths, total_wins, playtime, updated_at, owner)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name, data = excluded.data, rebirths = excluded.rebirths,
           total_wins = excluded.total_wins, playtime = excluded.playtime,
           updated_at = excluded.updated_at
         WHERE profiles.owner IS excluded.owner`,
      ).run(profile.id, f.name, JSON.stringify(profile), f.rebirths, f.totalWins, f.playtime, f.updatedAt, owner)
      return Number(changes) > 0
    },
    async top(limit) {
      const out = {}
      for (const [board, column] of Object.entries(columns)) {
        out[board] = db
          .prepare(`SELECT name, ${column} AS value FROM profiles WHERE carried_to IS NULL AND data <> '' ORDER BY ${column} DESC LIMIT ?`)
          .all(limit)
          .map((r) => ({ name: r.name, value: r.value }))
      }
      return out
    },
    async carry(accountId, guestId, name) {
      if (db.prepare("SELECT 1 FROM profiles WHERE id = ? AND data <> ''").get(accountId)) return false
      const guest = db.prepare("SELECT data FROM profiles WHERE id = ? AND carried_to IS NULL AND data <> ''").get(guestId)
      if (!guest) return false
      const profile = rehome(guest.data, accountId, name)
      const f = leaderboardFields(profile)
      // Synchronous, so nothing can come between the checks above and these two writes.
      db.prepare('UPDATE profiles SET carried_to = ? WHERE id = ?').run(accountId, guestId)
      db.prepare(
        `INSERT OR REPLACE INTO profiles (id, name, data, rebirths, total_wins, playtime, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(accountId, f.name, JSON.stringify(profile), f.rebirths, f.totalWins, f.playtime, f.updatedAt)
      return true
    },
    close: async () => db.close(),
  }
}

let store = null
/** Saves on their way: `${id} ${owner}` -> { id, profile, again, done }. */
const jobs = new Map()
/** When a save that keeps failing is given up. Never, but for closing down. */
let giveUpAt = Infinity

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Opens the database: MongoDB if MONGODB_URI is set, else the local SQLite file. On Boxity's servers that
 * file is gone with every deploy, so there the game doesn't start without the real one: the old servers stay up.
 */
export async function openStorage({ mongoUri = process.env.MONGODB_URI, path = DB_PATH, hosted = Boolean(process.env.POD_NAME), use } = {}) {
  if (!use && !mongoUri && hosted) throw new Error('MONGODB_URI is missing: progress would be lost with the next deploy')
  giveUpAt = Infinity
  store = use ?? (mongoUri ? await openMongo(mongoUri) : await openSqlite(path))
  if (!use) console.log(`[db] using ${mongoUri ? 'MongoDB' : `SQLite at ${path}`}`)
}

/** The server is closing: whatever still can't be saved after this is given up. */
export function lastSaves(ms = CLOSING_MS) {
  giveUpAt = Math.min(giveUpAt, Date.now() + ms)
}

export async function closeStorage() {
  lastSaves()
  await Promise.all([...jobs.values()].map((job) => job.done))
  await store?.close()
  store = null
}

/** The save in `data` as an object, or null if there's no reading it. */
function parse(data) {
  try {
    const raw = JSON.parse(data)
    return raw && typeof raw === 'object' ? raw : null
  } catch {
    return null
  }
}

/**
 * Loads (or creates) the profile for `id`, normalised, and claims it for `owner`. Throws rather than hand out
 * an old or an empty one: whoever joins tries again.
 */
export async function loadProfile(id, name, owner) {
  // They were here a moment ago and that save isn't in yet.
  const before = [...jobs.values()].filter((job) => job.id === id).map((job) => job.done)
  if (before.length) {
    const late = Symbol('late')
    if ((await Promise.race([Promise.all(before), wait(LOAD_WAIT_MS).then(() => late)])) === late) throw new Error(`the last save of ${id} isn't in yet`)
  }
  const { data, backups } = await store.load(id, owner)
  if (!data) return normalizeProfile(null, id, name)
  let raw = parse(data)
  const kept = withBackup(backups, data, !raw)
  if (kept) await store.keep(id, kept)
  if (!raw) {
    raw = (backups ?? []).map((b) => parse(b.data)).find(Boolean) ?? null
    console.error(`[db] the save of ${id} can't be read; put aside, ${raw ? 'going on from a copy' : 'and there is no copy'}`)
  }
  return normalizeProfile(raw, id, name)
}

/** Whether every number in it is one. (JSON turns the others into null, which would load as 0.) */
const isSound = (p) => [p.corruption, p.wins, p.rebirths, ...Object.values(p.stats)].every(Number.isFinite)

async function write(job, owner) {
  let pause = RETRY_MS
  for (;;) {
    job.again = false
    try {
      if (!(await store.save(job.profile, owner))) return 'taken'
      if (!job.again) return 'saved'
      pause = RETRY_MS
    } catch (err) {
      if (Date.now() + pause > giveUpAt) {
        console.error(`[db] save GIVEN UP for ${job.id}`, err, JSON.stringify(job.profile))
        return 'failed'
      }
      console.error(`[db] save failed for ${job.id}, trying again in ${pause} ms:`, err?.message || err)
      await wait(pause)
      pause = Math.min(RETRY_MOST_MS, pause * 2)
    }
  }
}

/**
 * Saves a profile as long as `owner` owns it, trying again until it's in. Resolves 'saved', 'taken' (a newer
 * session owns it) or 'failed' (only when closing down, or with a profile that's broken); never throws.
 */
export function saveProfile(profile, owner) {
  if (!isSound(profile)) {
    console.error(`[db] ${profile.id} has a number that isn't one; the last good save stays`, JSON.stringify(profile))
    return Promise.resolve('failed')
  }
  profile.lastSeen = Date.now()
  const key = `${profile.id} ${owner}`
  const running = jobs.get(key)
  if (running) {
    running.again = true
    return running.done
  }
  const job = { id: profile.id, profile, again: false, done: null }
  jobs.set(key, job)
  job.done = write(job, owner).finally(() => jobs.delete(key))
  return job.done
}

/**
 * Guest progress carry-over: when account `accountId` has no save yet, copies the
 * first of `guestIds` (the guest ids Boxity says this account played as) that has a
 * save not yet carried anywhere. The guest save is marked as carried, so it can never
 * be copied again. Resolves the guest id copied, or null.
 *
 * A guest's save is keyed by the id they played under; on Boxity hosting that is the
 * id with 'guest-' in front when it didn't start with it already (bloxityApi.js), so
 * both spellings are tried.
 */
export async function carryOverGuest(accountId, guestIds, name) {
  const candidates = [...new Set(guestIds.flatMap((id) => (id.startsWith('guest-') ? [id] : [id, `guest-${id}`])))]
  for (const guestId of candidates) {
    if (guestId === accountId) continue
    try {
      if (await store.carry(accountId, guestId, name)) return guestId
    } catch (err) {
      console.error(`[db] carrying ${guestId} into ${accountId} failed`, err)
      return null
    }
  }
  return null
}

/** Top `limit` players per board: `{ rebirths: [{ name, value }], ... }`. */
export const topPlayers = (limit = 10) => store.top(limit)
