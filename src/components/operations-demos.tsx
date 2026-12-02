import { editedArguments, draftDestinations } from '../../server/review-draft.mjs'
import { DraftContent, addDeviceDraft, useDeviceDrafts, type Proposal } from '../blocks/edited-drafts'
import { SharedConfirmations } from '../blocks/shared-confirmations'
import { workspaceService } from '../templates/ServerAccount'
import { DiffReviewDesk } from './unified-diff-review'
import { loadSchedule, nextRun, scheduleZones } from './schedule'
import { Input } from '../ui/input'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Card } from '../ui/card'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { useEffect, useRef, useState } from 'react'
import {
  ConnectorSync, DecisionInbox, EditBeforeRun, LimitNotice, RunTree,
  ScheduleCard, SpendBreakdown, TestRunResult,
} from './operations'
import type {
  Decision, DecisionChoice, DiffFile, RunNode, SpendRecord, TestCaseResult,
} from './operations'

const runs: RunNode[] = [
  { id: 'digest', title: 'Weekly digest', state: 'failed', duration: '3.2 s', tokens: 1370, initiallyOpen: true,
    note: 'Scheduled input from the project workspace.', steps: [
    { id: 'read', title: 'Fetch project updates', state: 'finished', duration: '2.4 s', tokens: 1050,
      evidence: [{ label: 'Input', value: 'Release workspace' }, { label: 'Result', value: 'Five active projects' }],
      output: 'Collected build checks and milestone updates for the weekly brief.' },
    { id: 'review', title: 'Review flagged events', state: 'failed', duration: '0.8 s', tokens: 320, initiallyOpen: true,
      note: 'The sample event contains no project identifier.',
      evidence: [{ label: 'Input', value: 'Calendar notice' }, { label: 'Missing field', value: 'projectId' }],
      output: 'Stopped before drafting because the event could not be assigned to a project.' },
    { id: 'draft', title: 'Write digest', state: 'queued', duration: '—' },
  ] },
]

const workloads = [
  { label: 'Daily summary', group: 'Operations', model: 'Swift', owner: 'Eli', amount: 18.42 },
  { label: 'Research report', group: 'Research', model: 'Focus', owner: 'Noor', amount: 72.26 },
  { label: 'Citation checks', group: 'Research', model: 'Swift', owner: 'Luca', amount: 31.15 },
  { label: 'Support brief', group: 'Operations', model: 'Swift', owner: 'Eli', amount: 9.60 },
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

const files: DiffFile[] = [
  { path: 'src/report.ts', lines: [
    { id: '1', type: 'same', text: 'export const report = {' },
    { id: '2', type: 'removed', text: '  every: "day",' },
    { id: '3', type: 'added', text: '  every: "weekday",' },
    { id: '4', type: 'same', text: '  timezone: "UTC",' },
    { id: '5', type: 'added', text: '  includeEmpty: false,' },
    { id: '6', type: 'same', text: '}' },
  ] },
  { path: 'src/recipients.ts', startBefore: 7, startAfter: 7, lines: [
    { id: '1', type: 'same', text: 'export function recipients(entries: string[]) {' },
    { id: '2', type: 'removed', text: '  return entries.map(entry => entry.trim())' },
    { id: '3', type: 'added', text: '  const names = entries.map(entry => entry.trim())' },
    { id: '4', type: 'added', text: '  return [...new Set(names)]' },
    { id: '5', type: 'same', text: '}' },
  ] },
  { path: 'docs/digest.md', lines: [
    { id: '1', type: 'same', text: '# Digest schedule' },
    { id: '2', type: 'added', text: 'The release team receives one brief each weekday.' },
  ] },
]

function testDigest(normalize: boolean, utc: boolean): TestCaseResult[] {
  const recipients = ['Release desk', ' Release desk '].map(value => value.trim())
  const actualRecipients = JSON.stringify(normalize ? [...new Set(recipients)] : recipients)
  const expectedRecipients = JSON.stringify(['Release desk'])
  const time = new Date('2026-01-12T09:00:00.000Z')
  const actualHour = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: utc ? 'UTC' : 'Europe/Paris' }).format(time)
  return [
    { id: '1', name: 'Builds a stable report', suite: 'Digest output', status: 'passed', durationMs: 21 },
    { id: '2', name: 'Rejects duplicate recipients', suite: 'Digest output', status: actualRecipients === expectedRecipients ? 'passed' : 'failed',
      durationMs: 12, location: 'recipients.test.ts:28', expected: expectedRecipients, actual: actualRecipients },
    { id: '3', name: 'Formats the UTC send time', suite: 'Schedule checks', status: actualHour === '09:00' ? 'passed' : 'failed',
      durationMs: 17, location: 'schedule.test.ts:16', expected: '09:00', actual: actualHour },
    { id: '4', name: 'Fetches live calendar events', suite: 'Schedule checks', status: 'skipped', details: 'No calendar provider in the local demo.' },
  ]
}

