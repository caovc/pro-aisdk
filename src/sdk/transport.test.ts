import assert from 'node:assert/strict'
import test from 'node:test'
import type { ChatTransport, UIMessage } from 'ai'
import { createLocalTransport } from './transport.ts'

function send(transport: ChatTransport<UIMessage>, text: string, abortSignal?: AbortSignal) {
  return transport.sendMessages({
    chatId: 'demo', messageId: undefined, trigger: 'submit-message', abortSignal,
    messages: [{ id: 'request', role: 'user', parts: [{ type: 'text', text }] }],
  })
}

test('the chat transport streams a complete typed text response', async () => {
  const stream = await send(createLocalTransport(0), 'How can I stop?')
  const reader = stream.getReader()
  const events = []
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    events.push(value)
  }
  assert.deepEqual(events.slice(0, 2).map(event => event.type), ['start', 'text-start'])
  assert.deepEqual(events.slice(-2).map(event => event.type), ['text-end', 'finish'])
  assert.match(events.flatMap(event => event.type === 'text-delta' ? [event.delta] : []).join(''), /AbortSignal/)
  assert.ok(events.slice(2, -2).every(event => event.type === 'text-delta' && event.id === 'response'))
})

test('aborting a pending stream rejects the reader', async () => {
  const abort = new AbortController()
  const stream = await send(createLocalTransport(1000), 'hello', abort.signal)
  const reader = stream.getReader()
  assert.equal((await reader.read()).value?.type, 'start')
  abort.abort()
  await assert.rejects(reader.read(), { name: 'AbortError' })
})

test('an already aborted request yields no events', async () => {
  const stream = await send(createLocalTransport(), 'hello', AbortSignal.abort())
  await assert.rejects(stream.getReader().read(), { name: 'AbortError' })
})

test('the SDK chat assembles the reply and regenerates in place', async () => {
  const { Chat } = await import('@ai-sdk/react')
  const chat = new Chat({ transport: createLocalTransport(0) })
  await chat.sendMessage({ text: 'Connect a server' })
  assert.equal(chat.status, 'ready')
  assert.deepEqual(chat.messages.map(message => message.role), ['user', 'assistant'])
  const reply = chat.messages[1].parts[0]
  assert.equal(reply.type, 'text')
  assert.ok(reply.type === 'text' && reply.text.includes('DefaultChatTransport'))
  const userMessageId = chat.messages[0].id
  await chat.regenerate()
  assert.equal(chat.messages[0].id, userMessageId)
  assert.equal(chat.messages.length, 2)
  assert.equal(chat.messages[1].parts[0].type, 'text')
})
