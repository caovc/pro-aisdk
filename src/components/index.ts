import type { DemoEntry } from '../catalog-types'
import {
  AttachmentDemo, ComposerDemo, ContextDemo, FeedbackDemo, ModelPickerDemo,
  ReasoningDemo, SourcesDemo, SuggestionsDemo, ThreadDemo,
} from './conversation-demos'

import {
  ConnectorDemo, DecisionDemo, DiffDemo, EditBeforeRunDemo, LimitDemo, RunTreeDemo,
  ScheduleDemo, SpendDemo, TestResultDemo,
} from './operations-demos'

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
  { id: 'limit-reached', title: 'Request limit', description: 'Show the time remaining before requests resume and accept a local capacity request.', Demo: LimitDemo, usage: '<LimitNotice label="Request limit reached" resetAt={resetAt} now={now} />' },
  { id: 'spend-breakdown', title: 'Spend by workload', description: 'Filter charges by workload and calculate the subtotal.', Demo: SpendDemo, usage: '<SpendBreakdown records={records} currency="USD" />' },
  { id: 'decision-inbox', title: 'Decision inbox', description: 'Approve or decline proposed actions and review their decision history.', Demo: DecisionDemo, usage: '<DecisionInbox requests={requests} onDecide={recordDecision} />' },
  { id: 'edit-before-run', title: 'Review before running', description: 'Edit proposed run instructions before sending them to an agent.', Demo: EditBeforeRunDemo, usage: '<EditBeforeRun initialValue={instructions} onRun={enqueue} />' },
  { id: 'agent-run-tree', title: 'Run tree', description: 'Expand a parent run and inspect the status and outcome of its nested steps.', Demo: RunTreeDemo, usage: '<RunTree runs={runs} />' },
  { id: 'schedule-card', title: 'Run schedule', description: 'Choose the recurrence, local time, and time zone for a run.', Demo: ScheduleDemo, usage: '<ScheduleCard value={schedule} onChange={setSchedule} zones={zones} />' },
  { id: 'connector-sync', title: 'Connector sync', description: 'Preview sync progress, errors, and retry behavior for an index.', Demo: ConnectorDemo, usage: '<ConnectorSync label="Documents" state={state} itemCount={count} onSync={sync} />' },
  { id: 'test-run-result', title: 'Test results', description: 'Filter cases by outcome and disclose failure details.', Demo: TestResultDemo, usage: '<TestRunResult results={results} />' },
  { id: 'file-diff', title: 'File changes', description: 'Inspect added and removed lines with or without nearby context.', Demo: DiffDemo, usage: '<FileDiff path={file.path} lines={file.lines} />' },
]

export {
  AttachmentPicker, Message, MessageThread, ModelPicker, PromptInput, PromptSuggestions,
  ReasoningDisclosure, ResponseFeedback, SourceList, TokenMeter, ToolTimeline,
} from './conversation'
export type { Citation, MessageData, ModelOption, ResponseVote, TokenSegment, ToolCall } from './conversation'

export {
  ConnectorSync, DecisionInbox, EditBeforeRun, FileDiff, LimitNotice, RunTree,
  ScheduleCard, SpendBreakdown, TestRunResult,
} from './operations'
export type {
  Decision, DecisionChoice, DiffLine, RunNode, ScheduleSettings, SpendRecord, TestCaseResult,
} from './operations'
