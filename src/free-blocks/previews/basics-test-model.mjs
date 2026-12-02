import { fixtureModel,latestUserText } from '../../agent-controls/model.ts'
import { APICallError,simulateReadableStream } from 'ai'

export function basicsTestModel(profile,log) {
  const menu={cocktails:[{name:profile+' citrus',ingredients:['Lime','Soda'],instructions:'Stir slowly.'}]}
  function output(call) {
    const prompt=latestUserText(call)
    log.push({profile,prompt,structured:call.responseFormat?.type==='json'})
    if(prompt.includes('unauthorized'))throw new APICallError({message:'Private provider diagnostic',url:'https://example.invalid',requestBodyValues:{},statusCode:401})
    if(!call.responseFormat||call.responseFormat.type!=='json')return 'First '+profile+' · second portion.'
    if(prompt.includes('wrong type'))return JSON.stringify({cocktails:[{name:profile,ingredients:42,instructions:'Mix.'}]})
    if(prompt.includes('truncated'))return '{"cocktails":[{"name":"Unfinished'
    return JSON.stringify(menu)
  }
  const base=fixtureModel(call=>({type:'text',text:output(call)}))
  return {...base,modelId:profile,async doStream(call) {
    const value=output(call),structured=call.responseFormat?.type==='json'
    const chunks=structured?(value.match(/.{1,20}/gs)??[]):value.split(/(?= ·)/)
    call.abortSignal?.addEventListener('abort',()=>log.push({profile,aborted:true}),{once:true})
    return {stream:simulateReadableStream({initialDelayInMs:15,chunkDelayInMs:95,chunks:[
      {type:'stream-start',warnings:[]},{type:'text-start',id:'output'},
      ...chunks.map(delta=>({type:'text-delta',id:'output',delta})),{type:'text-end',id:'output'},
      {type:'finish',finishReason:{unified:'stop',raw:'stop'},usage:{
        inputTokens:{total:5,noCache:5,cacheRead:0,cacheWrite:0},outputTokens:{total:5,text:5,reasoning:0},
      }},
    ]})}
  }}
}
