import type { LanguageModel } from 'ai'

// Implement only generation for this local SDK provider. No browser key or service is involved.
export type LocalModel = Exclude<LanguageModel, string | { specificationVersion: 'v2' }>
type Call = Parameters<LocalModel['doGenerate']>[0]
type Part = Awaited<ReturnType<LocalModel['doGenerate']>>['content'][number]

export function fixtureModel(respond: (call: Call, index: number) => Part): LocalModel {
  let index = 0
  return {
    specificationVersion: 'v3',
    provider: 'fieldwork.local',
    modelId: 'control-fixture',
    supportedUrls: {},
    async doGenerate(call) {
      const part = respond(call, index++)
      const reason = part.type === 'tool-call' ? 'tool-calls' : 'stop'
      return {
        content: [part],
        finishReason: { unified: reason, raw: reason },
        usage: {
          inputTokens: {total: undefined, noCache: undefined, cacheRead: undefined, cacheWrite: undefined},
          outputTokens: {total: undefined, text: undefined, reasoning: undefined},
        },
        warnings: [],
      }
    },
    async doStream() {
      throw new Error('This fixture supports generate() only.')
    },
  }
}

export function requestTool(toolName: string, index: number, input: object = {}): Part {
  return { type: 'tool-call', toolCallId: 'local-' + index, toolName, input: JSON.stringify(input) }
}

export function latestUserText(call: Call) {
  for (const message of [...call.prompt].reverse()) {
    if (message.role === 'user') return message.content.flatMap(part => part.type === 'text' ? [part.text] : []).join('\n')
  }
  return ''
}
