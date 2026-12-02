import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Artifact } from '../artifact-patterns/surface'
import { saveFile } from '../artifact-patterns/files'
import { usePipeline } from '../approval-workflows/pipeline'

export function PromptImprover() {
  const [prompt, setPrompt] = useState('Design a sign-in screen for a seed exchange.')
  const [platform, setPlatform] = useState('Responsive web')
  const [output, setOutput] = useState('')
  return <Artifact title="UI prompt workbench"><div className="fwt-split">
    <form className="fwt-form" onSubmit={event => {
      event.preventDefault()
      if (prompt.trim()) setOutput(`# Design brief\n\n## Goal\n${prompt.trim()}\n\n## Surface\n${platform}\n\n## Interaction\n- Show the primary action before optional details.\n- Keep focus visible and associate labels with inputs.\n- Design empty, pending, error and success states.\n\n## Acceptance\nVerify the entire primary path with a keyboard and at 390 px.`)
    }}>
      <label>Original prompt<Textarea rows={5} value={prompt} onChange={event => setPrompt(event.target.value)} /></label>
      <label>Target platform<select value={platform} onChange={event => setPlatform(event.target.value)}><option>Responsive web</option><option>Mobile app</option><option>Desktop tool</option></select></label>
      <Button className="fwt-primary" type="submit" disabled={!prompt.trim()}>Expand design prompt</Button>
    </form>
    <section className="fwt-paper" aria-label="Expanded prompt"><h4>Design brief</h4><p className="fwt-prose">{output || 'Expand the prompt to create a brief.'}</p>
      {output ? <Button variant="outline" type="button" onClick={() => saveFile('design-brief.md', output, 'text/markdown')}>Download brief</Button> : null}
    </section>
  </div></Artifact>
}

const glossary = ['Accessibility', 'Writing', 'Operations', 'Research', 'Gardening']

export function ProfileEnrichment() {
  const [name, setName] = useState('Nora Park')
  const [role, setRole] = useState('Workshop coordinator')
  const [bio, setBio] = useState('I support operations, research and accessible gardening workshops.')
  const [summary, setSummary] = useState<{ heading: string; intro: string; skills: string[] }>()
  return <Artifact title="Profile enrichment"><div className="fwt-split">
    <form className="fwt-form" onSubmit={event => {
      event.preventDefault()
      const words = bio.toLowerCase()
      setSummary({ heading: name.trim() + ' · ' + role.trim(), intro: bio.trim().replaceAll(/\s+/g, ' '),
        skills: glossary.filter(skill => words.includes(skill.toLowerCase()) || (skill === 'Accessibility' && words.includes('accessible'))) })
    }}>
      <label>Full name<Input required value={name} onChange={event => setName(event.target.value)} /></label>
      <label>Professional title<Input required value={role} onChange={event => setRole(event.target.value)} /></label>
      <label>Professional biography<Textarea required rows={4} value={bio} onChange={event => setBio(event.target.value)} /></label>
      <Button type="submit" className="fwt-primary" disabled={!name.trim() || !role.trim() || !bio.trim()}>Enrich profile</Button>
    </form>
    <section className="fwt-paper" aria-label="Enriched profile">{summary ? <>
      <h4>{summary.heading}</h4><p>{summary.intro}</p>
      <p>Suggested skills · {summary.skills.join(', ') || 'No glossary terms found'}</p>
      <Button variant="outline" type="button" onClick={() => saveFile('profile.json', JSON.stringify(summary, null, 2), 'application/json')}>Export profile JSON</Button>
    </> : <p>Generate a profile to inspect its heading and suggested skills.</p>}</section>
  </div></Artifact>
}

