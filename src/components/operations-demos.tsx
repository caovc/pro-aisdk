import { useEffect, useRef, useState } from 'react'
import {
  ConnectorSync, DecisionInbox, EditBeforeRun, FileDiff, LimitNotice, RunTree,
  ScheduleCard, SpendBreakdown, TestRunResult,
} from './operations'
import type {
  Decision, DiffLine, RunNode, ScheduleSettings, SpendRecord, TestCaseResult,
} from './operations'

const runs: RunNode[] = [
  { id: 'digest', title: 'Weekly digest', state: 'running', duration: '08.2 s', note: 'Scheduled input from the project workspace.', steps: [
    { id: 'read', title: 'Fetch project updates', state: 'finished', duration: '02.4 s', note: 'Collected updates for five active projects.' },
    { id: 'review', title: 'Review flagged events', state: 'failed', duration: '00.8 s', note: 'The sample event contains no project identifier.' },
    { id: 'draft', title: 'Write digest', state: 'queued', duration: '—' },
  ] },
]

const workloads = [
  { label: 'Daily summary', group: 'Operations', model: 'Swift', amount: 18.42 },
  { label: 'Research report', group: 'Research', model: 'Focus', amount: 72.26 },
  { label: 'Citation checks', group: 'Research', model: 'Swift', amount: 31.15 },
  { label: 'Support brief', group: 'Operations', model: 'Swift', amount: 9.60 },
]
const dailyScale = [0.42, 0.55, 0.65, 0.29, 0.65, 0.89, 0.97, 0.76, 0.52, 0.81]
const costs = dailyScale.flatMap((scale, index) => workloads.map((workload, item) => ({
  ...workload, id: `${index}-${item}`, day: index + 12,
  amount: Math.round(workload.amount * scale * (item % 2 ? 1 : .6 + (index % 4) / 5) * 100) / 100,
})))
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

const decisions: Decision[] = [
  { id: 'digest', title: 'Send digest', requestedBy: 'Project assistant', description: 'Distribute the weekly summary to the release team.',
    risk: 'medium', inputs: [{ label: 'Audience', value: 'Release channel' }, { label: 'Draft', value: 'Weekly summary, 12 entries' }] },
  { id: 'archive', title: 'Archive draft', requestedBy: 'Writing assistant', description: 'Move the reviewed draft to the archive after the replacement is approved.',
    risk: 'low', inputs: [{ label: 'Document', value: 'April briefing draft' }, { label: 'Destination', value: 'Editorial archive' }] },
]

const zones = ['UTC', 'Asia/Shanghai', 'Europe/Paris', 'America/New_York']

const lines: DiffLine[] = [
  { id: '1', type: 'same', text: 'export const report = {' },
  { id: '2', type: 'removed', text: '  every: "day",' },
  { id: '3', type: 'added', text: '  every: "weekday",' },
  { id: '4', type: 'same', text: '  timezone: "UTC",' },
  { id: '5', type: 'added', text: '  includeEmpty: false,' },
  { id: '6', type: 'same', text: '}' },
]

const results: TestCaseResult[] = [
  { id: '1', name: 'Builds a stable report', status: 'passed', durationMs: 21 },
  { id: '2', name: 'Rejects duplicate recipients', status: 'failed', durationMs: 12, details: 'Expected one recipient after normalization. Received two.' },
  { id: '3', name: 'Fetches live calendar events', status: 'skipped', details: 'No calendar provider in the local demo.' },
]

