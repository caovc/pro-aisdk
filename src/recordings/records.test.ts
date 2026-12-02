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

import { deadline, parseHeaderText, publicHeaders, readQuota } from './http.ts'
import { readUsageReceipt } from './receipt.ts'

test('quota metadata supports HTTP-date retries, delta seconds, zero remaining and safe headers', () => {
  const now = Date.UTC(2026, 1, 2)
  const headers = parseHeaderText('Authorization: secret\r\nSet-Cookie: session\r\nRateLimit-Limit: 10;w=60\r\nRateLimit-Remaining: 0\r\nRateLimit-Reset: 7\r\nRetry-After: ' + new Date(now + 5000).toUTCString())
  assert.deepEqual(readQuota(headers, now),{limit:10,remaining:0,tokens:null,tokensRemaining:null,retryAt:now+5000,resetAt:now+7000})
  assert.equal(deadline('12',now), now + 12000)
  assert.equal(deadline('0',now),now)
  assert.equal(deadline('-3',now,true),null)
  assert.equal(deadline('1e99',now),null)
  assert.equal('authorization' in publicHeaders(new Headers({authorization:'secret'})),false)
  assert.equal(headers.has('set-cookie'),false)
})
test('AI SDK usage classes partition totals and retain the reported USD charge', () => {
  const value = readUsageReceipt({response:{modelId:'demo'},usage:{inputTokens:16,outputTokens:8,inputTokenDetails:{cacheReadTokens:4,cacheWriteTokens:2},outputTokenDetails:{reasoningTokens:3}}, providerMetadata:{gateway:{cost:'0.042'}}})
  assert.deepEqual(value.categories.map(row=>row.tokens),[10,4,2,5,3])
  assert.equal(value.totalCost,.042)
  assert.equal(readUsageReceipt({model:'unknown',inputTokens:0,outputTokens:1}).totalCost,null)
  assert.throws(()=>readUsageReceipt({inputTokens:2,outputTokens:0,cachedInputTokens:4}),/exceed/)
})
