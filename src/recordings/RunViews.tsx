import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { StepReceipt } from './StepReceipt'
import { meterExample, readStepMeter } from './step-meter'
import { captureMeterSteps } from './meter-fixture'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import { readUsageReceipt, type UsageReceipt } from './receipt'
import { CaptureControls, useRecordings } from './live'
import { Input } from '../ui/input'
import { useRef, useState } from 'react'
import { Notebook, downloadJson } from '../observability/surface'
import { exampleRuns, hasFailure, spanCost, summarize, type RunRecord, type Span } from './records'
import '../observability/observability.css'
import './recordings.css'

const usd = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', minimumFractionDigits:5, maximumFractionDigits:5})

export function RunReceipt({runs = exampleRuns}: {runs?: RunRecord[]}) {
  const [mode,setMode] = useState('One model')
  const [stepData,setStepData] = useState<unknown>()
  const [busy,setBusy] = useState(false)
  const oldRun = runs.find(run=>run.id===mode)
  const [usage,setUsage] = useState<UsageReceipt | null>(null)
  const [message,setMessage] = useState('')
  const loadId = useRef(0)
  async function load(file?:File) {
    if (!file) return
    const ticket = ++loadId.current
    try {
      if (file.size > 256 * 1024) throw new Error('Choose a JSON receipt under 256 KiB.')
      const data = JSON.parse(await file.text())
      if (Array.isArray(data?.steps)) {
        readStepMeter(data)
        if (ticket !== loadId.current) return
        setStepData(data); setUsage(null); setMode('Captured steps'); setMessage('Imported SDK steps.'); return
      }
      const receipt = readUsageReceipt(data)
      if (ticket !== loadId.current) return
      setUsage(receipt); setMode('Imported usage'); setMessage('Imported ' + receipt.model)
    } catch (error) { if (ticket === loadId.current) setMessage(error instanceof Error ? error.message : 'Invalid receipt.') }
  }
  return <Notebook title="Run receipt" context={mode==='Imported usage' || mode==='Captured steps' ? 'SDK usage' : 'Recorded fixture · USD estimate'}>
    <label className="rec-meter-selector">Run<NativeSelect value={mode} onChange={e=>{loadId.current++;setMode(e.target.value);setMessage('')}}>
      {['One model','Routed models','No prices',...(stepData ? ['Captured steps'] : []),...(usage ? ['Imported usage'] : [])].map(m=><NativeSelectOption key={m}>{m}</NativeSelectOption>)}
      {runs.map(run=><NativeSelectOption value={run.id} key={run.id}>{run.id} · {run.task}</NativeSelectOption>)}
    </NativeSelect></label>
    {mode==='Imported usage' && usage ? <><div className="rec-watermark"><strong>{usage.totalCost === null ? 'Cost unreported' : usd.format(usage.totalCost)}</strong><span>{(usage.inputTokens+usage.outputTokens).toLocaleString('en-US')} tokens · {usage.model}</span></div>
      <div className="rec-token-bar" aria-hidden="true">{usage.categories.map(row=><i key={row.label} style={{flex:row.tokens}}/>)}</div>
      <dl className="rec-categories">{usage.categories.map(row=><div key={row.label}><dt>{row.label}</dt><dd>{row.tokens.toLocaleString('en-US')}</dd></div>)}</dl>
      <div className="fwo-actions"><Button variant="outline" onClick={()=>downloadJson('imported-usage-receipt.json', {model:usage.model,totalCost:usage.totalCost ?? undefined,inputTokens:usage.inputTokens,outputTokens:usage.outputTokens,inputTokenDetails:{cacheReadTokens:usage.categories[1].tokens,cacheWriteTokens:usage.categories[2].tokens},outputTokenDetails:{reasoningTokens:usage.categories[4].tokens}})}>Export receipt</Button>
      <Button variant="ghost" onClick={()=>{setUsage(null);setMode('One model');setMessage('')}}>View sample runs</Button></div></> :
    oldRun ? (()=>{
      const run = oldRun
      const receipt = summarize(run)
      return <>
        <dl className="rec-metrics">
          <div><dt>Total cost</dt><dd>{usd.format(receipt.cost)}</dd></div>
          <div><dt>Tokens</dt><dd>{receipt.tokens.toLocaleString('en-US')}</dd></div>
          <div><dt>Duration</dt><dd>{receipt.durationMs} ms</dd></div>
        </dl>
        <div className="rec-token-bar" aria-hidden="true">{(['input','output'] as const).map(kind=><i key={kind} style={{flex:run.spans.reduce((sum,span)=>sum+(span.request?.[kind] ?? 0),0)}}/>)}</div>
        <div className="rec-token-key">{(['input','output'] as const).map(kind=><span key={kind}>{kind} · {run.spans.reduce((sum,span)=>sum+(span.request?.[kind] ?? 0),0).toLocaleString('en-US')}</span>)}</div>
        <div className="rec-cost-lines">{run.spans.filter(span => span.request).map(span => <div className="rec-line" key={span.id}>
          <span>{span.label} <small>{span.request!.provider}</small></span><meter aria-label={span.label+' cost fraction'} min={0} max={receipt.cost||1} value={spanCost(span)}/><strong>{usd.format(spanCost(span))}</strong>
        </div>)}</div>
        <Button variant="outline" onClick={() => downloadJson(run.id + '-receipt.json', {run, receipt, currency:'USD'})}>Export receipt</Button>
      </>
    })() : <StepReceipt key={mode} data={mode==='Captured steps' ? stepData : meterExample(mode)}/>}
    <Button size="sm" variant="ghost" disabled={busy} onClick={async()=>{
      const ticket=++loadId.current
      setBusy(true)
      try {
        const result=await captureMeterSteps()
        if(ticket===loadId.current){setStepData(result);setMode('Captured steps');setMessage('Captured two local AI SDK model steps.')}
      } catch {if(ticket===loadId.current)setMessage('The SDK step capture did not finish.')}
      finally{setBusy(false)}
    }}>Capture SDK step usage</Button>
    <details className="fwo-details"><summary>Import SDK usage</summary><label>Usage JSON<Input type="file" accept=".json,application/json" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void load(file)}}/></label><small>AI SDK steps with model rates in USD per million tokens, a single usage result, or a Gateway spend row.</small></details>
    {message && <small role="status">{message}</small>}
  </Notebook>
}

