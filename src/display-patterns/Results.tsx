import { Card } from '../ui/card'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useEffect, useId, useRef, useState } from 'react'
import { Choice, Controls, Display, Download, Status, copyText } from './common'

type Item = { id: number; title: string; quantity: number; cents: number }
const initialItems: Item[] = [
  { id: 1, title: 'Waterproof folio', quantity: 1, cents: 2400 },
  { id: 2, title: 'Trail notebooks', quantity: 2, cents: 875 },
  { id: 3, title: 'Crew delivery', quantity: 1, cents: 650 },
]
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const money = (cents: number) => currency.format(cents / 100)

export function LineItems() {
  const [items, setItems] = useState(initialItems)
  const [notice, setNotice] = useState('')
  const [tax, setTax] = useState(8)
  const next = useRef(4)
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.cents, 0)
  const salesTax = Math.round(subtotal * tax / 100)
  const total = subtotal + salesTax
  function edit(id: number, patch: Partial<Item>) { setItems(current => current.map(item => item.id === id ? { ...item, ...patch } : item)); setNotice('') }
  return <Display title="Review equipment quote" className="fwd-results">
    <div className="fwd-table-wrap"><table><thead><tr>{['Item', 'Quantity', 'Unit price', 'Amount', ''].map((head, index) => <th scope="col" key={index}>{head || 'Actions'}</th>)}</tr></thead>
      <tbody>{items.map((item, index) => <tr key={item.id}>
        <td><Input aria-label={`Item ${index + 1} name`} value={item.title} onChange={event => edit(item.id, { title: event.currentTarget.value })} /></td>
        <td><Input aria-label={`Item ${index + 1} quantity`} type="number" min="0" max="99" value={item.quantity} onChange={event => edit(item.id, { quantity: Math.max(0, Math.min(99, Math.floor(Number(event.currentTarget.value)))) })} /></td>
        <td><Input aria-label={`Item ${index + 1} price`} type="number" min="0" max="9999" step=".01" value={item.cents / 100}
          onChange={event => edit(item.id, { cents: Math.max(0, Math.min(999900, Math.round(Number(event.currentTarget.value) * 100))) })} /></td>
        <td>{money(item.quantity * item.cents)}</td><td><Button variant="outline" size="sm" type="button" aria-label={`Remove item ${index + 1}`} onClick={() => { setItems(items.filter(value => value.id !== item.id)); setNotice('') }}>Remove</Button></td>
      </tr>)}</tbody></table></div>
    <Controls label="Quote adjustments"><Button variant="outline" size="sm" type="button" onClick={() => { const id = next.current++; setItems(current => [...current, { id, title: '', quantity: 1, cents: 0 }]); setNotice('') }}>Add item</Button>
      <label className="fwd-field">Sales tax %<Input type="number" min="0" max="25" value={tax} onChange={event => { setTax(Math.min(25, Math.max(0, Number(event.currentTarget.value)))); setNotice('') }} /></label></Controls>
    <dl className="fwd-totals"><div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div><div><dt>Sales tax</dt><dd>{money(salesTax)}</dd></div><div><dt>Total</dt><dd>{money(total)}</dd></div></dl>
    <Controls label="Quote actions"><Button variant="outline" size="sm" type="button" onClick={() => { setItems(initialItems); setTax(8); setNotice('Quote restored.') }}>Discard changes</Button>
      <Button variant="default" size="sm" type="button" className="fwi-primary" disabled={total <= 0 || items.some(item => !item.title.trim())} onClick={() => setNotice(`Approved ${money(total)} locally.`)}>Approve quote</Button></Controls>
    <Status>{notice}</Status>
  </Display>
}

const artifactKinds = ['Document', 'Code', 'Chart'] as const
const versions = [
  { label: 'First draft', document: 'Crew arrival moved to the north gate. Place a radio on the check-in table.', script: 'const briefing = { gate: "north", checkIn: true }', values: [8, 6, 4] },
  { label: 'Revised draft', document: 'Crew arrival moved to the north gate at 08:30. Place two radios on the check-in table and review the safety sheet.', script: 'const briefing = { gate: "north", start: "08:30", radios: 2 }', values: [10, 7, 6] },
]

