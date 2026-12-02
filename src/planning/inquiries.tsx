import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { usePlanningRecord } from './record'
import { resolveInquiry, updateRun } from './model'
import type { Inquiry, PlanRun } from './model'
import { PlanningPanel, savePlanMarkdown } from './surface'

const siteOptions = [
  { id: 'courtyard', label: 'Library courtyard', detail: 'Outdoor tables, space for up to 25 visitors.', next: 'Book the courtyard and check the rain relocation plan.' },
  { id: 'hall', label: 'Community hall', detail: 'Covered, accessible entrance and room for 40 visitors.', next: 'Reserve the hall and include the accessible entrance in the invitation.' },
  { id: 'greenhouse', label: 'Garden greenhouse', detail: 'Small covered area and a twelve-person capacity.', next: 'Set the sign-up limit at twelve and check greenhouse hours.' },
]


type RequestRecord = { id: string; inquiry: Inquiry; draft: string; resolvedAt: string | null }

function useInquiry(kind:string) {
  const [seed] = useState<RequestRecord>(() => ({id:crypto.randomUUID(), inquiry:{phase:'waiting'},draft:'',resolvedAt:null}))
  const [request, save] = usePlanningRecord('inquiry.' + kind, seed)
  function writeDraft(draft:string) {
    save(current=>current.id === request.id && current.inquiry.phase === 'waiting' ? {...current,draft} : current)
  }
  function decide(action:'answer'|'skip', response='') {
    const at = new Date().toISOString()
    save(current=>{
      if (current.id !== request.id || current.inquiry.phase !== 'waiting') return current
      const inquiry = resolveInquiry(current.inquiry,action,response)
      return inquiry === current.inquiry ? current : {...current,inquiry,resolvedAt:at}
    })
  }
  function reopen(keepDraft:boolean) {
    const id = crypto.randomUUID()
    save(current=>current.id === request.id ? {id,draft:keepDraft?current.draft:'',inquiry:{phase:'waiting'},resolvedAt:null} : current)
  }
  return {request,writeDraft,decide,reopen}
}

function RequestReceipt({request}:{request:RequestRecord}) {
  return <details className="fwp-context"><summary>Request receipt</summary>
    <dl><dt>Request ID</dt><dd><code>{request.id}</code></dd><dt>Result</dt><dd>{request.inquiry.phase}</dd>
    {request.resolvedAt && <><dt>Recorded</dt><dd><time dateTime={request.resolvedAt}>{new Date(request.resolvedAt).toLocaleString()}</time></dd></>}</dl>
  </details>
}

export function ChoiceInquiry() {
  const optionsName = useId()
  const {request,writeDraft,decide,reopen} = useInquiry('choice')
  const {inquiry}=request
  const choices=request.draft.split(',').filter(Boolean)
  const [error, setError] = useState('')
  const selected = inquiry.phase === 'answered' ? siteOptions.filter(option => inquiry.response.split(',').includes(option.id)) : []

  function resume(event: FormEvent) {
    event.preventDefault()
    if (!choices.length) {
      setError('Choose at least one location to resume the plan.')
      return
    }
    decide('answer', choices.join(','))
  }

  return <PlanningPanel title="Choose the exchange location" meta={inquiry.phase === 'waiting' ? 'Waiting for a reply' : 'Decision recorded'}>
    <details className="fwp-context"><summary>Why this question came up</summary><p>The plan needs a location before it can set capacity, hours, and access instructions.</p></details>
    {inquiry.phase === 'waiting' ? <form onSubmit={resume} className="fwp-stack">
      <fieldset className="fwp-options">
        <legend>Which locations should we consider?</legend>
        <p className="fwp-meta">Select all locations you want to compare.</p>
        {siteOptions.map(option => <label key={option.id} className="fwp-option">
          <input type="checkbox" name={optionsName} value={option.id} checked={choices.includes(option.id)} onChange={event => {
            const checked = event.target.checked
            writeDraft((checked ? [...choices, option.id] : choices.filter(value => value !== option.id)).join(','))
            setError('')
          }} />
          <span><strong>{option.label}</strong><small>{option.detail}</small></span>
        </label>)}
      </fieldset>
      {error ? <p role="alert" className="fwp-error">{error}</p> : null}
      <div className="fwp-actions">
        <Button type="submit" className="fwp-primary">Confirm location</Button>
        <Button variant="outline" type="button" onClick={() => decide('skip')}>Cancel inquiry</Button>
      </div>
    </form> : <>
      <div className="fwp-result" role="status"><h4>{selected.length === 1 ? `Selected: ${selected[0].label}` : selected.length ? 'Locations to compare' : 'Inquiry cancelled'}</h4>
        {selected.length === 1 ? <p>{selected[0].next}</p> : selected.length ? <ul>{selected.map(option => <li key={option.id}><strong>{option.label}</strong> {option.next}</li>)}</ul>
          : <p>The plan is paused until someone chooses a location.</p>}
      </div>
      <div className="fwp-actions"><Button variant="outline" type="button" onClick={() => { reopen(false); setError('') }}>Ask again</Button></div>
    </>}
    <RequestReceipt request={request} />
  </PlanningPanel>
}

