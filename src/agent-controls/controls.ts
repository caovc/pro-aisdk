import { hasToolCall, jsonSchema, Output, stepCountIs, tool, ToolLoopAgent, type ModelMessage } from 'ai'
import { fixtureModel, latestUserText, requestTool } from './model.ts'

const empty = jsonSchema<Record<string, never>>({ type: 'object', properties: {}, additionalProperties: false })
const cards = ['Cover stock', 'Ink swatches', 'Fold sequence', 'Final proof']

export async function runStopLoop(maxSteps: number, stopOnMark: boolean, stopAtSwatches = false) {
  if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > cards.length) throw new RangeError('Select one to four steps.')
  let cursor = 0
  const agent = new ToolLoopAgent({
    model: fixtureModel((_, index) => requestTool(index === 2 ? 'markReview' : 'readCard', index)),
    tools: {
      readCard: tool({ inputSchema: empty, execute: () => cards[cursor++] }),
      markReview: tool({ inputSchema: empty, execute: () => 'Marked ' + cards[cursor++] + ' for review' }),
    },
    stopWhen: [
      stepCountIs(maxSteps),
      ...(stopOnMark ? [hasToolCall('markReview')] : []),
      ({steps}) => stopAtSwatches && steps.some(step => step.toolResults.some(result => result.output === 'Ink swatches')),
    ],
  })
  const result = await agent.generate({ prompt: 'Read the proof cards in order.' })
  return result.steps.flatMap(step => step.toolResults.map(value => ({ tool: value.toolName, result: String(value.output) })))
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

export async function runHistoryWindow(turns: number) {
  if (!Number.isInteger(turns) || turns < 1 || turns > 4) throw new RangeError('Select one to four turns.')
  const seen: {role: string; text: string}[][] = []
  const agent = new ToolLoopAgent({
    model: fixtureModel((call, index) => {
      seen.push(call.prompt.map(message => ({
        role: message.role,
        text: typeof message.content === 'string' ? message.content : message.content.map(part =>
          part.type === 'text' ? part.text : part.type === 'tool-result' || part.type === 'tool-call' ? part.toolName : part.type).join(' '),
      })))
      return index === 0 ? requestTool('inspectProof', index) : { type: 'text', text: 'Proof inspected.' }
    }),
    prepareStep: ({ messages }) => ({ messages: recentTurns(messages, turns) }),
    tools: { inspectProof: tool({ inputSchema: empty, execute: () => 'Proof is ready.' }) },
    stopWhen: stepCountIs(2),
  })
  await agent.generate({ messages: conversation })
  return seen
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

export async function runCustomer(customer: Customer, request: string, priority: Priority = 'routine') {
  const agent = new ToolLoopAgent({
    model: fixtureModel(call => {
      const message = call.prompt.find(part => part.role === 'system')
      return { type: 'text', text: [message?.content, 'Request: ' + latestUserText(call)].join('\n') }
    }),
    callOptionsSchema: customerOptions,
    prepareCall: ({options, ...call}) => {
      const account = customers[options.customer]
      return { ...call, instructions: [account.name, account.route, account.window].join(' · ') + '\n'
        + (options.priority === 'urgent' ? 'Urgent: page the duty coordinator.' : 'Routine: add this request to the review queue.') }
    },
  })
  return (await agent.generate({ options: {customer,priority}, prompt: request })).text
}

export const destinations = ['Design', 'Production', 'Dispatch'] as const
export async function runChoice(request: string, invalid = false) {
  const agent = new ToolLoopAgent({
    model: fixtureModel(call => {
      const prompt = latestUserText(call)
      const lane = /ship|mail|delivery/i.test(prompt) ? 'Dispatch' : /print|bind|stock/i.test(prompt) ? 'Production' : 'Design'
      return { type: 'text', text: JSON.stringify({result: invalid ? 'Outside' : lane}) }
    }),
    output: Output.choice({ options: [...destinations] }),
  })
  return (await agent.generate({prompt: request})).output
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

export async function runArray(brief: string, invalid = false) {
  const agent = new ToolLoopAgent({
    model: fixtureModel(call => {
      const rows = latestUserText(call).split(/\n+/).map(line => line.trim()).filter(Boolean)
      const elements = rows.map((task, index) => ({position:index + 1, task:invalid && index === 0 ? 0 : task}))
      return { type:'text', text:JSON.stringify({elements}) }
    }),
    output:Output.array({ element:jobSchema }),
  })
  return (await agent.generate({prompt:brief})).output
}

export const rooms = {
  press: {name:'Press room', slots:['P1 · 09:00','P2 · 14:00']},
  bindery: {name:'Bindery', slots:['B4 · 11:30']},
} as const
export async function runToolContext(room: keyof typeof rooms) {
  const agent = new ToolLoopAgent({
    model: fixtureModel((_, index) => requestTool('readSchedule', index)),
    experimental_context: {room},
    tools: {readSchedule: tool({inputSchema:empty, execute: (_input, {experimental_context}) => {
      const key = (experimental_context as {room?:unknown} | undefined)?.room
      if (key !== 'press' && key !== 'bindery') throw new Error('Unknown room.')
      return {room:rooms[key].name,slots:[...rooms[key].slots]}
    }})},
    stopWhen: stepCountIs(1),
  })
  const result = await agent.generate({prompt:'Read the schedule for this workspace.'})
  return result.staticToolResults[0]
}
