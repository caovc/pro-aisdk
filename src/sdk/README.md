# AI SDK transport

The Stream Console runs on GitHub Pages. It uses AI SDK 6 and @ai-sdk/react 3. A custom ChatTransport emits a deterministic reply through a ReadableStream of UIMessageChunk values. Follow-up questions about stopping, retrying, and connecting a server select different responses. Chat history is in memory.

Reuse the example in `index.ts` or mount `StreamConsole` directly. The transport test exercises chunk order, text assembly, and cancellation. From the repository root run `node --test src/sdk/transport.test.ts` with Node 24.

## Connecting a model

A separate server can supply a production transport. In your React component, pass a stable `new DefaultChatTransport({ api: '/api/chat' })` imported from `ai` to `useChat`. Configure the URL to point to your server when the UI runs on Pages. Keep provider credentials on that server and configure authentication, origins, request limits, and input validation for your deployment.

For a Fetch-compatible handler, the core of the server-side response is:

```ts
import { convertToModelMessages, streamText, validateUIMessages } from 'ai'
import type { LanguageModel } from 'ai'

export async function respond(request: Request, model: LanguageModel) {
  const body = await request.json()
  const messages = await validateUIMessages({ messages: body.messages })
  const result = streamText({
    model,
    messages: await convertToModelMessages(messages),
    abortSignal: request.signal,
  })
  return result.toUIMessageStreamResponse()
}
```

Bind your provider's model and call this handler in your server framework. The Pages deployment exercises the local transport only.
