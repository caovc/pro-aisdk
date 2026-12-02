import { validKnowledge } from '../src/templates/knowledge-model.ts'
import { isConversation } from '../src/blocks/branch-data.ts'
import { validSourceList } from '../src/components/source-passages.ts'
import { validHistory } from '../src/blocks/notebook.ts'

const failure = (status, message) => Object.assign(new Error(message), {status})
const validators = new Map([['branch',isConversation], ['retrieval',validHistory], ['knowledge',validSourceList], ['source-index',validKnowledge]])

export function initNotebooks(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS account_notebooks (
    account TEXT NOT NULL REFERENCES accounts(name),
    kind TEXT NOT NULL CHECK(kind IN ('branch','retrieval')),
    revision INTEGER NOT NULL,
    body TEXT NOT NULL,
    PRIMARY KEY(account,kind)
  );
  CREATE TABLE IF NOT EXISTS account_source_notebooks (
    account TEXT NOT NULL REFERENCES accounts(name), kind TEXT NOT NULL CHECK(kind IN ('knowledge','source-index')),
    revision INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY(account,kind)
  )`)
}

function authorize(name, kind) {
  if (!name) throw failure(401,'Sign in to save or open an account notebook.')
  if (!validators.has(kind)) throw failure(404,'Unknown notebook.')
}

export function readNotebook(db, name, kind) {
  authorize(name,kind)
  const table = ['knowledge','source-index'].includes(kind) ? 'account_source_notebooks' : 'account_notebooks'
  const row = db.prepare(`SELECT revision, body FROM ${table} WHERE account=? AND kind=?`).get(name,kind)
  return row ? {name, revision:row.revision, data:JSON.parse(row.body)} : {name, revision:0, data:null}
}

export function writeNotebook(db, name, kind, body) {
  authorize(name,kind)
  if (body.name !== name) throw failure(409,'The signed-in account changed. Reopen the notebook.')
  const {revision,data} = body
  if (!Number.isSafeInteger(revision) || revision < 0 || !validators.get(kind)(data)) throw failure(400,'Invalid notebook content or revision.')
  const content = JSON.stringify(data)
  if (Buffer.byteLength(content) > 1000000) throw failure(413,'Choose a notebook under 1 MB.')
  const table = ['knowledge','source-index'].includes(kind) ? 'account_source_notebooks' : 'account_notebooks'
  const result = revision === 0
    ? db.prepare(`INSERT INTO ${table} VALUES (?,?,1,?) ON CONFLICT(account,kind) DO NOTHING`).run(name,kind,content)
    : db.prepare(`UPDATE ${table} SET body=?,revision=revision+1 WHERE account=? AND kind=? AND revision=?`).run(content,name,kind,revision)
  if (!result.changes) throw failure(409,'Another session saved a newer version. Download your edits before loading the account copy.')
  return {name,revision:revision+1}
}
