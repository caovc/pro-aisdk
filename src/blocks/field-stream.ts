import { DefaultChatTransport, jsonSchema, simulateStreamingMiddleware, smoothStream, stepCountIs, streamText, tool, wrapLanguageModel } from 'ai'
import { fixtureModel, requestTool } from '../agent-controls/model'
import { findSources } from './notebook'

export const examplePrompts = ['Draft a field update', 'Outline a kickoff', 'Suggest review questions']
const sampleReplies = [
  'Field update: the pilot notebook is ready for a first review. This week we will test the capture flow on three short visits and record any missing fields. On Friday we will compare notes and decide what to simplify before the next round.',
  'Kickoff outline: agree on the outcome, list what is already known, choose one testable deliverable, and assign a reviewer. Close by confirming the next decision and when the group will make it.',
  'Ask the reviewers which steps took the most effort, what information was missing at the moment of decision, and which part of the workflow they would keep. Record one concrete example for each answer.',
]

function replyFor(prompt: string) {
  const preset = examplePrompts.indexOf(prompt)
  if (preset >= 0) return sampleReplies[preset]
  return `For “${prompt}”, start by naming the outcome and the person who will use it. Write down one small step that can be finished today, then decide what evidence would show that it helped.`
}

type References = ReturnType<typeof findSources>

export async function notebookReply(
  prompt: string, brief: boolean, search: boolean, offset: number, signal: AbortSignal,
  onText: (delta: string) => void, onSearch: (sources: References, done: boolean) => void,
) {
  let references: References = []
  const model = fixtureModel((_call, step) => {
    if (search && step === 0) return requestTool('searchNotebook', step, {query: prompt})
    const reply = references[0]?.excerpt ?? replyFor(prompt)
    const text = brief ? reply.split(/(?<=[.!?])\s+/)[0] : reply
    return {type:'text',text:text.slice(offset)}
  })
  const result = streamText({
    model: wrapLanguageModel({model, middleware:simulateStreamingMiddleware()}), prompt, abortSignal:signal,
    maxRetries:0, stopWhen:stepCountIs(2), experimental_transform:smoothStream({chunking:'word', delayInMs:32}),
    tools: {searchNotebook:tool({
      inputSchema:jsonSchema<{query:string}>({type:'object',properties:{query:{type:'string'}},required:['query'],additionalProperties:false}),
      execute: ({query}) => { references = findSources(query); return references },
    })},
  })
  for await (const event of result.fullStream) {
    if (signal.aborted) return
    if (event.type === 'text-delta') onText(event.text)
    else if (event.type === 'tool-call') onSearch([], false)
    else if (event.type === 'tool-result' && event.toolName === 'searchNotebook') onSearch(references, true)
    else if (event.type === 'error') throw event.error
  }
}

export async function gatewayReply(
  history: {prompt:string; text:string}[], prompt: string, partial: string, signal: AbortSignal,
  onText: (delta: string) => void,
) {
  const messages = history.flatMap(exchange => [
    {role:'user',text:exchange.prompt}, ...(exchange.text ? [{role:'assistant',text:exchange.text.slice(-4000)}] : []),
  ])
  messages.push({role:'user',text:prompt})
  if (partial) messages.push({role:'assistant',text:partial.slice(-4000)}, {role:'user',text:'Continue this response from the last words already received.'})
  // The local API bounds both the message count and the UTF-8 body size.
  let recent = messages.slice(-23)
  const bytes = new TextEncoder()
  while (recent.length > 1 && bytes.encode(JSON.stringify({messages:recent})).length > 32000) recent = recent.slice(1)
  const transport = new DefaultChatTransport({api:'/api/chat',prepareSendMessagesRequest:() => ({body:{messages:recent}})})
  const stream = await transport.sendMessages({trigger:'submit-message', chatId:'field-desk', messages:[],messageId:undefined,abortSignal:signal})
  const reader = stream.getReader()
  try {
    for (;;) {
      const {value,done} = await reader.read()
      if (done || signal.aborted) break
      if (value.type === 'text-delta') onText(value.delta)
      if (value.type === 'error') throw new Error(value.errorText)
    }
  } finally { reader.releaseLock() }
}
