import { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'
import test from 'node:test'
import { initNotebooks,readNotebook,writeNotebook } from './account-notebooks.mjs'

test('account notebooks isolate data and compare revisions before inserting or replacing', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec("CREATE TABLE accounts(name TEXT PRIMARY KEY); INSERT INTO accounts VALUES ('sam'),('lee')")
  initNotebooks(db)
  const data = [{question:'Who handles orientation?',sourceIds:['orientation']}]
  assert.deepEqual(readNotebook(db,'sam','retrieval'),{name:'sam',revision:0,data:null})
  assert.deepEqual(writeNotebook(db,'sam','retrieval',{name:'sam',revision:0,data}),{name:'sam',revision:1})
  assert.throws(() => writeNotebook(db,'sam','retrieval',{name:'sam',revision:0,data}),{status:409})
  assert.throws(() => writeNotebook(db,'lee','retrieval',{name:'sam',revision:1,data}),{status:409})
  assert.throws(() => readNotebook(db,null,'retrieval'),{status:401})
  assert.equal(readNotebook(db,'lee','retrieval').data,null)
  assert.throws(() => writeNotebook(db,'sam','branch',{name:'sam',revision:0,data}),{status:400})
  assert.throws(() => writeNotebook(db,'sam','retrieval',{name:'sam',revision:1,data:[{question:'?',sourceIds:['missing']}]}),{status:400})
  assert.deepEqual(writeNotebook(db,'sam','retrieval',{name:'sam',revision:1,data}),{name:'sam',revision:2})
  assert.deepEqual(readNotebook(db,'sam','retrieval').data,data)
})
