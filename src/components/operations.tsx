import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import './components.css'
import './operations-review.css'

export interface RunNode {
  id: string
  title: string
  state: 'queued' | 'running' | 'finished' | 'failed'
  duration: string
  note?: string
  steps?: readonly RunNode[]
}

function RunBranch({ node }: { node: RunNode }) {
  const label = (
    <><strong>{node.title}</strong>{' '}<span className="aui-status" data-state={node.state}>{node.state}</span>{' '}<small>{node.duration}</small></>
  )

  return (
    <li>
      {node.note || node.steps?.length ? (
        <details>
          <summary>{label}</summary>
          {node.note ? <p className="aui-tree-note">{node.note}</p> : null}
          {node.steps?.length ? <RunTree runs={node.steps} /> : null}
        </details>
      ) : label}
    </li>
  )
}

export function RunTree({ runs }: { runs: readonly RunNode[] }) {
  return (
    <ul className="aui-tree">
      {runs.map((node) => <RunBranch node={node} key={node.id} />)}
    </ul>
  )
}

export interface SpendRecord {
  id: string
  label: string
  group: string
  amount: number
}

export function SpendBreakdown({ records, currency = 'USD', groupLabel = 'Workload' }: {
  records: readonly SpendRecord[]
  currency?: string
  groupLabel?: 'Workload' | 'Model'
}) {
  const groupId = useId()
  const [group, setGroup] = useState('')
  const groups = [...new Set(records.map((record) => record.group))]
  const selectedGroup = groups.includes(group) ? group : ''
  const visible = records.filter((record) => !selectedGroup || record.group === selectedGroup)
  const total = visible.reduce((value, record) => value + record.amount, 0)
  const currencyFormat = new Intl.NumberFormat('en', { style: 'currency', currency })
  const absoluteMax = Math.max(1, ...visible.map((record) => Math.abs(record.amount)))

  return (
    <section className="aui-stack aui-panel" aria-label="Spend breakdown">
      <label htmlFor={groupId}>{groupLabel}</label>
      <select id={groupId} value={selectedGroup} onChange={(event) => setGroup(event.currentTarget.value)}>
        <option value="">All {groupLabel.toLowerCase()}s</option>
        {groups.map((name) => <option key={name}>{name}</option>)}
      </select>
      <div className="aui-row aui-between"><strong>Total spend</strong><output>{currencyFormat.format(total)}</output></div>
      <ul className="aui-spend-list">
        {visible.map((record) => (
          <li key={record.id} className="aui-stack">
            <div className="aui-row aui-between"><span>{record.label}</span><span>{currencyFormat.format(record.amount)}</span></div>
            <div className="aui-meter" aria-hidden="true"><span style={{ width: `${100 * Math.abs(record.amount) / absoluteMax}%` }} /></div>
          </li>
        ))}
      </ul>
      {visible.length ? null : <p>No spending in this view.</p>}
    </section>
  )
}

export type DecisionChoice = 'approved' | 'declined'

export interface Decision {
  id: string
  title: string
  description: string
  requestedBy: string
  risk?: 'low' | 'medium' | 'high'
  inputs?: readonly { label: string; value: string }[]
  choice?: DecisionChoice
}

export function DecisionInbox({
  requests, onDecide,
}: {
  requests: readonly Decision[]
  onDecide: (id: string, choice: DecisionChoice) => void
}) {
  const [view, setView] = useState<'pending' | 'decided'>('pending')
  const [focused, setFocused] = useState('')
  const pendingCount = requests.filter((request) => !request.choice).length
  const visible = requests.filter((request) => view === 'pending' ? !request.choice : !!request.choice)
  const index = Math.max(0, visible.findIndex(request => request.id === focused))
  const request = visible[index]
  return (
    <div className="aui-stack">
      <div className="aui-row aui-wrap" role="group" aria-label="Decision filters">
        <button type="button" aria-pressed={view === 'pending'} onClick={() => setView('pending')}>Pending ({pendingCount})</button>
        <button type="button" aria-pressed={view === 'decided'} onClick={() => setView('decided')}>Decided ({requests.length - pendingCount})</button>
      </div>
      {request ? (
        <article className="aui-panel aui-stack" aria-label="Decision details">
          <div className="aui-row aui-between aui-wrap"><strong>{request.title}</strong><small>{request.requestedBy}</small></div>
          <p>{request.description}</p>
          {request.risk && <span className="aui-risk" data-risk={request.risk}>{request.risk} impact</span>}
          {request.inputs?.length ? <dl className="aui-run-inputs">{request.inputs.map(input => <div key={input.label}>
            <dt>{input.label}</dt><dd>{input.value}</dd>
          </div>)}</dl> : null}
          {request.choice ? <span className="aui-status">{request.choice}</span> : (
            <div className="aui-row aui-wrap">
              <button type="button" className="aui-primary" onClick={() => onDecide(request.id, 'approved')}>Approve {request.title.toLowerCase()}</button>
              <button type="button" onClick={() => onDecide(request.id, 'declined')}>Decline {request.title.toLowerCase()}</button>
            </div>
          )}
          <div className="aui-row aui-wrap" role="group" aria-label="Review requests">
            <button type="button" disabled={index === 0} onClick={() => setFocused(visible[index - 1].id)}>Previous request</button>
            <small role="status">{index + 1} of {visible.length}</small>
            <button type="button" disabled={index === visible.length - 1} onClick={() => setFocused(visible[index + 1].id)}>Next request</button>
          </div>
        </article>
      ) : <p role="status">{view === 'pending' ? 'No pending decisions.' : 'No decisions yet.'}</p>}
    </div>
  )
}

