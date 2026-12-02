import type { ScheduleSettings } from './schedule'
export type { ScheduleSettings } from './schedule'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { useId, useState, type ReactNode } from 'react'
import './components.css'
import './operations-review.css'

export { FileDiff, RunTree, TestRunResult } from './workspace-review'
export type { DiffFile, DiffLine, RunNode, TestCaseResult } from './workspace-review'

export interface SpendRecord {
  id: string
  label: string
  group: string
  amount: number
}

export function SpendBreakdown({ records, currency = 'USD', groupLabel = 'Workload' }: {
  records: readonly SpendRecord[]
  currency?: string
  groupLabel?: 'Workload' | 'Model' | 'User'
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
      <NativeSelect id={groupId} value={selectedGroup} onChange={(event) => setGroup(event.currentTarget.value)}>
        <NativeSelectOption value="">All {groupLabel.toLowerCase()}s</NativeSelectOption>
        {groups.map((name) => <NativeSelectOption key={name}>{name}</NativeSelectOption>)}
      </NativeSelect>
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
        <Button variant="outline" type="button" aria-pressed={view === 'pending'} onClick={() => setView('pending')}>Pending ({pendingCount})</Button>
        <Button variant="outline" type="button" aria-pressed={view === 'decided'} onClick={() => setView('decided')}>Decided ({requests.length - pendingCount})</Button>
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
              <Button type="button" className="aui-primary" onClick={() => onDecide(request.id, 'approved')}>Approve {request.title.toLowerCase()}</Button>
              <Button variant="outline" type="button" onClick={() => onDecide(request.id, 'declined')}>Decline {request.title.toLowerCase()}</Button>
            </div>
          )}
          <div className="aui-row aui-wrap" role="group" aria-label="Review requests">
            <Button variant="outline" type="button" disabled={index === 0} onClick={() => setFocused(visible[index - 1].id)}>Previous request</Button>
            <small role="status">{index + 1} of {visible.length}</small>
            <Button variant="outline" type="button" disabled={index === visible.length - 1} onClick={() => setFocused(visible[index + 1].id)}>Next request</Button>
          </div>
        </article>
      ) : <p role="status">{view === 'pending' ? 'No pending decisions.' : 'No decisions yet.'}</p>}
    </div>
  )
}

type RunField = { id: string; label: string } & (
  { kind: 'text'; value: string; maxLength?:number } | { kind: 'select'; value: string; options: readonly string[] } | { kind: 'checkbox'; value: boolean }
)