export function ArtifactPanel() {
  const [kind, setKind] = useState<string>('Document')
  const [version, setVersion] = useState(1)
  const [source, setSource] = useState(false)
  const [notice, setNotice] = useState('')
  const current = versions[version]
  const text = kind === 'Document' ? '# Morning handoff\n\n' + current.document : kind === 'Code' ? current.script : 'Station,Count\nNorth,' + current.values[0] + '\nEast,' + current.values[1] + '\nSouth,' + current.values[2]
  return <Display title="Inspect an artifact" className="fwd-artifact">
    <Controls label="Artifact type">{artifactKinds.map(item => <Button variant="outline" size="sm" type="button" key={item} aria-pressed={kind === item} onClick={() => { setKind(item); setNotice('') }}>{item}</Button>)}</Controls>
    <Card size="sm" className="fwd-card">
      <div className="fwi-controls fwi-spread"><strong>Morning handoff · {current.label}</strong><Controls label="Artifact actions">
        <Button variant="outline" size="sm" type="button" aria-pressed={source} onClick={() => setSource(!source)}>{source ? 'Show preview' : 'Show source'}</Button>
        <Button variant="outline" size="sm" type="button" onClick={async () => setNotice(await copyText(text))}>Copy artifact</Button>
        <Download file={kind === 'Document' ? 'handoff.md' : kind === 'Code' ? 'handoff.ts' : 'handoff.csv'} content={text} label="Download artifact" /></Controls></div>
      {source || kind === 'Code' ? <pre className="fwd-code">{text}</pre> : kind === 'Chart' ?
        <div className="fwd-artifact-bars" aria-label="Crew counts">{current.values.map((value, index) => <div key={index}><span>{['North', 'East', 'South'][index]} · {value}</span><meter min="0" max="10" value={value} /></div>)}</div> :
        <article><h4>Morning handoff</h4><p>{current.document}</p></article>}
    </Card>
    <Controls label="Artifact versions"><Button variant="outline" size="sm" type="button" disabled={version === 0} onClick={() => setVersion(0)}>Previous revision</Button>
      <span className="fwd-small">{version + 1} of {versions.length}</span><Button variant="outline" size="sm" type="button" disabled={version === 1} onClick={() => setVersion(1)}>Next revision</Button></Controls>
    <Status>{notice}</Status>
  </Display>
}

