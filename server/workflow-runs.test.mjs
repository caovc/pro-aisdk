import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { setTimeout } from 'node:timers/promises'
import { createWorkflowServer } from './workflow-runs.mjs'
import { starter } from '../src/agent-workspace/graph-runtime.ts'

test('a retried background run resumes from SQLite after a service restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'fw-runs-')), id = randomUUID()
  let server, base
  async function launch(interval) {
    server = createWorkflowServer({ filename: join(dir, 'runs.sqlite'), interval })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    base = 'http://127.0.0.1:' + server.address().port + '/api/workflow-runs'
  }
  async function stop() { if (server?.listening) await new Promise(resolve => server.close(resolve)) }
  function post(url, value, headers = {}) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(value) })
  }
  try {
    await launch(60000)
    assert.equal((await post(base, { id, graph: starter }, { Origin: 'https://foreign.example' })).status, 403)
    assert.equal((await post(base, { id, graph: starter })).status, 200)
    await post(base+'/'+id, {action:'pause'})
    const paused = await (await post(base+'/'+id, {action:'step'})).json()
    assert.deepEqual(paused.run.trace.map(e=>e.node), ['request'])
    await stop()
    await launch(15)
    await setTimeout(50)
    const recovered = await (await post(base, {id, graph:starter})).json()
    assert.deepEqual(recovered.run, paused.run)
    assert.equal((await post(base, {id, graph:{...starter,input:'{}'}})).status, 409)
    await post(base+'/'+id, {action:'resume'})
    let current
    for (let i=0; i<150; i++) {
      current = await (await fetch(base+'/'+id)).json()
      if (current.run.state === 'complete') break
      await setTimeout(15)
    }
    assert.equal(current.run.state, 'complete')
    assert.equal(current.run.fields.queue, 'print')
    assert.deepEqual(current.run.trace.map(e=>e.node), ['request','capacity','press','receipt'])
  } finally { await stop(); await rm(dir, {recursive:true, force:true}) }
})

test('stale draft publications preserve the other editor’s revision', async () => {
  const server = createWorkflowServer({ filename: ':memory:' })
  server.listen(0, '127.0.0.1')
  await once(server,'listening')
  const url = 'http://127.0.0.1:'+server.address().port+'/api/workflow-runs/drafts/'+randomUUID()
  const publish = (revision, graph) => fetch(url, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,graph})})
  try {
    const first = await (await publish(0,starter)).json()
    assert.equal(first.revision,1)
    const edited={...starter, input:'{"copies":560}'}
    assert.equal((await (await publish(1,edited)).json()).revision,2)
    assert.equal((await publish(1,starter)).status,409)
    assert.deepEqual((await (await fetch(url)).json()).graph,edited)
  } finally { await new Promise(resolve=>server.close(resolve)) }
})
