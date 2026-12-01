import type { DemoEntry } from '../catalog-types'
import { StreamConsole } from './StreamConsole'

export const sdkEntries: DemoEntry[] = [{
  id: 'sdk-stream',
  title: 'SDK stream console',
  description: 'Send, stop and regenerate messages with useChat and an in-browser transport.',
  Demo: StreamConsole,
  usage: `import { useChat } from '@ai-sdk/react'
import { createLocalTransport } from './sdk/transport'

const transport = createLocalTransport()

export function QuickReply() {
  const { sendMessage, messages, status } = useChat({ transport })
  return <>
    <button disabled={status !== 'ready'}
      onClick={() => void sendMessage({ text: 'Explain streaming' })}>
      Try streaming
    </button>
    {messages.map(message => <p key={message.id}>
      {message.parts.map(part => part.type === 'text' ? part.text : '').join('')}
    </p>)}
  </>
}`,
}]
