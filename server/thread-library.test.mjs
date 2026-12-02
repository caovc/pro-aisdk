import test from 'node:test'
import assert from 'node:assert/strict'
import {openWorkspaces} from './workspaces.mjs'
import {listThreads,publishThread,sharedThread} from './thread-library.mjs'
import {inviteMember,joinLibrary,manageMember} from './workspace-members.mjs'
import {decodeSnapshot,encodeSnapshot} from '../src/sessions-ui/thread-snapshot.ts'

test('thread snapshots preserve Unicode, explicit approval and read-only library scopes',t=>{
  const db=openWorkspaces(':memory:')
  t.after(()=>db.close())
  for(const name of ['owner','reader','editor','other'])db.prepare('INSERT INTO accounts(name,salt,password,threads) VALUES (?,?,?,?)').run(name,'sample','sample','{}')
  for(const member of ['reader','editor'])joinLibrary(db,member,inviteMember(db,'owner',member).token)
  const thread={title:'印刷札记',workspace:'Reading room',model:'Swift',artifacts:['notes.md'],messages:[{role:'user',text:'Crème ☀️'}],approval:'approved',approvalAt:123}
  assert.deepEqual(decodeSnapshot(encodeSnapshot(thread)),thread)
  assert.equal(decodeSnapshot('invalid!'),undefined)
  assert.throws(()=>publishThread(db,'reader',{name:'reader',owner:'owner',thread}),{status:403})
  assert.throws(()=>publishThread(db,'editor',{name:'owner',owner:'owner',thread}),{status:409})
  const {id}=publishThread(db,'editor',{name:'editor',owner:'owner',thread})
  assert.deepEqual(sharedThread(db,'reader',id).thread,thread)
  assert.equal(listThreads(db,'other').length,0)
  assert.throws(()=>sharedThread(db,'other',id),{status:403})
  assert.throws(()=>sharedThread(db,'reader',id,true),{status:403})
  manageMember(db,'owner',{member:'reader',role:'remove'})
  assert.throws(()=>sharedThread(db,'reader',id),{status:403})
  assert.equal(sharedThread(db,'owner',id,true).revoked,true)
  assert.throws(()=>sharedThread(db,'owner',id),{status:404})
})
