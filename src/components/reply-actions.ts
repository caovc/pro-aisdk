import type { UIMessage } from 'ai'

export interface ReportMessage { id: string; role: 'assistant' | 'user'; text: string }
export function reportedMessages(messages: readonly UIMessage[], targetId: string, includeChat: boolean): ReportMessage[] {
  const target = messages.findIndex(message => message.id === targetId && message.role === 'assistant')
  if (target < 0) return []
  const slice = includeChat ? messages.slice(0, target + 1) : [messages[target]]
  return slice.flatMap(message => {
    if (message.role !== 'assistant' && message.role !== 'user') return []
    const text = message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('')
    return text ? [{ id: message.id, role: message.role, text }] : []
  })
}

export function replyInterruption(result: {isAbort: boolean; isDisconnect: boolean; isError: boolean; finishReason?: string; message:UIMessage}) {
  const reason = result.isAbort ? 'Stopped' : result.isDisconnect ? 'Connection lost' : result.finishReason === 'length' ? 'Length limit' : undefined
  if (!reason) return undefined
  return { reason, text: result.message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join('') }
}
