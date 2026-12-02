import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { useEffect, useId, useRef, useState } from 'react'
import { Download } from '../artifacts/ui'
import { normalizeHeader, operations, promptOperation, sampleSheet, transformCell } from './import-data'
import type { CellResult, Operation, Sheet } from './import-data'
import { SheetPreview } from './import-workflow'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { canRunModel, runModelCell } from './model-cell'
import './imports.css'

export interface ColumnDefinition {
  title: string
  source: string
  operation: Operation | 'model'
  instruction?: string
}

export interface CellTrace {
  result: CellResult
  input: string
  at?: string
}

interface GridRow {
  row: number
  input: string
  trace?: CellTrace
  history?: CellTrace[]
}

export function CellInspector({ row, source, input, operation, trace, history = [], onRegenerate, onEdit }: {
  row: number
  source: string
  input: string
  operation: Operation | 'model'
  history?: CellTrace[]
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
          <dt>Operation</dt><dd>{operation === 'model' ? 'Gateway model' : operations[operation].label}</dd>
          {trace && trace.input !== input ? <><dt>Previous input</dt><dd>{trace.input || 'Empty'}</dd></> : null}
        </dl>
      </details>
      {trace && trace.input !== input ? <p className="imp-error" role="status">Source changed. Re-run this cell to refresh its result.</p> : null}
      {history.length > 0 && <details className="imp-source-editor"><summary>Cell history · {history.length}</summary>
        <ol className="imp-history">{history.slice().reverse().map((item, index) => <li key={index}>
          <strong>{item.result.status}</strong> {item.result.value || item.result.evidence}<small>{item.input}{item.at ? ' · ' + new Date(item.at).toLocaleTimeString() : ''}</small>
        </li>)}</ol></details>}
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
    const trace = definition.operation !== 'model' && (initial === 'all' || (initial === 'first' && position === 0)) ? derive(input, definition.operation) : undefined
    return { row: item.row, input, trace }
  })
}

