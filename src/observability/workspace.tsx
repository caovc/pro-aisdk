import { useState } from 'react'
import type { FormEvent } from 'react'
import { downloadJson, Notebook } from './surface'

const eventActions = ['Viewed notebook', 'Exported dataset', 'Updated case'] as const
type AuditAction = typeof eventActions[number]
interface AuditEvent {
  id: string
  time: string
  actor: string
  action: AuditAction
  target: string
}

const initialEvents: AuditEvent[] = [
  { id: 'log-1', time: '2026-01-12T09:10:00.000Z', actor: 'Nora', action: 'Viewed notebook', target: 'Pickup notebook' },
  { id: 'log-2', time: '2026-01-12T10:35:00.000Z', actor: 'Ishan', action: 'Updated case', target: 'Equipment shelf' },
]
const auditTime = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })

export function AuditLog() {
  const [events, setEvents] = useState(initialEvents)
  const [actor, setActor] = useState('')
  const [action, setAction] = useState<AuditAction>(eventActions[0])
  const [target, setTarget] = useState('')
  const [filter, setFilter] = useState('All actions')
  const [message, setMessage] = useState('')
  const matching = events.filter(item => filter === 'All actions' || item.action === filter).slice().reverse()

  function record(event: FormEvent) {
    event.preventDefault()
    if (!actor.trim() || !target.trim()) return
    setEvents([...events, { id: crypto.randomUUID(), time: new Date().toISOString(), actor: actor.trim(), action, target: target.trim() }])
    setTarget('')
    setMessage(`Recorded “${action}” in the local log.`)
  }

  return <Notebook title="Workspace event log" context="UTC · Browser session">
    <form className="fwo-stack" onSubmit={record}>
      <div className="fwo-columns">
        <label>Actor<input required maxLength={60} value={actor} onChange={event => setActor(event.target.value)} /></label>
        <label>Action<select value={action} onChange={event => setAction(event.target.value as AuditAction)}>
          {eventActions.map(item => <option key={item}>{item}</option>)}
        </select></label>
      </div>
      <label>Target<input required maxLength={90} value={target} onChange={event => setTarget(event.target.value)} /></label>
      <div className="fwo-actions"><button className="fwo-primary" disabled={!actor.trim() || !target.trim()}>Record event</button></div>
      <p role="status">{message}</p>
    </form>
    <label>Filter actions<select value={filter} onChange={event => setFilter(event.target.value)}>
      <option>All actions</option>{eventActions.map(item => <option key={item}>{item}</option>)}
    </select></label>
    {matching.length ? <ol className="fwo-rows">{matching.map(item => <li key={item.id}>
      <div className="fwo-row-head"><strong>{item.action}</strong><time dateTime={item.time} className="fwo-meta">{auditTime.format(new Date(item.time))}</time></div>
      <p>{item.actor} · {item.target}</p>
    </li>)}</ol> : <p className="fwo-empty">No events match that action.</p>}
    <button type="button" disabled={!matching.length} onClick={() => downloadJson('workspace-events.json', matching)}>Export filtered log</button>
  </Notebook>
}

const costFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 6 })

export function RunEstimate() {
  const [inputTokens, setInputTokens] = useState(12000)
  const [outputTokens, setOutputTokens] = useState(4500)
  const [inputRate, setInputRate] = useState(0.5)
  const [outputRate, setOutputRate] = useState(2)
  const [runs, setRuns] = useState(20)
  const inputCost = inputTokens * inputRate * runs / 1_000_000
  const outputCost = outputTokens * outputRate * runs / 1_000_000

  return <Notebook title="Run cost worksheet" context="USD · Example rates">
    <p>Enter rates per million tokens and the estimated tokens per run.</p>
    <div className="fwo-columns">
      <label>Input tokens per run<input type="number" min="0" step="1" value={inputTokens} onChange={event => setInputTokens(Math.max(0, Math.round(Number(event.target.value))))} /></label>
      <label>Input cost per million<input type="number" min="0" step="0.01" value={inputRate} onChange={event => setInputRate(Math.max(0, Number(event.target.value)))} /></label>
      <label>Output tokens per run<input type="number" min="0" step="1" value={outputTokens} onChange={event => setOutputTokens(Math.max(0, Math.round(Number(event.target.value))))} /></label>
      <label>Output cost per million<input type="number" min="0" step="0.01" value={outputRate} onChange={event => setOutputRate(Math.max(0, Number(event.target.value)))} /></label>
    </div>
    <label>Runs<input type="number" min="0" step="1" value={runs} onChange={event => setRuns(Math.max(0, Math.round(Number(event.target.value))))} /></label>
    <dl className="fwo-estimate" aria-live="polite">
      <div><dt>Input cost</dt><dd>{costFormat.format(inputCost)}</dd></div>
      <div><dt>Output cost</dt><dd>{costFormat.format(outputCost)}</dd></div>
      <div><dt>Total estimate</dt><dd>{costFormat.format(inputCost + outputCost)}</dd></div>
    </dl>
  </Notebook>
}
