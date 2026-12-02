import assert from 'node:assert/strict'
import {test} from 'node:test'
import {parseSamples,quote} from './estimate.ts'

test('reported charges override rates, unpriced measurements use the supplied rate', () => {
  const samples=parseSamples('[{"inputTokens":40,"outputTokens":5,"totalCost":0.01},{"inputTokens":5000,"outputTokens":0}]')
  assert.deepEqual(quote(samples,{input:4,output:50},10,0.01),{count:10,usd:0.15,credits:15,min:0.1,max:0.2})
  assert.equal(quote(samples,{input:0,output:0},2.5,1),null)
  assert.equal(quote(samples,{input:0,output:0},1,0),null)
  assert.throws(()=>parseSamples('[{"inputTokens":-1,"outputTokens":0}]'))
})
