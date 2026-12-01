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
