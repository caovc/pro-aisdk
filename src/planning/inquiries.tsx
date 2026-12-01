import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { resolveInquiry, updateRun } from './model'
import type { Inquiry, PlanRun } from './model'
import { PlanningPanel, savePlanMarkdown } from './surface'

const siteOptions = [
  { id: 'courtyard', label: 'Library courtyard', detail: 'Outdoor tables, space for up to 25 visitors.', next: 'Book the courtyard and check the rain relocation plan.' },
  { id: 'hall', label: 'Community hall', detail: 'Covered, accessible entrance and room for 40 visitors.', next: 'Reserve the hall and include the accessible entrance in the invitation.' },
  { id: 'greenhouse', label: 'Garden greenhouse', detail: 'Small covered area and a twelve-person capacity.', next: 'Set the sign-up limit at twelve and check greenhouse hours.' },
]

export function ChoiceInquiry() {
  const optionsName = useId()
  const [choice, setChoice] = useState('')
  const [inquiry, setInquiry] = useState<Inquiry>({ phase: 'waiting' })
  const [error, setError] = useState('')
  const selected = inquiry.phase === 'answered' ? siteOptions.find(option => option.id === inquiry.response) : undefined

  function resume(event: FormEvent) {
    event.preventDefault()
    if (!siteOptions.some(option => option.id === choice)) {
      setError('Choose a location to resume the plan.')
      return
    }
    setInquiry(current => resolveInquiry(current, 'answer', choice))
  }

  return <PlanningPanel title="Choose the exchange location" meta={inquiry.phase === 'waiting' ? 'Waiting for a reply' : 'Decision recorded'}>
    {inquiry.phase === 'waiting' ? <form onSubmit={resume} className="fwp-stack">
      <fieldset className="fwp-options">
        <legend>Where should we hold the seed exchange?</legend>
        {siteOptions.map(option => <label key={option.id} className="fwp-option">
          <input type="radio" name={optionsName} value={option.id} checked={choice === option.id} onChange={() => { setChoice(option.id); setError('') }} />
          <span><strong>{option.label}</strong><small>{option.detail}</small></span>
        </label>)}
      </fieldset>
      {error ? <p role="alert" className="fwp-error">{error}</p> : null}
      <div className="fwp-actions">
        <button type="submit" className="fwp-primary">Confirm location</button>
        <button type="button" onClick={() => setInquiry(current => resolveInquiry(current, 'skip'))}>Cancel inquiry</button>
      </div>
    </form> : <>
      <div className="fwp-result" role="status"><h4>{selected ? `Selected: ${selected.label}` : 'Inquiry cancelled'}</h4>
        <p>{selected ? selected.next : 'The plan is paused until someone chooses a location.'}</p>
      </div>
      <div className="fwp-actions"><button type="button" onClick={() => { setInquiry({ phase: 'waiting' }); setChoice(''); setError('') }}>Ask again</button></div>
    </>}
  </PlanningPanel>
}

export function TextInquiry() {
  const hintId = useId()
  const [response, setResponse] = useState('')
  const [inquiry, setInquiry] = useState<Inquiry>({ phase: 'waiting' })
  const [error, setError] = useState(false)

  function resume(event: FormEvent) {
    event.preventDefault()
    if (response.trim().length < 8) {
      setError(true)
      return
    }
    setInquiry(current => resolveInquiry(current, 'answer', response))
  }

  return <PlanningPanel title="Add the pickup instructions" meta={inquiry.phase === 'waiting' ? 'Waiting for a reply' : 'Decision recorded'}>
    {inquiry.phase === 'waiting' ? <form className="fwp-stack" onSubmit={resume}>
      <label>What should visitors know before pickup?
        <textarea value={response} rows={3} maxLength={220} aria-invalid={error} aria-describedby={hintId} onChange={event => { setResponse(event.target.value); setError(false) }} />
      </label>
      <p id={hintId} className="fwp-meta">Use 8–220 characters. Include any directions, accessibility details, or pickup limits.</p>
      {error ? <p role="alert" className="fwp-error">Enter at least 8 characters to continue.</p> : null}
      <div className="fwp-actions"><button type="submit" className="fwp-primary">Use instructions</button>
        <button type="button" onClick={() => setInquiry(current => resolveInquiry(current, 'skip'))}>Skip for now</button></div>
    </form> : <>
      <div className="fwp-result" role="status"><h4>Pickup notice</h4>
        <p>Bring a labeled envelope to the seed exchange.</p>
        <p>{inquiry.phase === 'answered' ? inquiry.response : 'Ask a volunteer for pickup directions when you arrive.'}</p>
      </div>
      <div className="fwp-actions"><button type="button" onClick={() => {
        setError(false)
        setInquiry({ phase: 'waiting' })
      }}>{inquiry.phase === 'answered' ? 'Revise instructions' : 'Add instructions'}</button></div>
    </>}
  </PlanningPanel>
}

