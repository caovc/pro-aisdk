import assert from 'node:assert/strict'
import test from 'node:test'
import { countTokens as cl100k } from 'gpt-tokenizer/encoding/cl100k_base'
import { countTokens as o200k } from 'gpt-tokenizer/encoding/o200k_base'
import { contextFields, recentTurns } from './context-tokens.ts'
import { initialQueue, movePrompt } from './queue-state.ts'

test('model tokenizers distinguish encodings and count literal special-token strings',()=>{
  const safe = {allowedSpecial:new Set<string>(),disallowedSpecial:new Set<string>()}
  assert.equal(cl100k('你好世界',safe),5)
  assert.equal(o200k('你好世界',safe),2)
  assert.equal(cl100k('hello world',safe),2)
  assert.ok(o200k('<|endoftext|>',safe)>1)
})
test('prepared fields preserve roles, selected file text and newlines; compacting keeps full recent turns',()=>{
  const initial=initialQueue().messages
  const history=[...initial,...initial.map(row=>({...row,id:row.id+'2'}))]
  assert.deepEqual(recentTurns(history).map(row=>row.id),['sample-q2','sample-a2'])
  const fields=contextFields('',[{name:'proof.txt',id:'proof',body:'你好世界\n'}],recentTurns(history),'Check this.')
  assert.deepEqual(fields.map(row=>row.role),['system','user','assistant','user'])
  assert.equal(fields[0].text,'你好世界\n')
  assert.equal(fields.at(-1)?.text,'Check this.')
  assert.deepEqual(recentTurns(initial),initial)
})
test('queue moves preserve the pending identities and ignore outdated controls',()=>{
  const items=initialQueue().pending
  assert.deepEqual(movePrompt(items,'two','one'),[items[1],items[0]])
  assert.deepEqual(movePrompt(items,'one',1),[items[1],items[0]])
  assert.equal(movePrompt(items,'two','missing'),items)
  assert.equal(movePrompt(items,'one',-1),items)
})
