import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { openWorkspaces } from './workspaces.mjs'
import { toolConfirmations } from './tool-confirmations.mjs'

test('authorized library tools execute once, preserve the winning receipt and recover after a database restart', t => {
  const dir = mkdtempSync(join(tmpdir(),'fieldwork-tool-review-'))
  const path = join(dir,'reviews.sqlite')
  let db = openWorkspaces(path)
  t.after(() => { db.close(); rmSync(dir,{recursive:true,force:true}) })
  for (const name of ['owner','editor','reader','visitor']) db.prepare("INSERT INTO accounts (name,salt,password,threads) VALUES (?,'s','p','{}')").run(name)
  for (const role of ['editor','reader']) db.prepare('INSERT INTO members VALUES (?,?,?)').run('owner',role,role)
  const call = (name, action, now = 200) => toolConfirmations(db,name,'owner',action && {...action,name},now)
  const req = {type:'request', id:randomUUID(), tool:'save_review_draft', subject:'Review sheet', timed:false}
  const approve = { type:'approved', id:req.id }
  assert.throws(() => call(null),{status:401})
  assert.throws(() => call('visitor'),{status:403})
  assert.throws(() => call('reader',req),{status:403})
  assert.equal(call('owner',req).requests[0].outcome,'pending')
  assert.equal(call('owner',req).requests.length,1)
  assert.throws(() => call('owner',{...req,subject:'Different draft'}),{status:409})
  // A failure after the local tool write must restore both the document and pending state.
  db.exec("CREATE TRIGGER fail_review BEFORE UPDATE OF outcome ON tool_confirmations WHEN NEW.outcome='approved' BEGIN SELECT RAISE(ABORT,'simulated write failure'); END;")
  assert.throws(() => call('editor',approve),/simulated write failure/)
  assert.equal(call('reader').documents.length,0)
  assert.equal(call('reader').requests[0].outcome,'pending')
  db.exec('DROP TRIGGER fail_review')
  const first = call('editor',approve,300)
  assert.equal(first.documents.length,1)
  assert.equal(first.requests[0].reviewer,'editor')
  assert.deepEqual(call('owner',approve,400).requests,first.requests)
  assert.throws(() => call('owner',{...approve,type:'denied',reason:'Late feedback'}),{status:409})
  db.close()
  db = openWorkspaces(path)
  assert.equal(call('reader').documents.length,1)
  assert.deepEqual(call('reader').requests,first.requests)

  const archive = {...req,id:randomUUID(),tool:'archive_sample_draft'}
  call('owner',archive)
  assert.throws(() => call('owner',{type:'approved',id:archive.id}),{status:400})
  assert.throws(() => call('editor',{type:'denied',id:archive.id,reason:'   '}),{status:400})
  const rejected = call('editor',{type:'denied',id:archive.id,reason:' Retain the current draft. '})
  assert.equal(rejected.requests[0].reason,'Retain the current draft.')
  assert.equal(rejected.documents.length,1)
  const another = {...archive,id:randomUUID()}
  call('owner',another)
  assert.equal(call('editor',{type:'approved',id:another.id,acknowledged:true}).documents.filter(doc=>doc.archived).length,1)
  const timed = {...req,id:randomUUID(),timed:true}
  call('owner',timed,500)
  const expired = call('owner',{type:'approved',id:timed.id},15_500)
  assert.equal(expired.requests.find(row=>row.id===timed.id).outcome,'expired')
  assert.equal(expired.documents.length,2)
})
