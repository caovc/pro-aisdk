import test from 'node:test'
import assert from 'node:assert/strict'
import { changeSchedule, deliverySeed, quietAt, releaseDue, releaseTime, routeEvent, undoNoticeChange, updateNotices } from './notification-data.ts'

const schedule={...deliverySeed.schedule,days:[1],zone:'America/New_York'}
const monday='2026-12-08T03:30:00Z', tuesday7='2026-12-08T12:00:00.000Z'
const event={id:'unique',topic:'Evaluation finished' as const,title:'Night run',description:'Three checks passed.'}
test('overnight schedule uses weekday of the start and excludes exact end',()=>{
  assert.equal(releaseTime(schedule,Date.parse(monday),event.topic),tuesday7)
  assert.equal(quietAt(schedule,Date.parse('2026-12-08T11:59Z')),true)
  assert.equal(quietAt(schedule,Date.parse(tuesday7)),false)
  assert.equal(quietAt(schedule,Date.parse('2026-12-09T03:30Z')),false)
})
test('skipped and repeated Eastern hours resolve using real elapsed time',()=>{
  const dst={...schedule,days:[6],start:'23:00',end:'02:30'}
  assert.equal(releaseTime(dst,Date.parse('2026-03-08T06:30Z'),event.topic),'2026-03-08T07:00:00.000Z')
  assert.equal(releaseTime(dst,Date.parse('2026-11-01T05:30Z'),event.topic),'2026-11-01T07:30:00.000Z')
})
test('muted events, deduplication, combined quiet windows and priority bypass',()=>{
  const state={...deliverySeed,schedule:{...schedule,priorityBypass:true,pauseUntil:'2026-12-08T09:00Z'}}
  assert.equal(routeEvent(state,{...event,topic:'Workspace changes'},monday),state)
  const routed=routeEvent(state,event,monday)
  assert.equal(routed.items[0].due,tuesday7)
  assert.equal(routeEvent(routed,event,monday),routed)
  assert.equal(routeEvent(state,{...event,topic:'Pass rate dropped'},monday).items[0].due,null)
})
test('release is idempotent and schedule changes reprocess items already held',()=>{
  const state=routeEvent({...deliverySeed,schedule},event,monday)
  assert.equal(releaseDue(state,monday),state)
  const next=releaseDue(state,tuesday7)
  assert.equal(next.items[0].due,null)
  assert.equal(releaseDue(next,tuesday7),next)
  assert.equal(changeSchedule(state,{enabled:false},monday).items[0].due,null)
})
test('undo restores only changed flags and preserves other fields',()=>{
  const next=updateNotices(deliverySeed,['baseline','routing'],'unread',false)
  assert.equal(next.undo.length,1)
  const manual={...next,items:next.items.map(row=>({...row,archived:true}))}
  assert.equal(undoNoticeChange(manual).items[0].unread,true)
  assert.equal(undoNoticeChange(manual).items[0].archived,true)
})
