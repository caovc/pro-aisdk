import type { DemoEntry } from '../catalog-types'
import { FormatWorkbench } from './FormatWorkbench'
import { MarkdownBrief } from './MarkdownBrief'
import { DataBars } from './DataBars'
import { ChunkInspector } from './ChunkInspector'
import { DocumentExtract } from './DocumentExtract'

export const artifactEntries: DemoEntry[] = [
  {id: 'format-workbench', title: 'Table converter', description: 'Detect a separator, preview rows and export CSV, TSV, JSON or Markdown.', Demo: FormatWorkbench, usage: "import { FormatWorkbench } from './artifacts/FormatWorkbench'\n\nexport default function Example() {\n  return <FormatWorkbench />\n}"},
  {id: 'markdown-brief', title: 'Markdown brief', description: 'Read a document artifact, revise its brief, restore a prior version and export Markdown.', Demo: MarkdownBrief, usage: "import { MarkdownBrief } from './artifacts/MarkdownBrief'\n\nexport default function Example() {\n  return <MarkdownBrief />\n}"},
  {id: 'data-bars', title: 'Chart editor', description: 'Explore an editable monthly cost analysis with a trend chart, bars and a CSV export.', Demo: DataBars, usage: "import { DataBars } from './artifacts/DataBars'\n\nexport default function Example() {\n  return <DataBars />\n}"},
  {id: 'chunk-inspector', title: 'Chunk inspector', description: 'Compare three chunking strategies using local TF–IDF cosine similarity.', Demo: ChunkInspector, usage: "import { ChunkInspector } from './artifacts/ChunkInspector'\n\nexport default function Example() {\n  return <ChunkInspector />\n}"},
  {id: 'document-extract', title: 'Document extractor', description: 'Extract email addresses or times and inspect the corresponding source lines.', Demo: DocumentExtract, usage: "import { DocumentExtract } from './artifacts/DocumentExtract'\n\nexport default function Example() {\n  return <DocumentExtract />\n}"},
]
