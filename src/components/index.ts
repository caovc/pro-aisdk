import type { DemoEntry } from '../catalog-types'
import {
  AttachmentDemo, ComposerDemo, ContextDemo, FeedbackDemo, ModelPickerDemo,
  ReasoningDemo, SourcesDemo, SuggestionsDemo, ThreadDemo,
} from './conversation-demos'

export const componentEntries: DemoEntry[] = [
  { id: 'chat-thread', title: 'Conversation thread', description: 'Show messages by author and append a prompt to the conversation.', Demo: ThreadDemo, usage: '<MessageThread messages={messages} />' },
  { id: 'prompt-input', title: 'Prompt composer', description: 'Submit a draft by button or keyboard shortcut and cancel work in progress.', Demo: ComposerDemo, usage: '<PromptInput onSubmit={send} pending={pending} onStop={stop} />' },
  { id: 'model-picker', title: 'Model selector', description: 'Select a model and set the response effort.', Demo: ModelPickerDemo, usage: '<ModelPicker models={models} selected={model} onChange={setModel} />' },
  { id: 'starter-prompts', title: 'Prompt starters', description: 'Load a suggested task into an editable prompt.', Demo: SuggestionsDemo, usage: '<PromptSuggestions prompts={prompts} onSelect={setDraft} />' },
  { id: 'thinking-state', title: 'Work summary', description: 'Reveal a concise work summary with an expandable tool timeline.', Demo: ReasoningDemo, usage: '<ReasoningDisclosure><ToolTimeline calls={calls} /></ReasoningDisclosure>' },
  { id: 'knowledge-sources', title: 'Cited sources', description: 'Expand source excerpts and visit their original documents.', Demo: SourcesDemo, usage: '<SourceList sources={sources} />' },
  { id: 'attachments-tray', title: 'File attachments', description: 'Add and remove local attachments with duplicate detection and a count limit.', Demo: AttachmentDemo, usage: '<AttachmentPicker files={files} onChange={setFiles} limit={3} />' },
  { id: 'message-actions', title: 'Answer actions', description: 'Copy, revise, regenerate, or rate an answer.', Demo: FeedbackDemo, usage: '<ResponseFeedback value={vote} onChange={setVote} />' },
  { id: 'context-window', title: 'Context budget', description: 'Show which inputs fill the token window and warn when they exceed it.', Demo: ContextDemo, usage: '<TokenMeter segments={segments} limit={16_000} />' },
]

export {
  AttachmentPicker, Message, MessageThread, ModelPicker, PromptInput, PromptSuggestions,
  ReasoningDisclosure, ResponseFeedback, SourceList, TokenMeter, ToolTimeline,
} from './conversation'
export type { Citation, MessageData, ModelOption, ResponseVote, TokenSegment, ToolCall } from './conversation'