export function TextInquiry() {
  const hintId = useId()
  const {request,writeDraft,decide,reopen} = useInquiry('text')
  const {inquiry,draft:response}=request
  const [error, setError] = useState(false)

  function resume(event: FormEvent) {
    event.preventDefault()
    if (response.trim().length < 8) {
      setError(true)
      return
    }
    decide('answer', response)
  }

  return <PlanningPanel title="Add the pickup instructions" meta={inquiry.phase === 'waiting' ? 'Waiting for a reply' : 'Decision recorded'}>
    <details className="fwp-context"><summary>Why this question came up</summary><p>The draft notice needs pickup information that only the event organizers can confirm.</p></details>
    {inquiry.phase === 'waiting' ? <form className="fwp-stack" onSubmit={resume}>
      <label>What should visitors know before pickup?
        <Textarea value={response} rows={3} maxLength={220} aria-invalid={error} aria-describedby={hintId} onChange={event => { writeDraft(event.target.value); setError(false) }} />
      </label>
      <p id={hintId} className="fwp-meta">Use 8–220 characters. Include any directions, accessibility details, or pickup limits.</p>
      {error ? <p role="alert" className="fwp-error">Enter at least 8 characters to continue.</p> : null}
      <div className="fwp-actions"><Button type="submit" className="fwp-primary">Use instructions</Button>
        <Button variant="outline" type="button" onClick={() => decide('skip')}>Skip for now</Button></div>
    </form> : <>
      <div className="fwp-result" role="status"><h4>Pickup notice</h4>
        <p>Bring a labeled envelope to the seed exchange.</p>
        <p>{inquiry.phase === 'answered' ? inquiry.response : 'Ask a volunteer for pickup directions when you arrive.'}</p>
      </div>
      <div className="fwp-actions"><Button variant="outline" type="button" onClick={() => {
        setError(false)
        reopen(true)
      }}>{inquiry.phase === 'answered' ? 'Revise instructions' : 'Add instructions'}</Button></div>
    </>}
    <RequestReceipt request={request} />
  </PlanningPanel>
}

const initialGoal = 'Host a neighborhood seed exchange'
const goalExamples = ['Set up a seed swap', 'Prepare volunteer orientation', 'Plan a courtyard field day']
const initialRun: PlanRun = { phase: 'review', finished: 0 }

