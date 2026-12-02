import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useEffect, useId, useRef, useState } from 'react'
import type { DemoEntry } from '../catalog-types'
import { Card, Segments, Switch, useLocal } from './ui'

const sources = [
  { title: 'Field notes', tag: 'Documents', answer: 'The review starts with the three annotated proofs from the previous shift.' },
  { title: 'Release tracker', tag: 'Tasks', answer: 'The tracker lists two import checks awaiting review.' },
  { title: 'Team handbook', tag: 'Notebooks', answer: 'The handoff owner collects review results before marking the release ready.' },
  { title: 'Finance receipts', tag: 'Restricted', answer: '' },
]
function ConnectorSetup() {
  const [enabled, setEnabled] = useLocal<string[]>('onboarding-connectors', ['Field notes'])
  const [selected, setSelected] = useState('Field notes')
  const [answer, setAnswer] = useState('')
  const [draft, setDraft] = useState('What should we review?')
  const [notice, setNotice] = useState('')
  return <Card title="Connect your sample sources">
    <p>Choose what this preview can read when you ask a question.</p>
    <ul className="fww-list">
      {sources.map((source) => <li key={source.title} className="fww-stack">
        <div className="fww-row fww-between">
          <span><strong>{source.title}</strong><small className="fww-subtext">{source.tag}</small></span>
          <Button variant="outline" type="button" disabled={!source.answer} onClick={() => {
            const connected = enabled.includes(source.title)
            setEnabled(connected ? enabled.filter((item) => item !== source.title) : [...enabled, source.title])
            setSelected(connected ? '' : source.title)
            setAnswer('')
            setNotice('')
          }}>{source.answer ? enabled.includes(source.title) ? 'Disconnect ' + source.title : 'Connect ' + source.title : 'Admin required'}</Button>
        </div>
        {enabled.includes(source.title) ? <Button variant="ghost" className="fww-list-button" aria-pressed={selected === source.title} onClick={() => { setSelected(source.title); setAnswer('') }}>Try {source.title}</Button> : null}
      </li>)}
    </ul>
    {selected && enabled.includes(selected) ? <form className="fww-row fww-input-row" onSubmit={(event) => {
      event.preventDefault()
      if (!draft.trim()) return
      const current = sources.find((source) => source.title === selected)
      setAnswer(current ? `${current.title} · ${current.answer}` : '')
    }}>
      <Input value={draft} aria-label="Sample source question" onChange={(event) => setDraft(event.target.value)} />
      <Button type="submit" disabled={!draft.trim()}>Ask locally</Button>
    </form> : null}
    {answer ? <p className="fww-result" role="status">{answer}</p> : null}
    <div className="fww-row fww-between"><small>{enabled.length} connected</small><Button variant="outline" className="fww-primary" disabled={!enabled.length} onClick={() => setNotice('Local connector selection saved.')}>Continue</Button></div>
    {notice ? <small role="status">{notice}</small> : null}
  </Card>
}

function SignUpCard() {
  const [stage, setStage] = useState<'email' | 'code' | 'done'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [notice, setNotice] = useState('')
  return <Card title="Create a sample account" tools={<small>Local preview</small>}>
    {stage === 'email' ? <>
      <p className="fww-panel">Saved draft · What still blocks the release handoff?</p>
      <div className="fww-stack">
        {['Workspace identity', 'Studio account', 'Team directory'].map((name) => <Button variant="outline" key={name} className="fww-list-button" type="button" onClick={() => {
          setEmail('lee@fieldwork.example')
          setStage('done')
          setNotice(name + ' selected for this preview.')
        }}>Continue with {name}</Button>)}
      </div>
      <form className="fww-stack" onSubmit={(event) => { event.preventDefault(); if (email.trim()) setStage('code') }}>
        <label>Email address<Input type="email" value={email} required onChange={(event) => setEmail(event.target.value)} /></label>
        <Button className="fww-primary" type="submit">Continue with email</Button>
      </form>
    </> : stage === 'code' ? <form className="fww-stack" onSubmit={(event) => {
      event.preventDefault()
      if (code !== '147258') { setNotice('Use the sample code displayed below.'); return }
      setStage('done')
      setNotice('Email confirmed in this preview.')
    }}>
      <label>Confirmation code<Input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} required onChange={(event) => setCode(event.target.value)} /></label>
      <small>Sample code · 147258</small>
      <Button className="fww-primary" type="submit">Confirm email</Button>
    </form> : <p className="fww-result">Sample account ready for {email}.</p>}
    {notice ? <p role="status">{notice}</p> : null}
    {stage !== 'email' ? <Button variant="outline" type="button" onClick={() => { setStage('email'); setNotice(''); setCode(''); setEmail('') }}>Start over</Button> : null}
  </Card>
}

