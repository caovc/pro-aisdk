import type { DemoEntry } from '../catalog-types'
import { ThreadSearch, SessionList, SessionTabs } from './collection'
import { ChatScreen, ThreadHeader } from './thread'
import './sessions.css'

export const sessionUiEntries: DemoEntry[] = [
  { id: 'thread-search', title: 'Thread search', description: 'Find prior messages, combine filters, and open the selected thread.', Demo: ThreadSearch },
  { id: 'session-list', title: 'Session history', description: 'Find grouped conversations and pin, rename, or start a thread.', Demo: SessionList },
  { id: 'session-tabs', title: 'Session tabs', description: 'Move among conversations, reorder their tabs, and open or close a thread.', Demo: SessionTabs },
  { id: 'thread-header', title: 'Thread header', description: 'Inspect the active thread, change its model label, or copy its transcript.', Demo: ThreadHeader },
  { id: 'chat-screen', title: 'Chat workspace', description: 'Switch threads, review a sample tool action, and hold a local conversation.', Demo: ChatScreen },
]