type RunField = { id: string; label: string } & (
  { kind: 'text'; value: string } | { kind: 'select'; value: string; options: readonly string[] } | { kind: 'checkbox'; value: boolean }
)

export function EditBeforeRun({ initialValue, fields = [], onRun, onDecline }: {
  initialValue: string
  fields?: readonly RunField[]
  onRun: (value: string, inputs: Record<string, string | boolean>) => void
  onDecline?: () => void
}) {
  const id = useId()
  const [value, setValue] = useState(initialValue)
  const [inputs, setInputs] = useState(() => Object.fromEntries(fields.map(field => [field.id, field.value])))
  const changed = value !== initialValue || fields.some(field => inputs[field.id] !== field.value)
  const valid = !!value.trim() && fields.every(field => field.kind === 'checkbox' || String(inputs[field.id] ?? '').trim())
  function reset() {
    setValue(initialValue)
    setInputs(Object.fromEntries(fields.map(field => [field.id, field.value])))
  }
  function setInput(key: string, next: string | boolean) {
    setInputs(current => ({ ...current, [key]: next }))
  }
  return (
    <form
      className="aui-panel aui-stack"
      aria-label="Review run inputs"
      onSubmit={(event) => {
        event.preventDefault()
        if (valid) onRun(value.trim(), inputs)
      }}
    >
      {fields.length ? <div className="aui-form-columns">{fields.map(field => <label className="aui-stack" key={field.id}>
        <span>{field.label}</span>
        {field.kind === 'checkbox' ? <input type="checkbox" checked={inputs[field.id] === true} onChange={event => setInput(field.id, event.currentTarget.checked)} /> :
          field.kind === 'select' ? <select aria-label={field.label} value={String(inputs[field.id])} onChange={event => setInput(field.id, event.currentTarget.value)}>
            {field.options.map(option => <option key={option}>{option}</option>)}
          </select> : <input value={String(inputs[field.id] ?? '')} onChange={event => setInput(field.id, event.currentTarget.value)} required />}
      </label>)}</div> : null}
      <label htmlFor={id}>Run instructions</label>
      <textarea id={id} rows={4} value={value} onChange={(event) => setValue(event.currentTarget.value)} />
      <div className="aui-row aui-wrap">
        <button type="button" disabled={!changed} onClick={reset}>Restore original</button>
        {onDecline && <button type="button" onClick={onDecline}>Decline run</button>}
        <button type="submit" className="aui-primary" disabled={!valid}>Use these instructions</button>
      </div>
    </form>
  )
}

export interface ScheduleSettings {
  frequency: 'weekdays' | 'daily' | 'weekly'
  time: string
  zone: string
  enabled: boolean
  day: number
}

const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function ScheduleCard({
  value, onChange, zones,
}: {
  value: ScheduleSettings
  onChange: (value: ScheduleSettings) => void
  zones: readonly string[]
}) {
  const id = useId()
  return (
    <fieldset className="aui-panel aui-stack">
      <legend>Scheduled run</legend>
      <label className="aui-toggle">
        <input type="checkbox" checked={value.enabled} onChange={(event) => onChange({ ...value, enabled: event.currentTarget.checked })} />
        Enabled
      </label>
      <label htmlFor={`${id}-frequency`}>Frequency</label>
      <select id={`${id}-frequency`} value={value.frequency} onChange={(event) => {
        const next = event.currentTarget.value
        if (next === 'daily' || next === 'weekdays' || next === 'weekly') onChange({ ...value, frequency: next })
      }}>
        <option value="weekdays">Weekdays</option><option value="daily">Daily</option><option value="weekly">Weekly</option>
      </select>
      {value.frequency === 'weekly' ? (
        <div className="aui-stack">
          <label htmlFor={`${id}-day`}>Day of week</label>
          <select id={`${id}-day`} value={value.day} onChange={(event) => onChange({ ...value, day: Number(event.currentTarget.value) })}>
            {days.map((day, index) => <option key={day} value={index}>{day}</option>)}
          </select>
        </div>
      ) : null}
      <label htmlFor={`${id}-time`}>Local time</label>
      <input type="time" id={`${id}-time`} value={value.time} onChange={(event) => onChange({ ...value, time: event.currentTarget.value })} />
      <label htmlFor={`${id}-zone`}>Time zone</label>
      <select id={`${id}-zone`} value={value.zone} onChange={(event) => onChange({ ...value, zone: event.currentTarget.value })}>
        {zones.map((zone) => <option key={zone}>{zone}</option>)}
      </select>
      <output>{value.enabled ? `${value.frequency === 'weekly' ? days[value.day] : value.frequency === 'daily' ? 'Every day' : 'Monday–Friday'} at ${value.time || 'an unset time'} (${value.zone})` : 'Schedule paused.'}</output>
    </fieldset>
  )
}

