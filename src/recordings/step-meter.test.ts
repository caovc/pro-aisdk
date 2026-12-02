import test from 'node:test'
import assert from 'node:assert/strict'
import { captureMeterSteps } from './meter-fixture.ts'
import { readStepMeter } from './step-meter.ts'
import { isLimited, orderedWindows, providerReset, sdkProviderWindows } from './provider-windows.ts'

test('the SDK produces two differently priced steps and two response header windows',async()=>{
  const result=await captureMeterSteps()
  assert.deepEqual(result.steps.map(s=>s.model.provider),['Cedar','Linden'])
  const meter=readStepMeter(result)
  assert.deepEqual(meter.categories.map(c=>c.tokens),[280,80,40,80,20])
  assert.equal(meter.tokens,500)
  assert.deepEqual(meter.tools.map(t=>t.label),['readBrief','Model response'])
  assert.ok(Math.abs(meter.cost! - .00187)<1e-12)
  assert.ok(Math.abs(meter.savings! - .00015)<1e-12)
  const windows=sdkProviderWindows(result,Date.now())
  const [blocked,healthy]=orderedWindows(windows,Date.now())
  assert.equal(blocked.name,'Linden'); assert.equal(healthy.name,'Cedar')
  assert.equal(blocked.until! - blocked.at,12000)
  assert.equal(isLimited(blocked,blocked.until!),false)
})
test('multiple tools share one step charge and unknown prices remain unreported',()=>{
  const step={usage:{inputTokens:100,outputTokens:0,cachedInputTokens:40},response:{modelId:'studio'},toolCalls:[{toolName:'open'},{toolName:'find'}]}
  const meter=readStepMeter({steps:[step],rates:{studio:{input:2}}})
  assert.equal(meter.tokens,100);assert.equal(meter.cost,null);assert.equal(meter.savings,null)
  assert.deepEqual(meter.tools,[{label:'open + find',tokens:100,cost:null}])
  const charged=readStepMeter({steps:[{...step,totalCost:.04}]})
  assert.equal(charged.cost,.04);assert.equal(charged.categories[0].cost,null)
  assert.throws(()=>readStepMeter({steps:[step],rates:{studio:{input:-1}}}),/nonnegative/)
})
test('provider windows use newest telemetry and the last reset of exhausted limits',()=>{
  const now=Date.UTC(2026,10,1)
  const frame=(name:string,date:number,headers:Record<string,string>)=>({model:{provider:name},response:{timestamp:new Date(date).toISOString(),headers}})
  const latest=frame('Paper',now,{'x-ratelimit-remaining-requests':'0','x-ratelimit-remaining-tokens':'0','x-ratelimit-reset-requests':'4s','x-ratelimit-reset-tokens':'1m5s'})
  const earlier=frame('Paper',now-1000,{'x-ratelimit-remaining-requests':'9'})
  const window=sdkProviderWindows({steps:[latest,earlier]},now)[0]
  assert.equal(window.until,now+65000);assert.equal(window.left,0)
  assert.equal(providerReset('250ms',now),now+250)
  assert.equal(providerReset(new Date(now).toISOString(),now),now)
  assert.equal(providerReset('bad',now),null)
  assert.throws(()=>sdkProviderWindows({steps:[]},now),/no recognized/)
})