function Timeline({run}: {run: RunRecord}) {
  const [id,setId] = useState((run.spans.find(hasFailure) ?? run.spans[0])?.id)
  const [tab,setTab] = useState('Output')
  const selected = run.spans.find(span=>span.id === id)
  if (!selected) return <p>No spans in this run.</p>
  const duration = summarize(run).durationMs || 1
  const request = selected.request
  const payload = tab === 'Output' ? selected.output ?? (request ? {status:request.status, outputTokens:request.output, summary:selected.detail} : {summary:selected.detail})
    : selected.input ?? (request ? {provider:request.provider, inputTokens:request.input} : {step:selected.id})
  const percent = (span:Span) => `${(span.durationMs / duration * 100).toFixed(1)}%`
  return <div className="rec-waterfall">
    <div className="rec-watermark"><strong>{duration} <small>ms</small></strong><span>{run.spans.length} spans · selected step {percent(selected)}</span></div>
    <ol className="rec-timeline">{run.spans.map(span=><li key={span.id}>
      <Button variant="ghost" type="button" aria-pressed={span.id === selected.id} onClick={()=>setId(span.id)}>
        <strong className={span.parentId ? 'rec-nested' : ''}>{span.parentId && '↳ '}{span.label}</strong>
        <span className="rec-track" aria-hidden="true"><i style={{left:(100*span.startMs/duration)+'%',width:percent(span)}} data-error={hasFailure(span)}/></span>
        <small>{span.durationMs} ms</small>
      </Button>
    </li>)}</ol>
    <div className="rec-inspector"><strong>{selected.label} · {hasFailure(selected)?'Failed':'Completed'}</strong>
      <p>{selected.detail}</p><small>Start +{selected.startMs} ms · End +{selected.startMs + selected.durationMs} ms</small>
      <div className="rec-segments" aria-label="Span payload">{['Input','Output'].map(name=><Button size="xs" variant="ghost" key={name} aria-pressed={tab===name} onClick={()=>setTab(name)}>{name}</Button>)}</div>
      <pre>{JSON.stringify(payload, null, 2)}</pre></div>
  </div>
}
export function TraceViewer({runs = exampleRuns}: {runs?: RunRecord[]}) {
  const live = useRecordings()
  const all = [...live.runs, ...runs]
  const [id,setId] = useState(all[0]?.id)
  const selected = all.find(run=>run.id === id) ?? all[0]
  return <Notebook title="Trace timeline" context="Span waterfall">
    <label>Run<select value={selected?.id ?? ''} onChange={event => setId(event.target.value)}>{all.map(run => <option key={run.id} value={run.id}>{run.task} · {run.id}</option>)}</select></label>
    {selected && <Timeline key={selected.id} run={selected}/>}
    <CaptureControls live={live} onRun={run=>setId(run.id)}/>
  </Notebook>
}