export function SpendDemo() {
  const [period, setPeriod] = useState('10')
  const [range, setRange] = useState({ start: '2026-11-12', end: '2026-11-21' })
  const [grouping, setGrouping] = useState<'Workload' | 'Model' | 'User'>('Workload')
  const visible = costs.filter(cost => {
    if (period !== 'custom') return cost.day > 21 - Number(period)
    const day = '2026-11-' + cost.day
    return range.start && range.end && day >= range.start && day <= range.end
  })
  const groupOf = (record: typeof costs[number]) => ({ Workload: record.group, Model: record.model, User: record.owner })[grouping]
  const groups = [...new Set(visible.map(groupOf))]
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
      <div className="aui-row aui-between aui-wrap"><strong>Daily spend</strong><small>{dates.length ? 'Nov ' + dates[0] + '–' + dates.at(-1) + ' · ' : ''}USD</small></div>
      <div className="aui-form-columns">
        <label className="aui-stack">Period<NativeSelect aria-label="Period" value={period} onChange={event => setPeriod(event.currentTarget.value)}>
          <NativeSelectOption value={4}>Last 4 days</NativeSelectOption><NativeSelectOption value={10}>Last 10 days</NativeSelectOption><NativeSelectOption value="custom">Custom dates</NativeSelectOption></NativeSelect></label>
        <label className="aui-stack">Group by<NativeSelect aria-label="Group by" value={grouping}
          onChange={event => { const g = event.currentTarget.value; if (g === 'Workload' || g === 'Model' || g === 'User') setGrouping(g) }}>
          <NativeSelectOption>Workload</NativeSelectOption><NativeSelectOption>Model</NativeSelectOption><NativeSelectOption>User</NativeSelectOption></NativeSelect></label>
      </div>
      {period === 'custom' && <div className="aui-form-columns">
        <label>Start date<Input type="date" value={range.start} onChange={event => setRange({ ...range, start: event.target.value })} /></label>
        <label>End date<Input type="date" value={range.end} onChange={event => setRange({ ...range, end: event.target.value })} /></label>
      </div>}
      {period === 'custom' && (!range.start || !range.end || range.end < range.start) && <p role="alert">Choose both dates with the end on or after the start.</p>}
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
export function RunTreeDemo() { return <RunTree runs={runs} replay /> }
export function DiffDemo() { return <DiffReviewDesk samples={files} /> }
export function TestResultDemo() {
  const [normalize, setNormalize] = useState(false)
  const [utc, setUtc] = useState(false)
  const [results, setResults] = useState(() => testDigest(false, false))

  return <div className="aui-stack">
    <Card className="aui-panel aui-row aui-wrap" role="group" aria-label="Rerun setup">
      <label className="aui-toggle"><input type="checkbox" checked={normalize} onChange={event => setNormalize(event.currentTarget.checked)} />Normalize recipients</label>
      <label className="aui-toggle"><input type="checkbox" checked={utc} onChange={event => setUtc(event.currentTarget.checked)} />Use UTC for schedule</label>
    </Card>
    <TestRunResult results={results} onRerun={ids => {
      const updated = testDigest(normalize, utc)
      setResults(previous => previous.map((item, index) => ids.includes(item.id) ? updated[index] : item))
    }} />
  </div>
}

const decisionKey = 'fieldwork.component.decisions.v1'
function readDecisions(): Record<string, DecisionChoice> {
  try {
    const stored = JSON.parse(localStorage.getItem(decisionKey) || '{}')
    return Object.fromEntries(decisions.filter(({ id }) => stored?.[id] === 'approved' || stored?.[id] === 'declined')
      .map(({ id }) => [id, stored[id]]))
  } catch { return {} }
}

export function DecisionDemo() {
  const [choices, setChoices] = useState(readDecisions)
  const requests = decisions.map(request => ({ ...request, choice: choices[request.id] }))
  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === decisionKey || event.key === null) setChoices(readDecisions()) }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  return <DecisionInbox requests={requests} onDecide={(id, choice) => {
    const current = { ...choices, ...readDecisions() }
    if (current[id]) { setChoices(current); return }
    const next = { ...current, [id]: choice }
    setChoices(next)
    try { localStorage.setItem(decisionKey, JSON.stringify(next)) } catch { /* Retain the decision in this session. */ }
  }} />
}