const formPatterns = {
  'Volunteer intake': 'Full name\nEmail address\nAvailable days\nInterests',
  'Equipment request': 'Name\nEquipment\nNeeded by\nNotes',
}
export function FormGenerator() {
  const [title, setTitle] = useState('Volunteer intake')
  const [lines, setLines] = useState(formPatterns['Volunteer intake'])
  const [schema, setSchema] = useState<{ title: string; fields: string[] }>()
  const [values, setValues] = useState<Record<string, string>>({})
  const [response, setResponse] = useState<Record<string, string>>()
  const [error, setError] = useState('')
  function generate(event: FormEvent) {
    event.preventDefault()
    const fields = [...new Set(lines.split('\n').map(line => line.trim()).filter(Boolean))]
    if (!title.trim() || !fields.length || fields.length > 12) {
      setError('Use a title and one to twelve field names.')
      return
    }
    setSchema({ title: title.trim(), fields }); setValues({}); setResponse(undefined); setError('')
  }
  return <Artifact title="Form generator"><div className="fwt-split">
    <form className="fwt-form" onSubmit={generate}>
      <label>Form name<Input value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Field names, one per line<Textarea rows={5} value={lines} onChange={event => setLines(event.target.value)} /></label>
      <div className="fwt-actions">{Object.entries(formPatterns).map(([name, fields]) =>
        <Button variant="outline" type="button" key={name} onClick={() => { setTitle(name); setLines(fields) }}>{name}</Button>)}</div>
      {error ? <p role="alert">{error}</p> : null}<Button type="submit" className="fwt-primary">Generate form</Button>
    </form>
    <section className="fwt-box" aria-label="Generated form">{schema ? <form className="fwt-form" onSubmit={event => {
      event.preventDefault()
      setResponse(Object.fromEntries(schema.fields.map(field => [field, Object.hasOwn(values, field) ? values[field] : ''])))
    }}>
      <h4>{schema.title}</h4>{schema.fields.map((field, index) => <label key={field}>{field}
        <input type={/mail/i.test(field) ? 'email' : 'text'} required={index === 0} value={Object.hasOwn(values, field) ? values[field] : ''}
          onChange={event => setValues(current => ({ ...current, [field]: event.target.value }))} /></label>)}
      <Button type="submit">Save form response</Button>
    </form> : <p>Generate a form to fill it here.</p>}
    {response ? <><p role="status">Response saved locally.</p><Button variant="outline" type="button" onClick={() => saveFile('form-response.json', JSON.stringify(response, null, 2), 'application/json')}>Download response</Button></> : null}</section>
  </div></Artifact>
}

export function CampaignPlan() {
  const [goal, setGoal] = useState('Fill all available spots for the Saturday seed exchange.')
  const [channel, setChannel] = useState('Community newsletter')
  const [plan, setPlan] = useState<{ goal: string; channel: string }>()
  const flow = usePipeline()
  const running = flow.phase === 'running'
  return <Artifact title="Campaign plan and handoff">
    <form className="fwt-form" onSubmit={event => {
      event.preventDefault(); setPlan({ goal: goal.trim(), channel }); flow.setPhase('idle')
    }}>
      <div className="fwt-split"><label>Campaign objective<Input value={goal} disabled={running} onChange={event => setGoal(event.target.value)} /></label>
        <label>Outreach channel<select value={channel} disabled={running} onChange={event => setChannel(event.target.value)}><option>Community newsletter</option><option>Flyer</option><option>Volunteer email</option></select></label></div>
      <Button type="submit" className="fwt-primary" disabled={running || !goal.trim()}>Draft campaign plan</Button>
    </form>
    {plan ? <section className="fwt-box" aria-label="Campaign plan"><h4>{plan.goal}</h4><p>Channel · {plan.channel}</p>
      <ol><li>Choose an audience and one outcome.</li><li>Write a concise invitation.</li><li>Prepare the review handoff.</li></ol>
      {flow.phase === 'idle' || flow.phase === 'cancelled' ? <Button variant="outline" type="button" onClick={() => flow.begin([
        { title: 'Define the outcome', summary: plan.goal },
        { title: 'Draft the invitation', summary: `Prepare a ${plan.channel.toLowerCase()} invitation with the registration location.` },
        { title: 'Package review handoff', summary: 'Send the draft to the coordinator for review.' },
      ])}>Approve and prepare</Button> : null}
      {running ? <Button variant="outline" type="button" onClick={() => flow.setPhase('cancelled')}>Cancel preparation</Button> : null}
      {flow.phase !== 'idle' ? <p role="status">{flow.phase === 'complete' ? 'Campaign handoff ready.' : flow.phase === 'cancelled' ? 'Preparation cancelled.' : `${flow.completed} of 3 steps complete`}</p> : null}
      {flow.phase === 'complete' ? <><ul>{flow.stages.map(stage => <li key={stage.title}>{stage.summary}</li>)}</ul>
        <Button variant="outline" type="button" onClick={() => saveFile('campaign-plan.md', `# ${plan.goal}\n\n${flow.stages.map(stage => '- ' + stage.summary).join('\n')}`, 'text/markdown')}>Download campaign plan</Button></> : null}
    </section> : null}
  </Artifact>
}

const files: Record<string, string> = {
  'audience.md': 'Audience: first-time seed savers and volunteers. Focus on practical instructions.',
  'channels.md': 'Channels: neighborhood newsletter, library events page and printed signs.',
  'schedule.md': 'Schedule: send the invitation on Monday, add a reminder Friday morning.',
}

