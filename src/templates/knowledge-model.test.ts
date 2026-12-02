import assert from 'node:assert/strict'
import test from 'node:test'
import { indexSources, rankPassages } from './knowledge-model.ts'

test('the scoped sparse vector index ranks the closest passage and preserves its citation', () => {
  const source = {name:'Studio guide',body:'Paper press. Indigo linen. Paper press with many spare tools and cleaning kits. Paper presses tomorrow.'}
  const index = indexSources([source])
  assert.equal(index.vectors.length,4)
  assert.ok(index.weights.get('indigo')! > index.weights.get('paper')!)
  const result = rankPassages(index,'paper press')
  assert.deepEqual(result.map(p=>p.index),[0,2,3])
  assert.deepEqual(result[0].matches,['paper','press'])
  assert.equal(result[0].source,'Studio guide')
  assert.equal(rankPassages(index,'inside indigoes').length,0)
  assert.equal(rankPassages(indexSources([]),'indigo').length,0)
})
