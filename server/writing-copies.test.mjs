import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { initWritingCopies, readWritingCopy, writeWritingCopy } from './writing-copies.mjs'
import { initialRevisions } from '../src/writing/history.ts'
import { defaultPreferences } from '../src/writing/text.ts'

test('writing revisions isolate account documents, validate shapes and attribute new history to the signed-in editor', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec("CREATE TABLE accounts(name TEXT PRIMARY KEY); INSERT INTO accounts VALUES ('crew'),('desk');")
  initWritingCopies(db)
  initWritingCopies(db)
  const entry = { ...initialRevisions[0], id: 3, label: 'New note', text: 'New text', author: 'Fake attribution' }
  const first = { name: 'crew', revision: 0, data: [entry, ...initialRevisions] }
  assert.equal(writeWritingCopy(db, 'crew', 'history', first).revision, 1)
  assert.equal(readWritingCopy(db, 'crew', 'history').data[0].author, 'crew')
  assert.equal(readWritingCopy(db, 'crew', 'history').data[1].author, 'Jo')
  assert.equal(readWritingCopy(db, 'desk', 'history').data, null)
  assert.throws(() => writeWritingCopy(db, 'desk', 'history', first), { status: 409 })
  assert.throws(() => writeWritingCopy(db, 'crew', 'history', first), { status: 409 })
  assert.throws(() => readWritingCopy(db, null, 'history'), { status: 401 })
  assert.throws(() => writeWritingCopy(db, 'crew', 'preferences', { ...first, data: {} }), { status: 400 })
  assert.equal(writeWritingCopy(db, 'crew', 'preferences', { ...first, data: defaultPreferences }).revision, 1)
  assert.deepEqual(readWritingCopy(db, 'crew', 'preferences').data, defaultPreferences)
})