const roles = [
  ['Delivery', 'Ship and validate a release'],
  ['Studio', 'Review creative material'],
  ['Operations', 'Keep the workspace organized'],
  ['Research', 'Collect and verify notes'],
]
function RoleGoalPicker() {
  const [role, setRole] = useState('')
  const [goal, setGoal] = useState('')
  const [step, setStep] = useState(1)
  const [saved, setSaved] = useLocal('onboarding-role', '')
  return <Card title="Set up your work" tools={<small>{Math.min(step, 2)} / 2</small>}>
    {step === 1 ? <fieldset><legend>What work do you do?</legend>{roles.map(([id, detail]) => (
      <label className="fww-row fww-between fww-option" key={id}><span><strong>{id}</strong><small className="fww-subtext">{detail}</small></span><input name="fieldwork-role" type="radio" checked={role === id} onChange={() => setRole(id)} /></label>
    ))}</fieldset> : step === 2 ? <fieldset><legend>Choose your first goal</legend>
      {['Prepare a checklist', 'Review source material', 'Send a team update'].map((item) => <label className="fww-row fww-between fww-option" key={item}>{item}<input name="fieldwork-goal" type="radio" checked={goal === item} onChange={() => setGoal(item)} /></label>)}
    </fieldset> : <output className="fww-result">{saved || 'Setup skipped.'}</output>}
    <div className="fww-row">
      {step === 1 ? <><Button variant="outline" type="button" onClick={() => { setSaved(''); setStep(3) }}>Skip setup</Button><Button variant="outline" className="fww-primary" disabled={!role} onClick={() => setStep(2)}>Continue</Button></> : step === 2 ? <>
        <Button variant="outline" onClick={() => setStep(1)}>Back</Button><Button variant="outline" className="fww-primary" disabled={!goal} onClick={() => { setSaved(role + ' · ' + goal); setStep(3) }}>Save setup</Button>
      </> : <Button variant="outline" onClick={() => setStep(1)}>Edit setup</Button>}
    </div>
  </Card>
}

const setupSteps = [
  ['Name your workspace', 'Save a workspace name in the example.'],
  ['Connect a source', 'Connect the local handbook so your first question has context.'],
  ['Ask a question', 'Try a prompt in the sample workspace.'],
  ['Meet your teammate', 'Prepare a sample invitation.'],
]
const checklistModes = ['Getting started', 'Retry needed', 'Last step'] as const

