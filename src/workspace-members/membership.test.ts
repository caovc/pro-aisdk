import {test} from 'node:test'
import assert from 'node:assert/strict'
import {roster,lastOwner,inviteState,reviewEmails,uniqueName,policies,checkPolicy} from './membership.ts'

test('protect only the last active owner, even with pending owner invites',()=>{
  assert.ok(lastOwner([...roster,{...roster[0],pending:true}],roster[0]))
  assert.equal(lastOwner([...roster,{...roster[1],role:'Owner'}],roster[0]),false)
  assert.equal(lastOwner(roster,roster[2]),false)
})
test('deduplicate paste and existing roster case-insensitively',()=>{
  assert.deepEqual(reviewEmails(' LEE@STUDIO.EXAMPLE; dana@studio.example, bad dana@studio.example ',roster).map(c=>c.state),['duplicate','ready','invalid','duplicate'])
})
test('invite redemption checks identity and active lifecycle',()=>{
  assert.equal(inviteState('Pending',' TeSt@EXample.com ','test@example.com'),'Joinable')
  assert.equal(inviteState('Pending','other@example.com','test@example.com'),'Account mismatch')
  for(const status of ['Expired','Revoked','Used'] as const) assert.equal(inviteState(status,'a','a'),status)
})
test('workspace names reject whitespace and case-variant duplicates',()=>{
  assert.equal(uniqueName('  ',[]),false)
  assert.equal(uniqueName(' Studio ',['studio']),false)
  assert.equal(uniqueName('Archive',['studio']),true)
})
test('AI budget and advanced model thresholds enforce valid local policy',()=>{
  assert.ok(checkPolicy({...policies.Owner,budget:NaN}))
  assert.ok(checkPolicy({...policies.Reader,model:'Advanced'}))
  assert.equal(checkPolicy({...policies.Editor,budget:0}),'')
  assert.ok(checkPolicy({...policies.Owner,budget:501}))
})
