import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { useId, useState } from 'react'
import { Download } from '../artifacts/ui'
import { normalizeHeader, operations, promptOperation, sampleSheet, transformCell } from './import-data'
import type { CellResult, Operation, Sheet } from './import-data'
import { SheetPreview } from './import-workflow'
import './imports.css'

export interface ColumnDefinition {
  title: string
  source: string
  operation: Operation
}

export interface CellTrace {
  result: CellResult
  input: string
}

interface GridRow {
  row: number
  input: string
  trace?: CellTrace
}

export function CellInspector({ row, source, input, operation, trace, onRegenerate, onEdit }: {
  row: number
  source: string
  input: string
  operation: Operation
  trace?: CellTrace
  onRegenerate: () => void
  onEdit: (value: string) => void
}) {
  const id = useId()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')

  return (
    <section className="imp-panel imp-stack imp-result" aria-label="Cell inspector">
      <div className="imp-row imp-between">
        <strong>Row {row} · Generated cell</strong>
        <span className="imp-status" data-state={trace?.result.status ?? 'pending'}>{trace?.result.status ?? 'Pending'}</span>
      </div>
      <div className="imp-cell-value"><small>Output</small><strong>{trace?.result.value || 'Empty'}</strong></div>
      <p>{trace?.result.evidence ?? 'Run this cell to inspect its result.'}</p>
      <details className="imp-source-editor">
        <summary>Source and operation</summary>
        <dl className="imp-meta">
          <dt>Source column</dt><dd>{source}</dd>
          <dt>Source value</dt><dd>{input || 'Empty'}</dd>
          <dt>Operation</dt><dd>{operations[operation].label}</dd>
          {trace && trace.input !== input ? <><dt>Previous input</dt><dd>{trace.input || 'Empty'}</dd></> : null}
        </dl>
      </details>
      {trace && trace.input !== input ? <p className="imp-error" role="status">Source changed. Re-run this cell to refresh its result.</p> : null}
      {editing ? (
        <form className="imp-stack" onSubmit={(event) => {
          event.preventDefault()
          onEdit(value)
          setEditing(false)
        }}>
          <label htmlFor={id}>Edit cell value</label>
          <Input id={id} type="text" value={value} onChange={(event) => setValue(event.currentTarget.value)} />
          <div className="imp-row">
            <Button type="submit" className="imp-primary">Save cell edit</Button>
            <Button variant="outline" type="button" onClick={() => setEditing(false)}>Cancel edit</Button>
          </div>
        </form>
      ) : (
        <div className="imp-row">
          <Button variant="outline" type="button" onClick={onRegenerate}>{trace ? 'Re-run cell' : 'Run cell'}</Button>
          <Button variant="outline" type="button" onClick={() => {
            setValue(trace?.result.value ?? '')
            setEditing(true)
          }}>Edit output</Button>
        </div>
      )}
    </section>
  )
}

function derive(input: string, operation: Operation): CellTrace {
  return { input, result: transformCell(input, operation) }
}

function buildGridRows(sheet: Sheet, definition: ColumnDefinition, initial: 'all' | 'first' | 'none'): GridRow[] {
  const index = sheet.headers.indexOf(definition.source)
  return sheet.rows.map((item, position) => {
    const input = item.cells[index] ?? ''
    const trace = initial === 'all' || (initial === 'first' && position === 0) ? derive(input, definition.operation) : undefined
    return { row: item.row, input, trace }
  })
}

