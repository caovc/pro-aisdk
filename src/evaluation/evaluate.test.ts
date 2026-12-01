import { test } from 'node:test'
import assert from 'node:assert/strict'
import { evaluate } from './evaluate.ts'
test('case insensitive F1 and separate time gate', () => {
 const row = {key:'test',expected:'one TWO',actual:'two',latency:121}
 const [result] = evaluate([row], {minScore:80,maxLatency:120})
 assert.equal(result.score,67)
 assert.deepEqual(result.issues,['Content mismatch','Slow response'])
})
