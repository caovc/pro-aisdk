import { hasToolCall, jsonSchema, Output, stepCountIs, tool, ToolLoopAgent, wrapLanguageModel, type ModelMessage } from 'ai'
import { fixtureModel, latestUserText, requestTool, type LocalModel } from './model.ts'

const empty = jsonSchema<Record<string, never>>({ type: 'object', properties: {}, additionalProperties: false })
export type RunEnvironment = { model?: LocalModel; signal?: AbortSignal }
const limits = {maxRetries:0, maxOutputTokens:600}
const cards = ['Cover stock', 'Ink swatches', 'Fold sequence', 'Final proof']

export async function runStopReport(maxSteps: number, stopOnMark: boolean, stopAtSwatches = false, prompt = 'Read the proof cards in order.', env: RunEnvironment = {}) {
  if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > cards.length) throw new RangeError('Select one to four steps.')
  let cursor = 0
  const agent = new ToolLoopAgent({
    ...limits,
    model: env.model ?? fixtureModel((_, index) => requestTool(index === 2 ? 'markReview' : 'readCard', index)),
    instructions: 'Inspect the four print cards in order. Call readCard for the first two, markReview for the third, then readCard for the last. Choose a single tool per step.',
    tools: {
      readCard: tool({ inputSchema: empty, execute: () => cards[cursor++] ?? 'No cards remaining.' }),
      markReview: tool({ inputSchema: empty, execute: () => cursor < cards.length ? 'Marked ' + cards[cursor++] + ' for review' : 'No cards remaining.' }),
    },
    stopWhen: [
      stepCountIs(maxSteps),
      ...(stopOnMark ? [hasToolCall('markReview')] : []),
      ({steps}) => stopAtSwatches && steps.some(step => step.toolResults.some(result => result.output === 'Ink swatches')),
    ],
  })
  const result = await agent.generate({ prompt, abortSignal:env.signal })
  const rows = result.steps.flatMap(step => step.toolResults.map(value => ({tool:value.toolName,result:String(value.output)})))
  const reason = stopAtSwatches && rows.some(row=>row.result==='Ink swatches') ? 'The custom result predicate matched the ink swatch.'
    : stopOnMark && result.steps.some(step=>step.toolCalls.some(call=>call.toolName==='markReview')) ? 'The review mark satisfied the stop condition.'
    : result.steps.length >= maxSteps ? 'The step budget was reached.' : 'The model ended the run before reaching a stop condition.'
  return {rows,steps:result.steps.length,reason}
}
export async function runStopLoop(maxSteps:number,stopOnMark:boolean,stopAtSwatches=false) {
  return (await runStopReport(maxSteps,stopOnMark,stopAtSwatches)).rows
}

export const conversation: ModelMessage[] = [
  { role: 'user', content: 'Choose the trim size.' }, { role: 'assistant', content: 'Use A5.' },
  { role: 'user', content: 'Choose the cover.' }, { role: 'assistant', content: 'Use recycled linen.' },
  { role: 'user', content: 'Choose the ink.' }, { role: 'assistant', content: 'Use navy ink.' },
  { role: 'user', content: 'Check the print proof.' },
]

function recentTurns(messages: ModelMessage[], turns: number) {
  const users = messages.flatMap((message, index) => message.role === 'user' ? [index] : [])
  return messages.slice(users[Math.max(0, users.length - turns)] ?? 0)
}

