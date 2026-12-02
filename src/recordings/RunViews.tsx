import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Notebook, downloadJson } from '../observability/surface'
import { exampleRuns, hasFailure, spanCost, summarize, type RunRecord, type Span } from './records'
import '../observability/observability.css'
import './recordings.css'

const usd = new Intl.NumberFormat('en-US', {style:'currency', currency:'USD', minimumFractionDigits:5, maximumFractionDigits:5})

function RunSelection({ runs, children }: { runs: RunRecord[]; children: (run: RunRecord) => ReactNode }) {
  const [id, setId] = useState(runs[0]?.id)
  const selected = runs.find(run => run.id === id) ?? runs[0]
  if (!selected) return <p>No recordings available.</p>
  return <>
    <label>Run<select value={selected.id} onChange={event => setId(event.target.value)}>
      {runs.map(run => <option key={run.id} value={run.id}>{run.id} · {run.task}</option>)}
    </select></label>
    {children(selected)}
  </>
}

export function RunReceipt({runs = exampleRuns}: {runs?: RunRecord[]}) {
  return <Notebook title="Run receipt" context="Recorded fixture · USD estimate">
    <RunSelection runs={runs}>{run => {
      const receipt = summarize(run)
      return <>
        <dl className="rec-metrics">
          <div><dt>Total cost</dt><dd>{usd.format(receipt.cost)}</dd></div>
          <div><dt>Tokens</dt><dd>{receipt.tokens.toLocaleString('en-US')}</dd></div>
          <div><dt>Duration</dt><dd>{receipt.durationMs} ms</dd></div>
        </dl>
        <div className="rec-cost-lines">{run.spans.filter(span => span.request).map(span => <div className="rec-line" key={span.id}>
          <span>{span.label} <small>{span.request!.provider}</small></span><meter aria-label={span.label+' cost fraction'} min={0} max={receipt.cost||1} value={spanCost(span)}/><strong>{usd.format(spanCost(span))}</strong>
        </div>)}</div>
        <Button variant="outline" onClick={() => downloadJson(run.id + '-receipt.json', {run, receipt, currency:'USD'})}>Export receipt</Button>
      </>
    }}</RunSelection>
  </Notebook>
}

function Timeline({run}: {run: RunRecord}) {
  const [id,setId] = useState((run.spans.find(hasFailure) ?? run.spans[0])?.id)
  const selected = run.spans.find(span=>span.id === id)
  if (!selected) return <p>No spans in this run.</p>
  const duration = summarize(run).durationMs || 1
  return <>
    <ol className="rec-timeline">{run.spans.map(span=><li key={span.id}>
      <Button variant="ghost" type="button" aria-pressed={span.id === selected.id} onClick={()=>setId(span.id)}>
        <strong>{span.label}</strong><small>{span.durationMs} ms</small>
        <span className="rec-track" aria-hidden="true"><i style={{left:(100*span.startMs/duration)+'%',width:(100*span.durationMs/duration)+'%'}} data-error={hasFailure(span)}/></span>
      </Button>
    </li>)}</ol>
    <div className="fwo-details rec-inspector" aria-live="polite"><strong>{selected.label} · {hasFailure(selected)?'Failed':'Completed'}</strong>
      <p>{selected.detail}</p><small>Start +{selected.startMs} ms · End +{selected.startMs + selected.durationMs} ms</small></div>
  </>
}
export function TraceViewer({runs = exampleRuns}: {runs?: RunRecord[]}) {
  return <Notebook title="Trace timeline" context="Local recordings">
    <RunSelection runs={runs}>{run => <Timeline key={run.id} run={run}/>}</RunSelection>
  </Notebook>
}

export function RunLog({runs = exampleRuns}: {runs?: RunRecord[]}) {
  const [query,setQuery] = useState('')
  const [status,setStatus] = useState('All')
  const [sort,setSort] = useState('Recorded order')
  const rows = runs.map(run=>({run, summary:summarize(run)})).filter(({run,summary})=>
    (status === 'All' || status === summary.status) && (run.id+' '+run.task).toLowerCase().includes(query.trim().toLowerCase()))
  if (sort === 'Longest first') rows.sort((a,b)=>b.summary.durationMs-a.summary.durationMs)
  return <Notebook title="Run ledger" context="Local recordings">
    <label>Search runs<Input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Task name or run ID"/></label>
    <div className="fwo-columns">
      <label>Run status<select value={status} onChange={e=>setStatus(e.target.value)}>{['All','Failed','Completed'].map(s=><option key={s}>{s}</option>)}</select></label>
      <label>Sort runs<select value={sort} onChange={e=>setSort(e.target.value)}>{['Recorded order','Longest first'].map(s=><option key={s}>{s}</option>)}</select></label>
    </div>
    <div>{rows.map(({run,summary})=><details key={run.id} className="rec-detail">
      <summary>{run.id} · {run.task} <small>{summary.status} · {summary.durationMs} ms</small></summary>
      <p>{run.spans.map(span=>span.label).join(' → ')}</p><small>{summary.tokens.toLocaleString('en-US')} tokens · {usd.format(summary.cost)}</small></details>)}</div>
    <p role="status">{rows.length} matching {rows.length === 1 ? 'run' : 'runs'}</p>
  </Notebook>
}

type RecordedCall = Span & {request: NonNullable<Span['request']>}
export function RequestLog({runs = exampleRuns}: {runs?: RunRecord[]}) {
  const [provider,setProvider] = useState('All')
  const [errorsOnly,setErrorsOnly] = useState(false)
  const requests = runs.flatMap(run=>run.spans.filter((span): span is RecordedCall => !!span.request).map(span=>({run,span})))
  const providers = [...new Set(requests.map(({span})=>span.request.provider))]
  const rows = requests.filter(({span})=>(provider==='All' || span.request.provider===provider) && (!errorsOnly || hasFailure(span)))
  return <Notebook title="Provider request log" context="Sample HTTP results">
    <label>Provider<select value={provider} onChange={e=>setProvider(e.target.value)}><option>All</option>{providers.map(item=><option key={item}>{item}</option>)}</select></label>
    <label className="fwo-check"><input type="checkbox" checked={errorsOnly} onChange={e=>setErrorsOnly(e.target.checked)}/>Errors only</label>
    <div>{rows.map(({run,span})=><details className="rec-detail" key={run.id+':'+span.id}>
      <summary>{span.request.provider} · {span.label} <small className="rec-http" data-error={hasFailure(span)}>HTTP {span.request.status}</small></summary>
      <p>{span.detail}</p><small>{run.id} · {span.request.input} input / {span.request.output} output tokens · {span.durationMs} ms</small>
    </details>)}</div>
    <p role="status">{rows.length} matching {rows.length === 1 ? 'request' : 'requests'}</p>
    <Button variant="outline" disabled={!rows.length} onClick={()=>downloadJson('provider-requests.json',rows.map(({run,span})=>({runId:run.id,...span})))}>Export matching requests</Button>
  </Notebook>
}
