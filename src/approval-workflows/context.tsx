import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { locateSite, siteSamples } from './analysis'
import { usePlanningRecord } from '../planning/record'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { WorkflowPanel } from './pipeline'

const suggestions = [
  'Build a workshop profile from ' + siteSamples[0].url,
  'Write an outreach profile for the new volunteer desk',
]

type Brief = { request: string; company: string; audience: string; channel: string; objective: string }

export function ContextBuilder() {
  const [{prompt,request,company,audience,channel,objective,brief,phase},save] = usePlanningRecord('outreach.context',{
    prompt:suggestions[0],request:'',company:'',audience:'',channel:'Event notice',objective:'',brief:null as Brief|null,
    phase:'start' as 'start'|'waiting'|'complete'|'cancelled',
  })
  const setPrompt=(prompt:string)=>save(current=>({...current,prompt}))
  const setCompany=(company:string)=>save(current=>({...current,company}))
  const setAudience=(audience:string)=>save(current=>({...current,audience}))
  const setChannel=(channel:string)=>save(current=>({...current,channel}))
  const setObjective=(objective:string)=>save(current=>({...current,objective}))
  const setPhase=(phase:'start'|'waiting'|'complete'|'cancelled')=>save(current=>({...current,phase}))
  const [error, setError] = useState('')
  const sourceUrl = request.match(/https?:\/\/[^\s]+/)?.[0]
  const source = sourceUrl ? locateSite(sourceUrl) : undefined

  function begin(event: FormEvent) {
    event.preventDefault()
    if (prompt.trim().length < 8) {
      setError('Describe the project in at least 8 characters.')
      return
    }
    const nextRequest = prompt.trim()
    const url = nextRequest.match(/https?:\/\/[^\s]+/)?.[0]
    const sample = url ? locateSite(url) : undefined
    save(current=>({...current,request:nextRequest,company:sample?.title||'',audience:sample?.audience||'',objective:sample?.action||'',brief:null,phase:'waiting'}))
    setError('')
  }

  function generate(event: FormEvent) {
    event.preventDefault()
    if (!company.trim() || !audience.trim() || !objective.trim()) {
      setError('Complete the organization, audience and primary action to continue.')
      return
    }
    save(current=>({...current,brief:{request,company:company.trim(),audience:audience.trim(),channel,objective:objective.trim()},phase:'complete'}))
    setError('')
  }

  function editRequest() {
    setPhase('start')
    setError('')
  }

  return <WorkflowPanel title="Outreach context builder" status={phase === 'start' ? 'Ready for a project' : phase === 'waiting'
    ? 'Waiting for context' : phase === 'cancelled' ? 'Questions paused' : 'Profile complete'}>
    {phase === 'start' ? <form className="fwa-form" onSubmit={begin}>
      <label>Project request<Textarea rows={3} maxLength={280} value={prompt} onChange={event => { setPrompt(event.target.value); setError('') }} /></label>
      <div className="fwa-actions" role="group" aria-label="Example projects">{suggestions.map((text, index) =>
        <Button variant="outline" type="button" key={text} onClick={() => { setPrompt(text); setError('') }}>{index ? 'Volunteer outreach' : 'Workshop website'}</Button>
      )}</div>
      {error ? <p role="alert" className="fwa-error">{error}</p> : null}
      <div className="fwa-actions"><Button type="submit" className="fwa-primary">Start context draft</Button></div>
    </form> : <>
      <div className="fwa-request"><strong>Project request</strong><p>{request}</p></div>
      <details className="fwa-details" open>
        <summary>{source ? (siteSamples.some(item=>item.url===source.url) ? 'Sample website reviewed' : 'Saved website brief reviewed') : 'Project context gathered'}</summary>
        <p>{source ? `${source.heading}. Suggested action: ${source.action}.`
          : sourceUrl ? 'This URL has no bundled sample. Supply the organization details below.' : 'Complete the profile with details from the organizer.'}</p>
      </details>
      {phase === 'waiting' ? <form className="fwa-form fwa-form-panel" onSubmit={generate}>
        <div className="fwa-split">
          <label>Organization<Input maxLength={100} value={company} onChange={event => setCompany(event.target.value)} /></label>
          <label>Target audience<Input maxLength={100} value={audience} onChange={event => setAudience(event.target.value)} /></label>
          <label>Primary action<Input maxLength={100} value={objective} onChange={event => setObjective(event.target.value)} /></label>
          <label>Outreach channel<NativeSelect size="sm" value={channel} onChange={event => setChannel(event.target.value)}>
            <NativeSelectOption>Event notice</NativeSelectOption><NativeSelectOption>Newsletter</NativeSelectOption><NativeSelectOption>Welcome email</NativeSelectOption>
          </NativeSelect></label>
        </div>
        {error ? <p role="alert" className="fwa-error">{error}</p> : null}
        <div className="fwa-actions">
          <Button type="submit" className="fwa-primary">Continue with this context</Button>
          <Button variant="outline" type="button" onClick={() => { setPhase('cancelled'); setError('') }}>Pause questions</Button>
        </div>
      </form> : null}
      {phase === 'cancelled' ? <div className="fwa-actions">
        <Button variant="outline" type="button" className="fwa-primary" onClick={() => setPhase('waiting')}>Resume questions</Button>
        <Button variant="outline" type="button" onClick={editRequest}>Change project</Button>
      </div> : null}
      {brief && phase === 'complete' ? <section className="fwa-result" aria-label="Outreach profile result">
        <h4>Outreach profile</h4>
        <dl className="fwa-facts">
          <div><dt>Organization</dt><dd>{brief.company}</dd></div><div><dt>Audience</dt><dd>{brief.audience}</dd></div>
          <div><dt>Channel</dt><dd>{brief.channel}</dd></div><div><dt>Primary action</dt><dd>{brief.objective}</dd></div>
        </dl>
        <p>{brief.channel} for {brief.audience} from {brief.company}. Ask readers to {brief.objective.toLowerCase()}.</p>
        <div className="fwa-actions">
          <Button variant="outline" type="button" onClick={() => setPhase('waiting')}>Revise the context</Button>
          <Button variant="outline" type="button" onClick={editRequest}>Change project</Button>
        </div>
      </section> : null}
    </>}
  </WorkflowPanel>
}
