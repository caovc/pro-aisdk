import type { DemoEntry } from '../catalog-types'
import {
  AttachmentDemo, ComposerDemo, ContextDemo, FeedbackDemo, ModelPickerDemo,
  ReasoningDemo, SourcesDemo, SuggestionsDemo, ThreadDemo,
} from './conversation-demos'

import {
  ConnectorDemo, DecisionDemo, DiffDemo, EditBeforeRunDemo, LimitDemo, RunTreeDemo,
  ScheduleDemo, SpendDemo, TestResultDemo,
} from './operations-demos'

import {
  AgentMentionDemo, ContextPickerDemo, MentionDemo, ModeDemo, PromptEnhancerDemo, QueueDemo, SlashCommandDemo,
} from './composer-demos'
import {
  AnswerDemo, BranchesDemo, CodeDemo, CompareDemo, FollowUpDemo, RecoveryDemo, ReportDemo, UnavailableDemo,
} from './answers-demos'

export const componentEntries: DemoEntry[] = [
  { id: 'chat-thread', title: 'Conversation thread', description: 'Show messages by author and append a prompt to the conversation.', Demo: ThreadDemo, usage: '<MessageThread messages={messages} />' },
  { id: 'prompt-input', title: 'Prompt composer', description: 'Submit a draft by button or keyboard shortcut and cancel work in progress.', Demo: ComposerDemo, usage: '<PromptInput onSubmit={send} pending={pending} onStop={stop} />' },
  { id: 'model-picker', title: 'Model selector', description: 'Select a model and set the response effort.', Demo: ModelPickerDemo, usage: '<ModelPicker models={models} selected={model} onChange={setModel} />' },
  { id: 'starter-prompts', title: 'Prompt starters', description: 'Load a suggested task into an editable prompt.', Demo: SuggestionsDemo, usage: '<PromptSuggestions prompts={prompts} onSelect={setDraft} />' },
  { id: 'thinking-state', title: 'Work summary', description: 'Reveal a concise work summary with an expandable tool timeline.', Demo: ReasoningDemo, usage: '<ReasoningDisclosure><ToolTimeline calls={calls} /></ReasoningDisclosure>' },
  { id: 'knowledge-sources', title: 'Cited sources', description: 'Expand source excerpts and visit their original documents.', Demo: SourcesDemo, usage: '<SourceList sources={sources} />' },
  { id: 'attachments-tray', title: 'File attachments', description: 'Add and remove local attachments with duplicate detection and a count limit.', Demo: AttachmentDemo, usage: '<AttachmentPicker files={files} onChange={setFiles} limit={3} />' },
  { id: 'message-actions', title: 'Answer actions', description: 'Copy, revise, regenerate or rate each answer within the conversation.', Demo: FeedbackDemo, usage: '<ResponseFeedback value={vote} onChange={setVote} />' },
  { id: 'context-window', title: 'Context budget', description: 'Show which inputs fill the token window and warn when they exceed it.', Demo: ContextDemo, usage: '<TokenMeter segments={segments} limit={16_000} />' },
  { id: 'limit-reached', title: 'Request limit', description: 'Keep a draft through quota, model and credit limits, then try the appropriate recovery.', Demo: LimitDemo, usage: '<LimitNotice label="Request limit reached" resetAt={resetAt} now={now} />' },
  { id: 'spend-breakdown', title: 'Spend by workload', description: 'Compare daily spend over a selected period, grouped by workload or model.', Demo: SpendDemo, usage: '<SpendBreakdown records={records} currency="USD" groupLabel="Model" />' },
  { id: 'decision-inbox', title: 'Decision inbox', description: 'Review the impact and inputs of each request, then approve or decline it.', Demo: DecisionDemo, usage: '<DecisionInbox requests={requests} onDecide={recordDecision} />' },
  { id: 'edit-before-run', title: 'Review before running', description: 'Edit the proposed tool arguments and instructions, then queue or decline the run.', Demo: EditBeforeRunDemo, usage: '<EditBeforeRun fields={fields} initialValue={instructions} onRun={enqueue} onDecline={decline} />' },
  { id: 'agent-run-tree', title: 'Run tree', description: 'Expand a parent run and inspect the status and outcome of its nested steps.', Demo: RunTreeDemo, usage: '<RunTree runs={runs} />' },
  { id: 'schedule-card', title: 'Run schedule', description: 'Adjust a recurring run, preview its next occurrence and record a manual execution.', Demo: ScheduleDemo, usage: '<ScheduleCard value={schedule} onChange={setSchedule} zones={zones} />' },
  { id: 'connector-sync', title: 'Connector sync', description: 'Inspect sync status and indexed document totals, then retry individual connectors.', Demo: ConnectorDemo, usage: '<ConnectorSync label="Documents" state={state} itemCount={count} onSync={sync} />' },
  { id: 'test-run-result', title: 'Test results', description: 'Filter cases by outcome and disclose failure details.', Demo: TestResultDemo, usage: '<TestRunResult results={results} />' },
  { id: 'file-diff', title: 'File changes', description: 'Inspect added and removed lines with or without nearby context.', Demo: DiffDemo, usage: '<FileDiff path={file.path} lines={file.lines} />' },
  { id: 'message-queue', title: 'Follow-up queue', description: 'Queue new prompts, reorder or remove a pending request, and run the next item.', Demo: QueueDemo, usage: '<MessageQueue items={queue} busy={busy} onMove={move} onRemove={remove} onDispatch={runNext} />' },
  { id: 'mode-switcher', title: 'Work modes', description: 'Choose a task mode and inspect its available capabilities.', Demo: ModeDemo, usage: '<ModeSwitcher value={mode} modes={modes} onChange={setMode} />' },
  { id: 'mention-menu', title: 'Workspace mentions', description: 'Search files, people, and tools by typing @ and insert a selection into the draft.', Demo: MentionDemo, usage: '<ComposerMenu choices={filesAndPeople} trigger="@" label="Mention context" />' },
  { id: 'slash-command-menu', title: 'Prompt commands', description: 'Find a slash command and insert it at the cursor, ready for its arguments.', Demo: SlashCommandDemo, usage: '<ComposerMenu choices={commands} trigger="/" label="Command palette" />' },
  { id: 'context-picker', title: 'Context picker', description: 'Select source documents and see the token cost of the selection.', Demo: ContextPickerDemo, usage: '<ContextPicker items={items} selected={selection} onChange={setSelection} tokenLimit={budget} />' },
  { id: 'prompt-enhancer', title: 'Structured prompt draft', description: 'Add task context and output instructions while keeping the original draft recoverable.', Demo: PromptEnhancerDemo, usage: '<PromptEnhancer initial={draft} enhance={enhanceLocally} />' },
  { id: 'agent-mention', title: 'Agent mentions', description: 'Find a teammate by name and see who is available for work.', Demo: AgentMentionDemo, usage: '<ComposerMenu choices={agents} trigger="@" label="Mention agent" />' },
  { id: 'ai-answer', title: 'Answer with citations', description: 'Open the source for an individual claim without leaving the response.', Demo: AnswerDemo, usage: '<CitedAnswer parts={parts} />' },
  { id: 'message-branches', title: 'Response versions', description: 'Review multiple drafts for the same request.', Demo: BranchesDemo, usage: '<MessageBranches branches={branches} selected={version} onSelect={setVersion} />' },
  { id: 'code-block', title: 'Code excerpt', description: 'Read highlighted JavaScript or TypeScript, copy it, or fold the excerpt.', Demo: CodeDemo, usage: '<CodeSnippet code={code} language="TypeScript" />' },
  { id: 'interrupted-reply', title: 'Reply recovery', description: 'Retain a partial answer and continue the response.', Demo: RecoveryDemo, usage: '<ReplyRecovery draft={draft} title="Paused" explanation={reason} pending={pending} onResume={resume} />' },
  { id: 'model-unavailable', title: 'Model fallback', description: 'Pick an available model while a preferred model is busy.', Demo: UnavailableDemo, usage: '<ReplyRecovery title="Model unavailable" explanation={message} pending={loading} onResume={retry} />' },
  { id: 'report-output', title: 'Report a response', description: 'Record a reason and optional notes for review.', Demo: ReportDemo, usage: '<ReportOutput reasons={reasons} onSubmit={submitReport} />' },
  { id: 'model-compare', title: 'Compare responses', description: 'Compare answers to the same prompt and mark the preferred result.', Demo: CompareDemo, usage: '<ModelComparison results={results} selected={preferred} onSelect={setPreferred} />' },
  { id: 'follow-up-suggestions', title: 'Follow-up prompts', description: 'Add a suggested follow-up to the conversation.', Demo: FollowUpDemo, usage: '<PromptSuggestions prompts={followUps} onSelect={send} />' },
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

export { ComposerMenu, ContextPicker, MessageQueue, ModeSwitcher, PromptEnhancer } from './composer-tools'
export type { ComposerChoice, ContextItem, QueuedPrompt, WorkMode } from './composer-tools'
export { CitedAnswer, CodeSnippet, MessageBranches, ModelComparison, ReplyRecovery, ReportOutput } from './answers'
export type { AnswerPart, OutputReport, ResponseBranch, ResultComparison } from './answers'
