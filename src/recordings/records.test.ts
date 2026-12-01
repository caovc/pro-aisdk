import test from 'node:test'
import assert from 'node:assert/strict'
import { consume, exampleRuns, quotaAt, summarize } from './records.ts'

test('receipt counts measured usage for completed calls in a failed run', () => {
  const receipt = summarize(exampleRuns[0])
  assert.deepEqual(receipt, {tokens: 1260, cost: 0.00174, durationMs: 741, status: 'Failed'})
  assert.equal(summarize({id:'empty', task:'No steps', spans:[]}).durationMs, 0)
})
test('rolling provider quota isolates providers, rejects non-whole usage and expires on the exact boundary', () => {
  const first = consume([], 'Cedar', 2, 2000)
  assert.equal(consume(first.events, 'Cedar', 61, 1).events, first.events)
  assert.equal(consume(first.events, 'Cedar', 2, -1).events, first.events)
  assert.equal(consume(first.events, 'Linden', 3, 12).events.length, 2)
  assert.deepEqual(quotaAt(first.events, 'Cedar', 62), {requests:0, tokens:0})
})
test('request quota rejects a fourth call even when tokens remain', () => {
  const batch = [1,2,3].map(time=>({provider:'Cedar' as const, time, tokens:1}))
  assert.equal(consume(batch,'Cedar',4,2).events, batch)
})