function SetupChecklist() {
  const [mode, setMode] = useState<typeof checklistModes[number]>('Getting started')
  const [completed, setCompleted] = useLocal<number[]>('setup-checklist', [0])
  const [open, setOpen] = useState(true)
  const active = setupSteps.findIndex((_, index) => !completed.includes(index))
  return <div className="fww-standalone fww-stack">
    <Segments label="Checklist example" items={checklistModes} selected={mode} onSelect={(item) => {
      setMode(item); setCompleted(item === 'Last step' ? [0, 1, 2] : [0]); setOpen(true)
    }} />
    <Card title="Finish workspace setup" tools={<Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Collapse' : 'Expand'}</Button>}>
      <div className="fww-row"><progress value={completed.length} max={setupSteps.length} aria-label="Setup progress"/><small>{completed.length} of {setupSteps.length} complete</small></div>
      {open ? <ol className="fww-list">{setupSteps.map(([name, detail], index) => <li key={name} className="fww-stack">
        <div className="fww-row fww-between"><strong>{name}</strong><small>{completed.includes(index) ? 'Complete' : index === active ? 'Current' : 'Upcoming'}</small></div>
        {index === active ? <div className="fww-panel fww-stack"><p>{detail}</p>{mode === 'Retry needed' && index === 1 ? <p className="fww-error">The first sample connection failed.</p> : null}
          <Button variant="outline" className="fww-primary" onClick={() => { setCompleted((previous) => [...previous, index]); if (mode === 'Retry needed') setMode('Getting started') }}>{mode === 'Retry needed' && index === 1 ? 'Retry connection' : 'Complete step'}</Button>
        </div> : null}
      </li>)}</ol> : null}
    </Card>
  </div>
}

const consentViews = ['First use','Workspace policy','Updated terms'] as const
function TermsConsent() {
  const [mode, setMode] = useState<typeof consentViews[number]>('First use')
  const [training, setTraining] = useLocal('sample-training-ok', false)
  const [confirmed, setConfirmed] = useState(false)
  const [consented, setConsented] = useLocal('sample-terms', false)
  const policy = mode === 'Workspace policy'
  return <div className="fww-standalone fww-stack">
    <Segments label="Consent scenario" items={consentViews} selected={mode} onSelect={(item) => { setMode(item); setConfirmed(false); setConsented(false) }} />
    <Card title={mode === 'Updated terms' ? 'Review the latest terms' : 'Before you continue'}>
      <p>AI output can contain errors. Review the result before acting on it.</p>
      <Switch label="Allow sample training" enabled={!policy && training} onChange={setTraining} disabled={policy} detail={policy ? 'The workspace policy disables this setting.' : 'This preference applies to the example only.'} />
      <label className="fww-row"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />I confirm I meet the age requirement</label>
      <details><summary>Read the example terms</summary><p>This local preview stores the consent choice only on this browser.</p></details>
      <div className="fww-row fww-between"><Button variant="outline" onClick={() => { setConfirmed(false); setConsented(false) }}>Reset consent</Button>
        <Button variant="outline" type="button" className="fww-primary" disabled={!confirmed || consented} onClick={() => setConsented(true)}>Agree and continue</Button></div>
      {consented ? <p role="status">Consent recorded for this preview.</p> : null}
    </Card>
  </div>
}

const tour = [
  { title:'Review before sending', text:'Open the review card to see the pending change and its source.', labels:['Draft', 'Review', 'Ready'] },
  { title:'Keep sources close', text:'Open your handbook and the source summary beside the answer.', labels:['Handbook', 'Tracker', 'Notes'] },
  { title:'Run on a schedule', text:'Set a cadence and inspect what will happen during the next sample run.', labels:['Monday', 'Thursday', 'Paused'] },
]
function WhatsNewDialog() {
  const [shown, setShown] = useState(false)
  const [slide, setSlide] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (shown && !dialog.current?.open) dialog.current?.showModal() }, [shown])
  const current = tour[slide]
  const content = <div className="fww-tour fww-stack">
    <div className="fww-tour-visual" aria-hidden="true">{current.labels.map((label, index) => <div key={label} style={{ opacity: 1 - index * .13 }}>{label}</div>)}</div>
    <small>{slide + 1} / {tour.length}</small><h4>{current.title}</h4><p>{current.text}</p>
    <div className="fww-row fww-between"><Button variant="outline" type="button" disabled={!slide} onClick={() => setSlide(slide - 1)}>Previous</Button>
      <Button variant="outline" type="button" className="fww-primary" onClick={() => {
        if (slide < tour.length - 1) setSlide(slide + 1)
        else if (shown) dialog.current?.close()
        else setSlide(0)
      }}>{slide < tour.length - 1 ? 'Next update' : shown ? 'Done' : 'Replay updates'}</Button></div>
  </div>
  return <Card title="Product tour" tools={<Button variant="outline" type="button" onClick={() => setShown(true)}>Open as dialog</Button>}>
    {shown ? <dialog ref={dialog} className="fww-dialog fww-stack" aria-label="Product tour" onClose={() => setShown(false)}>
      <div className="fww-row fww-between"><strong>What’s changed</strong><Button variant="outline" type="button" onClick={() => dialog.current?.close()}>Close</Button></div>{content}
    </dialog> : content}
  </Card>
}