export function ConnectorSync({
  label, state, itemCount, lastSynced, error, onSync,
}: {
  label: string
  state: 'ready' | 'running' | 'failed' | 'finished'
  itemCount: number
  lastSynced?: string
  error?: string
  onSync: () => void
}) {
  return (
    <section className="aui-panel aui-stack" aria-label="Connector sync">
      <div className="aui-row aui-between aui-wrap">
        <strong>{label}</strong><span className="aui-status" data-state={state} role="status">{state}</span>
      </div>
      <p>{itemCount} indexed {itemCount === 1 ? 'document' : 'documents'}</p>
      <small>{lastSynced ? `Last synced ${lastSynced}` : 'No successful sync yet.'}</small>
      {error ? <p className="aui-warning" role="alert">{error}</p> : null}
      <button type="button" onClick={onSync} disabled={state === 'running'}>{state === 'running' ? 'Syncing…' : state === 'failed' ? 'Retry sync' : 'Sync now'}</button>
    </section>
  )
}

export interface DiffLine {
  id: string
  type: 'same' | 'added' | 'removed'
  text: string
}

const diffPrefixes = { same: ' ', added: '+', removed: '−' }

export function FileDiff({ path, lines }: { path: string; lines: readonly DiffLine[] }) {
  const [changesOnly, setChangesOnly] = useState(false)
  const visible = changesOnly ? lines.filter((line) => line.type !== 'same') : lines
  return (
    <section className="aui-stack" aria-label="File diff">
      <div className="aui-row aui-between aui-wrap">
        <strong>{path}</strong>
        <label className="aui-toggle"><input type="checkbox" checked={changesOnly} onChange={(event) => setChangesOnly(event.currentTarget.checked)} />Changes only</label>
      </div>
      {visible.length ? (
        <pre className="aui-code" tabIndex={0}><code>
          {visible.map((line) => <span key={line.id} data-change={line.type}>{diffPrefixes[line.type]} {line.text}</span>)}
        </code></pre>
      ) : <p>No changed lines.</p>}
    </section>
  )
}

export interface TestCaseResult {
  id: string
  name: string
  status: 'passed' | 'failed' | 'skipped'
  durationMs?: number
  details?: ReactNode
}

export function TestRunResult({ results }: { results: readonly TestCaseResult[] }) {
  const [failedOnly, setFailedOnly] = useState(false)
  const visible = failedOnly ? results.filter((item) => item.status === 'failed') : results
  const counts = { passed: 0, failed: 0, skipped: 0 }
  results.forEach((item) => counts[item.status]++)

  return (
    <section className="aui-stack" aria-label="Test results">
      <div className="aui-row aui-between aui-wrap">
        <strong>{counts.passed} passed · {counts.failed} failed · {counts.skipped} skipped</strong>
        <label className="aui-toggle"><input type="checkbox" checked={failedOnly} onChange={(event) => setFailedOnly(event.currentTarget.checked)} />Failures only</label>
      </div>
      {visible.map((result) => (
        <details className="aui-panel aui-details" key={result.id}>
          <summary>{result.name} <span className="aui-status" data-state={result.status}>{result.status}</span></summary>
          <div>
            {result.details ?? 'No additional output.'}
            {result.durationMs === undefined ? null : <p className="aui-muted">{result.durationMs} ms</p>}
          </div>
        </details>
      ))}
      {visible.length ? null : <p>No test results in this view.</p>}
    </section>
  )
}

export function LimitNotice({
  label, resetAt, now, onRequestAccess,
}: {
  label: string
  resetAt: number
  now: number
  onRequestAccess?: () => void
}) {
  const remaining = Math.max(0, Math.ceil((resetAt - now) / 1000))
  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60

  return (
    <section className="aui-panel aui-stack" aria-label="Request allowance">
      <strong>{remaining ? label : 'Request allowance restored'}</strong>
      {remaining ? (
        <>
          <p>New requests are paused. Try again when the next window begins.</p>
          <p role="timer" aria-label="Time until reset">{minutes} min {seconds} sec</p>
          {onRequestAccess ? <button type="button" onClick={onRequestAccess}>Request more capacity</button> : null}
        </>
      ) : <p role="status">You can submit a new request now.</p>}
    </section>
  )
}
