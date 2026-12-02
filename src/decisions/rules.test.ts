import test from 'node:test'
import assert from 'node:assert/strict'
import {routeRequest,scorecard,assessReleaseNote,judgeCandidates,verifyOutput,detectLoop,tagEmail,matchEntities,queryTable} from './rules.ts'

test('router abstains on ties and weak evidence',()=>{
  assert.equal(routeRequest('invoice shipment',0).desk,'Manual review')
  assert.equal(routeRequest('refund payment',60).desk,'Accounts')
  assert.equal(routeRequest('refund payment',70).desk,'Manual review')
})
test('scorecard normalizes weights and rejects an empty weighting',()=>{
  assert.equal(scorecard([{value:90,weight:3},{value:10,weight:1}]),70)
  assert.equal(scorecard([{value:75,weight:0}]),null)
})
test('release note checks separate technical details, impact and safeguards',()=>{
  assert.deepEqual(assessReleaseNote('Updates a request route to help operators. Flag, test and rollback.'), [67, 100, 100])
  assert.deepEqual(assessReleaseNote('An update without any details.'), [0, 0, 0])
})
test('judge favors covering terms and preserves ties',()=>{
  assert.deepEqual(judgeCandidates('ink paper',['ink','paper ink','ink paper','']).map(r=>r.index),[1,2,0])
})
test('verifier rejects invalid shape, confidence and unlisted evidence',()=>{
  assert.equal(verifyOutput('[]',[]).length,1)
  assert.equal(verifyOutput('{',[]).length,1)
  assert.equal(verifyOutput('{"answer":"Ready","confidence":2,"sources":["x"]}',[]).length,2)
  assert.deepEqual(verifyOutput('{"answer":"Ready","confidence":0,"sources":["R1"]}',['R1']),[])
})
test('loop breaker recognizes repeating operator and argument sequences',()=>{
  assert.deepEqual(detectLoop(['a:1','b:2','a:1','B:2'],8).cycle,['a:1','b:2'])
  assert.equal(detectLoop(['a:1','a:2'],3).action,'Continue')
  assert.equal(detectLoop(['a:1','a:2'],2).reason,'Step budget reached')
})
test('mail tagger uses exact terms and title weighting',()=>{
  assert.deepEqual(tagEmail('Invoice','error').map(x=>x.tag),['Billing','Support'])
  assert.deepEqual(tagEmail('Meetinghouse','coincidence'),[])
})
test('duplicate candidates normalize accents and reordered name tokens',()=>{
  assert.equal(matchEntities(['Café West','West cafe','Dock yard'],90).length,1)
  assert.equal(matchEntities(['Café West','West cafe'],100)[0].similarity,100)
})
test('cross-directory matches compare only source against reference records',()=>{
  assert.deepEqual(matchEntities(['Café West','West cafe'],100,['Dock yard']), [])
  assert.deepEqual(matchEntities(['Café West'],100,['West cafe']), [{left:'Café West',right:'West cafe',similarity:100}])
})
test('table filters before ranking and aggregating',()=>{
  assert.deepEqual(queryTable('North',9,'value').rows.map(r=>r.item),['Paper'])
  assert.equal(queryTable('South',0,'quantity').total,154)
  assert.equal(queryTable('All',40,'quantity').rows.length,0)
  assert.equal(queryTable('All',0,'quantity','west notebook').total,84)
  assert.equal(queryTable('North',0,'value','west notebook').total,0)
})
