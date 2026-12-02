import type { ChatTransport, UIMessage, UIMessageChunk } from 'ai'

const examples = [
  {
    words: /cancel|abort|stop/i,
    reply: 'Use stop() on the active chat. The local transport listens to its AbortSignal, clears its pending timer and leaves the text already received in the conversation.',
  },
  {
    words: /regenerat|retry|again/i,
    reply: 'Call regenerate() after a reply finishes. The SDK keeps the preceding user message and replaces the last assistant response with a fresh stream.',
  },
  {
    words: /server|provider|production/i,
    reply: 'Create a server endpoint that validates messages, calls streamText with your provider and returns toUIMessageStreamResponse(). Point DefaultChatTransport at that endpoint and keep credentials on the server.',
  },
]

function answer(messages: UIMessage[]) {
  const request = [...messages].reverse().find(message => message.role === 'user')
  const text = request?.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join(' ').trim() ?? ''
  return examples.find(example => example.words.test(text))?.reply
    ?? 'The transport opens a text part, yields a sequence of text-delta events and closes the part. The SDK assembles those chunks into the assistant message you are reading. Try asking about stopping, retrying or connecting a server.'
}

export function createLocalTransport(intervalMs = 32, createAnswer: (messages: UIMessage[]) => string = answer): ChatTransport<UIMessage> {
  return {
    async sendMessages({ messages, abortSignal }) {
      const tokens = createAnswer(messages).match(/\S+\s*/g) ?? []
      let position = 0
      let timer: ReturnType<typeof setTimeout> | undefined
      let release = () => {}

      return new ReadableStream<UIMessageChunk>({
        start(controller) {
          const abort = () => {
            release()
            controller.error(new DOMException('Stream stopped', 'AbortError'))
          }
          release = () => {
            clearTimeout(timer)
            abortSignal?.removeEventListener('abort', abort)
          }
          if (abortSignal?.aborted) {
            abort()
            return
          }
          abortSignal?.addEventListener('abort', abort, { once: true })
          controller.enqueue({ type: 'start' })
          controller.enqueue({ type: 'text-start', id: 'response' })

          function tick() {
            if (position < tokens.length) {
              controller.enqueue({ type: 'text-delta', id: 'response', delta: tokens[position++] })
              timer = setTimeout(tick, intervalMs)
              return
            }
            controller.enqueue({ type: 'text-end', id: 'response' })
            controller.enqueue({ type: 'finish', finishReason: 'stop' })
            release()
            controller.close()
          }
          timer = setTimeout(tick, intervalMs)
        },
        cancel() {
          release()
        },
      })
    },
    async reconnectToStream() {
      return null
    },
  }
}
