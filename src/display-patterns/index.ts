import type { DemoEntry } from '../catalog-types'
import { ReadAloud, ResearchReport } from './Answers'
import { PdfViewer } from './PdfViewer'
import { KnowledgeGraph } from './KnowledgeGraph'
import { ImageComposer, StudioComposer, VoiceDictation, VoiceSession } from './Composer'
import { LineItems, ArtifactPanel, LivePreview, DataTableResult, ChartResult } from './Results'
import { RecipeTool, TextTool, EmailTool, ImageSearchTool } from './Tools'
import { MapItinerary } from './MapItinerary'
import { CommitHistory, TerminalResult } from './Code'
import { Bento, FeatureCode, FeatureGrid, IntegrationCircle, IntegrationList, ModelCards, ModelTable, RoiCalculator } from './Marketing'

export const displayPatternEntries: DemoEntry[] = [
  { id: 'voice-dictation', title: 'Voice dictation', description: 'Replay a sample transcript or record a local microphone clip beside an editable draft.', Demo: VoiceDictation },
  { id: 'voice-session', title: 'Voice session', description: 'Replay, pause, mute or end a sample call while following its transcript.', Demo: VoiceSession },
  { id: 'claude-input', title: 'Studio composer', description: 'Attach a file name, select a display model and start from a writing or planning prompt.', Demo: StudioComposer },
  { id: 'openai-chat-image', title: 'Image message composer', description: 'Browse starter images, generate a local illustration or grade an attached photo.', Demo: ImageComposer },
  { id: 'research-report', title: 'Research report', description: 'Navigate findings, inspect citations and export the original local report.', Demo: ResearchReport },
  { id: 'pdf-viewer', title: 'PDF viewer', description: 'Page through and search an original field station document.', Demo: PdfViewer },
  { id: 'read-aloud', title: 'Read aloud', description: 'Play a synthesized local reply with two voices, speed and seek controls.', Demo: ReadAloud },
  { id: 'knowledge-graph', title: 'Knowledge graph', description: 'Filter a connected fieldwork graph or inspect an entity and its neighbors.', Demo: KnowledgeGraph },
  { id: 'line-items', title: 'Line items', description: 'Adjust a quote’s items, quantities and tax before approving a local total.', Demo: LineItems },
  { id: 'artifact-panel', title: 'Artifact panel', description: 'Inspect document, code and chart artifacts across revisions, then download their source.', Demo: ArtifactPanel },
  { id: 'live-preview', title: 'Live preview', description: 'Run an isolated equipment card, switch viewport and diagnose a sample failed build.', Demo: LivePreview },
  { id: 'data-table-result', title: 'Data table result', description: 'Read query states, sort and filter dispatch data, and export CSV.', Demo: DataTableResult },
  { id: 'chart-result', title: 'Chart result', description: 'Switch chart types or inspect the underlying dispatch data as a table.', Demo: ChartResult },
  { id: 'claude-map-itinerary-tool', title: 'Map itinerary', description: 'Inspect day-by-day stops on a schematic field map and export the route notes.', Demo: MapItinerary },
  { id: 'claude-recipe-tool', title: 'Recipe guide', description: 'Browse recipe photos, scale or convert ingredients, run step timers and print the recipe.', Demo: RecipeTool },
  { id: 'claude-text-tool', title: 'Text message draft', description: 'Edit, reset and copy individual SMS variants or open the active draft in Messages.', Demo: TextTool },
  { id: 'claude-email-tool', title: 'Email draft', description: 'Edit and reset subject/body variants, then open the current draft in Gmail or a mail app.', Demo: EmailTool },
  { id: 'claude-image-search-tool', title: 'Local image search', description: 'Inspect search tool results in a source-labeled collage and keyboard-accessible image carousel.', Demo: ImageSearchTool },
  { id: 'terminal-result', title: 'Terminal result', description: 'Inspect build and test outputs, copy details and replay recorded local commands.', Demo: TerminalResult },
  { id: 'commit-history', title: 'Commit history', description: 'Navigate a sample branch history and simulate commits on your selected branch.', Demo: CommitHistory },
  { id: 'marketing-feature-code-block', title: 'Workflow code features', description: 'Inspect and copy paired workflow snippets for three tasks.', Demo: FeatureCode },
  { id: 'marketing-feature-grid-1', title: 'Workflow feature grid', description: 'Browse three fieldwork features and open the corresponding demo.', Demo: FeatureGrid },
  { id: 'marketing-bento-1', title: 'Starter layout', description: 'Download a starter, copy a step or open an interactive preview.', Demo: Bento },
  { id: 'marketing-integrations-1', title: 'Integration directory', description: 'Search and filter illustrative connectors, then add one to your local workspace.', Demo: IntegrationList },
  { id: 'marketing-integrations-2', title: 'Workflow connections', description: 'Select a connection to inspect how it supports the workflow.', Demo: IntegrationCircle },
  { id: 'marketing-model-comparison', title: 'Model comparison cards', description: 'Compare illustrative models by provider, category, context, price and score.', Demo: ModelCards },
  { id: 'marketing-model-comparison-table-1', title: 'Model comparison table', description: 'Filter, sort and shortlist sample models in a capability matrix.', Demo: ModelTable },
  { id: 'marketing-calculator-agent-roi', title: 'Time savings calculator', description: 'Change task volume, time, cost and automation rate to estimate savings.', Demo: RoiCalculator },
]