async function captureHistory(turns: number, messages: ModelMessage[] = conversation, trim = true, env: RunEnvironment = {}) {
  if (!Number.isInteger(turns) || turns < 1 || turns > 4) throw new RangeError('Select one to four turns.')
  const seen: {role: string; text: string}[][] = []
  const sizes:number[] = []
  const model = env.model ?? fixtureModel((_, index) => index === 0 ? requestTool('inspectProof', index) : {type:'text',text:'Proof inspected.'})
  const observed = wrapLanguageModel({model, middleware:{
    specificationVersion:'v3',
    async wrapGenerate({params,doGenerate}) {
      seen.push(params.prompt.map(message => ({
        role: message.role,
        text: typeof message.content === 'string' ? message.content : message.content.map(part =>
          part.type === 'text' ? part.text : part.type === 'tool-result' || part.type === 'tool-call' ? part.toolName : part.type).join(' '),
      })))
      return doGenerate()
    },
  }})
  const agent = new ToolLoopAgent({
    ...limits, model:observed,
    prepareStep: ({ messages,stepNumber }) => {
      sizes.push(messages.length)
      return {messages:trim ? recentTurns(messages, turns) : messages,
        toolChoice:stepNumber === 0 ? {type:'tool' as const,toolName:'inspectProof' as const} : 'none'}
    },
    tools: { inspectProof: tool({ inputSchema: empty, execute: () => 'Proof is ready.' }) },
    stopWhen: stepCountIs(2),
  })
  await agent.generate({ messages,abortSignal:env.signal })
  return {calls:seen,sizes}
}
export async function runHistoryWindow(turns: number) {
  return (await captureHistory(turns)).calls
}

export const customers = {
  studio: { name: 'Westbay Studio', route: 'Studio desk', window: 'one business day' },
  archive: { name: 'North Archive', route: 'Preservation desk', window: 'four business hours' },
} as const
type Customer = keyof typeof customers
type Priority = 'routine' | 'urgent'
const customerOptions = jsonSchema<{customer: Customer; priority:Priority}>({
  type: 'object', properties: {customer:{type:'string',enum:Object.keys(customers)},priority:{type:'string',enum:['routine','urgent']}}, required:['customer','priority'], additionalProperties:false,
}, { validate(value) {
  if (value && typeof value === 'object' && 'customer' in value && (value.customer === 'studio' || value.customer === 'archive')
    && 'priority' in value && (value.priority === 'routine' || value.priority === 'urgent')) {
    return { success: true, value: { customer: value.customer, priority:value.priority } }
  }
  return { success: false, error: new Error('Unknown customer account.') }
} })

export async function runCustomerHandoff(customer: Customer, request: string, priority: Priority = 'routine', env: RunEnvironment = {}) {
  const tools = {
    lookupReview:tool({inputSchema:empty,execute:()=>customers[customer].route+' · '+customers[customer].window}),
    pageCoordinator:tool({inputSchema:empty,execute:()=>customers[customer].route+' · coordinator requested in the local demo'}),
  }
  const agent = new ToolLoopAgent({
    ...limits,
    tools, stopWhen:stepCountIs(2),
    model: env.model ?? fixtureModel((call,index) => {
      if (index === 0) return requestTool(call.tools?.some(item => item.name === 'pageCoordinator') ? 'pageCoordinator' : 'lookupReview', index)
      const message = call.prompt.find(part => part.role === 'system')
      return {type:'text',text:[message?.content,'Request: '+latestUserText(call)].join('\n')}
    }),
    callOptionsSchema: customerOptions,
    prepareCall: ({options,...call}) => {
      const account = customers[options.customer]
      const expedited = options.customer === 'archive' && options.priority === 'urgent'
      return {...call, activeTools: expedited ? ['lookupReview','pageCoordinator'] : ['lookupReview'],
        prepareStep: ({stepNumber}: {stepNumber:number}) => ({toolChoice:stepNumber === 0 ? {type:'tool',toolName:expedited?'pageCoordinator':'lookupReview'} : 'none'}),
        instructions:[account.name,account.route,account.window].join(' · ')+'\n'
        +(expedited ? 'Urgent: page the duty coordinator.' : options.priority === 'urgent' ? 'Urgent: ask the studio desk for its earliest review.' : 'Routine: add this request to the review queue.')}
    },
  })
  const result = await agent.generate({options:{customer,priority},prompt:request,abortSignal:env.signal})
  return {answer:result.text,executed:result.steps.flatMap(step=>step.toolResults.map(row=>({tool:row.toolName,output:String(row.output)})))}
}
export async function runCustomer(customer: Customer, request: string, priority: Priority = 'routine') {
  return (await runCustomerHandoff(customer,request,priority)).answer
}

