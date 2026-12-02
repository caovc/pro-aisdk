import {patterns,translationExamples} from '../src/free-blocks/previews/workflow-model.ts'

const stopped = Symbol('wait for the worker')
const fail = (status,message) => Object.assign(new Error(message),{status})
const validId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
function definition(body) {
  if (!body || !validId.test(body.id) || typeof body.slug!=='string' || !Object.hasOwn(patterns,body.slug)) throw fail(400,'Choose a known Workflow DevKit example and a valid run ID.')
  const o=body.options
  if (!o || typeof o.input!=='string' || !o.input.trim() || o.input.length>1600 || !['es','fr'].includes(o.language) ||
    typeof o.completeGlossary!=='boolean' || typeof o.firstDraftAction!=='boolean') throw fail(400,'Provide valid workflow inputs of up to 1,600 characters.')
  if(body.slug==='wdk-workflows-evaluator-workflow' && !translationExamples.some(sample=>sample.source===o.input.trim())) throw fail(400,'Choose one of the glossary examples.')
  return {slug:body.slug,options:{input:o.input.trim(),language:o.language,completeGlossary:o.completeGlossary,firstDraftAction:o.firstDraftAction}}
}

// Replay the pure branching rules to find the next runnable stage(s). Repeated
// visits to the same node have different keys. Previously committed effects
// satisfy their await points without writing or calling the stage tool again.
async function frontier(spec,receipts){
  const visited=new Map(), known=new Set(receipts.map(row=>row.key)), pending=[]
  const keyFor=node=>{
    const occurrence=1+(visited.get(node)??0)
    visited.set(node,occurrence)
    return node+'/'+occurrence
  }
  try{
    await patterns[spec.slug].run(spec.options,async (node,detail)=>{
      const key=keyFor(node)
      if(known.has(key))return
      pending.push({key,node,detail,state:'running'})
      throw stopped
    },node=>{
      const key=keyFor(node)
      if(!known.has(key))pending.push({key,node,state:'skipped',detail:'This path was not needed.'})
    })
  }catch(error){if(error!==stopped)throw error}
  return pending
}

export function createWdkQueue(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS wdk_stages (
    run TEXT NOT NULL REFERENCES workflow_runs(id), key TEXT NOT NULL, node TEXT NOT NULL, state TEXT NOT NULL,
    detail TEXT NOT NULL, started INTEGER NOT NULL, finished INTEGER, PRIMARY KEY(run,key)
  );
  CREATE TABLE IF NOT EXISTS wdk_outputs (
    run TEXT NOT NULL, key TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL,
    PRIMARY KEY(run,key), FOREIGN KEY(run,key) REFERENCES wdk_stages(run,key)
  );`)
  const find=db.prepare("SELECT * FROM workflow_runs WHERE id=? AND kind='wdk'")
  const stages=db.prepare('SELECT key,node,state,detail,started,finished FROM wdk_stages WHERE run=? ORDER BY rowid')
  const effect=db.prepare('INSERT INTO wdk_outputs(run,key,body,created) VALUES (?,?,?,?)')
  const finish=db.prepare("UPDATE wdk_stages SET state='done',finished=? WHERE run=? AND key=? AND state='running'")
  const insertStage=db.prepare('INSERT INTO wdk_stages(run,key,node,state,detail,started,finished) VALUES(?,?,?,?,?,?,?)')
  const change=db.prepare("UPDATE workflow_runs SET state=?,checkpoint=?,revision=revision+1 WHERE id=? AND kind='wdk'")
  const insertRun=db.prepare("INSERT OR IGNORE INTO workflow_runs(id,graph,checkpoint,state,kind) VALUES (?,?,'{}','running','wdk')")
  const working=new Set()
  let closed=false
  function transaction(fn){
    db.exec('BEGIN IMMEDIATE')
    try{const value=fn();db.exec('COMMIT');return value}
    catch(error){db.exec('ROLLBACK');throw error}
  }
  function view(id){
    const row=find.get(id)
    if(!row)throw fail(404,'Background run not found.')
    const spec=JSON.parse(row.graph)
    const receipts=stages.all(id).map(stage=>({...stage,detail:['done','skipped'].includes(stage.state)?stage.detail:null}))
    return {id,...spec,state:row.state,revision:row.revision,error:JSON.parse(row.checkpoint).error??null,receipts,
      output:receipts.find(stage=>stage.node==='finish' && stage.state==='done')?.detail??null}
  }
  function start(body){
    const spec=JSON.stringify(definition(body))
    return transaction(()=>{
      insertRun.run(body.id,spec)
      if(find.get(body.id)?.graph!==spec)throw fail(409,'This ID is already bound to different workflow inputs.')
      return view(body.id)
    })
  }
  function command(id,action){
    if(!['pause','resume','retry','cancel'].includes(action))throw fail(400,'Choose pause, resume, retry or cancel.')
    return transaction(()=>{
      const row=find.get(id)
      if(!row)throw fail(404,'Background run not found.')
      if(action==='cancel' && !['complete','cancelled'].includes(row.state)){
        db.prepare("UPDATE wdk_stages SET state='stopped',finished=? WHERE run=? AND state='running'").run(Date.now(),id)
        change.run('cancelled','{}',id)
      }else if(action==='pause' && row.state==='running')change.run('paused','{}',id)
      else if((action==='resume' && row.state==='paused') || (action==='retry' && row.state==='failed'))change.run('running','{}',id)
      return view(id)
    })
  }
  async function tick(row){
    if(closed || working.has(row.id))return
    working.add(row.id)
    try{
      const existing=stages.all(row.id), active=existing.filter(stage=>stage.state==='running')
      const ready=active.length?[]:await frontier(JSON.parse(row.graph),existing)
      if(closed)return
      transaction(()=>{
        const latest=find.get(row.id)
        if(latest?.state!=='running' || latest.revision!==row.revision)return
        const now=Date.now()
        if(active.length){
          for(const step of active){
            effect.run(row.id,step.key,step.detail,now)
            finish.run(now,row.id,step.key)
          }
        }else{
          for(const step of ready)insertStage.run(row.id,step.key,step.node,step.state,step.detail,now,step.state==='skipped'?now:null)
        }
        change.run(active.some(step=>step.node==='finish') || (!active.length && !ready.length)?'complete':'running','{}',row.id)
      })
    }catch{
      if(!closed) {
        // A failed write rolls back both the stage's output and its receipt.
        // An operator can retry after fixing the storage or tool failure.
        try {db.prepare("UPDATE workflow_runs SET state='failed',checkpoint=?,revision=revision+1 WHERE id=? AND revision=? AND state='running'").run(
          JSON.stringify({error:'The worker could not commit this stage. Check the service and retry.'}),row.id,row.revision)} catch { /* Retry naturally when storage is available again. */ }
      }
    }finally{working.delete(row.id)}
  }
  return {view,start,command,tick,close:()=>{closed=true}}
}
