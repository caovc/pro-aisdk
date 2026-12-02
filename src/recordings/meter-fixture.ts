import { generateText, jsonSchema, stepCountIs, tool } from 'ai'
import { fixtureModel, requestTool } from '../agent-controls/model.ts'
import { fixtureRates } from './step-meter.ts'

export async function captureMeterSteps() {
  const model = (provider:string,modelId:string,first:boolean)=>{
    const base=fixtureModel(()=>first ? requestTool('readBrief',1) : {type:'text',text:'The release brief lists three checks.'})
    return {...base,provider,modelId,async doGenerate(call:Parameters<typeof base.doGenerate>[0]) {
      const result=await base.doGenerate(call)
      return {...result,usage:{inputTokens:{total:200,noCache:140,cacheRead:40,cacheWrite:20},outputTokens:{total:50,text:40,reasoning:10}},
        response:{id:crypto.randomUUID(),modelId,timestamp:new Date(),headers:{
          'x-ratelimit-limit-requests':'60','x-ratelimit-remaining-requests':first ? '27' : '0',
          'x-ratelimit-limit-tokens':'12000','x-ratelimit-remaining-tokens':first ? '8100' : '1700',
          'x-ratelimit-reset-requests':first ? '1m' : '12s'
        }}}
    }}
  }
  const first=model('Cedar','cedar-draft',true), last=model('Linden','linden-review',false)
  const result=await generateText({model:first,prompt:'Check the release brief.',prepareStep:({stepNumber})=>({model:stepNumber ? last : first}),
    tools:{readBrief:tool({inputSchema:jsonSchema<Record<string,never>>({type:'object',properties:{},additionalProperties:false}),
      execute:async()=>({checks:3})})},stopWhen:stepCountIs(2),maxRetries:0})
  return {rates:fixtureRates,steps:result.steps.map(step=>({
    model:step.model,response:{modelId:step.response.modelId,timestamp:step.response.timestamp,headers:step.response.headers},usage:step.usage,
    toolCalls:step.toolCalls.map(call=>({toolName:call.toolName}))}))}
}
