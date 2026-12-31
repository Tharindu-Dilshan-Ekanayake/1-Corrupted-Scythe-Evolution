import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { createProfile, normalizeProfile } from '../../shared/logic.js'
import { carryOverGuest, closeStorage, lastSaves, loadProfile, mongoStore, openStorage, saveProfile, topPlayers } from '../src/db.js'

/** As much of a MongoDB collection as db.js uses, `_id` unique as in the real one. */
function fakeCollection() {
  const docs = new Map()
  const fits = (doc, filter) =>
    Object.entries(filter).every(([k, v]) => (v && typeof v === 'object' ? typeof doc[k] === v.$type : v === null ? doc[k] == null : doc[k] === v))
  const change = (filter, { $set = {}, $unset = {} }, { upsert } = {}) => {
    let doc = [...docs.values()].find((d) => fits(d, filter))
    if (!doc) {
      if (!upsert) return null
      if (docs.has(filter._id)) throw Object.assign(new Error('duplicate key'), { code: 11000 })
      doc = { _id: filter._id }
      docs.set(doc._id, doc)
    }
    Object.assign(doc, $set)
    for (const k of Object.keys($unset)) delete doc[k]
    return { ...doc }
  }
  return {
    docs,
    findOne: async (filter) => [...docs.values()].find((d) => fits(d, filter)) ?? null,
    findOneAndUpdate: async (...args) => change(...args),
    updateOne: async (...args) => change(...args),
    find: (filter) => {
      let list = [...docs.values()].filter((d) => fits(d, filter))
      const cursor = {
        sort: (by) => ((list = list.sort((a, b) => b[Object.keys(by)[0]] - a[Object.keys(by)[0]])), cursor),
        limit: (n) => ((list = list.slice(0, n)), cursor),
        toArray: async () => list,
      }
      return cursor
    },
  }
}

/** Runs `run` on both kinds of database. `raw(id, data)` writes a save as it is. */
function onBoth(name, run) {
  test(`${name} (MongoDB)`, async () => {
    const collection = fakeCollection()
    await openStorage({ use: mongoStore(collection) })
    await run()
    await closeStorage()
  })
  test(`${name} (SQLite)`, async () => {
    await openStorage({ path: ':memory:' })
    await run()
    await closeStorage()
  })
}

onBoth('a session left behind never writes over the one being played', async () => {
  const old = await loadProfile('p1', 'P', 'podA')
  old.wins = 10
  assert.equal(await saveProfile(old, 'podA'), 'saved')
  const now = await loadProfile('p1', 'P', 'podB')
  assert.equal(now.wins, 10)
  now.wins = 50
  old.wins = 11
  assert.equal(await saveProfile(old, 'podA'), 'taken')
  assert.equal(await saveProfile(now, 'podB'), 'saved')
  assert.equal((await loadProfile('p1', 'P', 'podC')).wins, 50)
})

onBoth('somebody new who refreshes at once keeps what they earn from then on', async () => {
  const first = await loadProfile('new', 'N', 'podA')
  const second = await loadProfile('new', 'N', 'podB')
  // The page they left is saved only now, when nothing was saved before.
  assert.equal(await saveProfile(first, 'podA'), 'taken')
  second.wins = 7
  assert.equal(await saveProfile(second, 'podB'), 'saved')
  assert.equal((await loadProfile('new', 'N', 'podB')).wins, 7)
})

onBoth('an account that joined once but has nothing saved still gets its guest progress, and isn\'t on the boards', async () => {
  await loadProfile('acc', 'A', 'x')
  const boards = await topPlayers(10)
  assert.deepEqual(boards.wins, [])
  const guest = await loadProfile('guest-1', 'G', 'x')
  guest.wins = 99
  await saveProfile(guest, 'x')
  assert.equal(await carryOverGuest('acc', ['guest-1'], 'A'), 'guest-1')
  assert.equal((await loadProfile('acc', 'A', 'y')).wins, 99)
  assert.equal(await carryOverGuest('acc', ['guest-1'], 'A'), null)
})

