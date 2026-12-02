import type { DemoEntry } from '../catalog-types'
import { ResearchChain, UrlAnalysis } from './analysis'
import { ContextBuilder } from './context'
import { OperationsReview } from './operations'
import './workflows.css'

export { ContextBuilder, OperationsReview, ResearchChain, UrlAnalysis }

export const approvalWorkflowEntries: DemoEntry[] = [
  { id: 'ai-workflow-basic', title: 'Website analysis workflow', description: 'Analyze a readable website, pasted HTML or a local file, and resume its three-stage page brief.',
    Demo: UrlAnalysis, usage: 'import { UrlAnalysis } from "./approval-workflows"\n\n<UrlAnalysis />\n\n// Bundled samples are offline. Other websites need browser-readable HTML or a local import.' },
  { id: 'agent-agent-workflow', title: 'Notebook research chain', description: 'Run a question through collection, expansion and synthesis, and inspect the output of each stage.',
    Demo: ResearchChain, usage: 'import { ResearchChain } from "./approval-workflows"\n\n<ResearchChain />\n\n// Search bundled or imported notes, pass passages between stages, and restore saved results.' },
  { id: 'eve-approval-operations-agent', title: 'Policy-based operation review', description: 'Apply approval rules, resolve a request once across tabs and download the persisted audit trail.',
    Demo: OperationsReview, usage: 'import { OperationsReview } from "./approval-workflows"\n\n<OperationsReview />\n\n// Operation decisions live in IndexedDB. First-use permission is scoped to a browser session.' },
  { id: 'ai-human-in-the-loop-agentic-context-builder', title: 'Outreach context builder', description: 'Start with a project or sample website, answer the missing questions, and assemble an outreach profile.',
    Demo: ContextBuilder, usage: 'import { ContextBuilder } from "./approval-workflows"\n\n<ContextBuilder />\n\n// Start with a bundled or previously analyzed site. The brief and edits survive a reload.' },
]
