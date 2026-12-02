import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { caseSeed, emptyCase, failureGroups, passes, rate, runSeed } from './quality-model'
import type { CaseDraft, EvaluationCase, Run } from './quality-model'
import { downloadJson, Notebook } from './surface'

const fields: { key: keyof CaseDraft; label: string }[] = [
  { key: 'label', label: 'Case name' },
  { key: 'group', label: 'Failure category' },
  { key: 'expected', label: 'Expected answer' },
  { key: 'actual', label: 'Observed answer' },
]

function CaseEditor({ draft, onChange }: { draft: CaseDraft; onChange: (value: CaseDraft) => void }) {
  return <div className="fwo-columns">
    {fields.map(field => <label key={field.key}>{field.label}
      <Input required maxLength={90} value={draft[field.key]} onChange={event => onChange({ ...draft, [field.key]: event.target.value })} />
    </label>)}
  </div>
}

function TrendLine({runs}:{runs:Run[]}) {
  const pts=runs.map((r,i)=>[runs.length===1?250:8+484*i/(runs.length-1),57-rate(r)*.49])
  return <svg className="fwo-trendline" aria-label="Pass rate across run snapshots" role="img" viewBox="0 0 500 65">
    {[8,32,57].map(y=><line key={y} x1="0" x2="500" y1={y} y2={y}/>)}
    <polyline points={pts.map(v=>v.join(',')).join(' ')}/>{pts.map(([x,y],i)=><circle key={runs[i].id} cx={x} cy={y} r="3"><title>{runs[i].label} · {rate(runs[i])}%</title></circle>)}</svg>
}

function Cases({ items, onEdit, onRemove }: {
  items: EvaluationCase[]
  onEdit?: (item: EvaluationCase) => void
  onRemove?: (item: EvaluationCase) => void
}) {
  if (items.length === 0) return <p className="fwo-empty">No matching cases.</p>
  return <ul className="fwo-rows">{items.map(item => <li key={item.id}>
    <div className="fwo-row-head"><strong>{item.label}</strong><span className={passes(item) ? 'fwo-pass' : 'fwo-fail'}>{passes(item) ? 'Pass' : 'Mismatch'}</span></div>
    <dl className="fwo-case"><dt>Group</dt><dd>{item.group}</dd><dt>Expected</dt><dd>{item.expected}</dd><dt>Observed</dt><dd>{item.actual}</dd></dl>
    {onEdit && onRemove ? <div className="fwo-actions">
      <Button variant="ghost" type="button" aria-label={`Edit ${item.label}`} onClick={() => onEdit(item)}>Edit</Button>
      <Button variant="ghost" type="button" aria-label={`Remove ${item.label}`} onClick={() => onRemove(item)}>Remove</Button>
    </div> : null}
  </li>)}</ul>
}

