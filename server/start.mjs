import { createGateway } from 'ai'
import { gatewayMedia } from './media.mjs'
import { createChatServer } from './chat.mjs'

const gateway = process.env.AI_GATEWAY_API_KEY
  ? createGateway({ apiKey: process.env.AI_GATEWAY_API_KEY })
  : undefined
const model = gateway?.(process.env.AI_GATEWAY_MODEL || 'openai/gpt-4.1-mini')
const basicsModels = {default:model,
  openai:gateway?.(process.env.BASICS_OPENAI_MODEL || 'openai/gpt-5-nano'),
  anthropic:gateway?.(process.env.BASICS_ANTHROPIC_MODEL || 'anthropic/claude-haiku-4-5'),
  google:gateway?.(process.env.BASICS_GOOGLE_MODEL || 'google/gemini-2.5-flash-lite'),
}
const server = createChatServer(model, gatewayMedia(gateway), basicsModels)
server.listen(4317, '127.0.0.1', () => {
  console.log('Local chat and media API listening on 127.0.0.1:4317.')
  if (!model) console.log('Add AI_GATEWAY_API_KEY to the server environment and restart to send model requests.')
})
