import assert from 'node:assert/strict'
import test from 'node:test'
import {generateText} from 'ai'
import {fixtureModel} from '../agent-controls/model.ts'
import {dailyChats,initialReview,labeledRows,reviewExamples,reviewItems,samplingStats,shouldJudge} from './review-sampling.ts'

test('AI SDK messages are paired by source ID and skipped decisions stay out of eval rows',()=>{
  const messages=[{id:'q',role:'user',parts:[{type:'text',text:'When?'}]},
    {id:'a',role:'assistant',parts:[{type:'tool-read',input:{}},{type:'text',text:'After '},{type:'text',text:'lunch.'}]},
    {id:'b',role:'assistant',parts:[{type:'text',text:'At two.'}]}]
  const items=reviewItems(messages)
  assert.deepEqual(items[0],{id:'a',prompt:'When?',response:'After lunch.',tools:['read']})
  assert.deepEqual(labeledRows({items,cursor:2,grades:[{label:'Fail',reason:'Missing timezone'},{label:'Skip',reason:''}]}),
    [{messageId:'a',input:'When?',output:'After lunch.',label:'fail',reason:'Missing timezone'}])
  assert.throws(()=>reviewItems([...messages,messages[1]]),/unique ID/)
  const legacy=initialReview(null,'["Pass","Fail"]')
  assert.equal(legacy.cursor,2);assert.equal(legacy.grades[1].label,'Fail')
  assert.deepEqual(initialReview(JSON.stringify(legacy),null),legacy)
  assert.equal(initialReview('{',null).items.length,reviewItems(reviewExamples).length)
})
test('stable SDK finish decisions are nested by rate, and negative overrides never double count',async()=>{
  for(const {id} of dailyChats){
    if(shouldJudge(id,10,false,false))assert.ok(shouldJudge(id,25,false,false))
  }
  const complete=samplingStats(100,true,2,.002)
  assert.equal(complete.sampled,2400);assert.equal(complete.cost,9.6)
  assert.ok(samplingStats(10,true,2,.002).drop!>complete.drop!)
  const id=dailyChats.find(chat=>!shouldJudge(chat.id,1,false,false))!.id,verdicts:boolean[]=[]
  for(const down of [false,true]){
    await generateText({model:fixtureModel(()=>({type:'text',text:'Saved.'})),prompt:'Review the proof.',
      onFinish:()=>{verdicts.push(shouldJudge(id,1,down,true))}})
  }
  assert.deepEqual(verdicts,[false,true])
})