export function EvalDataset() {
  const editor = useRef<HTMLFormElement>(null)
  const [showEditor,setShowEditor]=useState(false)
  const [items, setItems] = useState(caseSeed)
  const [draft, setDraft] = useState<CaseDraft>(emptyCase)
  const [editing, setEditing] = useState<string>()
  const [search, setSearch] = useState('')
  const [message, setMessage] = useState('')
  const filtered = items.filter(item => [item.label, item.group].join(' ').toLowerCase().includes(search.trim().toLowerCase()))

  function reset() {
    setEditing(undefined)
    setDraft(emptyCase)
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const clean = { label: draft.label.trim(), group: draft.group.trim(), expected: draft.expected.trim(), actual: draft.actual.trim() }
    if (Object.values(clean).some(value => !value)) {
      setMessage('Complete every field.')
      return
    }
    if (editing) {
      setItems(items.map(item => item.id === editing ? { id: editing, ...clean } : item))
    } else {
      setItems([...items, { id: crypto.randomUUID(), ...clean }])
    }
    setMessage(editing ? 'Case updated.' : 'Case added.')
    reset()
  }

  function edit(item: EvaluationCase) {
    setShowEditor(true)
    setEditing(item.id)
    setDraft(item)
    setMessage(`Editing ${item.label}.`)
    requestAnimationFrame(()=>editor.current?.querySelector('input')?.focus())
  }

  function remove(item: EvaluationCase) {
    setItems(items.filter(candidate => candidate.id !== item.id))
    if (item.id === editing) reset()
    setMessage(`Removed ${item.label}.`)
  }

  return <Notebook title="Pickup test cases" context={`${items.length} cases`}>
    <details className="fwo-details" open={showEditor} onToggle={e=>setShowEditor(e.currentTarget.open)}><summary>Add or edit a case</summary><form ref={editor} onSubmit={save} className="fwo-stack">
      <h4>{editing ? 'Edit test case' : 'Add a test case'}</h4>
      <CaseEditor draft={draft} onChange={setDraft} />
      <div className="fwo-actions"><Button type="submit" className="fwo-primary">{editing ? 'Update case' : 'Add case'}</Button>
        {editing ? <Button variant="outline" type="button" onClick={() => { reset(); setMessage('Edit cancelled.') }}>Cancel edit</Button> : null}
      </div>
      <p role="status">{message}</p>
    </form></details>
    <label>Find cases<Input type="search" placeholder="Search name or category" value={search} onChange={event => setSearch(event.target.value)} /></label>
    <Cases items={filtered} onEdit={edit} onRemove={remove} />
    <Button variant="outline" type="button" onClick={() => downloadJson('pickup-dataset.json', items)}>Export dataset JSON</Button>
  </Notebook>
}

function ResultTable({ items, onChange }: { items: EvaluationCase[]; onChange: (value: EvaluationCase[]) => void }) {
  return <div className="fwo-stack">{items.map(item => <label key={item.id}>{item.label}
    <Input maxLength={90} value={item.actual} onChange={event => onChange(items.map(candidate => candidate.id === item.id ? { ...candidate, actual: event.target.value } : candidate))} />
    <span className="fwo-meta">Expected {item.expected}</span>
  </label>)}</div>
}

function RunControls({ runs, onRun }: { runs: Run[]; onRun: (value: Run) => void }) {
  const [cases, setCases] = useState(caseSeed)
  const [label, setLabel] = useState('')
  function add(event: FormEvent) {
    event.preventDefault()
    onRun({ id: crypto.randomUUID(), label: label.trim() || `Run ${runs.length + 1}`, cases })
    setLabel('')
  }

  return <details className="fwo-details">
    <summary>Evaluate a new run</summary>
    <form className="fwo-stack" onSubmit={add}>
      <label>Run name<Input maxLength={90} value={label} onChange={event => setLabel(event.target.value)} placeholder={`Run ${runs.length + 1}`} /></label>
      <ResultTable items={cases} onChange={setCases} />
      <div className="fwo-actions"><Button type="submit" className="fwo-primary">Record run</Button></div>
    </form>
  </details>
}