const initialGoal = 'Host a neighborhood seed exchange'
const initialRun: PlanRun = { phase: 'review', finished: 0 }

export function ReviewPlan() {
  const [goal, setGoal] = useState(initialGoal)
  const [draftGoal, setDraftGoal] = useState('')
  const [steps, setSteps] = useState<string[]>([])
  const [run, setRun] = useState<PlanRun>(initialRun)
  const [message, setMessage] = useState('')
  const inReview = steps.length > 0 && run.phase === 'review'
  const valid = steps.length > 0 && steps.every(step => step.trim())

  useEffect(() => {
    if (run.phase !== 'running') return
    const timer = window.setInterval(() => setRun(current => updateRun(current, 'tick', steps)), 820)
    return () => window.clearInterval(timer)
  }, [run.phase, steps])

  function draft(event: FormEvent) {
    event.preventDefault()
    const objective = goal.trim()
    if (objective.length < 8) {
      setMessage('Use at least 8 characters to describe the objective.')
      return
    }
    setDraftGoal(objective)
    setSteps([
      `Define the audience and success criteria for “${objective}”.`,
      'List supplies, dependencies, and people who can help.',
      'Draft a short handoff with owners and the next review date.',
    ])
    setRun(initialRun)
    setMessage('Draft ready for review.')
  }

  function approve() {
    if (!valid) {
      setMessage('Every step needs a description before approval.')
      return
    }
    setRun(current => updateRun(current, 'approve', steps))
    setMessage('Plan approved. Local run started.')
  }

  return <PlanningPanel title="Plan review station" meta={run.phase === 'running' ? 'Executing locally' : 'Human approval'}>
    {steps.length === 0 ? <form className="fwp-stack" onSubmit={draft}>
      <label>Objective<input value={goal} maxLength={95} onChange={event => setGoal(event.target.value)} /></label>
      <div className="fwp-actions"><button type="submit" className="fwp-primary">Draft plan</button></div>
    </form> : <>
      <h4>{draftGoal}</h4>
      <ol className="fwp-list">{steps.map((step, index) => <li key={index}>
        {inReview ? <label>Review step {index + 1}
          <textarea rows={2} maxLength={240} value={step} onChange={event => setSteps(items => items.map((item, position) => position === index ? event.target.value : item))} />
        </label> : <div className="fwp-row"><span>{step}</span><span className="fwp-phase" data-phase={index < run.finished ? 'Done' : index === run.finished && run.phase === 'running' ? 'Running' : 'Queued'}>
          {index < run.finished ? 'Done' : index === run.finished && run.phase === 'running' ? 'Running' : 'Waiting'}
        </span></div>}
      </li>)}</ol>
      {inReview ? <div className="fwp-actions">
        <button type="button" className="fwp-primary" onClick={approve}>Approve and run</button>
        <button type="button" onClick={() => { setSteps([]); setMessage('Draft discarded.') }}>Discard draft</button>
      </div> : <div className="fwp-stack">
        <progress aria-label="Approved plan progress" max={steps.length} value={run.finished} />
        <p>{run.finished} of {steps.length} steps processed</p>
        <div className="fwp-actions">
          {run.phase === 'running' ? <button type="button" onClick={() => { setRun(current => updateRun(current, 'cancel', steps)); setMessage('Run cancelled. Completed steps are retained.') }}>Cancel run</button> : null}
          {run.phase === 'cancelled' ? <button type="button" className="fwp-primary" onClick={() => { setRun(current => updateRun(current, 'retry', steps)); setMessage('Run resumed.') }}>Resume run</button> : null}
          {run.phase !== 'running' ? <button type="button" onClick={() => { setRun(initialRun); setMessage('Edit the plan and approve it again to start a new run.') }}>Revise plan</button> : null}
          {run.phase === 'complete' ? <button type="button" onClick={() => savePlanMarkdown(draftGoal, steps.map(title => ({ title, done: true })))}>Download handoff</button> : null}
        </div>
      </div>}
    </>}
    <p role="status">{run.phase === 'complete' ? 'Plan complete. The local handoff is ready.' : message}</p>
  </PlanningPanel>
}