const previewDocument = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>body{font:15px/1.5 system-ui;margin:14px;color:#2b3144;background:#f8f9fd}section{padding:15px;border:1px solid #d6daeb;background:white;border-radius:9px}h2{font-size:19px;margin:0}button{border:1px solid #b8bed5;padding:6px 11px;border-radius:6px;background:#ecedf8;color:#222c46}p{margin:7px 0}</style><section><h2>Equipment approval</h2><p>Review the radio battery shipment for the north trail team.</p><button type="button" id="approve">Approve</button> <button type="button" id="decline">Decline</button><p id="outcome" role="status">Decision pending</p></section><script>document.addEventListener("click",function(event){if(event.target.id==="approve"||event.target.id==="decline"){document.getElementById("outcome").textContent=event.target.id==="approve"?"Approved inside the preview":"Declined inside the preview"}})</script></html>'

export function LivePreview() {
  const [state, setState] = useState('First build')
  const [mobile, setMobile] = useState(false)
  const [reload, setReload] = useState(0)
  const broken = state === 'Build error'
  return <Display title="Local preview runner" className="fwd-live">
    <Controls label="Preview states">{['First build', 'Build error', 'After fix'].map(item => <Button variant="outline" size="sm" type="button" key={item}
      aria-pressed={state === item} onClick={() => setState(item)}>{item}</Button>)}</Controls>
    <Card size="sm" className="fwd-card"><div className="fwi-controls fwi-spread"><strong>Equipment card</strong><Controls label="Preview actions">
      <Button variant="outline" size="sm" type="button" aria-pressed={mobile} onClick={() => setMobile(!mobile)}>{mobile ? 'Wide preview' : 'Narrow preview'}</Button>
      <Button variant="outline" size="sm" type="button" onClick={() => setReload(value => value + 1)} disabled={broken}>Reload preview</Button></Controls></div>
      {broken ? <div role="alert" className="fwd-code"><strong>Build failed</strong><p>Missing the equipment-review component export.</p></div> :
        <iframe key={state + reload} className="fwd-iframe" data-narrow={mobile} title="Equipment approval preview" sandbox="allow-scripts" srcDoc={previewDocument} />}
      {broken && <Button variant="default" size="sm" className="fwi-primary" type="button" onClick={() => setState('After fix')}>Apply fixture fix</Button>}
    </Card>
    <p className="fwd-small">The preview runs the included local fixture inside an isolated frame.</p>
  </Display>
}

const routes = [
  { place: 'North gate', checkins: 74, complete: 65 }, { place: 'South crossing', checkins: 38, complete: 29 },
  { place: 'Equipment desk', checkins: 46, complete: 43 }, { place: 'Boathouse', checkins: 24, complete: 21 },
  { place: 'Visitor shelter', checkins: 20, complete: 18 }, { place: 'Ridge entrance', checkins: 14, complete: 8 },
  { place: 'Orchard loop', checkins: 12, complete: 10 },
]
const csvFormat = (rows: typeof routes) => 'Location,Check-ins,Completed,Rate\n' + rows.map(row => `${row.place},${row.checkins},${row.complete},${(row.complete / row.checkins * 100).toFixed(1)}%`).join('\n')

export function DataTableResult() {
  const [state, setState] = useState('Result')
  const [sort, setSort] = useState<keyof typeof routes[number]>('checkins')
  const [descending, setDescending] = useState(true)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(4)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (state !== 'Running') return
    const timer = setTimeout(() => setState('Result'), 1100)
    return () => clearTimeout(timer)
  }, [state])
  const rows = routes.filter(row => row.place.toLowerCase().includes(query.toLowerCase().trim())).sort((a, b) => {
    const comparison = sort === 'place' ? a.place.localeCompare(b.place) : a[sort] - b[sort]
    return descending ? -comparison : comparison
  })
  return <Display title="Dispatch query results" className="fwd-data-result">
    <Controls label="Query states">{['Result', 'Running', 'No rows', 'Error'].map(item => <Button variant="outline" size="sm" key={item} type="button" aria-pressed={item === state} onClick={() => setState(item)}>{item}</Button>)}</Controls>
    <details><summary>View sample query</summary><pre className="fwd-code">SELECT location, checkins, complete FROM dispatch_summary;</pre></details>
    {state === 'Running' ? <p role="status">Reading local dispatch records…</p> : state === 'Error' ? <Card size="sm" role="alert" className="fwd-card"><p>Sample connection timed out.</p><Button variant="outline" size="sm" type="button" onClick={() => setState('Running')}>Retry query</Button></Card> : state === 'No rows' ? <p role="status">The query returned no rows.</p> : <>
      <label className="fwd-field">Filter locations<Input type="search" value={query} onChange={event => setQuery(event.currentTarget.value)} /></label>
      <div className="fwd-table-wrap"><table><thead><tr>{([['place', 'Location'], ['checkins', 'Check-ins'], ['complete', 'Completed']] as const).map(([key, label]) => <th scope="col" key={key} aria-sort={sort === key ? descending ? 'descending' : 'ascending' : undefined}>
        <Button variant="outline" size="sm" type="button" onClick={() => { setSort(key); setDescending(sort === key ? !descending : false) }}>{label}</Button></th>)}<th scope="col">Rate</th></tr></thead><tbody>
        {rows.slice(0, limit).map(row => <tr key={row.place}><td>{row.place}</td><td>{row.checkins}</td><td>{row.complete}</td><td>{(row.complete / row.checkins * 100).toFixed(1)}%</td></tr>)}</tbody></table></div>
      <Controls label="Result actions"><span className="fwd-small">{Math.min(rows.length, limit)} of {rows.length} rows</span>
        {limit < rows.length && <Button variant="outline" size="sm" type="button" onClick={() => setLimit(rows.length)}>Show more rows</Button>}
        <Button variant="outline" size="sm" type="button" onClick={async () => setNotice(await copyText(csvFormat(rows)))}>Copy CSV</Button>
        <Download file="dispatch.csv" content={csvFormat(rows)} label="Download CSV" mime="text/csv" /></Controls>
    </>}
    <Status>{notice}</Status>
  </Display>
}

const series = [13, 14, 12, 15, 11, 9, 10, 8, 9, 8, 10, 8, 9, 8]
const charts = ['Line', 'Compare', 'Area', 'Columns', 'Bars', 'Pie'] as const
type Chart = (typeof charts)[number]

