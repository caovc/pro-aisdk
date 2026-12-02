import type { CellResult } from './import-data'

export const canRunModel = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
export async function runModelCell(instruction: string, source: string, signal: AbortSignal): Promise<CellResult> {
  if (!canRunModel()) throw new Error('Open the local Gateway to generate model cells.')
  const prompt = ['Return just the requested cell value.', 'Instruction: ' + instruction.slice(0, 700), 'Source: ' + source.slice(0, 2900)].join('\n')
  const { DefaultChatTransport } = await import('ai')
  const transport = new DefaultChatTransport({ api: '/api/chat', prepareSendMessagesRequest: () => ({ body: { messages: [{ role: 'user', text: prompt }] } }) })
  const stream = await transport.sendMessages({ chatId: crypto.randomUUID(), trigger: 'submit-message', messageId: undefined, abortSignal: signal,
    messages: [{ id: crypto.randomUUID(), role: 'user', parts: [{ type: 'text', text: prompt }] }] })
  const reader = stream.getReader()
  let value = ''
  try {
    for (;;) {
      const message = await reader.read()
      if (message.done) break
      if (message.value.type === 'error') throw new Error(message.value.errorText)
      if (message.value.type === 'text-delta') {
        value += message.value.delta
        if (value.length > 8000) { await reader.cancel(); throw new Error('The model result exceeded 8,000 characters.') }
      }
    }
  } finally { reader.releaseLock() }
  if (!value.trim()) throw new Error('The model returned no text.')
  return { value: value.trim(), status: 'generated', evidence: 'Received a text result from the configured AI Gateway.' }
}
