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

const costs: SpendRecord[] = [
  { id: 'daily', label: 'Daily summary', group: 'Operations', amount: 18.42 },
  { id: 'report', label: 'Research report', group: 'Research', amount: 72.26 },
  { id: 'browse', label: 'Citation checks', group: 'Research', amount: 31.15 },
  { id: 'brief', label: 'Support brief', group: 'Operations', amount: 9.60 },
]

const decisions: Decision[] = [
  { id: 'digest', title: 'Send digest', requestedBy: 'Project assistant', description: 'Distribute the weekly summary to the release team.' },
  { id: 'archive', title: 'Archive draft', requestedBy: 'Writing assistant', description: 'Move the reviewed draft to the archive after the replacement is approved.' },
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

export function SpendDemo() { return <SpendBreakdown records={costs} /> }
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
  const [submitted, setSubmitted] = useState('')
  return (
    <div className="aui-stack">
      <EditBeforeRun initialValue="Summarize the feedback on the last release and sort it by impact." onRun={setSubmitted} />
      {submitted ? <output className="aui-panel">Queued locally · {submitted}</output> : null}
    </div>
  )
}

export function ScheduleDemo() {
  const [value, setValue] = useState<ScheduleSettings>({ frequency: 'weekdays', time: '09:00', zone: 'UTC', enabled: true, day: 1 })
  return <ScheduleCard value={value} onChange={setValue} zones={zones} />
}

export function ConnectorDemo() {
  const [state, setState] = useState<'ready' | 'running' | 'failed' | 'finished'>('ready')
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [synced, setSynced] = useState('')
  const [count, setCount] = useState(0)

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current)
  }, [])

  return (
    <ConnectorSync
      label="Local document collection" state={state} itemCount={count} lastSynced={synced}
      error={state === 'failed' ? 'The sample index is temporarily offline. Retry to continue.' : undefined}
      onSync={() => {
        const fail = state === 'ready'
        setState('running')
        timeout.current = setTimeout(() => {
          timeout.current = null
          if (fail) {
            setState('failed')
            return
          }
          setState('finished')
          setCount(12)
          setSynced(new Date().toLocaleTimeString())
        }, 600)
      }}
    />
  )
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