export function SpendDemo() {
  const [period, setPeriod] = useState(10)
  const [grouping, setGrouping] = useState<'Workload' | 'Model'>('Workload')
  const visible = costs.filter(cost => cost.day > 21 - period)
  const groups = grouping === 'Workload' ? ['Operations', 'Research'] : ['Swift', 'Focus']
  const groupOf = (record: typeof costs[number]) => grouping === 'Workload' ? record.group : record.model
  const dates = [...new Set(visible.map(cost => cost.day))]
  const series = dates.map(day => ({ day, segments: groups.map(group =>
    visible.filter(cost => cost.day === day && groupOf(cost) === group).reduce((sum, cost) => sum + cost.amount, 0)),
  }))
  const max = Math.max(...series.map(point => point.segments.reduce((total, value) => total + value, 0)))
  const summary: SpendRecord[] = groups.map((group, index) => ({ id: group, label: group, group,
    amount: series.reduce((total, point) => total + point.segments[index], 0),
  }))
  return <div className="aui-stack">
    <section className="aui-panel aui-stack" aria-label="Daily spend">
      <div className="aui-row aui-between aui-wrap"><strong>Daily spend</strong><small>Nov {dates[0]}–{dates.at(-1)} · USD</small></div>
      <div className="aui-form-columns">
        <label className="aui-stack">Period<select aria-label="Period" value={period} onChange={event => setPeriod(Number(event.currentTarget.value))}>
          <option value={4}>Last 4 days</option><option value={10}>Last 10 days</option></select></label>
        <label className="aui-stack">Group by<select aria-label="Group by" value={grouping}
          onChange={event => setGrouping(event.currentTarget.value === 'Model' ? 'Model' : 'Workload')}>
          <option>Workload</option><option>Model</option></select></label>
      </div>
      <ul className="aui-spend-chart" aria-label="Daily grouped charges">{series.map(point => <li key={point.day}>
        <div className="aui-spend-column" title={groups.map((group, index) => `${group}: ${dollars.format(point.segments[index])}`).join(' · ')}
          role="img" aria-label={`Nov ${point.day}: ${groups.map((group, index) => `${group} ${dollars.format(point.segments[index])}`).join(', ')}`}>
          {point.segments.map((amount, index) => <span key={groups[index]} style={{ height: `${100 * amount / max}%` }} />)}
        </div><small>{point.day}</small></li>)}</ul>
      <ul className="aui-spend-key" aria-label="Series">{groups.map(group => <li key={group}>{group}</li>)}</ul>
    </section>
    <SpendBreakdown key={grouping} records={summary} groupLabel={grouping} />
  </div>
}
export function RunTreeDemo() { return <RunTree runs={runs} /> }
export function DiffDemo() { return <FileDiff path="src/report.ts" lines={lines} /> }
export function TestResultDemo() { return <TestRunResult results={results} /> }

export function DecisionDemo() {
  const [requests, setRequests] = useState(decisions)
  return (
    <DecisionInbox requests={requests} onDecide={(id, choice) => {
      setRequests((previous) => previous.map((request) => request.id === id ? { ...request, choice } : request))
    }} />
  )
}

export function EditBeforeRunDemo() {
  const [decision, setDecision] = useState<{ instructions: string; inputs: Record<string, string | boolean> } | 'declined'>()
  if (decision) return <div className="aui-panel aui-stack">
    <p role="status">{decision === 'declined' ? 'Run declined.' : 'Run queued locally.'}</p>
    {decision !== 'declined' && <><p>{decision.instructions}</p><dl className="aui-run-inputs">{Object.entries(decision.inputs).map(([key, value]) =>
      <div key={key}><dt>{key}</dt><dd>{typeof value === 'boolean' ? value ? 'Yes' : 'No' : value}</dd></div>)}</dl></>}
    <button type="button" onClick={() => setDecision(undefined)}>Review another run</button>
  </div>
  return (
    <EditBeforeRun initialValue="Summarize the feedback on the last release and sort it by impact." fields={[
      { id: 'Source', label: 'Feedback source', kind: 'text', value: 'Release survey' },
      { id: 'Destination', label: 'Report destination', kind: 'select', value: 'Team brief', options: ['Team brief', 'Review inbox'] },
      { id: 'Quoting enabled', label: 'Include anonymized quotes', kind: 'checkbox', value: false },
    ]} onRun={(instructions, inputs) => setDecision({ instructions, inputs })} onDecline={() => setDecision('declined')} />
  )
}

function nextScheduledDay(value: ScheduleSettings, now: number) {
  if (!value.enabled || !value.time) return ''
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: value.zone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  })
  const local = Object.fromEntries(formatter.formatToParts(now).map(part => [part.type, Number(part.value)]))
  const [hour, minute] = value.time.split(':').map(Number)
  const date = new Date(Date.UTC(local.year, local.month - 1, local.day))
  if (hour * 60 + minute <= local.hour * 60 + local.minute) date.setUTCDate(date.getUTCDate() + 1)
  const matches = (day: number) => value.frequency === 'daily' || (value.frequency === 'weekly' ? day === value.day : day > 0 && day < 6)
  while (!matches(date.getUTCDay())) date.setUTCDate(date.getUTCDate() + 1)
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(date)
}

