import { dynamicTool, generateText, jsonSchema, streamText, tool } from 'ai'
import {catalog,transformLabel} from '../../server/lifecycle-tools.mjs'
import {executeRegistered,receiveDeltas,registeredTools,type StreamFault} from './transport.ts'
import { fixtureModel, requestTool } from '../agent-controls/model.ts'

type Model = ReturnType<typeof fixtureModel>
type Stream = Awaited<ReturnType<Model['doStream']>>['stream']
type Chunk = Stream extends ReadableStream<infer Value> ? Value : never

type InputTransport={url?:string;fault?:StreamFault;signal?:AbortSignal}
async function* localDeltas(input:string,size:number,pause:number,signal?:AbortSignal){
  for(let i=0;i<input.length;i+=size){
    if(pause)await new Promise(resolve=>setTimeout(resolve,pause))
    signal?.throwIfAborted()
    yield input.slice(i,i+size)
  }
}
function streamRequest(name:string,input:string,partLength:number,pauseMs=0,transport:InputTransport={},label=''):Model {
  const base=fixtureModel(()=>requestTool(name,1))
  return {...base,async doStream(call){
    const signal=call.abortSignal??transport.signal
    const id=crypto.randomUUID()
    async function* stream():AsyncGenerator<Chunk>{
      yield {type:'stream-start',warnings:[]}
      yield {type:'tool-input-start',id,toolName:name}
      const chunks=transport.url?receiveDeltas(transport.url,label,partLength,transport.fault??'none',signal):localDeltas(input,partLength,pauseMs,signal)
      let assembled=''
      for await(const delta of chunks){
        signal?.throwIfAborted()
        assembled+=delta
        yield {type:'tool-input-delta',id,delta}
      }
      signal?.throwIfAborted()
      yield {type:'tool-input-end',id}
      yield {type:'tool-call',toolCallId:id,toolName:name,input:assembled}
      yield {type:'finish',finishReason:{unified:'tool-calls',raw:'tool-calls'},usage:{
        inputTokens:{total:undefined,noCache:undefined,cacheRead:undefined,cacheWrite:undefined},
        outputTokens:{total:undefined,text:undefined,reasoning:undefined}}}
    }
    const events=stream()
    return {stream:new ReadableStream<Chunk>({
      async pull(controller){const event=await events.next();if(event.done)controller.close();else controller.enqueue(event.value)},
      async cancel(){await events.return(undefined)},
    })}
  }}
}

const labelSchema = jsonSchema<{label:string}>({
  type:'object',properties:{label:{type:'string',minLength:1}},required:['label'],additionalProperties:false,
}, {validate(input) {
  if (input && typeof input === 'object' && 'label' in input && typeof input.label === 'string' && input.label.trim()) {
    return {success:true,value:{label:input.label}}
  }
  return {success:false,error:new Error('A label is required.')}
}})
const emptySchema = jsonSchema<Record<string,never>>({type:'object',properties:{},additionalProperties:false})
const countSchema = jsonSchema<{copies:number}>({
  type:'object',properties:{copies:{type:'integer',minimum:1,maximum:99}},required:['copies'],additionalProperties:false,
}, {validate(input) {
  if (input && typeof input === 'object' && Object.keys(input).length===1 && 'copies' in input && typeof input.copies === 'number'
    && Number.isInteger(input.copies) && input.copies >= 1 && input.copies <= 99) {
    return {success:true, value:{copies:input.copies}}
  }
  return {success:false,error:new Error('Copies must be an integer from 1 to 99.')}
}})

export type HookEvent = {hook:string; detail:string; id:string}
export async function runInputHooks(label: string, partLength: number, onEvent?:(event:HookEvent)=>void, pauseMs = 0,transport:InputTransport={}): Promise<HookEvent[]> {
  if (!Number.isInteger(partLength) || partLength < 1 || partLength > 64) throw new RangeError('Use chunks of 1–64 characters.')
  const events: HookEvent[] = []
  function record(event:HookEvent) {
    events.push(event)
    onEvent?.(event)
  }
  const run = streamText({
    model:streamRequest('stampLabel',JSON.stringify({label}),partLength,pauseMs,transport,label),
    abortSignal:transport.signal,maxRetries:0,onError:()=>{},
    prompt:'Prepare a proof label.',
    tools:{stampLabel:tool({
      inputSchema:labelSchema,
      onInputStart:({toolCallId})=>{ record({hook:'onInputStart',detail:'Input opened',id:toolCallId}) },
      onInputDelta:({inputTextDelta,toolCallId})=>{ record({hook:'onInputDelta',detail:inputTextDelta,id:toolCallId}) },
      onInputAvailable:({input,toolCallId})=>{ record({hook:'onInputAvailable',detail:input.label,id:toolCallId}) },
      execute:({label}, {toolCallId})=>{ record({hook:'execute',detail:label.toUpperCase(),id:toolCallId});return label.toUpperCase() },
    })},
  })
  for await (const part of run.fullStream) {
    if (part.type === 'error' || part.type === 'tool-error') throw part.error
  }
  transport.signal?.throwIfAborted()
  return events
}

