import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { UIMessage } from 'ai'
import { replyInterruption, reportedMessages } from './reply-actions.ts'

const data:UIMessage[] = [
  {id:'system', role:'system',parts:[{type:'text',text:'internal'}]},
  {id:'u',role:'user',parts:[{type:'text',text:'Question'},{type:'file',mediaType:'text/plain',url:'https://example.org/private'}]},
  {id:'a',role:'assistant',parts:[{type:'reasoning',text:'scratch'},{type:'text',text:'Answer'}]},
  {id:'later',role:'user',parts:[{type:'text',text:'Later'}]}
]
test('report evidence includes text only and ends at the targeted assistant reply',()=>{
  assert.deepEqual(reportedMessages(data,'a',true),[{id:'u',role:'user',text:'Question'},{id:'a',role:'assistant',text:'Answer'}])
  assert.deepEqual(reportedMessages(data,'a',false),[{id:'a',role:'assistant',text:'Answer'}])
  assert.deepEqual(reportedMessages(data,'u',true),[])
  assert.deepEqual(reportedMessages(data,'missing',true),[])
})
test('SDK finish distinguishes stop, disconnect and length from normal and other failures',()=>{
  const event = {isAbort:false,isError:false,isDisconnect:false,message:data[2]}
  for (const [flag,reason] of [[{isAbort:true},'Stopped'],[{isDisconnect:true,isError:true},'Connection lost'],[{finishReason:'length'},'Length limit']] as const) {
    assert.deepEqual(replyInterruption({...event,...flag}),{reason,text:'Answer'})
  }
  assert.equal(replyInterruption({...event,finishReason:'stop'}),undefined)
  assert.equal(replyInterruption({...event,isError:true}),undefined)
})