type EditedDecision={proposal:Proposal;shared:boolean}|'declined'
const editReceiptKey='fieldwork.edit-before-run.receipt.v1'
function loadEditedReceipt():EditedDecision|undefined{
  try{
    const row=JSON.parse(sessionStorage.getItem(editReceiptKey)||'null')
    if(row==='declined')return row
    const args=editedArguments(row?.proposal?.args)
    if(args&&typeof row.proposal.id==='string'&&typeof row.shared==='boolean')return {proposal:{id:row.proposal.id,args},shared:row.shared}
  }catch{ /* The current tab also works without session storage. */ }
}
export function EditBeforeRunDemo() {
  const [decision, setDecision] = useState(loadEditedReceipt)
  const [shared,setShared]=useState(false)
  const [,updateDevice]=useDeviceDrafts()
  function remember(next?:EditedDecision){
    try{if(next)sessionStorage.setItem(editReceiptKey,JSON.stringify(next));else sessionStorage.removeItem(editReceiptKey)}catch{ /* Keep this tab usable. */ }
    setDecision(next)
  }
  if (decision) return <Card className="aui-panel aui-stack">
    <p role="status">{decision === 'declined' ? 'Run declined.' : decision.shared?'Ready for shared review.':'Run queued locally.'}</p>
    {decision !== 'declined' && <><DraftContent args={decision.proposal.args}/>
      {decision.shared?<SharedConfirmations key={decision.proposal.id} prepared={decision.proposal}/>:<a href="#approval-queue">Open approval queue</a>}</>}
    <Button variant="outline" type="button" onClick={() => remember()}>Review another run</Button>
  </Card>
  return <EditBeforeRun heading="Save a review draft" initialValue="Summarize the feedback on the last release and sort it by impact." maxInstructions={2400} fields={[
      { id: 'source', label: 'Feedback source', kind: 'text', value: 'Release survey',maxLength:100 },
      { id: 'destination', label: 'Report destination', kind: 'select', value: 'Team brief', options: draftDestinations },
      { id: 'includeQuotes', label: 'Include anonymized quotes', kind: 'checkbox', value: false },
    ]} onRun={(instructions, inputs) => {
      const args=editedArguments({...inputs,instructions})
      if(!args)return
      const proposal={id:crypto.randomUUID(),args}
      if(!shared)updateDevice(s=>addDeviceDraft(s,proposal))
      remember({proposal,shared})
    }} onDecline={() => remember('declined')}>
    {workspaceService&&<label className="aui-edit-scope"><span>Request shared workspace review</span><input type="checkbox" checked={shared} onChange={e=>setShared(e.target.checked)}/></label>}
  </EditBeforeRun>
}

const scheduleKey = 'fieldwork.component.schedule.v1'

export function ScheduleDemo() {
  const [now, setNow] = useState(Date.now)
  const [schedule, setSchedule] = useState(() => {
    try { return loadSchedule(localStorage.getItem(scheduleKey), now) }
    catch { return loadSchedule(null, now) }
  })
  const { settings: value, history } = schedule
  useEffect(() => {
    try { localStorage.setItem(scheduleKey, JSON.stringify(schedule)) } catch { /* This session still retains the schedule. */ }
  }, [schedule])
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  const nextAt = nextRun(value, now)
  const nextDay = nextAt === undefined ? '' : new Intl.DateTimeFormat('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', timeZone: value.zone,
  }).format(nextAt)
  const formatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'short', timeStyle: 'short', timeZone: value.zone })
  return <div className="aui-stack">
    <section className="aui-panel aui-stack" aria-label="Scheduled briefing">
      <div className="aui-row aui-between aui-wrap"><strong>Briefing check</strong><span className="aui-status">{value.enabled ? 'Scheduled' : 'Paused'}</span></div>
      <small>Next occurrence</small>
      <strong className="aui-next-occurrence">{nextDay ? `${nextDay} · ${value.time}` : value.enabled ? 'Choose a local time' : 'Paused'}</strong>
      <div className="aui-row aui-between aui-wrap"><small>{value.zone}</small>
        <Button type="button" className="aui-primary" onClick={() => {
          const at = Date.now()
          setSchedule(current => {
            const id = Math.max(0, ...current.history.map(run => run.id)) + 1
            return { ...current, history: [{ id, at, status: 'finished' as const }, ...current.history].slice(0, 4) }
          })
        }}>Run now</Button></div>
      <strong>Recent executions</strong>
      <ul className="aui-operation-list">{history.map(run => <li key={run.id}>
        <time dateTime={new Date(run.at).toISOString()}>{formatter.format(run.at)}</time>
        <small>{run.id > 0 ? 'Manual run' : 'Scheduled run'}</small>
        <span className="aui-status" data-state={run.status}>{run.status}</span>
      </li>)}</ul>
    </section>
    <ScheduleCard value={value} onChange={settings => setSchedule(current => ({ ...current, settings }))} zones={scheduleZones} />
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

  return <Card className="aui-stack aui-panel" aria-label="Knowledge connectors">
    <div className="aui-row aui-between aui-wrap"><strong>Knowledge connectors</strong>
      <small>{sources.reduce((count, source) => count + source.count, 0)} indexed · UTC</small></div>
    <p className="aui-muted">{sources.filter(source => source.state === 'finished').length} of {sources.length} up to date</p>
    <div className="aui-connector-grid">{sources.map(source => <ConnectorSync key={source.label}
      label={source.label} state={source.state} itemCount={source.count} lastSynced={source.synced}
      error={source.error} onSync={() => sync(source)} />)}</div>
    <div className="aui-row"><Button variant="outline" type="button" disabled={sources.every(source => source.state === 'running')}
      onClick={() => sources.forEach(sync)}>Sync all</Button></div>
  </Card>
}