export type ProofEvent = {label:string; done:number; total:number; preliminary:boolean}
export async function runPreliminary(
  count: number, onEvent:(event:ProofEvent)=>void, pauseMs = 0, signal?:AbortSignal, after=0,
) {
  if (!Number.isInteger(count) || count < 1 || count > 4) throw new RangeError('Select one to four proofs.')
  if(!Number.isInteger(after)||after<0||after>=count)throw new RangeError('A checkpoint must precede the last proof.')
  const run = streamText({
    model:streamRequest('checkProofs','{}',8),
    prompt:'Check selected proofs.',
    abortSignal:signal,
    tools:{checkProofs:tool({inputSchema:emptySchema,execute:async function* () {
      for (let n=after+1;n<=count;n++) {
        if (pauseMs > 0) await new Promise(resolve=>setTimeout(resolve,pauseMs))
        signal?.throwIfAborted()
        yield { label:['Trim','Ink','Fold','Cover'][n-1], done:n, total:count }
      }
    }})},
  })
  for await (const part of run.fullStream) {
    if (part.type === 'error' || part.type === 'tool-error') throw part.error
    if (part.type === 'tool-result' && !part.dynamic) onEvent({...part.output,preliminary:part.preliminary === true})
  }
}

export async function runRepair(raw:string|number,enabled:boolean) {
  return runRepairJson(JSON.stringify({copies:raw}),enabled)
}
export async function runRepairJson(raw:string,enabled:boolean,signal?:AbortSignal) {
  let attempts=0,calls=0
  const events:string[]=[]
  function reserve(copies:number){calls++;events.push('execute');return copies}
  const source=fixtureModel(()=>({...requestTool('reserveCopies',1),input:raw}))
  const run=await generateText({
    model:source,prompt:'Reserve the requested number of copies.',abortSignal:signal,maxRetries:0,
    tools:{reserveCopies:tool({inputSchema:countSchema,execute:({copies})=>reserve(copies)})},
    experimental_repairToolCall:enabled?async({toolCall})=>{
      attempts++;events.push('repair attempted')
      // Restrict recovery to a single copies field with an integer (or integer string),
      // plus an optional trailing comma. Extra fields and lossy conversions stay invalid.
      const match=/^\s*\{\s*"copies"\s*:\s*(?:"\s*([1-9]\d?)\s*"|([1-9]\d?))\s*,?\s*\}\s*$/.exec(toolCall.input)
      if(toolCall.toolName!=='reserveCopies'||!match){events.push('repair refused');return null}
      events.push('input normalized')
      return {...toolCall,input:JSON.stringify({copies:Number(match[1]||match[2])})}
    }:undefined,
  })
  let original:unknown=raw
  try{original=JSON.parse(raw)?.copies}catch{ /* Keep malformed input for inspection. */ }
  return {attempts,calls,original,accepted:run.staticToolResults[0]?.output,events}
}

export const formats = ['wordCount','initials'] as const
export type Format = typeof formats[number]
export function dynamicDefinition(name:Format) {
  const field = catalog[name]
  return {field,schema:{type:'object',properties:{[field]:{type:'string',minLength:1}},required:[field],additionalProperties:false} as const}
}

export async function runDynamic(name:Format, label:string, remote?:{url:string;signal?:AbortSignal}) {
  if(remote&&!(await registeredTools(remote.url,remote.signal)).includes(name))throw new Error('This tool is absent from the service catalog.')
  const {field,schema} = dynamicDefinition(name)
  const operation = dynamicTool({
    inputSchema:jsonSchema({...schema,required:[...schema.required]}),
    description:'Transform a workshop label using the registered operation.',
    execute:async input=>remote?executeRegistered(remote.url,name,input,remote.signal):transformLabel(name,input),
  })
  const run = await generateText({
    model:fixtureModel(()=>requestTool(name,1,{[field]:label})),
    tools:{[name]:operation},abortSignal:remote?.signal,maxRetries:0,
    prompt:'Apply the active label transformation.',
  })
  const result = run.dynamicToolResults[0]
  if (!result) throw new Error('The dynamic tool did not return a result.')
  return {name:result.toolName, dynamic:result.dynamic, output:result.output}
}
