import assert from 'node:assert/strict'
import test from 'node:test'
import {openWorkspaces} from './workspaces.mjs'
import {accessRequests,changeAccessRequest} from './library-requests.mjs'
import {memberRole} from './workspace-members.mjs'
test('a reviewer decision and the real library grant commit together',t=>{
  const db=openWorkspaces(':memory:')
  t.after(()=>db.close())
  for(const user of ['press','marin','third'])db.prepare('INSERT INTO accounts(name,salt,password,threads) VALUES (?,?,?,?)').run(user,'fixture','fixture','{}')
  const body={name:'marin',owner:'press',action:'request',note:'Publish the schedule'}
  const [pending]=changeAccessRequest(db,'marin',body)
  assert.equal(pending.decision,'pending')
  assert.throws(()=>changeAccessRequest(db,'marin',body),{status:409})
  assert.equal(accessRequests(db,'third').length,0)
  assert.throws(()=>changeAccessRequest(db,'marin',{name:'marin',action:'approved',id:pending.id,reply:''}),{status:409})
  const decline=changeAccessRequest(db,'press',{name:'press',action:'declined',id:pending.id,reply:'Name a reviewer.'})
  assert.equal(decline[0].reply,'Name a reviewer.')
  assert.throws(()=>memberRole(db,'marin','press'),{status:403})
  const revised=changeAccessRequest(db,'marin',{...body,note:'Lee will review'}).find(row=>row.decision==='pending')
  changeAccessRequest(db,'press',{name:'press',action:'approved',id:revised.id,reply:'Granted.'})
  assert.equal(memberRole(db,'marin','press'),'editor')
  assert.throws(()=>changeAccessRequest(db,'press',{name:'press',action:'declined',id:revised.id,reply:'Duplicate.'}),{status:409})
})