/** A store that fails while `down`, over a real one in memory. */
async function shaky() {
  const store = mongoStore(fakeCollection())
  const state = { down: false, tries: 0 }
  await openStorage({
    use: {
      ...store,
      save: async (...args) => {
        state.tries += 1
        if (state.down) throw new Error('no database')
        return store.save(...args)
      },
    },
  })
  return state
}

test('the database goes away while somebody leaves: saved once it is back, and nobody gets the old one meanwhile', async () => {
  const state = await shaky()
  const p = await loadProfile('p', 'P', 'a')
  p.wins = 5
  await saveProfile(p, 'a')
  state.down = true
  p.wins = 500
  const leaving = saveProfile(p, 'a')
  // (What's earned while it's being tried counts too.)
  p.wins = 501
  assert.equal(saveProfile(p, 'a'), leaving)
  const back = loadProfile('p', 'P', 'b')
  setTimeout(() => (state.down = false), 700)
  assert.equal((await back).wins, 501)
  assert.equal(await leaving, 'saved')
  assert.ok(state.tries > 2)
  await closeStorage()
})

test('closing down waits for what is still being saved, but not for ever', async () => {
  let state = await shaky()
  state.down = true
  const saving = saveProfile(createProfile('p', 'P'), 'a')
  setTimeout(() => (state.down = false), 300)
  await closeStorage()
  assert.equal(await saving, 'saved')
  state = await shaky()
  state.down = true
  lastSaves(200)
  assert.equal(await saveProfile(createProfile('p', 'P'), 'a'), 'failed')
  await closeStorage()
})

test('a save that is broken is put aside, and the last copy played on from', async () => {
  const collection = fakeCollection()
  await openStorage({ use: mongoStore(collection) })
  const p = await loadProfile('p', 'P', 'a')
  p.wins = 40
  await saveProfile(p, 'a')
  await loadProfile('p', 'P', 'a')
  collection.docs.get('p').data = '{"v":1,"game":"scy'
  assert.equal((await loadProfile('p', 'P', 'a')).wins, 40)
  assert.equal(collection.docs.get('p').backups[0].data, '{"v":1,"game":"scy', 'still there to look at')
  await closeStorage()
})

test('a number that went wrong never replaces a good save', async () => {
  await openStorage({ path: ':memory:' })
  const p = await loadProfile('p', 'P', 'a')
  p.wins = 40
  await saveProfile(p, 'a')
  p.wins = NaN
  assert.equal(await saveProfile(p, 'a'), 'failed')
  assert.equal((await loadProfile('p', 'P', 'a')).wins, 40)
  await closeStorage()
})

test('a server a version behind gives back what it does not know', () => {
  const save = { ...createProfile('p', 'P'), v: 9, wins: 5, scythes: ['farm', 'nextyear'], scythe: 'nextyear', pets: { bat: 1, newpet: 2 }, zones: ['moon'] }
  const behind = normalizeProfile(save, 'p', 'P')
  assert.equal(behind.wins, 5)
  assert.deepEqual(behind.scythes, ['farm'])
  assert.deepEqual(behind.later, { scythes: ['nextyear'], zones: ['moon'], pets: { newpet: 2 } })
  // Any number of times over.
  assert.deepEqual(normalizeProfile(JSON.parse(JSON.stringify(behind)), 'p', 'P'), behind)
  // The version that does know one of them: back in its place.
  const ahead = normalizeProfile({ ...behind, later: { scythes: ['fang'], pets: { imp: 2 } } }, 'p', 'P')
  assert.ok(ahead.scythes.includes('fang') && ahead.pets.imp === 2 && !ahead.later)
})

test('hosted without its database the server does not start; a file outlives the process', async () => {
  await assert.rejects(openStorage({ mongoUri: '', hosted: true }), /MONGODB_URI/)
  const dir = mkdtempSync(join(tmpdir(), 'scythe-'))
  try {
    const path = join(dir, 'game.db')
    await openStorage({ path })
    const p = await loadProfile('p', 'P', 'a')
    p.rebirths = 3
    await saveProfile(p, 'a')
    await closeStorage()
    await openStorage({ path })
    assert.equal((await loadProfile('p', 'P', 'b')).rebirths, 3)
    await closeStorage()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
