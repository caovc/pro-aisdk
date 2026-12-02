import test from 'node:test'
import assert from 'node:assert/strict'
import { initialSuite } from '../evaluation/suite.ts'
import { compareQuality, orderedRuns, readQualityFile } from './quality-data.ts'
import { rate, type EvaluationCase, type Run } from './quality-model.ts'

const now='2026-12-01T09:00:00.000Z'
const make=(id:string,actual='Yes',expected='Yes'):EvaluationCase=>({id,label:id,group:'Field',expected,actual})
const read=(source:string,filename='a.jsonl')=>readQualityFile(source,filename,now,'snapshot')
const run=(cases:EvaluationCase[]):Run=>({id:'run',label:'Field test',at:now,cases})

test('BOM, empty lines and stable derived identifiers round-trip in JSON Lines',()=>{
  const row={label:'Desk',group:'Dispatch',expected:'Open',actual:''}
  const sample=read('\ufeff'+JSON.stringify(row)+'\r\n\n')
  assert.equal(sample.cases.length,1)
  assert.equal(read(JSON.stringify([row]),'data.json').cases[0].id,sample.cases[0].id)
  assert.equal(rate(sample),0)
})
test('rejected file errors identify broken lines and duplicate IDs',()=>{
  const row=JSON.stringify(make('row'))
  assert.throws(()=>read(row+'\n\n{'),/Line 3/)
  assert.throws(()=>read(row+'\n'+row),/Duplicate case ID/)
  assert.throws(()=>read('x'.repeat(1_000_001)),/1 MB/)
})
test('named evaluation JSON maps categories and uses exact match despite judge scores',()=>{
  const {draft}=initialSuite()
  const row={...draft.rows[0],key:'',tags:'',expected:'A B',actual:'A',judge:{score:100,reason:'partial'}}
  const named={...draft,rows:[row],recordedAt:'2026-12-02T01:00:00+08:00'}
  const result=read(JSON.stringify(named),'suite.json')
  assert.equal(result.label,draft.name);assert.equal(result.cases[0].group,'Ungrouped')
  assert.equal(result.at,'2026-12-01T17:00:00.000Z');assert.equal(rate(result),0)
  assert.throws(()=>read(JSON.stringify({...named,recordedAt:'2026-12-01'}),'suite.json'),/ISO timestamp/)
})
test('baseline comparison isolates answer changes from additions, removals and target changes',()=>{
  const before=run([make('a'),make('b','No'),make('c'),make('d')])
  const after=run([make('a','missing'),make('b',' yes '),make('c','new','new'),make('e')])
  assert.deepEqual(compareQuality(before,after),{paired:2,fixed:1,regressed:1,changed:1,added:1,removed:1,delta:0})
  assert.equal(compareQuality(before,run([make('x')])).delta,null)
  assert.equal(rate(after),75)
})
test('chronological display follows recorded times regardless of import order',()=>{
  const first={...run([make('a')]),at:'2026-11-15T10:00:00Z'},last={...first,at:now}
  assert.deepEqual(orderedRuns([last,first]),[first,last])
  assert.deepEqual(read(JSON.stringify(last),'saved.json'),last)
})
