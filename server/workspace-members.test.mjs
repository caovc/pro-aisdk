import assert from 'node:assert/strict'
import test from 'node:test'
import { openWorkspaces } from './workspaces.mjs'
import { directory, inviteMember, joinLibrary, manageMember, memberRole } from './workspace-members.mjs'

test('library invitations are single-use, role changes and revocation take immediate effect',t=>{
  const db=openWorkspaces(':memory:')
  t.after(()=>db.close())
  for (const name of ['owner','anna','ben']) db.prepare('INSERT INTO accounts(name,salt,password,threads) VALUES (?,?,?,?)').run(name,'test','test','{}')
  assert.throws(()=>memberRole(db,'anna','owner'),{status:403})
  const {token}=inviteMember(db,'owner','reader')
  assert.throws(()=>joinLibrary(db,'owner',token),{status:409})
  assert.deepEqual({...joinLibrary(db,'anna',token)},{owner:'owner',role:'reader'})
  assert.throws(()=>joinLibrary(db,'ben',token),{status:404})
  assert.equal(memberRole(db,'anna','owner'),'reader')
  assert.equal(directory(db,'anna').libraries.length,2)
  manageMember(db,'ben',{member:'anna',role:'editor'})
  assert.equal(memberRole(db,'anna','owner'),'reader')
  manageMember(db,'owner',{member:'anna',role:'editor'})
  assert.equal(memberRole(db,'anna','owner'),'editor')
  manageMember(db,'owner',{member:'anna',role:'remove'})
  assert.throws(()=>memberRole(db,'anna','owner'),{status:403})
  const unused=inviteMember(db,'owner','editor')
  manageMember(db,'owner',{clearInvites:true})
  assert.throws(()=>joinLibrary(db,'ben',unused.token),{status:404})
})
