import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateText } from 'ai'
import { fixtureModel } from '../agent-controls/model.ts'
import { dailySpike, rankedSpend, readAdminUsageLog, sampleUsageData, sampleUsageLog, seatActivity } from './usage-log.ts'

test('price an AI SDK generateText receipt with its model rate and compare the two reporting weeks', async()=>{
  const base=fixtureModel(()=>({type:'text',text:'Proof ready.'}))
  const result=await generateText({model:{...base,async doGenerate(call:Parameters<typeof base.doGenerate>[0]){
    const original=await base.doGenerate(call)
    return {...original,usage:{inputTokens:{total:100,noCache:100,cacheRead:0,cacheWrite:0},outputTokens:{total:20,text:20,reasoning:0}}}
  }},prompt:'Check the proof.'})
  const record={at:'2026-08-14',member:'Lina',key:'Print',feature:'Proof',usage:result.usage,response:result.response}
  const log=readAdminUsageLog({asOf:'2026-08-14',members:['Lina','Quinn'],paidSeats:3,
    rates:{[result.response.modelId]:{input:2,output:5}},events:[record,{...record,at:'2026-08-07',providerMetadata:{gateway:{cost:'3.25'}}},{...record,at:'2026-08-15',totalCost:800}]})
  assert.deepEqual(rankedSpend(log,'member'),[{name:'Lina',current:0.0003,previous:3.25}])
  assert.deepEqual(seatActivity(log),[{member:'Lina',age:0},{member:'Quinn',age:null}])
})
test('rank individual keys and find the key driving the spike against the other six days',()=>{
  const rows=rankedSpend(sampleUsageLog,'key')
  assert.deepEqual(rows[0],{name:'Indexer',current:84,previous:56})
  assert.equal(rows.reduce((sum,row)=>sum+row.current,0),156)
  assert.equal(dailySpike(sampleUsageLog,'Indexing','key').driver?.name,'Indexer')
  assert.equal(dailySpike(sampleUsageLog,'Routine','member').spike,false)
  assert.equal(seatActivity(sampleUsageLog).find(item=>item.member==='Cleo')?.age,41)
})
test('an unusually high absolute spender is not blamed when its volume has stayed constant',()=>{
  const make=(day:number,key:string,usd:number)=>({day,key,usd,model:'A',member:'M',feature:'Search'})
  const events=Array.from({length:7},(_,day)=>make(day,'Steady',10))
  events.push(make(6,'Burst',12))
  const log={day:6,events,members:['M'],paidSeats:2}
  const report=dailySpike(log,'Search','key')
  assert.equal(report.usual,10);assert.equal(report.peak,22);assert.equal(report.driver?.name,'Burst')
})
test('reject malformed attribution, invalid dates, pricing and seat counts without guessing usage',()=>{
  assert.throws(()=>readAdminUsageLog({...sampleUsageData,paidSeats:2}))
  assert.throws(()=>readAdminUsageLog({...sampleUsageData,asOf:'2026-02-31'}))
  assert.throws(()=>readAdminUsageLog({...sampleUsageData,rates:{}}))
  assert.throws(()=>readAdminUsageLog({...sampleUsageData,events:[{...sampleUsageData.events[0],member:''}]}))
  assert.equal(rankedSpend({...sampleUsageLog,events:[]},'key').length,0)
  assert.equal(dailySpike({...sampleUsageLog,events:[]},'Empty','member').spike,false)
})
