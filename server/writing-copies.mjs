import { initialRevisions, validRevisions } from '../src/writing/history.ts'
import { validPreferences } from '../src/writing/text.ts'

const failure = (status, message) => Object.assign(new Error(message), { status })
const validators = new Map([['history', validRevisions], ['preferences', validPreferences]])

export function initWritingCopies(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS writing_copies (
    account TEXT NOT NULL REFERENCES accounts(name),
    kind TEXT NOT NULL CHECK(kind IN ('history','preferences')),
    revision INTEGER NOT NULL,
    body TEXT NOT NULL,
    PRIMARY KEY(account,kind)
  )`)
}

export function readWritingCopy(db, name, kind) {
  if (!name) throw failure(401, 'Sign in to open your writing workspace.')
  if (!validators.has(kind)) throw failure(404, 'Unknown writing document.')
  const previous = db.prepare('SELECT revision, body FROM writing_copies WHERE account=? AND kind=?').get(name, kind)
  return { name, revision: previous?.revision ?? 0, data: previous ? JSON.parse(previous.body) : null }
}

export function writeWritingCopy(db, name, kind, body) {
  const previous = readWritingCopy(db, name, kind)
  if (body.name !== name) throw failure(409, 'The active account changed. Reconnect before saving.')
  if (!Number.isSafeInteger(body.revision) || body.revision < 0 || !validators.get(kind)(body.data)) throw failure(400, 'Invalid writing content or revision.')
  const { revision } = body
  const conflict = () => failure(409, 'Another session saved a newer copy. Download your edits before loading the account copy.')
  if (revision !== previous.revision) throw conflict()
  let data
  if (kind === 'history') {
    const known = new Map((previous.data ?? initialRevisions).map(row => [row.id, row]))
    data = body.data.map(({ id, label, text, savedAt }) => {
      const old = known.get(id)
      const author = old?.label === label && old.text === text && old.savedAt === savedAt ? old.author : name
      return { id, label, text, savedAt, author }
    })
  } else {
    const { enabled, tone, format, audience, guidance } = body.data
    data = { enabled, tone, format, audience, guidance }
  }
  const content = JSON.stringify(data)
  if (Buffer.byteLength(content) > 1000000) throw failure(413, 'Choose a writing archive smaller than 1 MiB.')
  const result = revision === 0 ?
    db.prepare('INSERT INTO writing_copies VALUES (?,?,1,?) ON CONFLICT(account,kind) DO NOTHING').run(name, kind, content) :
    db.prepare('UPDATE writing_copies SET body=?,revision=revision+1 WHERE account=? AND kind=? AND revision=?').run(content, name, kind, revision)
  if (!result.changes) throw conflict()
  return { name, revision: revision + 1 }
}
