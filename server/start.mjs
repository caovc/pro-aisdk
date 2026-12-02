import { createGateway } from 'ai'
import { gatewayMedia } from './media.mjs'
import { createChatServer } from './chat.mjs'

const gateway = process.env.AI_GATEWAY_API_KEY
  ? createGateway({ apiKey: process.env.AI_GATEWAY_API_KEY })
  : undefined
const model = gateway?.(process.env.AI_GATEWAY_MODEL || 'openai/gpt-4.1-mini')
const server = createChatServer(model, gatewayMedia(gateway))
server.listen(4317, '127.0.0.1', () => {
  console.log('Local chat and media API listening on 127.0.0.1:4317.')
  if (!model) console.log('Add AI_GATEWAY_API_KEY to the server environment and restart to send model requests.')
})
