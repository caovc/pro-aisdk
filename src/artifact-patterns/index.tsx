import type { DemoEntry } from '../catalog-types'
import { CodeArtifact, DocumentEditor, PdfArtifact, SlidesArtifact, WordArtifact } from './documents'
import { DiagramArtifact } from './diagram-artifact'
import { JsonEmail, JsonPdf, SchemaForm } from './json-render'
import { CsvArtifact, ExcelArtifact, JsonTable, SheetArtifact, SpreadsheetAgent } from './sheets'
import { DrawingArtifact, RasterArtifact, SceneArtifact } from './visuals'
import { MapArtifact } from './map-artifact'

export const artifactPatternEntries: DemoEntry[] = [
  { id: 'json-render-email', title: 'Email renderer', description: 'Render a safe email from structured fields and inspect or download its HTML or text.', Demo: JsonEmail },
  { id: 'ai-artifact-table', title: 'CSV editing desk', description: 'Load CSV rows into an editable grid and download the changed table.', Demo: CsvArtifact },
  { id: 'json-render-shadcn', title: 'Component form schema', description: 'Render labeled inputs from a JSON schema and inspect submitted values.', Demo: () => <SchemaForm mode="kit" /> },
  { id: 'json-render-threejs', title: 'Scene inspector', description: 'Render a CSS 3D scene from editable JSON and inspect its angle.', Demo: SceneArtifact },
  { id: 'json-render-table', title: 'JSON table renderer', description: 'Pick a sample, edit row JSON, and render or download the table.', Demo: JsonTable },
  { id: 'agent-sheet-artifact', title: 'Supply workbook', description: 'Edit the live grid, compute a total, and download an actual XLSX sheet.', Demo: SheetArtifact },
  { id: 'agent-xlsx-artifact', title: 'Excel builder', description: 'Convert a named CSV draft to a downloadable spreadsheet workbook.', Demo: ExcelArtifact },
  { id: 'agent-docx-artifact', title: 'Word document builder', description: 'Preview a briefing draft and download an actual DOCX file.', Demo: WordArtifact },
  { id: 'agent-pdf-artifact', title: 'PDF document builder', description: 'Turn editable briefing notes into a preview and a printable PDF.', Demo: PdfArtifact },
  { id: 'agent-slides-artifact', title: 'Slide deck', description: 'Arrange, theme and present editable slides, then export PowerPoint or standalone HTML.', Demo: SlidesArtifact },
  { id: 'agent-document-editor', title: 'Document revision desk', description: 'Revise a draft, restore local snapshots, and download Markdown.', Demo: DocumentEditor },
  { id: 'agent-code-artifact', title: 'Code notebook', description: 'Edit source in two languages and copy or download the numbered preview’s source.', Demo: CodeArtifact },
  { id: 'agent-mermaid-artifact', title: 'Flow diagram', description: 'Edit Mermaid flowcharts, groups and sequences, inspect their layout and export SVG.', Demo: DiagramArtifact },
  { id: 'agent-map-artifact', title: 'Courtyard route map', description: 'Edit site boundaries or load geographic features, find places and route along their paths.', Demo: MapArtifact },
  { id: 'agent-canvas-draw-artifact', title: 'Workshop whiteboard', description: 'Draw, undo, and export a PNG from an interactive canvas.', Demo: DrawingArtifact },
  { id: 'json-render-generate', title: 'Interactive React form', description: 'Render a form from a validated spec and export local responses.', Demo: () => <SchemaForm mode="react" /> },
  { id: 'json-render-pdf', title: 'PDF layout renderer', description: 'Validate a section-based JSON layout and export an actual PDF.', Demo: JsonPdf },
  { id: 'json-render-image', title: 'Image card renderer', description: 'Turn editable caption, title and color values into a downloadable PNG.', Demo: RasterArtifact },
  { id: 'json-render-remotion', title: 'Motion title renderer', description: 'Scrub a generated title animation and export a supported WebM recording.', Demo: () => <RasterArtifact motion /> },
  { id: 'jev-json-render', title: 'Workspace setup renderer', description: 'Use a schema-generated two-step setup form and export its local response.', Demo: () => <SchemaForm mode="wizard" /> },
  { id: 'spreadsheet-agent', title: 'Spreadsheet work session', description: 'Apply local sort, filter and sum commands to an editable work table.', Demo: SpreadsheetAgent },
]
