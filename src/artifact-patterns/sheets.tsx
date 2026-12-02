import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { parseTable, serializeTable } from '../artifacts/data'
import type { Table } from '../artifacts/data'
import { saveFile, spreadsheet } from './files'
import { Artifact } from './surface'

const seed: Table = [['Material', 'Category', 'Quantity'], ['Seed labels', 'Stationery', '32'], ['Plant trays', 'Tools', '8'], ['Collection envelopes', 'Stationery', '16']]
const sample = serializeTable(seed, 'csv')
const presets = {
  'Workshop supplies': seed,
  'Volunteer rota': [['Name', 'Day', 'Hours'], ['Nora', 'Saturday', '3'], ['Ishan', 'Sunday', '4']],
  'Counted visits': [['Site', 'Period', 'Visits'], ['North gate', 'Morning', '21'], ['West hall', 'Afternoon', '14']],
}

function Grid({ rows, edit }: { rows: Table; edit?: (row: number, cell: number, next: string) => void }) {
  return <div className="fwt-grid-scroll" tabIndex={0} aria-label="Artifact table">
    <table className="fwt-grid"><thead><tr><th scope="col">Row</th>{rows[0].map((name, column) => <th scope="col" key={column}>{name}</th>)}</tr></thead>
      <tbody>{rows.slice(1).map((row, index) => <tr key={index}><th scope="row">{index + 1}</th>{row.map((cell, column) => <td key={column}>
        {edit ? <Input aria-label={`${rows[0][column]} row ${index + 1}`} value={cell} maxLength={100} onChange={event => edit(index + 1, column, event.target.value)} /> : cell}
      </td>)}</tr>)}</tbody></table>
  </div>
}

function replaceCell(rows: Table, row: number, col: number, value: string) {
  return rows.map((entry, index) => index === row ? entry.map((cell, position) => position === col ? value : cell) : entry)
}

export function CsvArtifact() {
  const [text, setText] = useState(sample)
  const [data, setData] = useState(seed)
  const [error, setError] = useState('')
  function parse(event: FormEvent) {
    event.preventDefault()
    try { setData(parseTable(text, 'csv')); setError('') }
    catch (error) { setError(error instanceof Error ? error.message : 'Check the CSV.') }
  }
  return <Artifact title="CSV editing desk">
    <div className="fwt-split"><form onSubmit={parse} className="fwt-form"><label>Source CSV<Textarea rows={6} value={text} onChange={event => setText(event.target.value)} /></label>
      {error ? <p role="alert">{error}</p> : null}<Button variant="outline" size="sm" className="fwt-primary" type="submit">Load CSV</Button>
    </form><Grid rows={data} edit={(row, col, value) => setData(current => replaceCell(current, row, col, value))} /></div>
    <Button variant="outline" size="sm" type="button" onClick={() => saveFile('table.csv', serializeTable(data, 'csv'), 'text/csv')}>Download edited CSV</Button>
  </Artifact>
}

export function SheetArtifact() {
  const [rows, setRows] = useState(seed)
  const quantity = rows.slice(1).reduce((total, row) => total + (Number(row[2]) || 0), 0)
  return <Artifact title="Supply workbook">
    <Grid rows={rows} edit={(row, col, value) => setRows(current => replaceCell(current, row, col, value))} />
    <p role="status">Total quantity · {quantity}</p>
    <div className="fwt-actions">
      <Button variant="outline" size="sm" type="button" onClick={() => setRows(items => [...items, ['', '', '0']])}>Add row</Button>
      <Button variant="outline" size="sm" type="button" onClick={() => saveFile('supply-workbook.xlsx', spreadsheet('Supplies', rows))}>Download XLSX</Button>
    </div>
  </Artifact>
}