export function EvalRunHistory() {
  const [runs, setRuns] = useState(runSeed)
  const [selected, setSelected] = useState(runSeed[1].id)
  const [filter, setFilter] = useState(false)
  const run = runs.find(item => item.id === selected) ?? runs[0]
  const shown = filter ? run.cases.filter(item => !passes(item)) : run.cases

  return <Notebook title="Evaluation ledger" context={`${runs.length} saved snapshots`}>
    <RunControls runs={runs} onRun={value => { setRuns([...runs, value]); setSelected(value.id) }} />
    <TrendLine runs={runs}/><label>Inspect a run<select value={selected} onChange={event => setSelected(event.target.value)}>
      {runs.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
    </select></label>
    <p aria-live="polite" className="fwo-result">{run.cases.filter(passes).length} of {run.cases.length} cases pass</p>
    <label className="fwo-check"><input type="checkbox" checked={filter} onChange={event => setFilter(event.target.checked)} /> Show mismatches only</label>
    <Cases items={shown} />
  </Notebook>
}

export function FailureClusters() {
  const [cases, setCases] = useState(caseSeed)
  const [selected, setSelected] = useState('Timing')
  const groups = failureGroups(cases)
  const groupName = groups.some(([group]) => group === selected) ? selected : groups[0]?.[0]
  return <Notebook title="Mismatch groups" context={`${groups.length} categories`}>
    <details className="fwo-details"><summary>Edit observed answers</summary><ResultTable items={cases} onChange={setCases} /></details>
    <div className="fwo-actions" aria-label="Mismatch categories">{groups.map(([group, items]) =>
      <Button variant="ghost" type="button" key={group} aria-pressed={group === groupName} onClick={() => setSelected(group)}>{group} ({items.length}) <meter aria-label={group+' failure share'} min={0} max={cases.length||1} value={items.length}/></Button>
    )}</div>
    {groupName ? <><h4>{groupName} mismatches</h4><Cases items={groups.find(([group]) => group === groupName)?.[1] ?? []} /></> : <p role="status">Every observed answer matches.</p>}
  </Notebook>
}

export function QualityTrend() {
  const [runs, setRuns] = useState(runSeed)
  const [windowSize, setWindowSize] = useState('all')
  const visible = windowSize === 'all' ? runs : runs.slice(-Number(windowSize))
  const movement = rate(visible.at(-1)!) - rate(visible[0])
  return <Notebook title="Pass rate by run" context="Exact-match cases">
    <RunControls runs={runs} onRun={value => setRuns([...runs, value])} />
    <label>Run range<select value={windowSize} onChange={event => setWindowSize(event.target.value)}>
      <option value="all">All runs</option><option value="2">Last 2 runs</option><option value="1">Latest run</option>
    </select></label>
    <p className="fwo-result" role="status">{movement > 0 ? '+' : ''}{movement.toFixed(1)} percentage points across {visible.length} {visible.length === 1 ? 'run' : 'runs'}</p>
    <TrendLine runs={visible}/><ol className="fwo-bars">{visible.map(run => <li key={run.id}>
      <div className="fwo-row-head"><span>{run.label}</span><strong>{rate(run).toFixed(1)}%</strong></div>
      <meter aria-label={`${run.label} pass rate`} min={0} max={100} value={rate(run)}>{rate(run)}%</meter>
    </li>)}</ol>
  </Notebook>
}

export function QualityAlerts() {
  const thresholdId = useId()
  const [runs, setRuns] = useState(runSeed)
  const [floor, setFloor] = useState(80)
  const [acknowledged, setAcknowledged] = useState<string[]>([])
  const alerts = runs.filter(run => rate(run) < floor)
  const outstanding = alerts.filter(item => !acknowledged.includes(item.id)).length

  return <Notebook title="Pass-rate watch" context="Browser session">
    <RunControls runs={runs} onRun={value => setRuns([...runs, value])} />
    <p className="fwo-headline">{outstanding}<small>Unacknowledged alerts</small></p><label htmlFor={thresholdId}>Alert threshold <strong>{floor}%</strong></label>
    <input id={thresholdId} type="range" min="0" max="100" step="1" value={floor} onChange={event => setFloor(event.target.valueAsNumber)} />
    <p role="status" className="fwo-result">{outstanding} unacknowledged {outstanding === 1 ? 'alert' : 'alerts'}</p>
    {alerts.length ? <ul className="fwo-rows">{alerts.map(item => {
      const seen = acknowledged.includes(item.id)
      return <li key={item.id}>
        <div className="fwo-row-head"><strong>{item.label}</strong><span className="fwo-fail">{rate(item).toFixed(1)}% pass</span></div>
        <p>{seen ? 'Acknowledged' : `Below the ${floor}% threshold`}</p>
        <Button variant="outline" type="button" onClick={() => setAcknowledged(seen ? acknowledged.filter(id => id !== item.id) : [...acknowledged, item.id])}>{seen ? 'Reopen alert' : 'Acknowledge alert'}</Button>
      </li>
    })}</ul> : <p className="fwo-empty">No runs fall below this threshold.</p>}
  </Notebook>
}
