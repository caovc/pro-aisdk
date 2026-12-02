import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { recordingDiagnostics } from './recording-diagnostics.mjs'

test('diagnostics admit two requests and enforce the actual HTTP quota up to the exact window boundary',async () => {
  let clock=10000
  const api=createServer(recordingDiagnostics({now:()=>clock}))
  api.listen(0,'127.0.0.1');await once(api,'listening')
  const endpoint='http://127.0.0.1:'+api.address().port
  try {
    const first=await fetch(endpoint)
    assert.equal(first.headers.get('ratelimit-remaining'),'1')
    const second=await fetch(endpoint)
    assert.equal(second.status,200)
    clock+=4900
    const limited=await fetch(endpoint)
    assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'1')
    assert.equal((await limited.json()).outcome,'limited')
    clock+=100
    assert.equal((await fetch(endpoint)).status,200)
    assert.equal((await fetch(endpoint,{method:'POST'})).status,405)
  } finally {api.closeAllConnections();await new Promise(resolve=>api.close(resolve))}
})