export function RunLog({runs = exampleRuns}: {runs?: RunRecord[]}) {
  const [query,setQuery] = useState('')
  const [status,setStatus] = useState('All')
  const [sort,setSort] = useState('Recorded order')
  const [id,setId] = useState('')
  const live = useRecordings()
  const rows = [...live.runs, ...runs].map(run=>({run, summary:summarize(run)})).filter(({run,summary})=>
    (status === 'All' || status === summary.status) && (run.id+' '+run.task).toLowerCase().includes(query.trim().toLowerCase()))
  if (sort === 'Longest first') rows.sort((a,b)=>b.summary.durationMs-a.summary.durationMs)
  const selected = rows.find(row=>row.run.id === id) ?? rows[0]
  return <Notebook title="Run ledger" context="Run history">
    <div className="rec-filters"><label>Search runs<Input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Task name or run ID"/></label>
      <label>Run status<select value={status} onChange={e=>setStatus(e.target.value)}>{['All','Failed','Completed'].map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Sort runs<select value={sort} onChange={e=>setSort(e.target.value)}>{['Recorded order','Longest first'].map(s=><option key={s}>{s}</option>)}</select></label></div>
    <div className="rec-ledger"><div className="rec-run-list">{rows.map(({run,summary})=><Button variant="ghost" key={run.id} aria-pressed={selected?.run.id === run.id} onClick={()=>setId(run.id)}>
      <strong>{run.task}</strong><small>{run.id.startsWith('HTTP-') ? run.id.slice(0,12) : run.id} · {summary.status} · {summary.durationMs} ms</small></Button>)}
      <p role="status">{rows.length} matching {rows.length === 1 ? 'run' : 'runs'}</p></div>
      {selected && <div><h4>{selected.run.task}</h4><p className="rec-run-meta">{selected.run.spans[0]?.request?.http ? 'Browser HTTP' : `${selected.summary.tokens.toLocaleString('en-US')} tokens · ${usd.format(selected.summary.cost)} estimated`}</p><Timeline key={selected.run.id} run={selected.run}/></div>}</div>
    <CaptureControls live={live} onRun={run=>{setQuery('');setStatus('All');setId(run.id)}}/>
  </Notebook>
}

type RecordedCall = Span & {request: NonNullable<Span['request']>}
function RequestDetails({span,run,initiallyOpen}:{span:RecordedCall;run:RunRecord;initiallyOpen:boolean}) {
  const [tab,setTab] = useState('Response')
  const {http} = span.request
  const response = http ? {status:span.request.status, headers:http.headers, body:http.body} : {status:span.request.status, message:span.detail, outputTokens:span.request.output}
  const input = http ? {method:http.method,path:http.path,headers:{accept:'application/json'}} : {provider:span.request.provider, inputTokens:span.request.input}
  return <details className="rec-detail rec-request" open={initiallyOpen}><summary><Badge className="rec-status" variant={hasFailure(span)?'destructive-light':'success-light'}>HTTP {span.request.status}</Badge>
      <strong>{span.label}</strong><small>{span.request.provider}</small><span>{span.durationMs} ms</span></summary>
    <div className="rec-inspector"><p>{span.detail}</p><small>{run.task}{http && ' · '+new Date(http.startedAt).toLocaleTimeString()}</small>
      <div className="rec-segments" aria-label="HTTP exchange">{['Response','Request'].map(name=><Button variant="ghost" size="xs" key={name} aria-pressed={tab===name} onClick={()=>setTab(name)}>{name}</Button>)}</div>
      <pre>{JSON.stringify(tab === 'Response' ? response : input,null,2)}</pre></div></details>
}
export function RequestLog({runs = exampleRuns}: {runs?: RunRecord[]}) {
  const [provider,setProvider] = useState('All')
  const [errorsOnly,setErrorsOnly] = useState(false)
  const [query,setQuery] = useState('')
  const live = useRecordings()
  const requests = [...live.runs,...runs].flatMap(run=>run.spans.filter((span): span is RecordedCall => !!span.request).map(span=>({run,span})))
  const providers = [...new Set(requests.map(({span})=>span.request.provider))]
  const rows = requests.filter(({span,run})=>(provider==='All' || span.request.provider===provider) && (!errorsOnly || hasFailure(span)) && (run.id+' '+span.label+' '+span.request.status).toLowerCase().includes(query.trim().toLowerCase()))
  return <Notebook title="Provider request log" context="HTTP exchanges">
    <div className="rec-filters"><label>Find request<Input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Path, run ID or status"/></label>
      <label>Provider<select value={provider} onChange={e=>setProvider(e.target.value)}><option>All</option>{providers.map(item=><option key={item}>{item}</option>)}</select></label>
      <label className="fwo-check"><input type="checkbox" checked={errorsOnly} onChange={e=>setErrorsOnly(e.target.checked)}/>Errors only</label></div>
    <div>{rows.map(({run,span})=><RequestDetails key={run.id+':'+span.id} run={run} span={span} initiallyOpen={!query && provider === 'All' && !errorsOnly && span === rows.find(row=>hasFailure(row.span))?.span}/>)}</div>
    <p role="status">{rows.length} matching {rows.length === 1 ? 'request' : 'requests'}</p>
    <CaptureControls live={live} onRun={()=>{setProvider('All');setErrorsOnly(false);setQuery('')}}/>
    <Button size="sm" variant="outline" disabled={!rows.length} onClick={()=>downloadJson('provider-requests.json',rows.map(({run,span})=>({runId:run.id,...span})))}>Export matching requests</Button>
  </Notebook>
}
