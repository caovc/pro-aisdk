import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { PipelineControls, StageTimeline, usePipeline, WorkflowPanel } from './pipeline'

const siteSamples = [
  { url: 'https://seedworks.example/workshops', title: 'Seedworks library workshops', audience: 'Families and first-time gardeners', heading: 'Weekend seed exchange', action: 'Reserve a table slot' },
  { url: 'https://trailnotes.example/volunteer', title: 'Trailnotes volunteer desk', audience: 'New trail volunteers', heading: 'Join a maintenance crew', action: 'Read the orientation notes' },
]

function locateSite(raw: string) {
  try {
    const url = new URL(raw)
    if (url.username || url.password) return undefined
    return siteSamples.find(sample => sample.url === url.origin + url.pathname)
  } catch {
    return undefined
  }
}

export function UrlAnalysis() {
  const flow = usePipeline()
  const [input, setInput] = useState(siteSamples[0].url)
  const [error, setError] = useState('')
  const busy = flow.phase === 'running' || flow.phase === 'paused'

  function analyze(event: FormEvent) {
    event.preventDefault()
    const site = locateSite(input.trim())
    if (!site) {
      setError('Enter one of the sample URLs. This preview analyzes bundled pages.')
      return
    }
    setError('')
    flow.begin([
      { title: 'Load sample page', summary: site.url },
      { title: 'Read page structure', summary: site.title, evidence: ['Primary heading: ' + site.heading, 'Main action: ' + site.action] },
      { title: 'Summarize the page', summary: `${site.title} serves ${site.audience.toLowerCase()}. Its main action is “${site.action}”.` },
    ])
  }

  return <WorkflowPanel title="Website brief" status={flow.phase === 'idle' ? 'Ready for a URL' : `Analysis ${flow.phase}`}>
    <form className="fwa-form" onSubmit={analyze}>
      <label>Website URL<Input value={input} maxLength={260} inputMode="url" disabled={busy} onChange={event => setInput(event.target.value)} /></label>
      <div className="fwa-actions" role="group" aria-label="Bundled sites">{siteSamples.map(site =>
        <Button variant="outline" key={site.url} type="button" disabled={busy} onClick={() => setInput(site.url)}>{site.title}</Button>
      )}</div>
      {error ? <p role="alert" className="fwa-error">{error}</p> : null}
      <div className="fwa-actions"><Button type="submit" className="fwa-primary" disabled={busy || !input.trim()}>Start analysis</Button></div>
    </form>
    {flow.stages.length ? <StageTimeline flow={flow} label="Website analysis stages" /> : null}
    <PipelineControls flow={flow} />
    {flow.phase === 'complete' ? <section className="fwa-result" aria-label="Website analysis result">
      <h4>Page summary</h4><p>{flow.stages.at(-1)?.summary}</p>
    </section> : null}
  </WorkflowPanel>
}

const researchNotes = [
  { title: 'Orientation schedule', keywords: 'volunteer orientation readiness training',
    fact: 'Orientation sessions start at 9 am on the first Saturday of each month.', followUp: 'Confirm accessibility and session length with the lead.' },
  { title: 'Tool station clears', keywords: 'equipment tools gloves readiness',
    fact: 'The equipment desk keeps shared gloves and checked hand tools in marked bins.', followUp: 'Assign one volunteer to check damaged or missing tools.' },
  { title: 'East gate route', keywords: 'east site access gate parking',
    fact: 'The east gate connects the street entrance to the workshop without stairs.', followUp: 'Check whether temporary signage is visible from the street.' },
  { title: 'Volunteer handbook', keywords: 'volunteer access orientation',
    fact: 'New crew members should check in with the coordinator before joining a work party.', followUp: 'Have a backup contact available at the entrance.' },
]

const suggestedQueries = ['Volunteer orientation', 'Equipment readiness', 'Site access']
const plannedResearch = [
  { title: 'Collect references', summary: '' },
  { title: 'Expand findings', summary: '' },
  { title: 'Write the synthesis', summary: '' },
]

export function ResearchChain() {
  const flow = usePipeline(plannedResearch)
  const [query, setQuery] = useState(suggestedQueries[0])
  const [sourceLimit, setSourceLimit] = useState(3)
  const busy = flow.phase === 'running' || flow.phase === 'paused'

  function run(event: FormEvent) {
    event.preventDefault()
    if (!query.trim()) return
    const words = new Set(query.trim().toLowerCase().split(/[^a-z]+/).filter(word => word.length > 2))
    const matches = researchNotes.map(note => ({
      note, score: note.keywords.split(' ').filter(keyword => words.has(keyword)).length,
    })).filter(item => item.score > 0).sort((a, b) => b.score - a.score).slice(0, sourceLimit).map(item => item.note)
    const findings = matches.map(note => note.fact)
    const followups = matches.map(note => note.followUp)
    flow.begin([
      { title: 'Collect references', summary: `${matches.length} matching notebook ${matches.length === 1 ? 'entry' : 'entries'} for “${query.trim()}”.`,
        evidence: matches.map(note => note.title) },
      { title: 'Expand findings', summary: 'Add one follow-up for each source.', evidence: followups },
      { title: 'Write the synthesis', summary: findings.length ? findings.join(' ') : 'No notes matched. Try a suggested research topic.',
        evidence: followups },
    ])
  }

  return <WorkflowPanel title="Notebook research chain" status={flow.phase === 'idle' ? 'Ready for a question' : `Research ${flow.phase}`}>
    <form className="fwa-form" onSubmit={run}>
      <label>Research question<Textarea rows={2} value={query} maxLength={250} disabled={busy} onChange={event => setQuery(event.target.value)} /></label>
      <div className="fwa-actions" role="group" aria-label="Research prompts">{suggestedQueries.map(prompt =>
        <Button variant="outline" type="button" key={prompt} disabled={busy} onClick={() => setQuery(prompt)}>{prompt}</Button>
      )}</div>
      <details className="fwa-details"><summary>Research settings</summary>
        <label>Maximum sources<select value={sourceLimit} disabled={busy} onChange={event => setSourceLimit(Number(event.target.value))}>
          {[1, 2, 3].map(value => <option key={value}>{value}</option>)}
        </select></label>
      </details>
      <div className="fwa-actions"><Button type="submit" className="fwa-primary" disabled={busy || !query.trim()}>Start research</Button></div>
    </form>
    {flow.stages.length ? <StageTimeline flow={flow} label="Research chain" /> : null}
    <PipelineControls flow={flow} />
    {flow.phase === 'complete' ? <section className="fwa-result" aria-label="Research result">
      <h4>Synthesis</h4><p>{flow.stages.at(-1)?.summary}</p>
      {flow.stages.at(-1)?.evidence?.length ? <ul>{flow.stages.at(-1)?.evidence?.map(note => <li key={note}>{note}</li>)}</ul> : null}
    </section> : null}
  </WorkflowPanel>
}

export { locateSite, siteSamples }
