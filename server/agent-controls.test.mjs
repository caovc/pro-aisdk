import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import { createChatServer } from './chat.mjs'
import { fixtureModel, latestUserText, requestTool } from '../src/agent-controls/model.ts'

async function service(t, model) {
  const server = createChatServer(model)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()}))
  return (scenario, values, source='gateway', signal) => fetch('http://127.0.0.1:'+server.address().port+'/api/chat/controls/'+scenario,
    {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source,values}),signal})
}
const plain = text => ({type:'text',text})

test('SDK controls use an injected provider across HTTP with bounded tools, real prompts, comparisons and context', async t=>{
  const seen=[]
  const model=fixtureModel((call,index)=>{
    const names=(call.tools??[]).map(tool=>tool.name)
    const prompt=latestUserText(call)
    seen.push({names,role:call.prompt.map(message=>message.role),prompt,choice:call.toolChoice})
    if(names.includes('readCard')) return prompt==='Return early' ? plain('No tool needed') : requestTool('readCard',index)
    if(call.toolChoice?.type==='tool') {
      const name=call.toolChoice.toolName
      return requestTool(name,index,name==='readSchedule' && prompt.includes('explicitly') ? {room:'bindery'} : {})
    }
    if(call.responseFormat?.type==='json') {
      const key=call.responseFormat.schema.properties.result ? 'result' : 'elements'
      const valid=key==='result' ? 'Dispatch' : [{position:1,task:'Cut paper'}]
      const invalid=key==='result' ? 'Unlisted' : [{position:1,task:42}]
      return plain(JSON.stringify({[key]: prompt==='Malformed' ? invalid : valid}))
    }
    return plain('The inspection is ready.')
  })
  const post=await service(t,model)
  async function ok(s,v){const r=await post(s,v);assert.equal(r.status,200,await r.clone().text());return (await r.json()).result}
  let report=await ok('stop',{steps:4,early:false,swatches:true,prompt:'Inspect the stock'})
  assert.equal(report.rows.length,2);assert.match(report.reason,/custom result/)
  report=await ok('stop',{steps:4,early:true,swatches:false,prompt:'Return early'})
  assert.equal(report.rows.length,0);assert.match(report.reason,/model ended/)
  const h=await ok('history',{turns:1,followUp:'Check the signature again',compare:true})
  assert.deepEqual(h.trimmed[1].map(m=>m.role),['user','assistant','tool'])
  assert.equal(h.trimmed[0][0].text,'Check the signature again')
  assert.equal(h.baseline[0].length,9);assert.equal(h.baseline[1].length,11)
  const routine=await ok('customer',{customer:'studio',priority:'routine',request:'Check the proof'})
  assert.equal(routine.executed[0].tool,'lookupReview')
  assert.deepEqual(seen.find(c=>c.choice?.toolName==='lookupReview').names,['lookupReview'])
  const urgent=await ok('customer',{customer:'archive',priority:'urgent',request:'Check the proof'})
  assert.equal(urgent.executed[0].tool,'pageCoordinator')
  assert.deepEqual(seen.find(c=>c.choice?.toolName==='pageCoordinator').names,['lookupReview','pageCoordinator'])
  assert.equal(await ok('choice',{request:'Good',invalid:false}),'Dispatch')
  assert.deepEqual(await ok('array',{brief:'Good',invalid:false}),[{position:1,task:'Cut paper'}])
  assert.equal((await post('choice',{request:'Malformed',invalid:false})).status,422)
  assert.equal((await post('array',{brief:'Malformed',invalid:false})).status,422)
  assert.equal(await ok('choice',{request:'Good',invalid:false}),'Dispatch')
  const inherited=await ok('schedule',{room:'press',explicit:''}), override=await ok('schedule',{room:'press',explicit:'bindery'})
  assert.deepEqual(inherited.input,{})
  assert.deepEqual(override.input,{room:'bindery'})
  assert.equal(inherited.output.room,'Press room');assert.equal(override.output.room,'Bindery')
})

test('HTTP fixture works without credentials and rejects invalid controls before execution', async t=>{
  const post=await service(t)
  const body={request:'Send by mail',invalid:false}
  assert.equal((await post('choice',body,'gateway')).status,503)
  assert.equal((await post('choice',body,'service')).status,200)
  assert.equal((await post('choice',{...body,invalid:true},'service')).status,422)
  assert.equal((await post('stop',{steps:6},'service')).status,400)
  assert.equal((await post('schedule',{room:'press',explicit:'other'},'service')).status,400)
  assert.equal((await post('missing',{},'service')).status,404)
})

test('disconnect aborts the active provider and a subsequent request succeeds', async t=>{
  const started=Promise.withResolvers(),ended=Promise.withResolvers()
  const base=fixtureModel(()=>plain('{"result":"Design"}'))
  const model={...base,async doGenerate(options){
    if(latestUserText(options)!=='Wait for abort')return base.doGenerate(options)
    started.resolve()
    return new Promise((_,reject)=>{
      const finish=()=>{ended.resolve();reject(options.abortSignal.reason)}
      if(options.abortSignal.aborted)finish();else options.abortSignal.addEventListener('abort',finish,{once:true})
    })
  }}
  const post=await service(t,model),abort=new AbortController()
  const pending=post('choice',{request:'Wait for abort',invalid:false},'gateway',abort.signal)
  await started.promise
  abort.abort()
  await assert.rejects(pending)
  await ended.promise
  assert.equal((await post('choice',{request:'Continue',invalid:false})).status,200)
})