export const destinations = ['Design', 'Production', 'Dispatch'] as const
export async function runChoice(request: string, invalid = false, env: RunEnvironment = {}) {
  const agent = new ToolLoopAgent({
    ...limits, model: env.model ?? fixtureModel(call => {
      const prompt = latestUserText(call)
      const lane = /ship|mail|delivery/i.test(prompt) ? 'Dispatch' : /print|bind|stock/i.test(prompt) ? 'Production' : 'Design'
      return { type: 'text', text: JSON.stringify({result: invalid ? 'Outside' : lane}) }
    }),
    instructions: 'Classify the user request into Design, Production or Dispatch.',
    output: Output.choice({ options: [...destinations] }),
  })
  return (await agent.generate({prompt: request,abortSignal:env.signal})).output
}

type Job = {position: number; task: string}
const jobSchema = jsonSchema<Job>({
  type:'object', properties:{position:{type:'integer',minimum:1}, task:{type:'string',minLength:1}},
  required:['position','task'], additionalProperties:false,
}, {validate(value) {
  if (value && typeof value === 'object' && 'position' in value && typeof value.position === 'number'
    && Number.isInteger(value.position) && value.position > 0 && 'task' in value && typeof value.task === 'string' && value.task.trim()) {
    return {success:true, value:{position:value.position,task:value.task}}
  }
  return {success:false, error:new Error('A work item requires a position and task.')}
}})

export async function runArray(brief: string, invalid = false, env: RunEnvironment = {}) {
  const agent = new ToolLoopAgent({
    ...limits, model: env.model ?? fixtureModel(call => {
      const rows = latestUserText(call).split(/\n+/).map(line => line.trim()).filter(Boolean)
      const elements = rows.map((task, index) => ({position:index + 1, task:invalid && index === 0 ? 0 : task}))
      return { type:'text', text:JSON.stringify({elements}) }
    }),
    instructions:'Extract ordered work items. Give every task a positive, one-based integer position.',
    output:Output.array({ element:jobSchema }),
  })
  return (await agent.generate({prompt:brief,abortSignal:env.signal})).output
}

export const rooms = {
  press: {name:'Press room', slots:['P1 · 09:00','P2 · 14:00']},
  bindery: {name:'Bindery', slots:['B4 · 11:30']},
} as const
type Room = keyof typeof rooms
const scheduleInput = jsonSchema<{ room?:Room }>({type:'object',properties:{room:{type:'string',enum:Object.keys(rooms)}},additionalProperties:false}, {
  validate(value) {
    if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every(key=>key==='room')
      && (!('room' in value) || value.room==='press' || value.room==='bindery')) return {success:true,value:value as {room?:Room}}
    return {success:false,error:new Error('Choose a supported room.')}
  },
})
export async function runToolContext(room: Room, explicit?: Room, env: RunEnvironment = {}) {
  const agent = new ToolLoopAgent({
    ...limits,
    model:env.model ?? fixtureModel((_,index)=>requestTool('readSchedule',index,explicit ? {room:explicit} : {})),
    experimental_context:{room},toolChoice:{type:'tool',toolName:'readSchedule'},
    tools:{readSchedule:tool({inputSchema:scheduleInput,execute:(input,{experimental_context})=>{
      const key=input.room ?? (experimental_context as {room?:unknown} | undefined)?.room
      if(key !== 'press' && key !== 'bindery') throw new Error('Unknown room.')
      return {room:rooms[key].name,slots:[...rooms[key].slots]}
    }})},stopWhen:stepCountIs(1),
  })
  const result=await agent.generate({prompt:explicit ? 'Read the schedule for the '+explicit+' room. Pass the room explicitly.' : 'Read the schedule for this workspace. Omit the room argument.',abortSignal:env.signal})
  const schedule=result.staticToolResults[0]
  if (!schedule) throw new Error('The model returned no schedule tool output.')
  return schedule
}

export async function compareHistory(turns: number, followUp: string, compare: boolean, env: RunEnvironment = {}) {
  const messages:ModelMessage[] = followUp.trim() ? [...conversation,{role:'assistant',content:'The first proof is ready.'},{role:'user',content:followUp.trim()}] : conversation
  const trimmed = await captureHistory(turns,messages,true,env)
  const baseline = compare ? await captureHistory(turns,messages,false,env) : null
  return {trimmed:trimmed.calls,baseline:baseline?.calls ?? null,sizes:trimmed.sizes}
}
