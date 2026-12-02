import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Card } from '../ui/card'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { useEffect, useState } from 'react'

import { evaluatePilot, isPilotRun, pilotNotes, readPilotNotes } from './pilot-run'
import type { PilotRun } from './pilot-run'
import { useTabMemory } from './tab-memory'

export { ApprovalQueue } from './approval'
export { StructuredOutput } from './structured-output'

const steps = [
  { title: 'Collect notes', detail: 'Collect the work described in each submitted note.' },
  { title: 'Group observations', detail: 'Group the submitted tasks by their work area.' },
  { title: 'Draft handoff', detail: 'Prepare a summary for the next review.' },
]
const revisionStep = { title: 'Resolve a missing detail', detail: 'Assign the fallback owner to each task left unassigned.' }
const graphNodes = [
  { id: 'start', title: 'Start', detail: 'Use the notes and fallback owner captured at the start of this run.' },
  { id: 'collect', ...steps[0] },
  { id: 'group', ...steps[1] },
  { id: 'quality', title: 'Quality gate', detail: 'Check every accepted task for an assigned owner.' },
  { id: 'finish', ...steps[2] },
  { id: 'revision', ...revisionStep },
] as const
type WorkflowNode = (typeof graphNodes)[number]['id']

export function WorkflowRun() {
  const [run, setRun] = useTabMemory<PilotRun | null>('fw-pilot-run-v1', null, isPilotRun)
  const [rawNotes, setRawNotes] = useState(() => run?.notes.map(n => [n.group, n.owner, n.task].join(' | ')).join('\n') ?? pilotNotes)
  const [reviewer, setReviewer] = useState(run?.reviewer ?? 'Equipment team')
  const [requestRevision, setRequestRevision] = useState(false)
  const [selected, setSelected] = useState<WorkflowNode>('start')
  const [zoom, setZoom] = useState(100)
  const [locked, setLocked] = useState(false)
  const parsed = readPilotNotes(rawNotes)
  const ready = parsed.notes.length > 0 && !parsed.errors.length && !!reviewer.trim()
  const result = run && evaluatePilot(run)
  const runRevision = !!result?.revise
  const phase = run?.phase ?? 'idle'
  const position = run?.position ?? 0
  const sequence = runRevision ? [steps[0], steps[1], revisionStep, steps[2]] : steps
  const followsRevision = run ? runRevision : requestRevision || parsed.notes.some(note => !note.owner)
  const inspected = graphNodes.find(node => node.id === selected) ?? graphNodes[0]

  useEffect(() => {
    if (phase !== 'running') return
    const timeout = window.setTimeout(() => setRun(current => {
      if (current?.phase !== 'running') return current
      const position = current.position + 1
      return { ...current, position, phase: position === sequence.length ? 'complete' : 'running' }
    }), 550)
    return () => window.clearTimeout(timeout)
  }, [phase, position, sequence.length, setRun])

  function start() {
    if (!ready) return
    const notes = parsed.notes.map((note, index) => requestRevision && index === parsed.notes.length - 1 ? { ...note, owner: '' } : note)
    setRun({ phase: 'running', position: 0, notes, reviewer: reviewer.trim() })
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

  return <Card role="region" className="fw-block fwb-workflow" aria-label="Workflow runner demo">
    <header className="fwb-head"><h3>Pilot handoff workflow</h3><Badge variant="secondary" role="status">{phase === 'running' ? `Running step ${position + 1} of ${sequence.length}` : phase === 'complete' ? 'Run complete' : phase === 'cancelled' ? 'Run cancelled' : 'Ready to run'}</Badge></header>
    <div className="fwb-body">
      <div className="fwb-pilot-board">
      <div className="fwb-flow-viewport" tabIndex={locked ? -1 : 0} inert={locked} data-locked={locked} role="region" aria-label="Workflow graph">
        <div className="fwb-pilot-scale" style={{ zoom: zoom / 100 }}>
          <svg className="fwb-pilot-wires" aria-hidden="true" viewBox="0 0 1000 240" preserveAspectRatio="none">
            <path d="M90 172 H910 M690 172 C690 128 595 126 595 63 M595 63 C510 63 498 106 498 172"/>
          </svg>
          <ol className="fwb-graph">{graphNodes.map(node => <li key={node.id} data-node={node.id} data-conditional={node.id === 'revision' && !followsRevision}>
            <Button type="button" aria-pressed={selected === node.id} onClick={() => setSelected(node.id)}>
              <strong>{node.title}</strong><span className="fwb-meta" data-step={nodeStatus(node.id)}>{nodeStatus(node.id)}</span>
            </Button>
          </li>)}</ol>
        </div>
      </div>
      <div className="fwb-actions fwb-graph-controls" role="group" aria-label="Workflow graph controls">
        <Button type="button" aria-label="Zoom in workflow" title="Zoom in" disabled={locked || zoom >= 150} onClick={() => setZoom(value => value + 25)}>+</Button>
        <Button type="button" aria-label="Zoom out workflow" title="Zoom out" disabled={locked || zoom <= 75} onClick={() => setZoom(value => value - 25)}>−</Button>
        <Button type="button" aria-label="Reset graph zoom" title="Reset graph zoom" disabled={locked} onClick={() => setZoom(100)}>⛶</Button>
        <Button type="button" aria-label="Lock graph" title="Lock graph" aria-pressed={locked} onClick={() => setLocked(!locked)}>⏣</Button>
      </div>
      <span className="fwb-pilot-zoom fwb-meta">{zoom}%</span>
      </div>
      <article className="fwb-message fwb-node-detail" aria-label="Selected workflow stage">
        <strong>{inspected.title} · {nodeStatus(inspected.id)}</strong><p>{inspected.detail}</p>
        <p className="fwb-meta">{nodeStatus(inspected.id) === 'Done' || nodeStatus(inspected.id) === 'Passed' ? result?.outputs[inspected.id] : 'Stage output appears after it completes.'}</p>
      </article>
      <details className="fwb-evidence fwb-pilot-input"><summary>Workflow input · {parsed.notes.length} notes</summary>
        <label>Source notes<Textarea aria-label="Source notes" rows={4} value={rawNotes} disabled={phase === 'running'} maxLength={8000} onChange={e => setRawNotes(e.target.value)}/></label>
        <p className="fwb-meta">One task per line: work area | owner | task. Leave the owner empty to use the revision branch.</p>
        <label>Fallback owner<Input value={reviewer} disabled={phase === 'running'} maxLength={120} onChange={e => setReviewer(e.target.value)}/></label>
        {parsed.errors.length > 0 && <p role="alert">Check the work area and task on line {parsed.errors.join(', ')}.</p>}
      </details>
      <div className="fwb-actions">
        <label className="fwb-control"><input type="checkbox" disabled={phase === 'running'} checked={requestRevision} onChange={event => setRequestRevision(event.target.checked)} /> Simulate a missing detail</label>
        {phase === 'running'
          ? <Button type="button" onClick={() => setRun(current => current && { ...current, phase: 'cancelled' })}>Cancel run</Button>
          : <Button type="button" className="fwb-primary" disabled={!ready} onClick={start}>{phase === 'idle' ? 'Start workflow' : 'Run again'}</Button>}
      </div>
      {phase === 'cancelled' && <Button type="button" onClick={() => setRun(current => current && { ...current, phase: 'running' })}>Resume from checkpoint</Button>}
      {phase === 'complete' && result && <div className="fwb-message fwb-log"><strong>Handoff summary</strong><ol>{result.notes.map((note, index) =>
        <li key={index}><strong>{note.owner}</strong> · {note.task} <span className="fwb-meta">({note.group})</span></li>)}</ol></div>}
    </div>
  </Card>
}
