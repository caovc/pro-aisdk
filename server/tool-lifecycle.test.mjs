import assert from 'node:assert/strict'
import test from 'node:test'
import {once} from 'node:events'
import {createChatServer} from './chat.mjs'
import {runDynamic,runInputHooks} from '../src/tool-lifecycle/operations.ts'

test('HTTP records survive split Unicode and abort, truncation and bad frames cannot execute a tool',async t=>{
  const server=createChatServer()
  server.listen(0,'127.0.0.1');await once(server,'listening')
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()}))
  const url='http://127.0.0.1:'+server.address().port+'/api/chat/tool-lifecycle'
  const label='蓝 🌿 "foil"'
  for(const fault of ['truncate','malformed']){
    const hooks=[]
    await assert.rejects(runInputHooks(label,4,e=>hooks.push(e.hook),0,{url,fault}),fault==='truncate'?/final frame/:/Invalid JSON frame/)
    assert.deepEqual(hooks,['onInputStart','onInputDelta'])
  }
  const abort=new AbortController(),cancelled=[]
  await assert.rejects(runInputHooks(label,4,e=>{cancelled.push(e.hook);if(e.hook==='onInputDelta')abort.abort()},0,{url,signal:abort.signal}),{name:'AbortError'})
  assert.ok(!cancelled.includes('execute'))
  const events=await runInputHooks(label,4,undefined,0,{url})
  assert.equal(events.filter(e=>e.hook==='onInputDelta').map(e=>e.detail).join(''),JSON.stringify({label}))
  assert.equal(events.at(-1)?.detail,label.toUpperCase())
  assert.deepEqual(await runDynamic('initials','blue paper',{url}),{name:'initials',dynamic:true,output:'BP'})
  const rejected=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'execute',name:'other',input:{name:'desk'}})})
  assert.equal(rejected.status,400)
})

