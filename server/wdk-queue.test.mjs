import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {setTimeout as delay} from 'node:timers/promises'
import test from 'node:test'
import {createWorkflowServer} from './workflow-runs.mjs'
import {patterns} from '../src/free-blocks/previews/workflow-model.ts'

const make=(slug,opts={})=>({id:randomUUID(),slug,options:{input:patterns[slug].input,language:'es',firstDraftAction:false,completeGlossary:false,...opts}})
const post=(url,data)=>fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)})
async function until(url,condition){
  for(let i=0;i<350;i++){const response=await fetch(url),job=await response.json();if(condition(job))return job;await delay(12)}
  throw new Error('Timed out waiting for worker checkpoint')
}
test('all five queued workflows execute the same original tools and branches as the browser',async t=>{
  const server=createWorkflowServer({filename:':memory:',interval:5})
  server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(resolve=>server.close(resolve)))
  const base='http://127.0.0.1:'+server.address().port+'/api/workflow-runs/wdk'
  await Promise.all(Object.keys(patterns).map(async slug=>{
    const body=make(slug)
    const expected=[]
    await patterns[slug].run(body.options,async(node,detail)=>{expected.push({node,detail})},node=>expected.push({node,detail:'This path was not needed.'}))
    assert.equal((await post(base,body)).status,200)
    const job=await until(base+'/'+body.id,item=>item.state==='complete')
    assert.equal(job.output,expected.find(step=>step.node==='finish').detail)
    assert.equal(job.receipts.length,expected.length)
    assert.equal(new Set(job.receipts.map(row=>row.key)).size,job.receipts.length)
    for(const node of new Set(expected.map(step=>step.node))){
      assert.deepEqual(job.receipts.filter(step=>step.node===node).map(step=>step.detail),expected.filter(step=>step.node===node).map(step=>step.detail))
    }
    assert.deepEqual(await (await post(base,body)).json(),job)
  }))
})

test('WDK survives a killed worker, retries a rolled-back output exactly once, and never advances a cancelled run',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'fieldwork-wdk-')),file=join(dir,'runs.sqlite')
  const db=new DatabaseSync(file)
  db.exec("CREATE TABLE workflow_runs (id TEXT PRIMARY KEY,graph TEXT NOT NULL,checkpoint TEXT NOT NULL,state TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0)")
  let worker,base
  async function launch(interval){
    const source=`import {createWorkflowServer} from ${JSON.stringify(new URL('./workflow-runs.mjs',import.meta.url).href)};
      const server=createWorkflowServer({filename:process.argv[1],interval:Number(process.argv[2])});
      server.listen(0,'127.0.0.1',()=>process.send(server.address().port));`
    worker=spawn(process.execPath,['--input-type=module','-e',source,file,String(interval)],{stdio:['ignore','ignore','inherit','ipc']})
    const [port]=await once(worker,'message')
    base='http://127.0.0.1:'+port+'/api/workflow-runs/wdk'
  }
  async function kill(){if(worker?.exitCode===null && worker.signalCode===null){const ended=once(worker,'exit');worker.kill('SIGKILL');await ended}}
  t.after(async()=>{await kill();db.close();await rm(dir,{recursive:true})})
  await launch(80)
  db.exec("CREATE TRIGGER block_draft BEFORE INSERT ON wdk_outputs WHEN NEW.key='draft/1' BEGIN SELECT RAISE(ABORT,'fixture storage unavailable'); END")
  const body=make('wdk-workflows-sequential-worfklow')
  await post(base,body)
  await until(base+'/'+body.id,job=>job.receipts.some(row=>row.state==='done'))
  await kill()
  const saved=db.prepare('SELECT count(*) AS n FROM wdk_outputs WHERE run=?').get(body.id).n
  assert.ok(saved>=1)
  await launch(12)
  await until(base+'/'+body.id,job=>job.state==='failed')
  assert.equal(db.prepare("SELECT count(*) AS n FROM wdk_outputs WHERE run=? AND key='draft/1'").get(body.id).n,0)
  assert.equal((await post(base,{...body,options:{...body.options,input:'Another request'}})).status,409)
  db.exec('DROP TRIGGER block_draft')
  await Promise.all([post(base+'/'+body.id,{action:'retry'}),post(base+'/'+body.id,{action:'retry'}),post(base,body)])
  const completed=await until(base+'/'+body.id,job=>job.state==='complete')
  assert.match(completed.output,/Register at the workshop desk/)
  assert.deepEqual(completed.receipts.filter(s=>s.node==='check').map(s=>s.key),['check/1','check/2'])
  const count=db.prepare('SELECT COUNT(*) AS n FROM wdk_outputs WHERE run=?').get(body.id).n
  assert.equal(count,completed.receipts.filter(step=>step.state==='done').length)
  const another=make('wdk-workflows-parallel-worfklow')
  await post(base,another)
  await until(base+'/'+another.id,job=>job.receipts.some(step=>step.state==='running'))
  const paused=await (await post(base+'/'+another.id,{action:'pause'})).json()
  await delay(45)
  assert.deepEqual(await (await fetch(base+'/'+another.id)).json(),paused)
  const cancelled=await (await post(base+'/'+another.id,{action:'cancel'})).json()
  assert.equal(cancelled.state,'cancelled')
  assert.equal(cancelled.receipts.some(step=>step.state==='running'),false)
  await kill();await launch(8)
  await post(base+'/'+another.id,{action:'resume'})
  await delay(60)
  assert.deepEqual(await (await fetch(base+'/'+another.id)).json(),cancelled)
})
