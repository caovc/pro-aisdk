import type { DemoEntry } from '../catalog-types'
import { InstructionsEditor, ModelSettings, ServerList, ToolInspector, ToolPicker } from './config-tools'
import { AgentCreate, AgentList, AgentSummary, SecretsManager, VersionHistory } from './agents'
import { FlowDiagram, RetrievalInspector, SourceIngest, StepInspector, StepPicker } from './designer'
import {
  ChannelSetup,
  DeployChannels,
  Embed,
  EventTrigger,
  PublishReview,
  TriggerList,
  WebhookTrigger,
} from './channels'
import { JudgeSampling, QualityDrop, ReviewQueue, TestRunPanel } from './evals'
import {
  BrowserSession,
  ResearchJob,
  RunRecovery,
  SwarmRoster,
  TaskPool,
  TaskThread,
  TaskTray,
} from './tasks'

const definitions = [
  [
    'mcp-server-list',
    'MCP server list',
    'Connect a local server and control the individual tools it exposes.',
    ServerList,
  ],
  [
    'mcp-tool-inspector',
    'MCP tool inspector',
    'Read a tool schema, supply arguments and inspect a local result.',
    ToolInspector,
  ],
  [
    'instructions-editor',
    'Instructions editor',
    'Resolve template variables and preview or validate a system prompt.',
    InstructionsEditor,
  ],
  [
    'tool-picker',
    'Agent tool picker',
    'Search the studio tool collection and change the active tool set.',
    ToolPicker,
  ],
  [
    'tool-permissions',
    'Tool permissions',
    'Set a per-tool rule or ask before every tool call.',
    () => <ToolPicker permissions />,
  ],
  [
    'agent-list',
    'Workspace agents',
    'Inspect failed runs, search the directory or create a draft agent.',
    AgentList,
  ],
  [
    'agent-create',
    'Create an agent',
    'Turn a brief into an editable local assistant configuration.',
    AgentCreate,
  ],
  [
    'agent-summary',
    'Agent summary',
    'Explore agent health, activation and the last fourteen days of runs.',
    AgentSummary,
  ],
  [
    'model-settings',
    'Model settings',
    'Configure reasoning budget, step limits, fallback and temperature.',
    ModelSettings,
  ],
  [
    'workflow-step',
    'Workflow step',
    'Edit a stock decision, choose its destinations and inspect the executed order receipt.',
    () => <FlowDiagram single />,
  ],
  [
    'workflow-canvas',
    'Workflow canvas',
    'Arrange an edition workflow, connect its branch actions and run the saved local graph.',
    FlowDiagram,
  ],
  [
    'step-picker',
    'Step picker',
    'Find model, condition and tool steps and append them to a sequence.',
    StepPicker,
  ],
  [
    'step-inspector',
    'Step inspector',
    'Bind an input and test the output of a configured workflow step.',
    StepInspector,
  ],
  [
    'version-history',
    'Agent version history',
    'Compare a release against the current version and publish or restore it.',
    VersionHistory,
  ],
  [
    'source-ingest',
    'Knowledge intake',
    'Import text files or pasted notes and handle failed indexing.',
    SourceIngest,
  ],
  [
    'retrieval-inspector',
    'Retrieval inspector',
    'Rank passages against a query, adjust the threshold and inspect the evidence.',
    RetrievalInspector,
  ],
  [
    'secrets-manager',
    'Secret bindings',
    'Review missing environment bindings and rotate sample values.',
    SecretsManager,
  ],
  [
    'trigger-list',
    'Agent triggers',
    'Add, pause and retry triggers or start a local manual run.',
    TriggerList,
  ],
  [
    'webhook-trigger',
    'Webhook trigger',
    'Rotate a sample signing key, issue a local test delivery and filter outcomes.',
    WebhookTrigger,
  ],
  [
    'event-trigger',
    'Event trigger',
    'Build a rule from event conditions and preview the matching payloads.',
    EventTrigger,
  ],
  [
    'publish-review',
    'Publish review',
    'Inspect draft changes, resolve release checks and publish a local version.',
    PublishReview,
  ],
  [
    'deploy-channels',
    'Deployment channels',
    'Enable, repair and pause destinations for a published assistant.',
    DeployChannels,
  ],
  [
    'channel-setup',
    'Channel setup',
    'Connect a workspace and choose its reply policy and permitted channels.',
    ChannelSetup,
  ],
  [
    'embed-configurator',
    'Widget configurator',
    'Edit widget identity, greeting, placement and color beside a live preview.',
    () => <Embed configure />,
  ],
  [
    'embed-widget',
    'Embedded assistant',
    'Open a compact help widget and send questions about an edition.',
    Embed,
  ],
  [
    'test-run-panel',
    'Draft test run',
    'Rerun a question against edited instructions and inspect the trace.',
    TestRunPanel,
  ],
  [
    'review-queue',
    'Output review queue',
    'Grade assistant responses using P, F or S and inspect the results.',
    ReviewQueue,
  ],
  [
    'quality-drop',
    'Quality drop',
    'Compare evaluation scores, inspect a likely change and roll back the local model.',
    QualityDrop,
  ],
  [
    'judge-sampling',
    'Judge sampling',
    'Estimate daily review costs from a sample rate, criteria and judge model.',
    JudgeSampling,
  ],
  ['task-pool', 'Task pool', 'Claim, complete and filter the tasks assigned to a studio team.', TaskPool],
  [
    'swarm-roster',
    'Worker roster',
    'Inspect worker assignments and resolve a failed worker or add capacity.',
    SwarmRoster,
  ],
  [
    'task-thread',
    'Task thread',
    'Follow a handoff, reply to the team and mark the task complete.',
    TaskThread,
  ],
  [
    'research-job',
    'Research job',
    'Track research stages, inspect sources and control a local progress run.',
    ResearchJob,
  ],
  [
    'task-tray',
    'Background task tray',
    'Open the tray, inspect a running task and act on a pending decision.',
    TaskTray,
  ],
  [
    'browser-session',
    'Browser session',
    'Review a local screen recording simulation or take over the dispatch view.',
    BrowserSession,
  ],
  [
    'run-recovery',
    'Run recovery',
    'Correct a failed destination and resume or restart from a checkpoint.',
    RunRecovery,
  ],
] as const
export const agentWorkspaceEntries: DemoEntry[] = definitions.map(([id, title, description, Demo]) => ({
  id,
  title,
  description,
  Demo,
  usage:
    'import { agentWorkspaceEntries } from "./agent-workspace"\n\nconst Demo = agentWorkspaceEntries.find(entry => entry.id === "' +
    id +
    '")!.Demo\n<Demo />',
}))