export function MarketingWorkspace() {
  const [command, setCommand] = useState('ls')
  const [history, setHistory] = useState<{ command: string; text: string }[]>([])
  function apply(event: FormEvent) {
    event.preventDefault()
    const input = command.trim()
    if (!input) return
    const path = /^readfile ([\w-]+\.md)$/.exec(input)?.[1]
    const text = input === 'ls' ? Object.keys(files).join('\n') : path && Object.hasOwn(files, path) ? files[path] : 'Use ls or readfile followed by a listed sample name.'
    setHistory(current => [...current, { command: input, text }])
  }
  return <Artifact title="Marketing notes workspace">
    <p>Read the bundled audience, channels and schedule notes.</p>
    <form className="fwt-form" onSubmit={apply}><label>Workspace command<Input value={command} onChange={event => setCommand(event.target.value)} /></label>
      <div className="fwt-actions"><Button type="submit" className="fwt-primary">Run local command</Button>
        {Object.keys(files).map(path => <Button variant="outline" key={path} type="button" onClick={() => setCommand('readfile ' + path)}>{path}</Button>)}</div></form>
    <ol className="fwp-ra-console" aria-label="Command history">{history.map((item, index) => <li key={index}>
      <strong>{item.command}</strong><p className="fwt-prose">{item.text}</p>
    </li>)}</ol>
    <Button variant="outline" type="button" disabled={!history.length} onClick={() => saveFile('workspace-notes.md', history.map(item => `## ${item.command}\n\n${item.text}`).join('\n\n'), 'text/markdown')}>Download notes</Button>
  </Artifact>
}

const questions = {
  brand: [
    { title: 'Brand identity', first: 'Organization name', second: 'Mission', preset: ['Seedworks library', 'Make garden swaps easier to join.'] },
    { title: 'Audience', first: 'Primary audience', second: 'Audience need', preset: ['First-time gardeners', 'Clear directions and a welcoming introduction.'] },
    { title: 'Position', first: 'Preferred message', second: 'Main action', preset: ['Learn from local growers', 'Reserve a workshop spot.'] },
  ],
  research: [
    { title: 'Study context', first: 'Project name', second: 'Research question', preset: ['Library sign-in', 'Where do volunteers get stuck?'] },
    { title: 'Recruitment', first: 'Participant group', second: 'Recruitment channel', preset: ['First-time volunteers', 'Orientation signup list'] },
    { title: 'Method', first: 'Study activity', second: 'Evidence to record', preset: ['Observe first check-in', 'Time taken and unclear fields.'] },
  ],
}
type Wizard = keyof typeof questions

export function PlanningWizard({ mode }: { mode: Wizard }) {
  const stages = questions[mode]
  const [active, setActive] = useState(0)
  const [answers, setAnswers] = useState(stages.map(stage => stage.preset))
  const stage = stages[active]
  const title = mode === 'brand' ? 'Brand strategy wizard' : 'User research wizard'
  function update(index: number, value: string) {
    setAnswers(items => items.map((item, step) => step === active ? item.map((text, field) => field === index ? value : text) : item))
  }
  const output = stages.map((item, index) => `## ${item.title}\n\n- ${item.first}: ${answers[index][0]}\n- ${item.second}: ${answers[index][1]}`).join('\n\n')
  return <Artifact title={title}><div className="fwt-split fwp-ra-wizard">
    <ol aria-label="Plan sections">{stages.map((section, index) => <li key={section.title}>
      <Button variant="outline" type="button" disabled={index > active} aria-current={index === active ? 'step' : undefined} onClick={() => setActive(index)}>{section.title}</Button>
    </li>)}</ol>
    {stage ? <form className="fwt-form" onSubmit={event => { event.preventDefault(); if (answers[active].every(value => value.trim())) setActive(active + 1) }}>
      <h4>{stage.title}</h4>
      <label>{stage.first}<Input value={answers[active][0]} required onChange={event => update(0, event.target.value)} /></label>
      <label>{stage.second}<Textarea rows={3} value={answers[active][1]} required onChange={event => update(1, event.target.value)} /></label>
      <div className="fwt-actions">{active > 0 ? <Button variant="outline" type="button" onClick={() => setActive(active - 1)}>Back</Button> : null}
        <Button type="submit" className="fwt-primary">{active === stages.length - 1 ? 'Build the plan' : 'Continue'}</Button></div>
    </form> : <section className="fwt-box" aria-label="Plan result"><h4>Plan ready</h4><p className="fwt-prose">{output}</p>
      <Button variant="outline" type="button" onClick={() => saveFile(mode + '-plan.md', `# ${title}\n\n${output}`, 'text/markdown')}>Download plan</Button></section>}
  </div></Artifact>
}
