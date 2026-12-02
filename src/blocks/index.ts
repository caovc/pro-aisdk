import type { DemoEntry } from '../catalog-types'
import { BranchHistory, StreamingChat } from './conversations'
import { RetrievalNotebook } from './retrieval'
import { ApprovalQueue, StructuredOutput, WorkflowRun } from './tools'
import './blocks.css'

export { ApprovalQueue, BranchHistory, RetrievalNotebook, StreamingChat, StructuredOutput, WorkflowRun }

export const blockEntries: DemoEntry[] = [
  {
    id: 'stream-chat',
    title: 'Streaming chat',
    description: 'Send a message, interrupt a streamed reply, or retry the latest response.',
    Demo: StreamingChat,
    usage: 'import { StreamingChat } from "./blocks"\n\n<StreamingChat />\n\n// Notebook search streams through the SDK. On localhost, choose the Gateway transport under Model connection.',
  },
  {
    id: 'retrieval-notebook',
    title: 'Retrieval notebook',
    description: 'Find matching notebook excerpts and open a source to inspect the evidence.',
    Demo: RetrievalNotebook,
    usage: 'import { RetrievalNotebook } from "./blocks"\n\n<RetrievalNotebook />\n\n// Replace the local keyword search with a retrieval service to use your own sources.',
  },
  {
    id: 'approval-queue',
    title: 'Tool approval',
    description: 'Review and edit a proposed tool call, record a decision or let a timed request expire.',
    Demo: ApprovalQueue,
    usage: 'import { ApprovalQueue } from "./blocks"\n\n<ApprovalQueue />\n\n// Tool actions and audit receipts commit together on this device or in the shared library.',
  },
  {
    id: 'branch-history',
    title: 'Conversation branches',
    description: 'Explore alternative replies to a shared prompt and add a different direction.',
    Demo: BranchHistory,
    usage: 'import { BranchHistory } from "./blocks"\n\n<BranchHistory />\n\n// Per-turn branches and their selected versions survive a tab reload.',
  },
  {
    id: 'structured-output',
    title: 'Structured output',
    description: 'Turn editable intake notes into a validated record and copy the resulting JSON.',
    Demo: StructuredOutput,
    usage: 'import { StructuredOutput } from "./blocks"\n\n<StructuredOutput />\n\n// Edit the field schema and separate multiple input records with blank lines.',
  },
  {
    id: 'workflow-run',
    title: 'Workflow runner',
    description: 'Follow a staged local workflow through its progress, cancellation and output.',
    Demo: WorkflowRun,
    usage: 'import { WorkflowRun } from "./blocks"\n\n<WorkflowRun />\n\n// Stages group editable notes, route missing owners and checkpoint the run within this tab.',
  },
]
