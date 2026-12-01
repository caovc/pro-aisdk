import { dynamicTool, generateText, jsonSchema, streamText, tool } from 'ai'
import { fixtureModel, requestTool } from '../agent-controls/model.ts'

type Model = ReturnType<typeof fixtureModel>
type Stream = Awaited<ReturnType<Model['doStream']>>['stream']
type Chunk = Stream extends ReadableStream<infer Value> ? Value : never

// Script a streamed provider request. All tool callbacks and results below are produced by the SDK.
function streamRequest(name: string, input: string, partLength: number, pauseMs = 0): Model {
  const base = fixtureModel(() => requestTool(name, 1))
  return {
    ...base,
    async doStream() {
      const id = 'fixture-call'
      return {stream: new ReadableStream<Chunk>({async start(controller) {
        controller.enqueue({type:'stream-start', warnings:[]})
        controller.enqueue({type:'tool-input-start', id, toolName:name})
        for (let i = 0; i < input.length; i += partLength) {
          if (pauseMs > 0) await new Promise(resolve=>setTimeout(resolve,pauseMs))
          controller.enqueue({type:'tool-input-delta', id, delta:input.slice(i, i + partLength)})
        }
        controller.enqueue({type:'tool-input-end', id})
        controller.enqueue({type:'tool-call', toolCallId:id, toolName:name, input})
        controller.enqueue({
          type:'finish', finishReason:{unified:'tool-calls',raw:'tool-calls'},
          usage:{inputTokens:{total:undefined,noCache:undefined,cacheRead:undefined,cacheWrite:undefined},
            outputTokens:{total:undefined,text:undefined,reasoning:undefined}},
        })
        controller.close()
      }})}
    },
  }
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
  if (input && typeof input === 'object' && 'copies' in input && typeof input.copies === 'number'
    && Number.isInteger(input.copies) && input.copies >= 1 && input.copies <= 99) {
    return {success:true, value:{copies:input.copies}}
  }
  return {success:false,error:new Error('Copies must be an integer from 1 to 99.')}
}})

export type HookEvent = {hook:string; detail:string; id:string}
export async function runInputHooks(label: string, partLength: number, onEvent?:(event:HookEvent)=>void, pauseMs = 0): Promise<HookEvent[]> {
  if (!Number.isInteger(partLength) || partLength < 1 || partLength > 64) throw new RangeError('Use chunks of 1–64 characters.')
  const events: HookEvent[] = []
  function record(event:HookEvent) {
    events.push(event)
    onEvent?.(event)
  }
  const run = streamText({
    model:streamRequest('stampLabel',JSON.stringify({label}),partLength,pauseMs),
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
  return events
}

export type ProofEvent = {label:string; done:number; total:number; preliminary:boolean}
export async function runPreliminary(
  count: number, onEvent:(event:ProofEvent)=>void, pauseMs = 0, signal?:AbortSignal,
) {
  if (!Number.isInteger(count) || count < 1 || count > 4) throw new RangeError('Select one to four proofs.')
  const run = streamText({
    model:streamRequest('checkProofs','{}',8),
    prompt:'Check selected proofs.',
    abortSignal:signal,
    tools:{checkProofs:tool({inputSchema:emptySchema,execute:async function* () {
      for (let n=1;n<=count;n++) {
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

export async function runRepair(raw: string | number, enabled: boolean) {
  let attempts = 0
  let calls = 0
  const run = await generateText({
    model:fixtureModel(()=>requestTool('reserveCopies',1,{copies:raw})),
    prompt:'Reserve the requested number of copies.',
    tools:{reserveCopies:tool({inputSchema:countSchema,execute:({copies})=>{calls++;return copies}})},
    experimental_repairToolCall: enabled ? async ({toolCall})=>{
      attempts++
      const input:unknown = JSON.parse(toolCall.input)
      if (toolCall.toolName !== 'reserveCopies' || !input || typeof input !== 'object' || !('copies' in input)
        || typeof input.copies !== 'string' || !/^[1-9]\d?$/.test(input.copies.trim())) return null
      return {...toolCall,input:JSON.stringify({copies:Number(input.copies)})}
    } : undefined,
  })
  const result = run.staticToolResults[0]
  return {attempts, calls, original:raw, accepted:result?.output}
}

export const formats = ['wordCount','initials'] as const
export type Format = typeof formats[number]
export function dynamicDefinition(name:Format) {
  const field = name === 'initials' ? 'name' : 'passage'
  return {field,schema:{type:'object',properties:{[field]:{type:'string',minLength:1}},required:[field],additionalProperties:false} as const}
}

export async function runDynamic(name:Format, label:string) {
  const {field,schema} = dynamicDefinition(name)
  const operation = dynamicTool({
    inputSchema:jsonSchema({...schema,required:[...schema.required]}),
    description:'Transform a workshop label using the registered operation.',
    execute:async input=>{
      const value = input && typeof input === 'object' ? Reflect.get(input,field) : undefined
      if (typeof value !== 'string' || !value.trim()) throw new Error('A nonempty label is required.')
      const words = value.trim().split(/\s+/u)
      return name === 'wordCount' ? words.length : words.map(word=>Array.from(word)[0]).join('').toUpperCase()
    },
  })
  const run = await generateText({
    model:fixtureModel(()=>requestTool(name,1,{[field]:label})),
    tools:{[name]:operation},
    prompt:'Apply the active label transformation.',
  })
  const result = run.dynamicToolResults[0]
  if (!result) throw new Error('The dynamic tool did not return a result.')
  return {name:result.toolName, dynamic:result.dynamic, output:result.output}
}