export function EditBeforeRun({ initialValue, fields = [], maxInstructions, heading, children, onRun, onDecline }: {
  initialValue: string
  fields?: readonly RunField[]
  maxInstructions?:number
  heading?:string
  children?:ReactNode
  onRun: (value: string, inputs: Record<string, string | boolean>) => void
  onDecline?: () => void
}) {
  const id = useId()
  const [value, setValue] = useState(initialValue)
  const [inputs, setInputs] = useState(() => Object.fromEntries(fields.map(field => [field.id, field.value])))
  const changed = value !== initialValue || fields.some(field => inputs[field.id] !== field.value)
  const valid = !!value.trim() && (!maxInstructions || value.trim().length<=maxInstructions) && fields.every(field => {
    const input=inputs[field.id]
    if(field.kind==='checkbox')return typeof input==='boolean'
    if(typeof input!=='string'||!input.trim())return false
    return field.kind==='select'?field.options.includes(input):!field.maxLength||input.trim().length<=field.maxLength
  })
  function reset() {
    setValue(initialValue)
    setInputs(Object.fromEntries(fields.map(field => [field.id, field.value])))
  }
  function setInput(key: string, next: string | boolean) {
    setInputs(current => ({ ...current, [key]: next }))
  }
  return (
    <form
      className="aui-panel aui-stack aui-edit-run"
      aria-label="Review run inputs"
      onSubmit={(event) => {
        event.preventDefault()
        if (valid) onRun(value.trim(), inputs)
      }}
    >
      {heading&&<header><span aria-hidden="true">✎</span><h3>{heading}</h3></header>}
      {fields.length ? <div className="aui-form-columns">{fields.map(field => <label className="aui-stack" key={field.id}>
        <span>{field.label}</span>
        {field.kind === 'checkbox' ? <input type="checkbox" checked={inputs[field.id] === true} onChange={event => setInput(field.id, event.currentTarget.checked)} /> :
          field.kind === 'select' ? <NativeSelect aria-label={field.label} value={String(inputs[field.id])} onChange={event => setInput(field.id, event.currentTarget.value)}>
            {field.options.map(option => <NativeSelectOption key={option}>{option}</NativeSelectOption>)}
          </NativeSelect> : <Input maxLength={field.maxLength} value={String(inputs[field.id] ?? '')} onChange={event => setInput(field.id, event.currentTarget.value)} required />}
      </label>)}</div> : null}
      <label className="aui-edit-instructions" htmlFor={id}><span>Run instructions</span>
      <Textarea id={id} rows={2} maxLength={maxInstructions} value={value} onChange={(event) => setValue(event.currentTarget.value)} /></label>
      {children}
      <div className="aui-row aui-wrap">
        <Button variant="outline" type="button" disabled={!changed} onClick={reset}>Restore original</Button>
        {onDecline && <Button variant="outline" type="button" onClick={onDecline}>Decline run</Button>}
        <Button type="submit" className="aui-primary" disabled={!valid}>Use these instructions</Button>
      </div>
    </form>
  )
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
      <NativeSelect id={`${id}-frequency`} value={value.frequency} onChange={(event) => {
        const next = event.currentTarget.value
        if (next === 'daily' || next === 'weekdays' || next === 'weekly') onChange({ ...value, frequency: next })
      }}>
        <NativeSelectOption value="weekdays">Weekdays</NativeSelectOption><NativeSelectOption value="daily">Daily</NativeSelectOption><NativeSelectOption value="weekly">Weekly</NativeSelectOption>
      </NativeSelect>
      {value.frequency === 'weekly' ? (
        <div className="aui-stack">
          <label htmlFor={`${id}-day`}>Day of week</label>
          <NativeSelect id={`${id}-day`} value={value.day} onChange={(event) => onChange({ ...value, day: Number(event.currentTarget.value) })}>
            {days.map((day, index) => <NativeSelectOption key={day} value={index}>{day}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      ) : null}
      <label htmlFor={`${id}-time`}>Local time</label>
      <Input type="time" id={`${id}-time`} value={value.time} onChange={(event) => onChange({ ...value, time: event.currentTarget.value })} />
      <label htmlFor={`${id}-zone`}>Time zone</label>
      <NativeSelect id={`${id}-zone`} value={value.zone} onChange={(event) => onChange({ ...value, zone: event.currentTarget.value })}>
        {zones.map((zone) => <NativeSelectOption key={zone}>{zone}</NativeSelectOption>)}
      </NativeSelect>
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
      <Button variant="outline" type="button" onClick={onSync} disabled={state === 'running'}>{state === 'running' ? 'Syncing…' : state === 'failed' ? 'Retry sync' : 'Sync now'}</Button>
    </section>
  )
}

export function LimitNotice({
  label, resetAt, now, onRequestAccess, description = 'New requests are paused. Try again when the next window begins.',
  actionLabel = 'Request more capacity',
}: {
  label: string
  resetAt: number | null
  now: number
  onRequestAccess?: () => void
  description?: string
  actionLabel?: string
}) {
  const remaining = resetAt === null ? 0 : Math.max(0, Math.ceil((resetAt - now) / 1000))
  const blocked = resetAt === null || remaining > 0
  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60

  return (
    <section className="aui-panel aui-stack aui-limit-notice" aria-label="Request allowance">
      <strong>{blocked ? label : 'Request allowance restored'}</strong>
      {blocked ? (
        <>
          <p>{description}</p>
          <div className="aui-row aui-wrap aui-limit-recovery">
            {remaining > 0 ? <p role="timer" aria-label="Time until reset">{minutes} min {seconds} sec</p> : null}
            {onRequestAccess ? <Button variant="outline" type="button" onClick={onRequestAccess}>{actionLabel}</Button> : null}
          </div>
        </>
      ) : <p role="status">You can submit a new request now.</p>}
    </section>
  )
}
