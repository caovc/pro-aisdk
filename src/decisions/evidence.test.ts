import assert from 'node:assert/strict'
import test from 'node:test'
import { assessClaim, evidenceBook, factSheet, searchEvidence } from './evidence.ts'

test('a source id alone cannot pass an unrelated or contradicted answer',()=>{
  const facts=evidenceBook(factSheet)
  assert.equal(assessClaim('When does the studio open?',facts[0].answer,['R1'],facts)?.id,'R1')
  assert.equal(assessClaim('When does the studio open?','The studio never opens at noon.',['R1'],facts),undefined)
  assert.equal(assessClaim('When do reservations close?',facts[0].answer,['R1'],facts),undefined)
  assert.equal(assessClaim('What is the balance?','The balance is $100.',['R4'],[{id:'R4',question:'What is the balance?',answer:'The balance is -$100.'}]),undefined)
  assert.throws(()=>evidenceBook('id,question,answer\nx,One?,One.\nx,Two?,Two.'),/unique ID/)
})
test('evidence loop separates successful, partial and unanswered searches',()=>{
  const facts=evidenceBook(factSheet),task='When does the studio open? Who signs the equipment handoff?'
  assert.equal(searchEvidence(task,facts,1,90).reason,'Lookup budget reached')
  assert.equal(searchEvidence(task,facts,1,90).score,50)
  assert.equal(searchEvidence(task,facts,3,90).answers.length,2)
  assert.equal(searchEvidence(task,facts,3,50).steps.length,1)
  assert.equal(searchEvidence('Where do whales live?',facts,3,90).reason,'Evidence exhausted')
})