function WorkspaceCreate() {
  const [name, setName] = useState('Birch Studio')
  const [address, setAddress] = useState('birch-studio')
  const [region, setRegion] = useState<'Europe'|'North America'|'Asia Pacific'>('Europe')
  const [open, setOpen] = useState(false)
  const [logo, setLogo] = useState<File>()
  const [url, setUrl] = useState('')
  const [notice, setNotice] = useState('')
  const [created, setCreated] = useLocal('created-workspace', '')
  const valid = /^[a-z][a-z0-9-]{2,39}$/.test(address) && !['fieldwork', 'studio'].includes(address)
  useEffect(() => {
    if (!logo) return
    const next = URL.createObjectURL(logo)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [logo])
  return <Card title="Name a sample workspace">
    <form className="fww-stack" onSubmit={(event) => {
      event.preventDefault()
      if (!name.trim() || !valid) return
      setCreated(`${name.trim()} · ${address} · ${region}${open ? ' · Team join enabled' : ''}`)
    }}>
      <div className="fww-row">
        {logo && url ? <img className="fww-avatar" src={url} alt="Workspace logo" /> : <span className="fww-avatar">{name.trim().charAt(0) || 'W'}</span>}
        <label>Workspace logo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
          const file = event.target.files?.[0]
          if (file && file.size <= 1048576 && ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setLogo(file); setNotice('Logo ready.') }
          else if (file) setNotice('Choose PNG, JPEG, or WebP up to 1 MB.')
        }} /></label>
      </div>
      <label>Workspace name<Input value={name} maxLength={70} onChange={(event) => setName(event.target.value)} /></label>
      <label>Workspace address<Input value={address} maxLength={40} onChange={(event) => setAddress(event.target.value.toLowerCase())} /></label>
      <small className={valid ? '' : 'fww-error'}>{valid ? 'Address available in this sample' : 'Choose a name that starts with a letter and uses a–z, digits or hyphens.'}</small>
      <Segments label="Data region" items={['Europe','North America','Asia Pacific']} selected={region} onSelect={setRegion} />
      <Switch label="Allow teammates to join" enabled={open} onChange={setOpen} />
      <Button className="fww-primary" type="submit" disabled={!name.trim() || !valid}>Create workspace</Button>
    </form>
    {notice ? <small role="status">{notice}</small> : null}
    {created ? <p className="fww-result" role="status">Workspace saved · {created}</p> : null}
  </Card>
}

function WhatsNew() {
  const [selected, setSelected] = useState<number>()
  const [hidden, setHidden] = useLocal('whats-new-dismissed', false)
  const releases = [
    ['Resume unfinished work', 'A paused sample run preserves its output and pending question.'],
    ['Share a local transcript', 'Choose which messages to include before copying a transcript.'],
    ['Review a scheduled run', 'Preview a run interval and pause the sample from task settings.'],
  ]
  return <Card title="Release notes" tools={<Button variant="outline" onClick={() => setHidden(!hidden)}>{hidden ? 'Show updates' : 'Dismiss updates'}</Button>}>
    {hidden ? <p>Updates dismissed in this browser.</p> : <>
      <ul className="fww-list">{releases.map(([title, detail], index) => <li key={title} className="fww-stack">
        <Button variant="outline" className="fww-list-button" aria-expanded={selected === index} onClick={() => setSelected(index === selected ? undefined : index)}><strong>{title}</strong><span aria-hidden="true">›</span></Button>
        {selected === index ? <p>{detail}</p> : null}
      </li>)}</ul>
      <a className="fww-link" href="#scheduled-tasks">Open scheduled tasks</a>
    </>}
  </Card>
}

export const onboardingEntries: DemoEntry[] = [
  { id:'connector-setup', title:'Connect sample sources', description:'Connect, query and disconnect original sample documents.', Demo:ConnectorSetup },
  { id:'sign-up-card', title:'Sample sign-up', description:'Choose a local identity or enter a sample confirmation code.', Demo:SignUpCard },
  { id:'role-goal-picker', title:'Role and goal setup', description:'Choose the kind of work you do and set a first goal.', Demo:RoleGoalPicker },
  { id:'setup-checklist', title:'Workspace setup checklist', description:'Complete setup steps and recover a failed example.', Demo:SetupChecklist },
  { id:'terms-consent', title:'Consent and workspace policy', description:'Explore consent choices with a workspace policy and updated terms.', Demo:TermsConsent },
  { id:'openai-whats-new-dialog', title:'Product update tour', description:'Browse visual release updates in an accessible local dialog.', Demo:WhatsNewDialog },
  { id:'workspace-create', title:'Create a sample workspace', description:'Set a name, address, logo and data region for a local sample.', Demo:WorkspaceCreate },
  { id:'whats-new', title:'Release updates card', description:'Read individual updates and open a related sample workflow.', Demo:WhatsNew },
]
