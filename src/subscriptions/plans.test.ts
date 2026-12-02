import { test } from 'node:test'
import assert from 'node:assert/strict'
import {monthAfter,trialClock,DAY,quote,excess,retention} from './plans.ts'

test('month shifts preserve the billing day up to the target month end',()=>{
  assert.equal(monthAfter(Date.UTC(2024,0,31),1),Date.UTC(2024,1,29))
  assert.equal(monthAfter(Date.UTC(2025,11,2),3),Date.UTC(2026,2,2))
})
test('countdown changes units and clamps before and after the trial',()=>{
  assert.equal(trialClock(0,2*DAY,DAY).countdown,'1 day')
  assert.equal(trialClock(0,DAY,DAY-3600000).countdown,'1 hour')
  assert.equal(trialClock(0,DAY,DAY-1000).countdown,'1 minute')
  assert.equal(trialClock(0,DAY,DAY+10).remaining,0)
  assert.equal(trialClock(0,DAY,-100).remaining,1)
})
test('mid-cycle monthly upgrade bills only the remaining price difference',()=>{
  assert.deepEqual(quote('Studio','Collective','monthly','monthly',0,30*DAY,15*DAY),{immediate:true,dueNow:1800,nextCharge:6000,effective:15*DAY})
})
test('downgrades and cadence changes take effect on renewal',()=>{
  for(const q of [quote('Studio','Free','monthly','monthly',0,31*DAY,DAY),quote('Studio','Collective','monthly','yearly',0,31*DAY,DAY)]) {
    assert.equal(q.immediate,false);assert.equal(q.dueNow,0);assert.equal(q.effective,31*DAY)
  }
})
test('seat and token impacts are independently clamped at zero',()=>{
  assert.deepEqual(excess('Studio',5,400),{seats:2,tokens:0})
  assert.deepEqual(excess('Studio',1,92000),{seats:0,tokens:12000})
})
test('retention gives reason-specific alternatives and supports no offer',()=>{
  assert.equal(retention('Other'),null)
  assert.match(retention('Low use')??'',/Pause/)
  assert.match(retention('Price')??'',/Half/)
})

import {advance, advanceTrial, members, newAccount, newTrial, recoverTrial, resume, schedule, undo} from './ledger.ts'

test('pause, automatic restart and the subsequent renewal occur once at UTC boundaries',()=>{
  const a=newAccount(),scheduled=schedule(a,{kind:'pause',months:2}),restart=monthAfter(a.end,2)
  assert.equal(advance(scheduled,a.end-1).status,'Active')
  const paused=advance(scheduled,a.end)
  assert.equal(paused.resumes,restart)
  assert.equal(advance(paused,restart-1).status,'Paused')
  const after=advance(paused,monthAfter(restart,1))
  assert.deepEqual(after.receipts.map(r=>r.label),['Scheduled pause','Subscription paused','Subscription resumed','Renewal'])
  assert.equal(advance(after,after.now),after)
})
test('cancel and undo are idempotent and reactivation starts a new cycle',()=>{
  const a=newAccount(),scheduled=schedule(a,{kind:'cancel'})
  assert.equal(schedule(scheduled,{kind:'pause',months:1}),scheduled)
  assert.equal(advance(undo(scheduled),a.end).status,'Active')
  const cancelled=advance(scheduled,monthAfter(a.end,4))
  assert.equal(cancelled.status,'Cancelled')
  const active=resume(cancelled)
  assert.equal(active.status,'Active')
  assert.equal(active.start,cancelled.now)
  assert.equal(resume(active),active)
})
test('a downgrade changes actual editor entitlements at renewal and preserves the owner',()=>{
  const a=newAccount(true)
  assert.equal(schedule(a,{kind:'plan',plan:'Free',cadence:'monthly',keep:['Ari']}),a)
  const saved=schedule(a,{kind:'plan',plan:'Studio',cadence:'monthly',keep:['Lee','Dara']})
  assert.deepEqual(saved.editors,members)
  const applied=advance(saved,a.end)
  assert.deepEqual(applied.editors,['Lee','Dara'])
  assert.equal(applied.usage,0)
})
test('monthly upgrade, annual switch and one-cycle retention all use integer cents',()=>{
  const a=newAccount(),up=schedule(a,{kind:'plan',plan:'Collective',cadence:'monthly'})
  assert.equal(up.receipts.at(-1)?.cents,1974)
  const annual=advance(schedule(up,{kind:'plan',plan:'Collective',cadence:'yearly'}),up.end)
  assert.equal(annual.end,monthAfter(up.end,12))
  assert.equal(annual.receipts.at(-1)?.cents,60000)
  const two=advance(schedule(a,{kind:'discount'}),monthAfter(a.end,1))
  assert.deepEqual(two.receipts.slice(-2).map(r=>r.cents),[1200,2400])
})
test('trial conversion occurs at expiry and a workspace can only use its extension once',()=>{
  const a=newTrial()
  assert.equal(advanceTrial(a,a.expires-1).status,'Trial')
  assert.equal(advanceTrial({...a,method:true},a.expires).status,'Studio')
  const expired=advanceTrial(a,a.expires),extended=recoverTrial(expired,'Trial')
  assert.equal(extended.expires,expired.now+3*DAY)
  const again=advanceTrial(extended,extended.expires)
  assert.equal(recoverTrial(again,'Trial'),again)
  assert.equal(recoverTrial(again,'Free').draft,a.draft)
})

import {agents, runTeamAgent} from './ledger.ts'
test('resource execution enforces actual seat, agent and token limits and supports a restored team',()=>{
  const a=newAccount(true)
  const small=advance(schedule(a,{kind:'plan',plan:'Free',cadence:'monthly',keep:['Lee']}),a.end)
  assert.equal(runTeamAgent(small,'Dara',agents[0]),small)
  assert.equal(runTeamAgent(small,'Lee',agents[1]),small)
  const first=runTeamAgent(small,'Lee',agents[0])
  assert.equal(first.usage,5000)
  assert.equal(runTeamAgent(first,'Lee',agents[0]),first)
  const restored=schedule(first,{kind:'plan',plan:'Collective',cadence:'monthly',keep:members})
  assert.equal(runTeamAgent(restored,'Dara',agents[3]).usage,10000)
})
