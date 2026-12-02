import {DirectChatTransport, jsonSchema, simulateReadableStream, stepCountIs, tool, ToolLoopAgent} from 'ai'
import {fixtureModel, latestUserText} from '../agent-controls/model'

export type Profile = 'tool' | 'reasoning' | 'citation' | 'widget' | 'market'
type Model=ReturnType<typeof fixtureModel>
type PartStream=Awaited<ReturnType<Model['doStream']>>['stream']
type Part=PartStream extends ReadableStream<infer T> ? T : never
export const stations = {
  'Harbor':{temperature:18,condition:'Morning cloud',wind:'12 km/h'},
  'Hilltop':{temperature:15,condition:'Light rain',wind:'18 km/h'},
}
export const sources = {
  fetch:{title:'MDN · Using Fetch',url:'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch',excerpt:'The Fetch API returns a Promise for a Response. HTTP error status codes require an explicit check.'},
  response:{title:'MDN · Response.ok',url:'https://developer.mozilla.org/en-US/docs/Web/API/Response/ok',excerpt:'The ok flag indicates whether the HTTP status falls in the successful 200–299 range.'},
  motion:{title:'MDN · prefers-reduced-motion',url:'https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion',excerpt:'A media query can detect a user preference to minimize nonessential motion.'},
  animation:{title:'W3C · Animation from interactions',url:'https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html',excerpt:'The guideline addresses motion triggered by interaction and provides an exception for essential animation.'},
}
export const markets = [
  {topic:'cargo bikes',values:[18,24,31,42],unit:'dealer inquiries'},
  {topic:'heat pumps',values:[30,36,33,45],unit:'installer inquiries'},
  {topic:'refill shops',values:[24,29,27,31],unit:'retailer inquiries'},
]
export function marketFor(text:string){
  const terms:string[]=text.toLowerCase().match(/[a-z]+/g) ?? []
  return markets.find(series=>series.topic.split(' ').some(word=>terms.includes(word)||terms.includes(word.replace(/s$/,''))))
}
function textParts(text:string):Part[]{
  return [{type:'text-start',id:'reply'},...(text.match(/\S+\s*/g) ?? []).map(delta=>({type:'text-delta' as const,id:'reply',delta})),{type:'text-end',id:'reply'}]
}
const stationSchema=jsonSchema<{station:string}>({type:'object',properties:{station:{type:'string'}},required:['station'],additionalProperties:false})
const lookup=tool({inputSchema:stationSchema,execute:({station})=>{
  if(!Object.hasOwn(stations,station)) throw new Error('Station missing from the local weather index.')
  return stations[station as keyof typeof stations]
}})
function response(profile:Profile,text:string):Part[] {
  if(profile==='reasoning'){
    const numbers=(text.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
    const [a,b]=numbers
    const average=/average|mean/i.test(text)
    const percent=/percent|%/i.test(text)
    const valid=numbers.length>=2 && (average||percent)
    const answer=valid ? average ? numbers.reduce((x,y)=>x+y,0)/numbers.length : a*b/100 : undefined
    const trace=answer===undefined ? 'Checked the input for an average or percentage calculation. No supported calculation was found.' :
      average ? 'Parsed '+numbers.length+' values. Added the values and divided by their count.' : 'Parsed the percentage and base quantity. Multiplied the base by the percentage divided by 100.'
    return [{type:'reasoning-start',id:'summary'},...(trace.match(/\S+\s*/g) ?? []).map(delta=>({type:'reasoning-delta' as const,id:'summary',delta})),
      {type:'reasoning-end',id:'summary'},...textParts(answer===undefined ? 'Try “Average 8, 12 and 16” or “What is 15% of 240?”' : 'The result is '+Number(answer.toFixed(5))+'.')]
  }
  if(profile==='citation'){
    const animation=/motion|animat/i.test(text)
    const refs=animation ? [sources.motion,sources.animation] : [sources.fetch,sources.response]
    const body=animation ? 'Detect the reduced-motion preference before starting decorative animation. [1] Interaction-triggered movement should be suppressible when it serves no essential purpose. [2]' :
      'An HTTP error can still produce a fulfilled fetch response. [1] Inspect its ok property before treating the request as successful. [2]'
    return [...refs.map((ref,index)=>({type:'source' as const,sourceType:'url' as const,id:String(index+1),url:ref.url,title:ref.title})),...textParts(body)]
  }
  if(profile==='market'){
    const market=marketFor(text)
    if(!market) return textParts('The local research collection covers cargo bikes, heat pumps and refill shops. Choose one to inspect its four quarterly observations.')
    const first=market.values[0],last=market.values.at(-1)!
    return textParts('The '+market.topic+' sample rose from '+first+' to '+last+' '+market.unit+' across four quarters, a '+Math.round((last-first)/first*100)+'% increase. This teaching dataset measures inquiries, not sales or market share.')
  }
  if(/track|ship|deliver/i.test(text)) return textParts('Open Orders in your studio account and select the delivery. The tracking link appears after the package is scanned. If it stays empty for two working days, include your order number when contacting the desk.')
  if(/return|refund|exchange/i.test(text)) return textParts('The example studio accepts unused items for return within 14 days. Start from the order details, select the item and save the return reference for your records.')
  if(/password|account|access/i.test(text)) return textParts('Choose Reset password on the sign-in screen, then check the mailbox attached to your studio account. The reset link can be used once.')
  return textParts('This local support desk covers delivery tracking, returns and account access. Ask about one of those topics and I will show the steps in the sample studio policy.')
}
export function createPatternTransport(profile:Profile){
 const base=fixtureModel(()=>({type:'text',text:''}))
 const model:Model={...base,async doStream(call){
   const text=latestUserText(call)
   let reason:'tool-calls'|'stop'='stop'
   let parts:Part[]
   if(profile==='tool'){
     const prior=call.prompt.at(-1)
     if(prior?.role==='tool'){
       const part=prior.content.find(item=>item.type==='tool-result')
       parts=textParts(part?.output.type==='error-text'||part?.output.type==='error-json' ? 'The station lookup failed. Choose Harbor or Hilltop to run another reading.' : 'The station returned its local sample. Open the tool record to inspect the input and the completed reading.')
     }else{
       reason='tool-calls'
       const station=Object.keys(stations).find(key=>text.toLowerCase().includes(key.toLowerCase())) ?? 'Unknown'
       const input=JSON.stringify({station})
       parts=[{type:'tool-input-start',id:'reading',toolName:'stationReading'},
         {type:'tool-input-delta',id:'reading',delta:input},{type:'tool-input-end',id:'reading'},
         {type:'tool-call',toolCallId:'reading',toolName:'stationReading',input}]
     }
   }else parts=response(profile,text)
   const chunks:Part[]=[{type:'stream-start',warnings:[]},...parts,{type:'finish',finishReason:{unified:reason,raw:reason},
     usage:{inputTokens:{total:undefined,noCache:undefined,cacheRead:undefined,cacheWrite:undefined},outputTokens:{total:undefined,text:undefined,reasoning:undefined}}}]
   return {stream:simulateReadableStream({chunks,initialDelayInMs:10,chunkDelayInMs:profile==='tool' ? 90 : 32})}
 }}
 const agent=new ToolLoopAgent({model,maxRetries:0,tools:profile==='tool' ? {stationReading:lookup} : undefined,stopWhen:stepCountIs(2)})
 return new DirectChatTransport({agent,sendSources:true,sendReasoning:true,onError:()=> 'The local preview could not finish the request.'})
}