export function ScheduleDemo() {
  const [value, setValue] = useState<ScheduleSettings>({ frequency: 'weekdays', time: '09:00', zone: 'UTC', enabled: true, day: 1 })
  const [now, setNow] = useState(Date.now)
  const [history, setHistory] = useState(() => [
    { id: 0, at: now - 86_400_000, status: 'finished' }, { id: -1, at: now - 172_800_000, status: 'failed' },
  ])
  const manualSequence = useRef(0)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  const nextDay = nextScheduledDay(value, now)
  const formatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'short', timeStyle: 'short', timeZone: value.zone })
  return <div className="aui-stack">
    <section className="aui-panel aui-stack" aria-label="Scheduled briefing">
      <div className="aui-row aui-between aui-wrap"><strong>Briefing check</strong><span className="aui-status">{value.enabled ? 'Scheduled' : 'Paused'}</span></div>
      <small>Next occurrence</small>
      <strong className="aui-next-occurrence">{nextDay ? `${nextDay} · ${value.time}` : value.enabled ? 'Choose a local time' : 'Paused'}</strong>
      <div className="aui-row aui-between aui-wrap"><small>{value.zone}</small>
        <button type="button" className="aui-primary" onClick={() => {
          const run = { id: ++manualSequence.current, at: Date.now(), status: 'finished' }
          setHistory(current => [run, ...current].slice(0, 4))
        }}>Run now</button></div>
      <strong>Recent executions</strong>
      <ul className="aui-operation-list">{history.map(run => <li key={run.id}>
        <time dateTime={new Date(run.at).toISOString()}>{formatter.format(run.at)}</time>
        <small>{run.id > 0 ? 'Manual run' : 'Scheduled run'}</small>
        <span className="aui-status" data-state={run.status}>{run.status}</span>
      </li>)}</ul>
    </section>
    <ScheduleCard value={value} onChange={setValue} zones={zones} />
  </div>
}

interface DemoConnector {
  label: string
  state: 'ready' | 'running' | 'failed' | 'finished'
  count: number
  target: number
  synced?: string
  error?: string
}

const connectorSources: DemoConnector[] = [
  { label: 'Project handbook', state: 'finished', count: 12, target: 15, synced: '09:16' },
  { label: 'Release notes', state: 'ready', count: 0, target: 7 },
  { label: 'Incident archive', state: 'failed', count: 4, target: 9, error: 'The archive did not respond. Retry the connection when ready.' },
]

export function ConnectorDemo() {
  const [sources, setSources] = useState(connectorSources)
  const pending = useRef(new Map<string, ReturnType<typeof setTimeout>>())
  useEffect(() => {
    const timers = pending.current
    return () => { timers.forEach(clearTimeout); timers.clear() }
  }, [])

  function update(label: string, patch: Partial<DemoConnector>) {
    setSources(current => current.map(source => source.label === label ? { ...source, ...patch } : source))
  }

  function sync(source: DemoConnector) {
    if (pending.current.has(source.label)) return
    update(source.label, { state: 'running', error: undefined })
    const timer = setTimeout(() => {
      pending.current.delete(source.label)
      const synced = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(Date.now())
      update(source.label, { state: 'finished', count: source.target, synced })
    }, 650)
    pending.current.set(source.label, timer)
  }

  return <div className="aui-stack aui-panel" aria-label="Knowledge connectors">
    <div className="aui-row aui-between aui-wrap"><strong>Knowledge connectors</strong>
      <small>{sources.reduce((count, source) => count + source.count, 0)} indexed · UTC</small></div>
    <p className="aui-muted">{sources.filter(source => source.state === 'finished').length} of {sources.length} up to date</p>
    <div className="aui-connector-grid">{sources.map(source => <ConnectorSync key={source.label}
      label={source.label} state={source.state} itemCount={source.count} lastSynced={source.synced}
      error={source.error} onSync={() => sync(source)} />)}</div>
    <div className="aui-row"><button type="button" disabled={sources.every(source => source.state === 'running')}
      onClick={() => sources.forEach(sync)}>Sync all</button></div>
  </div>
}

export function LimitDemo() {
  const [now, setNow] = useState(Date.now)
  const [resetAt, setResetAt] = useState(() => now + 20_000)
  const [requested, setRequested] = useState(false)

  useEffect(() => {
    const clock = setTimeout(() => setNow(Date.now()), 1000)
    if (now >= resetAt) clearTimeout(clock)
    return () => clearTimeout(clock)
  }, [now, resetAt])

  return (
    <div className="aui-stack">
      <LimitNotice label="You have reached this request window" now={now} resetAt={resetAt} onRequestAccess={() => setRequested(true)} />
      {requested ? <p role="status">Capacity request recorded for this demo.</p> : null}
      <button type="button" onClick={() => {
        const start = Date.now()
        setNow(start)
        setResetAt(start + 20_000)
        setRequested(false)
      }}>Reset demo window</button>
    </div>
  )
}