export function EnrichmentGrid({
  sheet, definition, initial = 'none', initialSelectedRow, allowExport = true, storageId,
}: {
  sheet: Sheet
  definition: ColumnDefinition
  initial?: 'all' | 'first' | 'none'
  initialSelectedRow?: number
  allowExport?: boolean
  storageId?: string
}) {
  const store = storageId ? 'fieldwork:enrichment:v1:' + storageId : undefined
  const [grid, setGrid] = useState<{ rows: GridRow[]; pending: number[] }>(() => {
    const rows = buildGridRows(sheet, definition, initial)
    if (store) try {
      const previous = JSON.parse(sessionStorage.getItem(store) ?? 'null')
      if (previous && previous.definition === JSON.stringify(definition) && Array.isArray(previous.rows) && previous.rows.length === rows.length &&
        previous.rows.every((row: GridRow, index: number) => row.row === rows[index].row && typeof row.input === 'string' &&
          (!row.trace || (typeof row.trace.input === 'string' && typeof row.trace.result?.value === 'string' && typeof row.trace.result.evidence === 'string')) &&
          (!row.history || Array.isArray(row.history) && row.history.every(trace => typeof trace.result?.value === 'string'))) &&
        Array.isArray(previous.pending) && previous.pending.every((id: number) => rows.some(row => row.row === id))) return previous
    } catch { /* A missing or obsolete checkpoint starts a fresh grid. */ }
    return { rows, pending: [] }
  })
  const { rows, pending } = grid
  const [selected, setSelected] = useState(initialSelectedRow)
  const [running, setRunning] = useState(false)
  const latest = useRef(grid)
  latest.current = grid
  const standaloneInspector = initialSelectedRow !== undefined && !allowExport
  const inspected = rows.find((item) => item.row === selected)
  const contextIndex = sheet.headers.findIndex(name => name !== definition.source)
  const completeCount = rows.filter((item) => item.trace).length
  function updateRow(row: number, update: (item: GridRow) => GridRow) {
    setGrid(previous => ({ ...previous, rows: previous.rows.map(item => item.row === row ? update(item) : item) }))
  }
  function withTrace(item: GridRow, next: CellTrace): GridRow {
    return { ...item, trace: { ...next, at: new Date().toISOString() }, history: item.trace ? [...(item.history ?? []), item.trace].slice(-10) : item.history }
  }
  useEffect(() => {
    if (store) try { sessionStorage.setItem(store, JSON.stringify({ ...grid, definition: JSON.stringify(definition) })) } catch { /* Storage is optional. */ }
  }, [store, grid, definition])
  const next = pending[0]
  useEffect(() => {
    if (!running || next === undefined) return
    const controller = new AbortController()
    async function process() {
      const row = latest.current.rows.find(item => item.row === next)
      if (!row) return
      const input = row.input
      let result: CellResult
      try {
        result = definition.operation === 'model' ? await runModelCell(definition.instruction ?? '', input, controller.signal) : transformCell(input, definition.operation)
      } catch (error) { result = { value: '', status: 'error', evidence: error instanceof Error ? error.message : 'Cell execution failed.' } }
      if (controller.signal.aborted) return
      setGrid(previous => previous.pending[0] !== next ? previous : { pending: previous.pending.slice(1),
        rows: previous.rows.map(item => item.row === next ? withTrace(item, { input, result }) : item) })
    }
    const timer = setTimeout(() => { void process() }, 90)
    return () => { clearTimeout(timer); controller.abort() }
  }, [running, next, definition.operation, definition.instruction])
  function enqueue(ids: number[], keepQueue = false) {
    setGrid(previous => ({ ...previous, pending: [...new Set(keepQueue ? [...previous.pending, ...ids] : ids)] }))
    setRunning(true)
  }
  const inspector = inspected ? <CellInspector
        key={inspected.row}
        row={inspected.row}
        source={definition.source}
        input={inspected.input}
        trace={inspected.trace}
        history={inspected.history}
        operation={definition.operation}
        onRegenerate={() => enqueue([inspected.row], true)}
        onEdit={(value) => { setRunning(false); updateRow(inspected.row, item => withTrace(item, { input: item.input, result: { value, evidence: 'Edited manually in this grid.', status: 'edited' } })); setGrid(previous => ({ ...previous, pending: previous.pending.filter(id => id !== inspected.row) })) }}
      /> : null

  return (
    <div className="imp-panel imp-stack">
      {standaloneInspector ? inspector : null}
      <div className="imp-row imp-between">
        <div><strong>{definition.title}</strong><p className="imp-muted">{definition.operation === 'model' ? definition.instruction : operations[definition.operation].label}</p></div>
        <div className="imp-row">
          <Button type="button" size="sm" disabled={running && pending.length > 0 || definition.operation === 'model' && !canRunModel()} onClick={() => enqueue(rows.filter(item => item.trace?.result.status !== 'edited').map(item => item.row))}>Run column</Button>
          {pending.length > 0 && <Button variant="outline" size="sm" onClick={() => setRunning(!running)}>{running ? 'Pause run' : 'Resume run'}</Button>}
          {rows.some(item => item.trace?.result.status === 'error') && <Button variant="outline" size="sm" disabled={running && pending.length > 0} onClick={() => enqueue(rows.filter(item => item.trace?.result.status === 'error').map(item => item.row))}>Retry failed cells</Button>}
        </div>
      </div>
      {pending.length > 0 && <output>{running ? 'Processing' : 'Paused'} · {pending.length} remaining</output>}
      <div className="imp-grid-progress">
        <progress aria-label="Column progress" value={completeCount} max={Math.max(1, rows.length)} />
        <small role="status">{completeCount} of {rows.length} cells processed · Manual edits are kept when running the column.</small>
      </div>
      <div className="imp-scroll" tabIndex={0} role="region" aria-label="Enrichment grid">
        <table className="imp-table imp-edit-table">
          <caption className="imp-visually-hidden">Editable source values and derived cells</caption>
          <thead><tr><th scope="col">Row</th>{contextIndex >= 0 && <th scope="col">{sheet.headers[contextIndex]}</th>}<th scope="col">{definition.source}</th><th scope="col">{definition.title}</th><th scope="col">Trace</th></tr></thead>
          <tbody>
            {rows.map((item, index) => (
              <tr key={item.row} data-selected={item.row === selected}>
                <th scope="row">{item.row}</th>
                {contextIndex >= 0 && <td>{sheet.rows[index]?.cells[contextIndex]}</td>}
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
  const [mode, setMode] = useState<'rule' | 'model'>('rule')
  const [title, setTitle] = useState('Request topic')
  const [source, setSource] = useState(sheet.headers.at(-1) ?? '')
  const [prompt, setPrompt] = useState<string>(operations.classify.sample)
  const [trial, setTrial] = useState<{ signature: string; values: string[]; running: boolean }>()
  const previewController = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => { previewController.current?.abort(); previewController.current = undefined }, [source, prompt, mode, sheet])
  let definition: ColumnDefinition | undefined
  let error = ''
  try {
    const normalized = normalizeHeader(title)
    if (!normalized) throw new Error('Name the new column.')
    if (sheet.headers.some((header) => normalizeHeader(header) === normalized)) throw new Error('Choose a name that does not already exist.')
    if (!sheet.headers.includes(source)) throw new Error('Choose a source column.')
    if (!prompt.trim()) throw new Error('Enter a column instruction.')
    definition = mode === 'model' ? { title: title.trim(), source, operation: 'model', instruction: prompt.trim() } : { title: title.trim(), source, operation: promptOperation(prompt) }
  } catch (exception) {
    error = exception instanceof Error ? exception.message : 'The column could not be prepared.'
  }

  const index = sheet.headers.indexOf(source)
  const signature = JSON.stringify([source, prompt, mode])
  const matchedTrial = trial?.signature === signature ? trial : undefined
  async function tryModel() {
    if (!definition || definition.operation !== 'model' || !canRunModel()) return
    previewController.current?.abort()
    const controller = new AbortController()
    previewController.current = controller
    const values: string[] = []
    setTrial({ signature, values: [], running: true })
    for (const row of sheet.rows.slice(0,3)) {
      try { values.push((await runModelCell(prompt, row.cells[index], controller.signal)).value) }
      catch (error) { if (!controller.signal.aborted) values.push(error instanceof Error ? error.message : 'Preview failed.') }
      if (controller.signal.aborted) return
      setTrial({ signature, values: [...values], running: values.length < Math.min(3, sheet.rows.length) })
    }
    if (previewController.current === controller) previewController.current = undefined
  }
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
          <NativeSelect size="sm" id={`${id}-source`} value={source} onChange={(event) => setSource(event.currentTarget.value)}>
            {sheet.headers.map((header) => <NativeSelectOption key={header}>{header}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      </div>
      <div className="imp-stack imp-section">
        <label htmlFor={`${id}-prompt`}>Column instruction</label>
        <Textarea id={`${id}-prompt`} rows={2} value={prompt} onChange={(event) => setPrompt(event.currentTarget.value)} />
        <label>Column engine <NativeSelect aria-label="Column engine" size="sm" value={mode} onChange={e => setMode(e.currentTarget.value as 'rule' | 'model')}>
          <NativeSelectOption value="rule">Local rule</NativeSelectOption><NativeSelectOption value="model">Gateway model</NativeSelectOption>
        </NativeSelect></label><small>{mode === 'model' ? 'The configured local Gateway receives the instruction and source value when a cell runs.' : 'This preview matches an instruction to one local rule.'}</small>
      </div>
      <details>
        <summary>Try a supported instruction</summary>
        <div className="imp-row imp-examples">
          {Object.values(operations).map((item) => <Button variant="outline" key={item.label} type="button" onClick={() => setPrompt(item.sample)}>{item.label}</Button>)}
        </div>
      </details>
      {error ? <p role="status" className="imp-error">{error}</p> : null}
      {definition?.operation === 'model' && <div className="imp-row">
        <Button size="sm" variant="outline" disabled={!canRunModel() || matchedTrial?.running} onClick={() => void tryModel()}>Try first three rows</Button>
        {matchedTrial?.running && <Button size="sm" variant="ghost" onClick={() => { previewController.current?.abort(); setTrial({ ...matchedTrial, running: false }) }}>Stop preview</Button>}
      </div>}
      {definition ? (
        <SheetPreview label="Generated preview" limit={3} sheet={{
          headers: [source, definition.title],
          rows: preview.map((item, rowIndex) => ({
            row: item.row,
            cells: [sheet.rows[rowIndex].cells[index], item.trace?.result.value || item.trace?.result.evidence || (mode === 'model' ? matchedTrial?.values[rowIndex] ?? 'Awaiting run' : '')],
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
        <NativeSelect size="sm" id={id} value={operation} onChange={(event) => setOperation(event.currentTarget.value as 'classify' | 'domain')}>
          <NativeSelectOption value="classify">Categorize request</NativeSelectOption><NativeSelectOption value="domain">Extract email domain</NativeSelectOption>
        </NativeSelect>
      </div>
      <EnrichmentGrid storageId={'grid-' + operation} key={operation} sheet={sampleSheet} definition={definition} initial="first" />
    </div>
  )
}

export function GeneratedColumnDemo() {
  const [selection, setSelection] = useState<{ definition: ColumnDefinition; revision: number } | undefined>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('fieldwork:generated-column:v1') ?? 'null')
      if (saved && typeof saved.definition?.title === 'string' && sampleSheet.headers.includes(saved.definition.source) &&
        (Object.hasOwn(operations, saved.definition.operation) || saved.definition.operation === 'model' && typeof saved.definition.instruction === 'string') && Number.isInteger(saved.revision)) return saved
    } catch { /* The builder works without storage. */ }
  })
  useEffect(() => { if (selection) try { sessionStorage.setItem('fieldwork:generated-column:v1', JSON.stringify(selection)) } catch { /* Optional checkpoint. */ } }, [selection])
  return (
    <div className="imp-stack">
      <GeneratedColumnBuilder sheet={sampleSheet} onCreate={(definition) => setSelection((previous) => ({
        definition, revision: (previous?.revision ?? 0) + 1,
      }))} />
      {selection ? <EnrichmentGrid storageId="generated-column" key={selection.revision} sheet={sampleSheet} definition={selection.definition} initial="all" /> : null}
    </div>
  )
}

const extendedNote: Sheet = { headers: ['Contact', 'Inspection note'], rows: [{ row: 1, cells: ['June Lin',
  'The night crew moved the tide gauge to the covered platform after the wind increased. Check the fastenings on the east side and photograph the new marker before handing the keys to the next team.'] }] }
const fullNoteColumn: ColumnDefinition = { title: 'Inspection summary', source: 'Inspection note', operation: 'clean' }

export function CellInspectorDemo() {
  const [example, setExample] = useState<'Answered' | 'Failed' | 'Long answer'>('Answered')
  const long = example === 'Long answer'
  return <div className="imp-stack"><div className="imp-sample-switch" role="group" aria-label="Cell examples">
    {(['Answered','Failed','Long answer'] as const).map(name => <Button key={name} size="sm" variant={name === example ? 'secondary' : 'ghost'}
      aria-pressed={name === example} onClick={() => setExample(name)}>{name}</Button>)}</div>
    <EnrichmentGrid key={example} storageId={'inspector-' + example} sheet={long ? extendedNote : sampleSheet} definition={long ? fullNoteColumn : exampleDomainColumn}
      initial="all" initialSelectedRow={example === 'Failed' ? 3 : 1} allowExport={false} />
  </div>
}