export function EnrichmentGrid({
  sheet, definition, initial = 'none', initialSelectedRow, allowExport = true,
}: {
  sheet: Sheet
  definition: ColumnDefinition
  initial?: 'all' | 'first' | 'none'
  initialSelectedRow?: number
  allowExport?: boolean
}) {
  const [rows, setRows] = useState(() => buildGridRows(sheet, definition, initial))
  const [selected, setSelected] = useState(initialSelectedRow)
  const standaloneInspector = initialSelectedRow !== undefined && !allowExport
  const inspected = rows.find((item) => item.row === selected)
  const completeCount = rows.filter((item) => item.trace).length

  function updateRow(row: number, update: (item: GridRow) => GridRow) {
    setRows((previous) => previous.map((item) => item.row === row ? update(item) : item))
  }

  const inspector = inspected ? <CellInspector
        key={inspected.row}
        row={inspected.row}
        source={definition.source}
        input={inspected.input}
        trace={inspected.trace}
        operation={definition.operation}
        onRegenerate={() => updateRow(inspected.row, (item) => ({ ...item, trace: derive(item.input, definition.operation) }))}
        onEdit={(value) => updateRow(inspected.row, (item) => ({
          ...item,
          trace: { input: item.input, result: { value, evidence: 'Edited manually in this grid.', status: 'edited' } },
        }))}
      /> : null

  return (
    <div className="imp-panel imp-stack">
      {standaloneInspector ? inspector : null}
      <div className="imp-row imp-between">
        <div><strong>{definition.title}</strong><p className="imp-muted">{operations[definition.operation].label}</p></div>
        <Button variant="outline" type="button" className="imp-primary" onClick={() => setRows((previous) => previous.map((item) => (
          item.trace?.result.status === 'edited' ? item : { ...item, trace: derive(item.input, definition.operation) }
        )))}>Run column</Button>
      </div>
      <div className="imp-grid-progress">
        <progress aria-label="Column progress" value={completeCount} max={Math.max(1, rows.length)} />
        <small role="status">{completeCount} of {rows.length} cells processed · Manual edits are kept when running the column.</small>
      </div>
      <div className="imp-scroll" tabIndex={0} role="region" aria-label="Enrichment grid">
        <table className="imp-table imp-edit-table">
          <caption className="imp-visually-hidden">Editable source values and derived cells</caption>
          <thead><tr><th scope="col">Row</th><th scope="col">{definition.source}</th><th scope="col">{definition.title}</th><th scope="col">Trace</th></tr></thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.row} data-selected={item.row === selected}>
                <th scope="row">{item.row}</th>
                <td><Input value={item.input} aria-label={`Source for row ${item.row}`} onChange={(event) => {
                  const input = event.currentTarget.value
                  updateRow(item.row, (previous) => ({ ...previous, input }))
                }} /></td>
                <td>
                  {item.trace?.result.value || <span className="imp-muted">{item.trace?.result.status === 'error' ? 'Failed' : item.trace ? 'Empty' : 'Pending'}</span>}
                  {item.trace && item.trace.input !== item.input ? <small className="imp-error">Source changed</small> : null}
                </td>
                <td><Button variant="ghost" type="button" aria-pressed={item.row === selected} onClick={() => setSelected(item.row)}>
                  Inspect row {item.row}
                </Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {standaloneInspector ? null : inspector}
      {allowExport ? <Download
        label="Download results JSON"
        name="enrichment.json"
        mime="application/json"
        text={completeCount ? JSON.stringify({
          definition,
          rows: rows.map((item) => ({
            row: item.row,
            source: item.input,
            value: item.trace?.result.value ?? null,
            status: item.trace?.result.status ?? 'pending',
            stale: item.trace ? item.trace.input !== item.input : false,
            evidence: item.trace?.result.evidence ?? null,
          })),
        }, null, 2) : ''}
      /> : null}
    </div>
  )
}

