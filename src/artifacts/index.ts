import type { DemoEntry } from '../catalog-types'
import { FormatWorkbench } from './FormatWorkbench'
import { MarkdownBrief } from './MarkdownBrief'
import { DataBars } from './DataBars'
import { ChunkInspector } from './ChunkInspector'
import { DocumentExtract } from './DocumentExtract'

export const artifactEntries: DemoEntry[] = [
  {id: 'format-workbench', title: 'Table converter', description: 'Convert CSV, TSV and JSON row arrays and download the converted table.', Demo: FormatWorkbench, usage: "import { FormatWorkbench } from './artifacts/FormatWorkbench'\n\nexport default function Example() {\n  return <FormatWorkbench />\n}"},
  {id: 'markdown-brief', title: 'Markdown brief', description: 'Compose a summary with a task list and export the document as Markdown.', Demo: MarkdownBrief, usage: "import { MarkdownBrief } from './artifacts/MarkdownBrief'\n\nexport default function Example() {\n  return <MarkdownBrief />\n}"},
  {id: 'data-bars', title: 'Chart editor', description: 'Edit a dataset, inspect live bars and save the underlying table.', Demo: DataBars, usage: "import { DataBars } from './artifacts/DataBars'\n\nexport default function Example() {\n  return <DataBars />\n}"},
  {id: 'chunk-inspector', title: 'Chunk inspector', description: 'Compare fixed-width and word-aligned splits against the same local document.', Demo: ChunkInspector, usage: "import { ChunkInspector } from './artifacts/ChunkInspector'\n\nexport default function Example() {\n  return <ChunkInspector />\n}"},
  {id: 'document-extract', title: 'Document extractor', description: 'Find unique email addresses or times in a pasted or uploaded text file.', Demo: DocumentExtract, usage: "import { DocumentExtract } from './artifacts/DocumentExtract'\n\nexport default function Example() {\n  return <DocumentExtract />\n}"},
]
