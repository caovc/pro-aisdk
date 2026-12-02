import test from 'node:test'
import assert from 'node:assert/strict'
import { openWorkspaces } from './workspaces.mjs'
import { readNotebook,writeNotebook } from './account-notebooks.mjs'
const knowledgeShelf=(db,name,body)=>body===undefined?readNotebook(db,name,'source-index'):writeNotebook(db,name,'source-index',body)
import { initialWorkspace } from '../src/templates/knowledge-model.ts'

test('authenticated shelf survives updates, prevents cross-account reads and rejects stale or malformed writes',t=>{
  const db=openWorkspaces(':memory:')
  t.after(()=>db.close())
  for(const who of ['editor','guest'])db.prepare('INSERT INTO accounts VALUES (?,?,?,0,?)').run(who,'salt','password','{}')
  const body={name:'editor',revision:0,data:initialWorkspace}
  assert.throws(()=>knowledgeShelf(db,null),{status:401})
  assert.equal(knowledgeShelf(db,'editor',body).revision,1)
  assert.deepEqual(knowledgeShelf(db,'editor').data,initialWorkspace)
  assert.equal(knowledgeShelf(db,'guest').data,null)
  assert.throws(()=>knowledgeShelf(db,'guest',body),{status:409})
  assert.throws(()=>knowledgeShelf(db,'editor',body),{status:409})
  assert.throws(()=>knowledgeShelf(db,'editor',{...body,revision:1,data:{...initialWorkspace,sources:[]}}),{status:400})
})
