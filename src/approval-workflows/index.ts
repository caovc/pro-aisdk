import type { DemoEntry } from '../catalog-types'
import { ResearchChain, UrlAnalysis } from './analysis'
import { ContextBuilder } from './context'
import { OperationsReview } from './operations'
import './workflows.css'

export { ContextBuilder, OperationsReview, ResearchChain, UrlAnalysis }

export const approvalWorkflowEntries: DemoEntry[] = [
  { id: 'ai-workflow-basic', title: 'Website analysis workflow', description: 'Validate a sample URL, inspect its page structure, and follow the local summary through three stages.',
    Demo: UrlAnalysis, usage: 'import { UrlAnalysis } from "./approval-workflows"\n\n<UrlAnalysis />\n\n// Samples are bundled and run locally.' },
  { id: 'agent-agent-workflow', title: 'Notebook research chain', description: 'Run a question through collection, expansion and synthesis, and inspect the output of each stage.',
    Demo: ResearchChain, usage: 'import { ResearchChain } from "./approval-workflows"\n\n<ResearchChain />\n\n// This demo searches a small notebook and passes excerpts and follow-ups between local stages.' },
  { id: 'eve-approval-operations-agent', title: 'Policy-based operation review', description: 'Apply approval rules, park a pending request, and resume the exact operation in the same browser session.',
    Demo: OperationsReview, usage: 'import { OperationsReview } from "./approval-workflows"\n\n<OperationsReview />\n\n// Workspace, approval rules and receipts are demonstration data stored in the browser session.' },
  { id: 'ai-human-in-the-loop-agentic-context-builder', title: 'Outreach context builder', description: 'Start with a project or sample website, answer the missing questions, and assemble an outreach profile.',
    Demo: ContextBuilder, usage: 'import { ContextBuilder } from "./approval-workflows"\n\n<ContextBuilder />\n\n// The sample can prefill fields from bundled page data. Review and revise the resulting profile locally.' },
]
