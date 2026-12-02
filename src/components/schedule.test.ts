import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultSchedule, loadSchedule, nextRun } from './schedule.ts'

test('spring gaps skip an occurrence and fall overlaps schedule one execution', () => {
  const settings = { ...defaultSchedule, frequency: 'daily' as const, zone: 'America/New_York', time: '02:30' }
  assert.equal(nextRun(settings, Date.parse('2026-03-08T05:00:00Z')), Date.parse('2026-03-09T06:30:00Z'))
  const overlap = { ...settings, time: '01:30' }
  assert.equal(nextRun(overlap, Date.parse('2026-11-01T04:00:00Z')), Date.parse('2026-11-01T05:30:00Z'))
  assert.equal(nextRun(overlap, Date.parse('2026-11-01T05:31:00Z')), Date.parse('2026-11-02T06:30:00Z'))
})

test('a saved schedule validates its settings independently from old execution rows', () => {
  const saved = JSON.stringify({ settings: { ...defaultSchedule, zone: 'Asia/Shanghai' }, history: [null, { id: 1, at: 200, status: 'finished' }] })
  assert.equal(loadSchedule(saved, 1000).settings.zone, 'Asia/Shanghai')
  assert.equal(loadSchedule(saved, 1000).history.length, 1)
  assert.deepEqual(loadSchedule('not JSON', 1000).settings, defaultSchedule)
})
