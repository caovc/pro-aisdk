import { createGateway } from 'ai'
import { createChatServer } from './chat.mjs'

const model = process.env.AI_GATEWAY_API_KEY
  ? createGateway({ apiKey: process.env.AI_GATEWAY_API_KEY })(process.env.AI_GATEWAY_MODEL || 'openai/gpt-4.1-mini')
  : undefined
const server = createChatServer(model)
server.listen(4317, '127.0.0.1', () => {
  console.log('Local chat API listening on 127.0.0.1:4317.')
  if (!model) console.log('Add AI_GATEWAY_API_KEY to the server environment and restart to send model requests.')
})