export function ExcelArtifact() {
  const [title, setTitle] = useState('Workshop supplies')
  const [text, setText] = useState(sample)
  const [workbook, setWorkbook] = useState<{ title: string; rows: Table }>()
  const [error, setError] = useState('')
  function generate(event: FormEvent) {
    event.preventDefault()
    try { setWorkbook({ title: title.trim(), rows: parseTable(text, 'csv') }); setError('') }
    catch (error) { setError(error instanceof Error ? error.message : 'Check the workbook input.') }
  }
  return <Artifact title="Excel builder"><div className="fwt-split">
    <form className="fwt-form" onSubmit={generate}>
      <label>Workbook name<Input value={title} maxLength={60} onChange={event => setTitle(event.target.value)} /></label>
      <label>Rows as CSV<Textarea rows={5} value={text} onChange={event => setText(event.target.value)} /></label>
      {error ? <p role="alert">{error}</p> : null}<Button variant="outline" size="sm" className="fwt-primary" disabled={!title.trim()} type="submit">Build workbook</Button>
    </form>
    <section className="fwt-box" aria-label="Excel preview">{workbook ? <>
      <h4>{workbook.title}</h4><Grid rows={workbook.rows} />
      <Button variant="outline" size="sm" type="button" onClick={() => saveFile('workbook.xlsx', spreadsheet(workbook.title, workbook.rows))}>Download workbook</Button>
    </> : <p>Build a workbook to see its cells here.</p>}</section>
  </div></Artifact>
}

export function SpreadsheetAgent() {
  const [rows, setRows] = useState(seed)
  const [query, setQuery] = useState('sum quantity')
  const [result, setResult] = useState('')
  const [filtered, setFiltered] = useState('')
  const indices = rows.map((_, index) => index).filter(index => index === 0 || !filtered || rows[index][1].toLowerCase().includes(filtered))
  const visible = indices.map(index => rows[index])
  function run(event: FormEvent) {
    event.preventDefault()
    const command = query.trim().toLowerCase()
    if (command === 'sum quantity') {
      const total = visible.slice(1).reduce((sum, row) => sum + (Number(row[2]) || 0), 0)
      setResult(`Visible quantity total: ${total}.`)
    } else if (command === 'sort quantity') {
      setRows(items => [items[0], ...items.slice(1).sort((a, b) => Number(b[2]) - Number(a[2]))])
      setResult('Sorted by descending quantity.')
    } else if (command.startsWith('filter ') && command.length > 7) {
      const group = command.slice(7).trim()
      setFiltered(group)
      setResult(`Filtered by category containing “${group}”.`)
    } else if (command === 'clear filter') {
      setFiltered('')
      setResult('Showing every category.')
    } else {
      setResult('Try “sum quantity”, “sort quantity” or “filter Stationery”.')
    }
  }
  return <Artifact title="Spreadsheet work session">
    <Grid rows={visible} edit={(row, col, value) => setRows(current => replaceCell(current, indices[row], col, value))} />
    <form className="fwt-form" onSubmit={run}><label>Spreadsheet command<Input value={query} onChange={event => setQuery(event.target.value)} /></label>
      <div className="fwt-actions"><Button size="sm" type="submit" className="fwt-primary">Apply command</Button><Button variant="outline" size="sm" type="button" onClick={() => saveFile('visible-rows.csv', serializeTable(visible, 'csv'), 'text/csv')}>Export visible rows</Button></div>
    </form><p role="status">{result}</p>
  </Artifact>
}

export function JsonTable() {
  const [text, setText] = useState(serializeTable(seed, 'json'))
  const [data, setData] = useState(seed)
  const [error, setError] = useState('')
  function build(event: FormEvent) {
    event.preventDefault()
    try { setData(parseTable(text, 'json')); setError('') }
    catch { setError('Enter a JSON array of equal-width rows of text values.') }
  }
  return <Artifact title="JSON table renderer">
    <div className="fwt-actions" aria-label="Table presets">{Object.entries(presets).map(([label, rows]) =>
      <Button variant="outline" size="sm" type="button" key={label} onClick={() => { setText(serializeTable(rows, 'json')); setData(rows); setError('') }}>{label}</Button>)}</div>
    <form className="fwt-split" onSubmit={build}>
      <label className="fwt-form">Table JSON<Textarea rows={6} value={text} onChange={event => setText(event.target.value)} /></label>
      <Grid rows={data} />
      {error ? <p role="alert">{error}</p> : null}
      <div className="fwt-actions"><Button size="sm" type="submit" className="fwt-primary">Render table</Button><Button variant="outline" size="sm" type="button" onClick={() => saveFile('rendered-table.json', serializeTable(data, 'json'), 'application/json')}>Export JSON</Button></div>
    </form>
  </Artifact>
}