function drawChart(canvas: HTMLCanvasElement, kind: Chart) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width, h = canvas.height
  ctx.clearRect(0, 0, w, h)
  ctx.font = '13px system-ui'; ctx.lineWidth = 2
  const colors = ['#286f74', '#b18044', '#536caa', '#845a8c']
  const points = series.map((value, index) => ({ x: 35 + index * (w - 55) / (series.length - 1), y: h - 29 - value * (h - 55) / 18 }))
  if (kind === 'Pie') {
    const sums = [series.slice(0, 5), series.slice(5, 10), series.slice(10)].map(group => group.reduce((sum, count) => sum + count, 0))
    const total = sums.reduce((sum, value) => sum + value, 0)
    let angle = -Math.PI / 2
    sums.forEach((value, index) => {
      const end = angle + Math.PI * 2 * value / total
      ctx.fillStyle = colors[index]; ctx.beginPath(); ctx.moveTo(w / 2 - 90, h / 2); ctx.arc(w / 2 - 90, h / 2, h * .39, angle, end); ctx.closePath(); ctx.fill()
      ctx.fillText(`Period ${index + 1}: ${value} minutes`, w / 2 + 35, h / 2 - 22 + 26 * index)
      angle = end
    })
    return
  }
  if (kind === 'Bars') {
    series.forEach((value, index) => { ctx.fillStyle = colors[index % 2]; ctx.fillRect(34, 10 + index * (h - 18) / series.length, value * (w - 60) / 16, 8) })
    return
  }
  for (const tick of [0, 6, 12, 18]) {
    const y = h - 29 - tick * (h - 55) / 18
    ctx.strokeStyle = '#d9dce7'; ctx.beginPath(); ctx.moveTo(31, y); ctx.lineTo(w - 12, y); ctx.stroke()
    ctx.fillStyle = '#525b76'; ctx.fillText(String(tick), 7, y + 4)
  }
  const trail = (offset = 0) => { points.forEach((point, index) => { if (index === 0) ctx.moveTo(point.x, point.y + offset); else ctx.lineTo(point.x, point.y + offset) }) }
  ctx.strokeStyle = colors[0]; ctx.fillStyle = colors[0]
  if (kind === 'Columns') points.forEach(point => ctx.fillRect(point.x - 7, point.y, 14, h - 29 - point.y))
  else {
    ctx.beginPath(); trail(); ctx.stroke()
    if (kind === 'Area') { ctx.lineTo(points.at(-1)!.x, h - 29); ctx.lineTo(points[0].x, h - 29); ctx.closePath(); ctx.fillStyle = '#327f7836'; ctx.fill() }
    if (kind === 'Compare') { ctx.strokeStyle = colors[1]; ctx.beginPath(); trail(-20); ctx.stroke() }
  }
  ctx.fillStyle = '#525b76'; ctx.fillText('Day 1', 34, h - 9); ctx.fillText('Day 14', w - 54, h - 9)
}

export function ChartResult() {
  const [kind, setKind] = useState<Chart>('Line')
  const [table, setTable] = useState(false)
  const [notice, setNotice] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (canvas.current) drawChart(canvas.current, kind) }, [kind, table])
  const csv = 'Day,Wait minutes\n' + series.map((value, index) => `${index + 1},${value}`).join('\n')
  return <Display title="Dispatch wait times" className="fwd-chart">
    <Controls label="Chart types">{charts.map(item => <Button variant="outline" size="sm" type="button" key={item} aria-pressed={kind === item} onClick={() => { setKind(item); setTable(false) }}>{item}</Button>)}</Controls>
    <div className="fwi-controls fwi-spread"><p className="fwd-small">Fourteen days · daily wait in minutes</p>
      <Button variant="outline" size="sm" type="button" aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</Button></div>
    {table ? <div className="fwd-table-wrap"><table><thead><tr><th scope="col">Day</th><th scope="col">Wait minutes</th></tr></thead>
      <tbody>{series.map((value, index) => <tr key={index}><td>{index + 1}</td><td>{value}</td></tr>)}</tbody></table></div> :
      <canvas ref={canvas} width="640" height="240" role="img" aria-label={`${kind} chart of daily dispatch wait times. Use Show table for exact values.`} />}
    <Controls label="Chart export"><Button variant="outline" size="sm" type="button" onClick={async () => setNotice(await copyText(csv))}>Copy chart data</Button>
      <Download file="dispatch-wait.csv" content={csv} label="Download chart data" mime="text/csv" /></Controls>
    <Status>{notice}</Status>
  </Display>
}
