import assert from 'node:assert/strict'
import test from 'node:test'
import { dynamicDefinition, runInputHooks, runPreliminary, runRepair, runDynamic, type ProofEvent } from './operations.ts'

test('streamed input hooks share an ID and assemble the model arguments before execution', async () => {
  const label = 'Foil "blue"'
  const events = await runInputHooks(label,4)
  assert.equal(events[0].hook,'onInputStart')
  assert.equal(events.filter(e=>e.hook==='onInputDelta').map(e=>e.detail).join(''),JSON.stringify({label}))
  assert.deepEqual(events.slice(-2).map(e=>e.hook),['onInputAvailable','execute'])
  assert.equal(events.at(-1)?.detail,label.toUpperCase())
  assert.equal(new Set(events.map(e=>e.id)).size,1)
})

test('preliminary events stream before the single committed final tool result', async () => {
  const events:ProofEvent[] = []
  await runPreliminary(3,e=>events.push(e))
  assert.deepEqual(events.map(e=>[e.done,e.preliminary]), [[1,true],[2,true],[3,true],[3,false]])
})

test('repair normalizes a safe numeric string and refuses unsupported requests without execution', async () => {
  const valid = await runRepair(12,true)
  assert.deepEqual([valid.attempts,valid.calls,valid.accepted],[0,1,12])
  const ok = await runRepair('12',true)
  assert.deepEqual([ok.attempts,ok.calls,ok.accepted],[1,1,12])
  const disabled = await runRepair('12',false)
  assert.deepEqual([disabled.attempts,disabled.calls,disabled.accepted],[0,0,undefined])
  const refused = await runRepair('120',true)
  assert.deepEqual([refused.attempts,refused.calls,refused.accepted],[1,0,undefined])
})

test('runtime registration selects a dynamic tool and preserves its typed data as unknown', async () => {
  assert.deepEqual(dynamicDefinition('wordCount').schema.required,['passage'])
  assert.deepEqual(dynamicDefinition('initials').schema.required,['name'])
  assert.deepEqual(await runDynamic('wordCount','Letter press'),{name:'wordCount',dynamic:true,output:2})
  assert.deepEqual(await runDynamic('initials','Letter press'),{name:'initials',dynamic:true,output:'LP'})
})

import {runRepairJson} from './operations.ts'

test('raw model JSON invokes the real repair hook and refuses extra fields and ambiguous values',async()=>{
  assert.deepEqual((await runRepairJson('{"copies":"8",}',true)).events,['repair attempted','input normalized','execute'])
  for(const raw of ['{"copies":4,"other":true}','{"copies":"8", "copies":2,}', '{"copies":-4,}','{"copies":"1.2",}']){
    assert.equal((await runRepairJson(raw,true)).calls,0)
  }
  assert.equal((await runRepairJson('{"copies":"8",}',false)).calls,0)
})

test('a saved preliminary checkpoint resumes at the next proof with only one new final event',async()=>{
  const checks:ProofEvent[]=[]
  await runPreliminary(4,e=>checks.push(e),0,undefined,2)
  assert.deepEqual(checks.map(e=>[e.done,e.preliminary]),[[3,true],[4,true],[4,false]])
})
