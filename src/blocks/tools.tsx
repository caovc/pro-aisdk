import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'

const initialSubject = 'Request a second review of the North Dock notes'

export function ApprovalQueue() {
  const subjectId = useId()
  const [subject, setSubject] = useState(initialSubject)
  const [decision, setDecision] = useState<'pending' | 'approved' | 'denied'>('pending')
  const [history, setHistory] = useState<string[]>([])

  function decide(value: 'approved' | 'denied') {
    setDecision(value)
    setHistory(items => [...items, value === 'approved' ? `Approved draft: ${subject.trim()}` : 'Declined draft request'])
  }

  function approve(event: FormEvent) {
    event.preventDefault()
    if (decision === 'pending' && subject.trim()) decide('approved')
  }

  function reset() {
    setSubject(initialSubject)
    setDecision('pending')
  }

  return <section className="fw-block" aria-label="Tool approval queue demo">
    <header className="fwb-head"><h3>Draft review</h3><span role="status">{decision === 'pending' ? 'Awaiting review' : decision === 'approved' ? 'Draft approved' : 'Draft declined'}</span></header>
    <div className="fwb-body">
      <div className="fwb-message"><strong>Tool request</strong><p>Save a review note in this demo session.</p><p className="fwb-meta">save_review_draft</p></div>
      <form className="fwb-form" onSubmit={approve}>
        <label htmlFor={subjectId}>Draft subject</label>
        <input id={subjectId} value={subject} maxLength={100} onChange={event => setSubject(event.target.value)} disabled={decision !== 'pending'} />
        <div className="fwb-actions">
          {decision === 'pending' ? <>
            <button key="approve" type="submit" className="fwb-primary" disabled={!subject.trim()}>Approve draft</button>
            <button type="button" onClick={() => decide('denied')}>Decline draft</button>
          </> : <button key="reset" type="button" onClick={reset}>Review another draft</button>}
        </div>
      </form>
      {history.length ? <section className="fwb-log"><h4>Review log</h4><ol>{history.map((item, index) => <li key={index}>{item}</li>)}</ol></section> : null}
    </div>
  </section>
}

const steps = [
  { title: 'Collect notes', detail: 'Read three prepared notes from the pilot.' },
  { title: 'Group observations', detail: 'Sort observations into training and equipment.' },
  { title: 'Draft handoff', detail: 'Prepare a summary for the next review.' },
]

export function WorkflowRun() {
  const [phase, setPhase] = useState<'idle' | 'running' | 'complete' | 'cancelled'>('idle')
  const [position, setPosition] = useState(0)

  useEffect(() => {
    if (phase !== 'running') return
    const timeout = window.setTimeout(() => {
      setPosition(position + 1)
      if (position + 1 === steps.length) setPhase('complete')
    }, 550)
    return () => window.clearTimeout(timeout)
  }, [phase, position])

  return <section className="fw-block" aria-label="Workflow runner demo">
    <header className="fwb-head"><h3>Pilot handoff workflow</h3><span role="status">{phase === 'running' ? `Running step ${position + 1} of ${steps.length}` : phase === 'complete' ? 'Run complete' : phase === 'cancelled' ? 'Run cancelled' : 'Ready to run'}</span></header>
    <div className="fwb-body">
      <ol className="fwb-steps">
        {steps.map((step, index) => {
          const state = index < position ? 'Done' : phase === 'running' && index === position ? 'Running' : 'Waiting'
          return <li key={step.title}><div><strong>{step.title}</strong><p>{step.detail}</p></div><span className="fwb-meta" data-step={state}>{state}</span></li>
        })}
      </ol>
      <div className="fwb-actions">
        {phase === 'running'
          ? <button type="button" onClick={() => setPhase('cancelled')}>Cancel run</button>
          : <button type="button" className="fwb-primary" onClick={() => { setPosition(0); setPhase('running') }}>{phase === 'idle' ? 'Start workflow' : 'Run again'}</button>}
      </div>
      {phase === 'complete' ? <div className="fwb-message fwb-log"><strong>Handoff summary</strong><p>Schedule recorder practice at the next orientation. Bring a spare battery on each visit and record equipment issues in the field notebook.</p></div> : null}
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

  return <section className="fw-block" aria-label="Structured output demo">
    <header className="fwb-head"><h3>Intake record</h3><span>Local parser</span></header>
    <div className="fwb-body">
      <form className="fwb-form fwb-first" onSubmit={extract}>
        <label htmlFor={inputId}>Intake notes</label>
        <textarea id={inputId} rows={4} value={input} aria-invalid={result === null ? true : undefined} onChange={event => setInput(event.target.value)} />
        <p className="fwb-meta">Use one line each for location, priority and summary. Priority accepts low, medium or high.</p>
        <div className="fwb-actions"><button className="fwb-primary">Extract record</button><button type="button" onClick={reset}>Reset sample</button></div>
      </form>
      {result === null ? <p role="alert" className="fwb-error">Check the required fields and priority, then try again.</p> : result ? <div className="fwb-log">
        <h4>Validated JSON</h4>
        <pre className="fwb-code">{JSON.stringify(result, null, 2)}</pre>
        <div className="fwb-actions"><button type="button" onClick={copy}>Copy JSON</button><span role="status" className="fwb-meta">{copyStatus}</span></div>
      </div> : null}
    </div>
  </section>
}