const limits = [
  { id: 'quota', name: 'Workspace quota', label: 'Workspace requests paused', description: 'This workspace has used its request allowance. Your draft is saved here.', seconds: 20, action: 'Request more capacity' },
  { id: 'model', name: 'Model quota', label: 'Focus has reached its limit', description: 'Choose Swift to continue with the same draft.', seconds: null, action: 'Switch to Swift' },
  { id: 'credits', name: 'Credit balance', label: 'No credits remain', description: 'Submit a credit request to the workspace owner. Your draft stays here for later.', seconds: null, action: 'Request credits' },
  { id: 'short', name: 'Short wait', label: 'Request window about to reopen', description: 'The draft will be ready to send after the brief wait.', seconds: 5, action: null },
] as const

export function LimitDemo() {
  const [scenario, setScenario] = useState<typeof limits[number]>(limits[0])
  const [now, setNow] = useState(Date.now)
  const [resetAt, setResetAt] = useState<number | null>(() => now + limits[0].seconds * 1000)
  const [status, setStatus] = useState('')
  const [draft, setDraft] = useState('Turn the route notes into a short volunteer briefing.')
  const available = resetAt !== null && now >= resetAt

  useEffect(() => {
    if (resetAt === null || now >= resetAt) return
    const clock = setTimeout(() => setNow(Date.now()), Math.min(1000, resetAt - now))
    return () => clearTimeout(clock)
  }, [now, resetAt])

  function choose(next: typeof limits[number]) {
    const start = Date.now()
    setScenario(next)
    setNow(start)
    setResetAt(next.seconds === null ? null : start + next.seconds * 1000)
    setStatus('')
  }

  return (
    <div className="aui-stack">
      <div className="aui-row aui-wrap" role="group" aria-label="Limit scenarios">{limits.map(option => (
        <Button variant="outline" key={option.id} type="button" aria-pressed={scenario.id === option.id} onClick={() => choose(option)}>{option.name}</Button>
      ))}</div>
      <label className="aui-stack aui-panel">Saved request<Textarea aria-label="Saved request" rows={2} value={draft}
        onChange={event => setDraft(event.currentTarget.value)} /></label>
      <LimitNotice label={scenario.label} description={scenario.description} now={now} resetAt={resetAt}
        actionLabel={scenario.action ?? undefined} onRequestAccess={scenario.action ? () => {
          if (scenario.id === 'model') {
            setResetAt(now)
            setStatus('Switched to Swift.')
          } else setStatus(scenario.id === 'credits' ? 'Credit request recorded for this demo.' : 'Capacity request recorded for this demo.')
        } : undefined} />
      {status ? <p role="status">{status}</p> : null}
      <div className="aui-row aui-wrap">
        <Button type="button" className="aui-primary" disabled={!available || !draft.trim() || status === 'Request submitted locally.'}
          onClick={() => setStatus('Request submitted locally.')}>Send saved request</Button>
        <Button variant="outline" type="button" onClick={() => choose(scenario)}>Reset demo window</Button>
      </div>
    </div>
  )
}