export function GeneratedColumnBuilder({ sheet, onCreate }: {
  sheet: Sheet
  onCreate: (definition: ColumnDefinition) => void
}) {
  const id = useId()
  const [title, setTitle] = useState('Request topic')
  const [source, setSource] = useState(sheet.headers.at(-1) ?? '')
  const [prompt, setPrompt] = useState<string>(operations.classify.sample)
  let definition: ColumnDefinition | undefined
  let error = ''
  try {
    const normalized = normalizeHeader(title)
    if (!normalized) throw new Error('Name the new column.')
    if (sheet.headers.some((header) => normalizeHeader(header) === normalized)) throw new Error('Choose a name that does not already exist.')
    if (!sheet.headers.includes(source)) throw new Error('Choose a source column.')
    definition = { title: title.trim(), source, operation: promptOperation(prompt) }
  } catch (exception) {
    error = exception instanceof Error ? exception.message : 'The column could not be prepared.'
  }

  const index = sheet.headers.indexOf(source)
  const preview = definition ? buildGridRows({ ...sheet, rows: sheet.rows.slice(0, 3) }, definition, 'all') : []

  return (
    <form className="imp-panel imp-stack" aria-label="Build a generated column" onSubmit={(event) => {
      event.preventDefault()
      if (definition) onCreate(definition)
    }}>
      <div className="imp-columns">
        <div className="imp-field">
          <label htmlFor={`${id}-title`}>New column name</label>
          <Input type="text" id={`${id}-title`} value={title} onChange={(event) => setTitle(event.currentTarget.value)} />
        </div>
        <div className="imp-field">
          <label htmlFor={`${id}-source`}>Source column</label>
          <select id={`${id}-source`} value={source} onChange={(event) => setSource(event.currentTarget.value)}>
            {sheet.headers.map((header) => <option key={header}>{header}</option>)}
          </select>
        </div>
      </div>
      <div className="imp-stack imp-section">
        <label htmlFor={`${id}-prompt`}>Column instruction</label>
        <Textarea id={`${id}-prompt`} rows={2} value={prompt} onChange={(event) => setPrompt(event.currentTarget.value)} />
        <small>This preview matches an instruction to one local rule.</small>
      </div>
      <details>
        <summary>Try a supported instruction</summary>
        <div className="imp-row imp-examples">
          {Object.values(operations).map((item) => <Button variant="outline" key={item.label} type="button" onClick={() => setPrompt(item.sample)}>{item.label}</Button>)}
        </div>
      </details>
      {error ? <p role="status" className="imp-error">{error}</p> : null}
      {definition ? (
        <SheetPreview label="Generated preview" limit={3} sheet={{
          headers: [source, definition.title],
          rows: preview.map((item, rowIndex) => ({
            row: item.row,
            cells: [sheet.rows[rowIndex].cells[index], item.trace?.result.value || item.trace?.result.evidence || ''],
          })),
        }} />
      ) : null}
      <Button type="submit" className="imp-primary" disabled={!definition}>Create column</Button>
    </form>
  )
}

const exampleTopicColumn: ColumnDefinition = { title: 'Request topic', source: 'Description', operation: 'classify' }
const exampleDomainColumn: ColumnDefinition = { title: 'Email domain', source: 'Work Email', operation: 'domain' }

export function EnrichmentGridDemo() {
  const id = useId()
  const [operation, setOperation] = useState<'classify' | 'domain'>('classify')
  const definition = operation === 'classify' ? exampleTopicColumn : exampleDomainColumn
  return (
    <div className="imp-stack">
      <div className="imp-control imp-field">
        <label htmlFor={id}>Column operation</label>
        <select id={id} value={operation} onChange={(event) => setOperation(event.currentTarget.value as 'classify' | 'domain')}>
          <option value="classify">Categorize request</option><option value="domain">Extract email domain</option>
        </select>
      </div>
      <EnrichmentGrid key={operation} sheet={sampleSheet} definition={definition} initial="first" />
    </div>
  )
}

export function GeneratedColumnDemo() {
  const [selection, setSelection] = useState<{ definition: ColumnDefinition; revision: number }>()
  return (
    <div className="imp-stack">
      <GeneratedColumnBuilder sheet={sampleSheet} onCreate={(definition) => setSelection((previous) => ({
        definition, revision: (previous?.revision ?? 0) + 1,
      }))} />
      {selection ? <EnrichmentGrid key={selection.revision} sheet={sampleSheet} definition={selection.definition} initial="all" /> : null}
    </div>
  )
}

export function CellInspectorDemo() {
  return <EnrichmentGrid sheet={sampleSheet} definition={exampleDomainColumn} initial="all" initialSelectedRow={3} allowExport={false} />
}
