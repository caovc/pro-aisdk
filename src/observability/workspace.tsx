import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { downloadJson, Notebook } from './surface'

import { useQuality } from './quality-store'
import { deliverySeed, eventActions, routeEvent, type AuditAction, type AuditEvent } from './notification-data'

const initialEvents: AuditEvent[] = [
  { id: 'log-1', time: '2026-01-12T09:10:00.000Z', actor: 'Nora', action: 'Viewed notebook', target: 'Pickup notebook' },
  { id: 'log-2', time: '2026-01-12T10:35:00.000Z', actor: 'Ishan', action: 'Updated case', target: 'Equipment shelf' },
]
const auditTime = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })

export function AuditLog() {
  const [state, change] = useQuality()
  const events=state.audit??initialEvents
  const [actor, setActor] = useState('')
  const [action, setAction] = useState<AuditAction>(eventActions[0])
  const [target, setTarget] = useState('')
  const [filter, setFilter] = useState('All actions')
  const [message, setMessage] = useState('')
  const matching = events.filter(item => filter === 'All actions' || item.action === filter).slice().reverse()

  function record(event: FormEvent) {
    event.preventDefault()
    if (!actor.trim() || !target.trim()) return
    const entry={ id: crypto.randomUUID(), time:new Date().toISOString(), actor:actor.trim(), action, target:target.trim() }
    change(current=>({...current,audit:[...(current.audit??initialEvents),entry],delivery:routeEvent(current.delivery??deliverySeed,{
      id:'activity-'+entry.id,topic:'Workspace changes',title:action+' · '+entry.target,description:entry.actor+' recorded a workspace event.',
    },entry.time)}))
    setTarget('')
    setMessage(`Recorded “${action}” in the local log.`)
  }

  return <Notebook title="Workspace event log" context="UTC · This device">
    <details className="fwo-details"><summary>Record a workspace event</summary><form className="fwo-stack" onSubmit={record}>
      <div className="fwo-columns">
        <label>Actor<Input required maxLength={60} value={actor} onChange={event => setActor(event.target.value)} /></label>
        <label>Action<select value={action} onChange={event => setAction(event.target.value as AuditAction)}>
          {eventActions.map(item => <option key={item}>{item}</option>)}
        </select></label>
      </div>
      <label>Target<Input required maxLength={90} value={target} onChange={event => setTarget(event.target.value)} /></label>
      <div className="fwo-actions"><Button type="submit" className="fwo-primary" disabled={!actor.trim() || !target.trim()}>Record event</Button></div>
      <p role="status">{message}</p>
    </form></details>
    <label>Filter actions<select value={filter} onChange={event => setFilter(event.target.value)}>
      <option>All actions</option>{eventActions.map(item => <option key={item}>{item}</option>)}
    </select></label>
    {matching.length ? <ol className="fwo-rows">{matching.map(item => <li key={item.id}>
      <div className="fwo-row-head"><strong>{item.action}</strong><time dateTime={item.time} className="fwo-meta">{auditTime.format(new Date(item.time))}</time></div>
      <p>{item.actor} · {item.target}</p>
    </li>)}</ol> : <p className="fwo-empty">No events match that action.</p>}
    <Button variant="outline" type="button" disabled={!matching.length} onClick={() => downloadJson('workspace-events.json', matching)}>Export filtered log</Button>
  </Notebook>
}

const costFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 6 })

const costFields = [
  { key: 'inputTokens', label: 'Input tokens per run', step: 1 },
  { key: 'inputRate', label: 'Input cost per million', step: 0.01 },
  { key: 'outputTokens', label: 'Output tokens per run', step: 1 },
  { key: 'outputRate', label: 'Output cost per million', step: 0.01 },
  { key: 'runs', label: 'Runs', step: 1 },
] as const

export function RunEstimate() {
  const [inputs, setInputs] = useState({ inputTokens: '12000', inputRate: '0.5', outputTokens: '4500', outputRate: '2', runs: '20' })
  const inputCost = Number(inputs.inputTokens) * Number(inputs.inputRate) * Number(inputs.runs) / 1_000_000
  const outputCost = Number(inputs.outputTokens) * Number(inputs.outputRate) * Number(inputs.runs) / 1_000_000
  const valid = costFields.every(field => {
    const value = Number(inputs[field.key])
    return inputs[field.key] !== '' && Number.isFinite(value) && value >= 0 && (field.step !== 1 || Number.isInteger(value))
  }) && Number.isFinite(inputCost + outputCost)

  return <Notebook title="Run cost worksheet" context="USD · Example rates">
    <div className="fwo-headline">{valid?costFormat.format(inputCost+outputCost):'—'}<small>Estimated for {inputs.runs || 0} runs</small></div>
    <div className="fwo-columns">
      {costFields.map(field => <label key={field.key}>{field.label}
        <Input type="number" min="0" step={field.step} value={inputs[field.key]} onChange={event => setInputs({ ...inputs, [field.key]: event.target.value })} />
      </label>)}
    </div>
    {valid ? <dl className="fwo-estimate" aria-live="polite">
      <div><dt>Input cost</dt><dd>{costFormat.format(inputCost)}</dd></div>
      <div><dt>Output cost</dt><dd>{costFormat.format(outputCost)}</dd></div>
      <div><dt>Total estimate</dt><dd>{costFormat.format(inputCost + outputCost)}</dd></div>
    </dl> : <p role="status">Enter valid nonnegative rates, token counts, and run count.</p>}
  </Notebook>
}
