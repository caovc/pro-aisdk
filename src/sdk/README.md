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

## First-release visual check

The public streaming example opens with three small symbols, a centered title and hint, and a compact prompt. The counter and send control sit together in its lower-right corner. The first Fieldwork release put the setup and prompt in separate rows inside a wide panel. The revised console keeps the three sample actions in the title area and the counter, send and stop actions inside the prompt. Regenerate remains available after a reply. Its fixtures are deterministic. Production-model streaming and cross-request persistence remain separate checks. [Public stream example](https://www.aisdkagents.com/patterns/basics-stream-text)

The Gateway route previously displayed setup instructions on Pages. On Pages it now runs a browser-only SDK text generation sample and keeps local server setup in a disclosure. In development the Local Gateway API option still streams through the real server. [Public generation example](https://www.aisdkagents.com/patterns/basics-generate-text)

After a production build run `node tests/browser.mjs` to exercise sending, stopping, regeneration, the character counter and local Gateway generation.
