import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'

export { ApprovalQueue } from './approval'

const steps = [
  { title: 'Collect notes', detail: 'Read three prepared notes from the pilot.' },
  { title: 'Group observations', detail: 'Sort observations into training and equipment.' },
  { title: 'Draft handoff', detail: 'Prepare a summary for the next review.' },
]
const revisionStep = { title: 'Resolve a missing detail', detail: 'Add a confirmed equipment owner before producing the handoff.' }
const graphNodes = [
  { id: 'start', title: 'Start', detail: 'Begin with the three saved pilot notes.' },
  { id: 'collect', ...steps[0] },
  { id: 'group', ...steps[1] },
  { id: 'quality', title: 'Quality gate', detail: 'Verify that equipment observations have an owner.' },
  { id: 'finish', ...steps[2] },
  { id: 'revision', ...revisionStep },
] as const
type WorkflowNode = (typeof graphNodes)[number]['id']

const outputs: Record<WorkflowNode, string> = {
  start: 'Three pilot notes are ready. The run will carry their follow-up tasks into the handoff.',
  collect: 'Collected orientation, equipment and visit notes.',
  group: 'Grouped the findings into training and equipment follow-up.',
  quality: 'The handoff requires an owner for the recorded equipment issues.',
  finish: 'Prepare the handoff summary after the quality gate passes.',
  revision: 'The equipment team takes the battery and recorder follow-up.',
}

export function WorkflowRun() {
  const [phase, setPhase] = useState<'idle' | 'running' | 'complete' | 'cancelled'>('idle')
  const [position, setPosition] = useState(0)
  const [requestRevision, setRequestRevision] = useState(false)
  const [runRevision, setRunRevision] = useState(false)
  const [selected, setSelected] = useState<WorkflowNode>('start')
  const [zoom, setZoom] = useState(100)
  const sequence = runRevision ? [steps[0], steps[1], revisionStep, steps[2]] : steps
  const followsRevision = phase === 'idle' ? requestRevision : runRevision
  const inspected = graphNodes.find(node => node.id === selected) ?? graphNodes[0]

  useEffect(() => {
    if (phase !== 'running') return
    const timeout = window.setTimeout(() => {
      setPosition(position + 1)
      if (position + 1 === sequence.length) setPhase('complete')
    }, 550)
    return () => window.clearTimeout(timeout)
  }, [phase, position, sequence.length])

  function start() {
    setRunRevision(requestRevision)
    setPosition(0)
    setPhase('running')
    setSelected('collect')
  }

  function nodeStatus(id: WorkflowNode) {
    if (id === 'start') return phase === 'idle' ? 'Ready' : 'Done'
    if (id === 'quality') return position < 2 ? 'Waiting' : runRevision && position === 2 ? 'Revision needed' : 'Passed'
    if (id === 'revision' && !followsRevision) return 'Conditional'
    const index = id === 'collect' ? 0 : id === 'group' ? 1 : id === 'finish' ? sequence.length - 1 : 2
    if (index < position) return 'Done'
    if (index === position) return phase === 'running' ? 'Running' : phase === 'cancelled' ? 'Cancelled' : 'Waiting'
    return 'Waiting'
  }

  return <section className="fw-block fwb-workflow" aria-label="Workflow runner demo">
    <header className="fwb-head"><h3>Pilot handoff workflow</h3><span role="status">{phase === 'running' ? `Running step ${position + 1} of ${sequence.length}` : phase === 'complete' ? 'Run complete' : phase === 'cancelled' ? 'Run cancelled' : 'Ready to run'}</span></header>
    <div className="fwb-body">
      <div className="fwb-flow-viewport" tabIndex={0} role="region" aria-label="Workflow graph">
        <ol className="fwb-graph" style={{ width: zoom + '%' }}>
          {graphNodes.map(node => <li key={node.id} data-node={node.id} data-conditional={node.id === 'revision' && !followsRevision}>
            <button type="button" aria-pressed={selected === node.id} onClick={() => setSelected(node.id)}>
              <strong>{node.title}</strong><span className="fwb-meta" data-step={nodeStatus(node.id)}>{nodeStatus(node.id)}</span>
            </button>
          </li>)}
        </ol>
      </div>
      <div className="fwb-actions fwb-graph-controls" role="group" aria-label="Workflow graph controls">
        <button type="button" aria-label="Zoom out workflow" disabled={zoom <= 75} onClick={() => setZoom(value => value - 25)}>−</button>
        <button type="button" aria-label="Zoom in workflow" disabled={zoom >= 150} onClick={() => setZoom(value => value + 25)}>+</button>
        <button type="button" onClick={() => setZoom(100)}>Reset graph zoom</button>
        <span className="fwb-meta">{zoom}%</span>
      </div>
      <article className="fwb-message fwb-node-detail" aria-label="Selected workflow stage">
        <strong>{inspected.title} · {nodeStatus(inspected.id)}</strong><p>{inspected.detail}</p>
        <p className="fwb-meta">{nodeStatus(inspected.id) === 'Done' || nodeStatus(inspected.id) === 'Passed' ? outputs[inspected.id] : 'Stage output appears after it completes.'}</p>
      </article>
      <div className="fwb-actions">
        <label className="fwb-control"><input type="checkbox" disabled={phase === 'running'} checked={requestRevision} onChange={event => setRequestRevision(event.target.checked)} /> Simulate a missing detail</label>
        {phase === 'running'
          ? <button type="button" onClick={() => setPhase('cancelled')}>Cancel run</button>
          : <button type="button" className="fwb-primary" onClick={start}>{phase === 'idle' ? 'Start workflow' : 'Run again'}</button>}
      </div>
      {phase === 'complete' ? <div className="fwb-message fwb-log"><strong>Handoff summary</strong><p>Schedule recorder practice at the next orientation. Bring a spare battery on each visit and record equipment issues in the field notebook.</p>
        {runRevision ? <p>Equipment follows up on battery and recorder checks before the next visit.</p> : null}</div> : null}
    </div>
  </section>
}

