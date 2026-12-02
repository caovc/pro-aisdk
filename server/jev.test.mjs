import assert from 'node:assert/strict'
import test from 'node:test'
import { once } from 'node:events'
import { createChatServer } from './chat.mjs'
import { runJev } from './jev.mjs'
import { filterDecision,gateDecision,routeDecision,validText } from '../src/free-blocks/jev/decisions.ts'

test('command and department threshold equality, lower scores and missing metadata',()=>{
  assert.equal(gateDecision(.9).action,'run')
  assert.equal(gateDecision(.8999).action,'hold')
  assert.equal(routeDecision('billing',{billing:.7},.6).action,'assign')
  assert.equal(routeDecision('billing',{billing:.7},.5999).action,'human-review')
  assert.equal(routeDecision('billing',{billing:.6999},.6).action,'human-review')
  assert.equal(routeDecision('billing',{},undefined).reason,'Missing confidence metadata')
})
test('catalog preserves registered order and skips unknown, non-boolean and missing results',()=>{
  const scores={cactus:{type:'boolean',probability:.71},unknown:{type:'boolean',probability:1},ring:{type:'boolean',probability:.70},
    cap:{type:'boolean',probability:.6999},donut:{type:'score',probability:1}}
  assert.deepEqual(filterDecision(scores).matches.map(m=>m.id),['ring','cactus'])
  assert.equal(validText('gate','a'.repeat(2000)),true)
  assert.equal(validText('router','a'.repeat(2001)),false)
  for(const [length,expected] of [[2,false],[3,true],[200,true],[201,false]])assert.equal(validText('filter','a'.repeat(length)),expected)
})

test('official SDK sends all Jev question sets and input state with gateway zero data retention',async()=>{
  const seen=[]
  const model={specificationVersion:'v4',provider:'test',modelId:'decision',supportedQuestionTypes:['boolean','choice'],async doDecide(options){
    seen.push(options)
    const answers=Object.fromEntries(Object.entries(options.questions).map(([id,q])=>[id,q.type==='boolean'
      ? {type:'boolean',probability:id==='safeToRun'?.90:id==='apple'?.70:0}
      : {type:'choice',choice:'billing',probabilities:{billing:.7,account:.1,technical:.1,other:.1}}]))
    return {answers,warnings:[],providerMetadata:{typesafe:{confidence:{department:.6}}}}
  }}
  const abort=new AbortController()
  assert.equal((await runJev({kind:'gate',text:' Read a log '},model,abort.signal)).action,'run')
  assert.equal((await runJev({kind:'router',text:' Refund '},model,abort.signal)).action,'assign')
  assert.deepEqual((await runJev({kind:'filter',text:' apple '},model,abort.signal)).matches,[{id:'apple',probability:.7}])
  assert.deepEqual(seen.map(s=>s.state[0].value),[{action:'Read a log'},{message:'Refund'},{query:'apple'}])
  assert.deepEqual(seen.map(s=>Object.keys(s.questions).length),[1,1,32])
  assert.ok(seen.every(s=>s.providerOptions.gateway.zeroDataRetention===true))
})
test('loopback service returns 400, 403 and 503 without evaluating or exposing credentials',async t=>{
  const server=createChatServer(undefined,undefined,{},undefined,null)
  server.listen(0,'127.0.0.1');await once(server,'listening')
  t.after(()=>new Promise(done=>{server.close(done);server.closeAllConnections()}))
  const url='http://127.0.0.1:'+server.address().port+'/api/chat/jev'
  async function post(body,headers={}){return fetch(url,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)})}
  assert.equal((await post({kind:'filter',text:'xx'})).status,400)
  assert.equal((await post({kind:'gate',text:'Read'},{origin:'https://example.org'})).status,403)
  const missing=await post({kind:'gate',text:'Read'})
  assert.equal(missing.status,503)
  assert.match(await missing.text(),/AI_GATEWAY_API_KEY/)
})