export function ReviewPlan() {
  const [{goal,constraint,draftGoal,steps,run,revision,manual},save] = usePlanningRecord('approved-plan', {
    goal:initialGoal,constraint:'',draftGoal:'',steps:[] as string[],run:initialRun,revision:0,nextTick:0,manual:false,
  })
  const setGoal = (goal:string)=>save(current=>({...current,goal}))
  const setConstraint = (constraint:string)=>save(current=>({...current,constraint}))
  const setSteps = (change:string[]|((items:string[])=>string[]))=>save(current=>({...current,steps:typeof change==='function'?change(current.steps):change}))
  const setRun = (change:PlanRun|((r:PlanRun)=>PlanRun))=>save(current=>({...current,run:typeof change==='function'?change(current.run):change}))
  const [message, setMessage] = useState('')
  const inReview = steps.length > 0 && run.phase === 'review'
  const valid = steps.length > 0 && steps.every(step => step.trim())

  useEffect(() => {
    if (run.phase !== 'running' || manual) return
    const timer = window.setInterval(() => {
      const now=Date.now()
      save(current=>current.run.phase !== 'running' || current.manual || now<current.nextTick ? current :
        {...current,run:updateRun(current.run,'tick',current.steps),nextTick:now+730})
    }, 820)
    return () => window.clearInterval(timer)
  }, [run.phase, manual, save])

  function draft(event: FormEvent) {
    event.preventDefault()
    const objective = goal.trim()
    if (objective.length < 8) {
      setMessage('Use at least 8 characters to describe the objective.')
      return
    }
    const draftSteps = [
      `Define the audience and success criteria for “${objective}”.`,
      constraint.trim() ? `List supplies and owners, accounting for this constraint: ${constraint.trim()}.` : 'List supplies, dependencies, and people who can help.',
      'Draft a short handoff with owners and the next review date.',
    ]
    save(current=>({...current,draftGoal:objective,steps:draftSteps,run:initialRun}))
    setMessage('Draft ready for review.')
  }

  function approve() {
    if (!valid) {
      setMessage('Every step needs a description before approval.')
      return
    }
    save(current=>current.run.phase !== 'review' ? current : {...current,revision:current.revision+1,run:updateRun(current.run,'approve',current.steps),nextTick:0})
    setMessage('Plan approved. Local run started.')
  }

  return <PlanningPanel title="Plan review station" meta={run.phase === 'running' ? 'Executing locally' : 'Human approval'}>
    {steps.length === 0 ? <form className="fwp-stack" onSubmit={draft}>
      <div className="fwp-actions" role="group" aria-label="Starter prompts">{goalExamples.map(example =>
        <Button variant="outline" type="button" key={example} onClick={() => setGoal(example)}>{example}</Button>
      )}</div>
      <label>Objective<Input value={goal} maxLength={95} onChange={event => setGoal(event.target.value)} /></label>
      <label>Constraint <span className="fwp-meta">Optional</span>
        <Input value={constraint} maxLength={85} placeholder="e.g. Finish setup before 10 am" onChange={event => setConstraint(event.target.value)} />
      </label>
      <div className="fwp-actions"><Button type="submit" className="fwp-primary">Draft plan</Button></div>
    </form> : <>
      <h4>{draftGoal}</h4>
      {revision > 0 && <small>Approved revision {revision}</small>}
      <ol className="fwp-list">{steps.map((step, index) => <li key={index}>
        {inReview ? <label>Review step {index + 1}
          <Textarea rows={2} maxLength={240} value={step} onChange={event => setSteps(items => items.map((item, position) => position === index ? event.target.value : item))} />
        </label> : <div className="fwp-row"><span>{step}</span><span className="fwp-phase" data-phase={index < run.finished ? 'Done' : index === run.finished && run.phase === 'running' ? 'Running' : 'Queued'}>
          {index < run.finished ? 'Done' : index === run.finished && run.phase === 'running' ? 'Running' : 'Waiting'}
        </span></div>}
      </li>)}</ol>
      {inReview && <label className="fwp-check"><input type="checkbox" checked={manual} onChange={e=>{
        const checked=e.target.checked;save(current=>({...current,manual:checked}))
      }}/>Advance steps manually</label>}
      {inReview ? <div className="fwp-actions">
        <Button variant="outline" type="button" className="fwp-primary" onClick={approve}>Approve and run</Button>
        <Button variant="outline" type="button" onClick={() => { setSteps([]); setMessage('Draft discarded.') }}>Discard draft</Button>
      </div> : <div className="fwp-stack">
        <progress aria-label="Approved plan progress" max={steps.length} value={run.finished} />
        <p>{run.finished} of {steps.length} steps processed</p>
        <div className="fwp-actions">
          {run.phase === 'running' && manual && <Button variant="outline" onClick={()=>save(current=>({...current,run:updateRun(current.run,'tick',current.steps)}))}>Advance next step</Button>}
          {run.phase === 'running' ? <Button variant="outline" type="button" onClick={() => { setRun(current => updateRun(current, 'cancel', steps)); setMessage('Run cancelled. Completed steps are retained.') }}>Cancel run</Button> : null}
          {run.phase === 'cancelled' ? <Button variant="outline" type="button" className="fwp-primary" onClick={() => { setRun(current => updateRun(current, 'retry', steps)); setMessage('Run resumed.') }}>Resume run</Button> : null}
          {run.phase !== 'running' ? <Button variant="outline" type="button" onClick={() => { setRun(initialRun); setMessage('Edit the plan and approve it again to start a new run.') }}>Revise plan</Button> : null}
          {run.phase === 'complete' ? <Button variant="outline" type="button" onClick={() => savePlanMarkdown(draftGoal, steps.map(title => ({ title, done: true })))}>Download handoff</Button> : null}
        </div>
      </div>}
    </>}
    <p role="status">{run.phase === 'complete' ? 'Plan complete. The local handoff is ready.' : message}</p>
  </PlanningPanel>
}