const intakeSample = 'location: North Dock\npriority: medium\nsummary: Review recorder setup before the next visit.'

interface Intake {
  location: string
  priority: 'low' | 'medium' | 'high'
  summary: string
}

function parseIntake(input: string): Intake | null {
  const pairs = input.split('\n').flatMap(line => {
    const split = line.indexOf(':')
    if (split < 0) return []
    return [[line.slice(0, split).trim().toLowerCase(), line.slice(split + 1).trim()]]
  })
  const { location, priority, summary } = Object.fromEntries(pairs)
  if (!location || !summary || (priority !== 'low' && priority !== 'medium' && priority !== 'high')) return null
  return { location, priority, summary }
}

export function StructuredOutput() {
  const inputId = useId()
  const [input, setInput] = useState(intakeSample)
  const [result, setResult] = useState<Intake | null>()
  const [copyStatus, setCopyStatus] = useState('')
  const [schemaOpen, setSchemaOpen] = useState(false)

  function extract(event: FormEvent) {
    event.preventDefault()
    setResult(parseIntake(input))
    setCopyStatus('')
  }

  function reset() {
    setInput(intakeSample)
    setResult(undefined)
    setCopyStatus('')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2))
      setCopyStatus('JSON copied')
    } catch {
      setCopyStatus('Clipboard unavailable. Select the JSON to copy it.')
    }
  }

  return <section className="fw-block fwb-record-workbench" aria-label="Structured output demo">
    <header className="fwb-head"><h3>Intake record</h3><span>Local parser</span></header>
    <div className="fwb-body fwb-record-layout">
      <form className="fwb-form fwb-first" onSubmit={extract}>
        <label htmlFor={inputId}>Intake notes</label>
        <textarea id={inputId} rows={4} value={input} aria-invalid={result === null ? true : undefined} onChange={event => setInput(event.target.value)} />
        <p className="fwb-meta">Use one line each for location, priority and summary. Priority accepts low, medium or high.</p>
        <div className="fwb-actions"><button className="fwb-primary">Extract record</button><button type="button" onClick={reset}>Reset sample</button></div>
        <button type="button" className="fwb-schema-button" aria-expanded={schemaOpen} onClick={() => setSchemaOpen(!schemaOpen)}>{schemaOpen ? 'Hide expected fields' : 'Show expected fields'}</button>
        {schemaOpen ? <dl className="fwb-schema"><dt>location</dt><dd>Required text</dd><dt>priority</dt><dd>low, medium or high</dd><dt>summary</dt><dd>Required text</dd></dl> : null}
      </form>
      <section className="fwb-record-result" aria-label="Record preview">
      <h4>Record preview</h4>
      {result === null ? <p role="alert" className="fwb-error">Check the required fields and priority, then try again.</p> : result ? <div className="fwb-log">
        <article className="fwb-message"><strong>{result.location}</strong><p className="fwb-meta">Priority · {result.priority}</p><p>{result.summary}</p></article>
        <details className="fwb-evidence"><summary>Validated JSON</summary>
          <pre className="fwb-code">{JSON.stringify(result, null, 2)}</pre>
        </details>
        <div className="fwb-actions"><button type="button" onClick={copy}>Copy JSON</button><span role="status" className="fwb-meta">{copyStatus}</span></div>
      </div> : <p className="fwb-meta">Extract the notes to preview a validated record.</p>}
      </section>
    </div>
  </section>
}
