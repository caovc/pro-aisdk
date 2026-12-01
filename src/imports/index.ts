import type { DemoEntry } from '../catalog-types'
import { CellInspectorDemo, EnrichmentGridDemo, GeneratedColumnDemo } from './enrichment'
import { ColumnMapperDemo, FileImportDemo, ImportReviewDemo } from './import-workflow'

export const importEntries: DemoEntry[] = [
  {
    id: 'file-import', title: 'Table file import',
    description: 'Load a file or paste table text, inspect columns and rows, and prepare contacts for import.',
    Demo: FileImportDemo, usage: '<FileImport initialFormat="csv" onImport={setSourceSheet} />',
  },
  {
    id: 'column-mapper', title: 'Column mapping',
    description: 'Suggest field mappings from source names, resolve conflicts, and inspect mapped contacts.',
    Demo: ColumnMapperDemo, usage: '<ColumnMapper sheet={sheet} onMap={setMappedContacts} />',
  },
  {
    id: 'import-review', title: 'Import review',
    description: 'Correct contact details, resolve duplicate rows, and export accepted contacts as JSON.',
    Demo: ImportReviewDemo, usage: '<ImportReview initialRows={contacts} onAccept={saveContacts} />',
  },
  {
    id: 'enrichment-grid', title: 'Enrichment grid',
    description: 'Run a derived column, edit the source and outputs, and download values and their evidence.',
    Demo: EnrichmentGridDemo, usage: '<EnrichmentGrid sheet={sheet} definition={column} />',
  },
  {
    id: 'ai-column-create', title: 'Generate a column',
    description: 'Turn an instruction into a local transformation, preview it on sample rows, and create a column.',
    Demo: GeneratedColumnDemo, usage: '<GeneratedColumnBuilder sheet={sheet} onCreate={setColumn} />',
  },
  {
    id: 'cell-inspector', title: 'Cell inspector',
    description: 'Inspect a derived value’s input, operation, outcome, and evidence. Re-run or edit an individual cell.',
    Demo: CellInspectorDemo,
    usage: '<CellInspector row={row} source={columnName} input={sourceValue} operation={operation} trace={trace} onRegenerate={runCell} onEdit={editCell} />',
  },
]

export { ColumnMapper, FileImport, ImportReview, SheetPreview } from './import-workflow'
export { CellInspector, EnrichmentGrid, GeneratedColumnBuilder } from './enrichment'
export type { CellTrace, ColumnDefinition } from './enrichment'
export type { ContactRow, Mapping, Operation, Sheet } from './import-data'
