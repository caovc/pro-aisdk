import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { useEffect, useRef, useState } from 'react'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { usePlanningRecord } from '../planning/record'
import { fetchBrief, readMarkup, rememberedSite, rememberSite, webAddress, type SiteBrief } from './site-brief'
import type { FormEvent } from 'react'
import { PipelineControls, StageTimeline, usePipeline, WorkflowPanel } from './pipeline'

const siteSamples:SiteBrief[] = [
  { url: 'https://seedworks.example/workshops', title: 'Seedworks library workshops', audience: 'Families and first-time gardeners', heading: 'Weekend seed exchange', action: 'Reserve a table slot' },
  { url: 'https://trailnotes.example/volunteer', title: 'Trailnotes volunteer desk', audience: 'New trail volunteers', heading: 'Join a maintenance crew', action: 'Read the orientation notes' },
]

function locateSite(raw: string) {
  try {
    const url = new URL(raw)
    if (url.username || url.password) return undefined
    return siteSamples.find(sample => sample.url === url.origin + url.pathname) || rememberedSite(raw)
  } catch {
    return undefined
  }
}

export function UrlAnalysis() {
  const flow = usePipeline('web')
  const [input, setInput] = useState(siteSamples[0].url)
  const [error, setError] = useState('')
  const [reading,setReading] = useState(false)
  const [markup,setMarkup] = useState('')
  const controller=useRef<AbortController | null>(null)
  useEffect(()=>()=>{ controller.current?.abort();controller.current=null },[])
  const busy = reading || flow.phase === 'running' || flow.phase === 'paused'

  function report(site:SiteBrief, origin:string) {
    rememberSite(site)
    const summary=site.description || (site.audience ? site.title+' serves '+site.audience.toLowerCase()+'.' : site.title+' opens with “'+site.heading+'”.')
    flow.begin([
      {title:origin,summary:site.url},
      {title:'Read page structure',summary:site.title,evidence:[...(site.headings||[site.heading]).map(h=>'Heading: '+h),...(site.action?['Main action: '+site.action]:[])]},
      {title:'Summarize the page',summary:summary+(site.action?' Its main action is “'+site.action+'”.':'')},
    ])
    setError('')
  }
  async function analyze(event: FormEvent) {
    event.preventDefault()
    let url:string
    try { url=webAddress(input.trim()) } catch { setError('Enter an HTTP or HTTPS website URL without credentials.');return }
    const sample=siteSamples.find(site=>site.url===url)
    if(sample){report(sample,'Load sample page');return}
    if(new URL(url).hostname.endsWith('.example')){
      setError('This example URL has no bundled page. Choose a sample or import the page HTML.');return
    }
    const request=new AbortController()
    controller.current=request
    setReading(true);setError('')
    const timeout=window.setTimeout(()=>request.abort(),10000)
    try { const site=await fetchBrief(url,request.signal); if(controller.current===request)report(site,'Fetch website') }
    catch(e) { if(controller.current===request)setError(e instanceof TypeError?'The browser could not fetch this site. Import the HTML when cross-origin access is unavailable.':request.signal.aborted?'Page request timed out or was cancelled.':(e as Error).message) }
    finally{ clearTimeout(timeout);if(controller.current===request){controller.current=null;setReading(false)} }
  }
  function importPage(html:string) {
    try {report(readMarkup(html,webAddress(input.trim())),'Read imported HTML')}
    catch(e){setError((e as Error).message)}
  }

  return <WorkflowPanel title="Website brief" status={flow.phase === 'idle' ? 'Ready for a URL' : `Analysis ${flow.phase}`}>
    <form className="fwa-form fwa-website-form" onSubmit={analyze}>
      <label>Website URL<Input value={input} maxLength={260} inputMode="url" disabled={busy} onChange={event => setInput(event.target.value)} /></label>
      <div className="fwa-actions" role="group" aria-label="Bundled sites">{siteSamples.map(site =>
        <Button variant="outline" key={site.url} type="button" disabled={busy} onClick={() => setInput(site.url)}>{site.title}</Button>
      )}</div>
      {error ? <p role="alert" className="fwa-error">{error}</p> : null}
      <div className="fwa-actions"><Button type="submit" className="fwa-primary" disabled={busy || !input.trim()}>Start analysis</Button></div>
    </form>
    {reading && <Button variant="outline" onClick={()=>controller.current?.abort()}>Cancel fetch</Button>}
    <details className="fwa-details"><summary>Import page HTML</summary>
      <label>Page HTML<Textarea value={markup} disabled={busy} rows={4} onChange={e=>setMarkup(e.target.value)}/></label>
      <label>HTML file<input type="file" disabled={busy} accept=".html,.htm,text/html" onChange={async e=>{
        const file=e.currentTarget.files?.[0];e.currentTarget.value=''
        if(!file)return
        if(file.size>600*1024){setError('Use an HTML document under 600 KiB.');return}
        try {importPage(await file.text())}catch {setError('The HTML file could not be read.')}
      }}/></label>
      <Button variant="outline" disabled={busy||!markup.trim()} onClick={()=>importPage(markup)}>Analyze pasted HTML</Button>
    </details>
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
  const flow = usePipeline('research', plannedResearch)
  const [{query,sourceLimit,notes},save,inputsReady] = usePlanningRecord('research.inputs', {query:suggestedQueries[0],sourceLimit:3,notes:[] as typeof researchNotes})
  const setQuery=(query:string)=>save(current=>({...current,query}))
  const setSourceLimit=(sourceLimit:number)=>save(current=>({...current,sourceLimit}))
  const [noteTitle,setNoteTitle]=useState('')
  const [noteBody,setNoteBody]=useState('')
  const [notice,setNotice]=useState('')
  function addNote(title:string,body:string) {
    const name=title.trim().slice(0,100)
    const fact=body.trim().slice(0,12000)
    if(!name||!fact){setNotice('Provide a source title and text.');return}
    const note={title:name,fact,keywords:(name+' '+fact).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(' '),followUp:'Verify the passage in '+name+'.'}
    save(current=>({...current,notes:[...current.notes.filter(n=>n.title!==name),note]}))
    setNotice('Saved '+name+'.');setNoteBody('');setNoteTitle('')
  }
  const busy = flow.phase === 'running' || flow.phase === 'paused'

  function run(event: FormEvent) {
    event.preventDefault()
    if (!query.trim()) return
    const words = new Set(query.trim().toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 1))
    const matches = [...notes,...researchNotes].map(note => ({
      note, score: [...words].filter(keyword => note.keywords.split(' ').includes(keyword)).length,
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

  if(!inputsReady)return <WorkflowPanel title="Notebook research chain" status="Restoring notebook">{null}</WorkflowPanel>
  return <WorkflowPanel title="Notebook research chain" status={flow.phase === 'idle' ? 'Ready for a question' : `Research ${flow.phase}`}>
    <form className="fwa-form" onSubmit={run}>
      <label>Research question<Textarea rows={2} value={query} maxLength={250} disabled={busy} onChange={event => setQuery(event.target.value)} /></label>
      <div className="fwa-actions" role="group" aria-label="Research prompts">{suggestedQueries.map(prompt =>
        <Button variant="outline" type="button" key={prompt} disabled={busy} onClick={() => setQuery(prompt)}>{prompt}</Button>
      )}</div>
      <details className="fwa-details"><summary>Research settings</summary>
        <label>Maximum sources<NativeSelect size="sm" value={sourceLimit} disabled={busy} onChange={event => setSourceLimit(Number(event.target.value))}>
          {[1, 2, 3].map(value => <NativeSelectOption key={value}>{value}</NativeSelectOption>)}
        </NativeSelect></label>
      </details>
      <div className="fwa-actions"><Button type="submit" className="fwa-primary" disabled={busy || !query.trim()}>Start research</Button></div>
    </form>
    <details className="fwa-details"><summary>Notebook sources · {notes.length + researchNotes.length}</summary>
      <label>Source title<Input value={noteTitle} disabled={busy} maxLength={100} onChange={e=>setNoteTitle(e.target.value)}/></label>
      <label>Source text<Textarea value={noteBody} disabled={busy} maxLength={12000} rows={3} onChange={e=>setNoteBody(e.target.value)}/></label>
      <Button variant="outline" disabled={busy||!noteTitle.trim()||!noteBody.trim()} onClick={()=>addNote(noteTitle,noteBody)}>Save source</Button>
      <label>Import text file<input type="file" accept=".txt,.md,text/plain,text/markdown" disabled={busy} onChange={async e=>{
        const file=e.currentTarget.files?.[0];e.currentTarget.value='';if(!file)return
        if(file.size>12000){setNotice('Choose a text file under 12 KB.');return}
        try {addNote(file.name,await file.text())}catch{setNotice('The text file could not be read.')}
      }}/></label>
      {notes.length>0&&<ul>{notes.map(n=><li key={n.title}>{n.title} <Button variant="ghost" size="xs" disabled={busy} aria-label={'Remove '+n.title} onClick={()=>save(current=>({...current,notes:current.notes.filter(v=>v.title!==n.title)}))}>Remove</Button></li>)}</ul>}
      {notice&&<p role="status">{notice}</p>}
    </details>
    {flow.stages.length ? <StageTimeline flow={flow} label="Research chain" /> : null}
    <PipelineControls flow={flow} />
    {flow.phase === 'complete' ? <section className="fwa-result" aria-label="Research result">
      <h4>Synthesis</h4><p>{flow.stages.at(-1)?.summary}</p>
      {flow.stages.at(-1)?.evidence?.length ? <ul>{flow.stages.at(-1)?.evidence?.map(note => <li key={note}>{note}</li>)}</ul> : null}
    </section> : null}
  </WorkflowPanel>
}

export { locateSite, siteSamples }
