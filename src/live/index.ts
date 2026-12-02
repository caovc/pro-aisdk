import type { DemoEntry } from '../catalog-types'
import { GatewayChat } from './GatewayChat'

export const liveEntries: DemoEntry[] = [{
  id: 'gateway-chat', title: 'Gateway chat',
  description: 'Generate a reply in the browser or switch to a local server backed by AI Gateway.',
  Demo: GatewayChat,
  usage: 'Import GatewayChat from src/live/GatewayChat as a named export. Set AI_GATEWAY_API_KEY on the server, then run npm run dev:api and npm run dev in separate terminals. Open the Vite localhost URL. AI_GATEWAY_MODEL optionally selects a different Gateway model.',
}]
