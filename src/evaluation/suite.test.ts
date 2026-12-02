import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialSuite, measure, pairedRuns, parseDataset, parseJudge, passInterval } from './suite.ts'

test('import preserves judge measurements and rejects ambiguous case IDs', () => {
  const { draft } = initialSuite()
  const copy = structuredClone(draft)
  copy.rows[0].judge = { score: 90, reason: 'Grounded' }
  assert.deepEqual(parseDataset(copy), copy)
  copy.rows[1].id = copy.rows[0].id
  assert.throws(() => parseDataset(copy), /unique ID/)
  assert.throws(() => parseJudge({score: 101, reason: 'High'}))
})
test('weighted scores distinguish missing measurements from measured failures', () => {
  const { draft } = structuredClone(initialSuite())
  draft.policy.judgeWeight = 50
  const row = draft.rows[0]
  assert.equal(measure(draft)[0].score, null)
  row.judge = {score: 100, reason: 'Verified'}
  assert.equal(measure(draft)[0].score, 90)
  assert.equal(measure(draft)[0].pass, true)
})
test('pair only matching case inputs across runs, including reordered imports', () => {
  const { baseline, draft } = structuredClone(initialSuite())
  draft.rows.reverse()
  draft.rows[0].prompt += '?'
  const pairs = pairedRuns(baseline, draft)
  assert.deepEqual(pairs.map(pair => pair.next.row.id), ['refill','gate'])
  assert.deepEqual(passInterval(0,0), null)
  assert.deepEqual(passInterval(1,3), [6,79])
})
