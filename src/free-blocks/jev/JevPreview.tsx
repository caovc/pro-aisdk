import { useEffect, useRef, useState } from 'react'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { NativeSelect } from '../../ui/native-select'
import { ACTION_EXAMPLES } from './gate-questions'
import { CATALOG } from './catalog'
import { QUERY_EXAMPLES, SEARCH_DEBOUNCE_MS } from './filter-questions'
import { DEPARTMENTS, MESSAGE_EXAMPLES } from './router-questions'
import { pileSlot, rowPoint } from './pile-layout'
import { limit, localDecision, validText, type Filter, type Gate, type Kind, type Result, type Route } from './decisions'
import './jev.css'

const names={gate:'Action gate',router:'Confidence router',filter:'Search filter'}
const hints={gate:'Read-only commands pass. Risky changes wait for review.',router:'Route a request when both scores meet their floors.',filter:'Search by meaning. Matching objects rise from the pile.'}
const queues={billing:'Billing',technical:'Technical',account:'Account',other:'Other'}
const examples={
  gate:ACTION_EXAMPLES,
  router:MESSAGE_EXAMPLES.map((value,i)=>({label:['Duplicate charge','Webhook failure','Mixed request'][i],value})),
  filter:QUERY_EXAMPLES.map(x=>({label:x.label,value:x.query})),
}
const percent=(n:number)=>new Intl.NumberFormat('en',{style:'percent',maximumFractionDigits:2}).format(n)

function CatalogPile({matches,inspect}:{matches:Filter['matches'];inspect:(id:string)=>void}) {
  return <div className="jev-pile" aria-label="Catalog pile">
    {CATALOG.map((item,i)=>{
      const resting=pileSlot(item.id,i,CATALOG.length)
      const rank=matches.findIndex(m=>m.id===item.id)
      const found=rank>=0
      const point=found?rowPoint(rank,matches.length):resting
      return <Button key={item.id} variant="ghost" aria-label={item.label} title={item.label} data-match={found} onClick={()=>inspect(item.id)}
        style={{left:point.left+'%',top:point.top+'%',transform:`translate(-50%,-50%) rotate(${found?resting.rotate*.35:resting.rotate}deg) scale(${point.scale})`}}><span role="img" aria-label={item.label} data-match={found}>{item.glyph}</span></Button>
    })}
  </div>
}
function Jev({kind}:{kind:Kind}) {
  const [text,setText]=useState('')
  const [mode,setMode]=useState('local')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [result,setResult]=useState<Result>()
  const [evaluated,setEvaluated]=useState('')
  const [review,setReview]=useState('')
  const [inspected,setInspected]=useState('')
  const [history,setHistory]=useState<{text:string;decision:Route}[]>([])
  const pending=useRef<AbortController | null>(null)
  const timer=useRef<number>(undefined)
  function cancel(){
    pending.current?.abort()
    pending.current=null
    window.clearTimeout(timer.current)
  }
  useEffect(()=>()=>cancel(),[])
  function clear(next=''){
    cancel();setText(next);setResult(undefined);setEvaluated('');setError('');setReview('');setInspected('');setBusy(false)
  }
  async function run(value:string){
    cancel()
    if(!validText(kind,value))return
    const trimmed=value.trim()
    const controller=new AbortController()
    pending.current=controller
    setText(value);setError('');setReview('');setBusy(true)
    try{
      let next:Result
      if(mode==='gateway'){
        const reply=await fetch('/api/chat/jev',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,text:trimmed}),signal:controller.signal})
        if(!reply.ok)throw Error([400,429,503].includes(reply.status)?await reply.text():'The evaluator could not complete this request. Try again.')
        if(!reply.headers.get('content-type')?.includes('application/json'))throw Error('Start the local API and configure the Gateway credential.')
        next=await reply.json()
      } else {
        next=localDecision(kind,trimmed)
      }
      if(controller.signal.aborted)return
      setEvaluated(trimmed);setResult(next)
      if(kind==='router')setHistory(rows=>[...rows,{text:trimmed,decision:next as Route}])
    }catch(cause){
      if(!controller.signal.aborted){setError(cause instanceof Error?cause.message:'Evaluation failed.');setResult(undefined)}
    }finally{if(!controller.signal.aborted)setBusy(false)}
  }
  function edit(value:string){
    clear(value)
    if(kind==='filter' && validText(kind,value))timer.current=window.setTimeout(()=>{void run(value)},SEARCH_DEBOUNCE_MS)
  }
  const gate=kind==='gate'?result as Gate|undefined:undefined
  const route=kind==='router'?result as Route|undefined:undefined
  const filter=kind==='filter'?result as Filter|undefined:undefined
  const item=CATALOG.find(x=>x.id===inspected)
  const input=<form className="jev-input" onSubmit={e=>{e.preventDefault();void run(text)}}>
    <Input aria-label={kind==='gate'?'Proposed action':kind==='router'?'Incoming message':'Search this catalog'} value={text} maxLength={limit[kind]} onChange={e=>edit(e.target.value)}
      placeholder={kind==='gate'?'Describe a command':kind==='router'?'Enter a customer message':'Search the catalog'}/>
    {text && <Button variant="ghost" aria-label="Clear input" onClick={()=>clear()}>×</Button>}
    <Button type="submit" aria-label={kind==='filter'?'Search the catalog':kind==='gate'?'Evaluate action':'Route message'} disabled={busy||!validText(kind,text)}>↑</Button>
  </form>
  return <section className={'jev-preview jev-'+kind} aria-label={names[kind]}>
    <div className="jev-controls"><header><span aria-hidden="true">◎</span><h3>{names[kind]}</h3></header><p>{hints[kind]}</p>
      <div className="jev-shell">{kind!=='gate' && input}
        <div className="jev-chips" role="group" aria-label="Examples">{examples[kind].map(x=><Button variant="ghost" key={x.label} disabled={busy} aria-pressed={evaluated===x.value}
          onClick={()=>{void run(x.value)}}>{x.label}</Button>)}</div>
      </div>
      {kind==='gate' && <details className="jev-custom"><summary>Custom command</summary>{input}</details>}
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Evaluating…</p>}
    </div>
    {kind==='gate' && <div className="jev-gate-view"><div className="jev-gate-doors" data-state={!gate?'idle':gate.action}>
      <b/><i/><i/><b/></div><div className="jev-ticket">{evaluated || 'A command is waiting.'}</div>
      {gate && <div className="jev-decision" role="status"><strong>{gate.action==='run'?'Cleared by the gate':'Held for review'}</strong>
        <meter aria-label="Safety probability" min={0} max={1} value={gate.probability}/><small>{percent(gate.probability)} safety · {percent(gate.threshold)} floor</small>
        {gate.action==='hold' && (!review?<div><Button variant="outline" onClick={()=>setReview('Approved locally')}>Approve locally</Button>
          <Button variant="outline" onClick={()=>setReview('Dismissed')}>Dismiss</Button></div>:<output>{review}</output>)}
      </div>}</div>}
    {kind==='router' && <div className="jev-router-board">
      <section className="jev-review" aria-label="Human review"><h4>Human review</h4>{route?.action==='human-review' && <p>{evaluated}</p>}</section>
      <div className="jev-queues">{DEPARTMENTS.map(id=><section key={id} aria-label={queues[id]}><h4>{queues[id]}</h4>
        {route?.action==='assign' && id===route.queue && <p>{evaluated}</p>}</section>)}</div>
      {route && <div role="status" className="jev-route-result"><strong>{route.reason ?? 'Assigned to '+queues[route.queue]}</strong>
        <span>{percent(route.confidence)} confidence · {percent(route.selectedProbability)} selected share</span>
        <div>{DEPARTMENTS.map(id=><small key={id}>{queues[id]} {percent(route.probabilities[id])}</small>)}</div>
      </div>}
    </div>}
    {kind==='filter' && <><CatalogPile inspect={setInspected} matches={filter?.matches ?? []}/><p role="status" className="jev-search-status">
      {!filter?'32 items in the pile':filter.matches.length===0?'No matches':filter.matches.length+(filter.matches.length===1?' match · ':' matches · ')+filter.matches.map(m=>CATALOG.find(x=>x.id===m.id)?.label).join(', ')}</p>{item && <output className="jev-inspect">{item.label} · {item.hint}</output>}</>}
    <details className="jev-settings"><summary>Evaluation settings</summary><label>Evaluator <NativeSelect value={mode} aria-label="Evaluator" onChange={e=>{clear();setMode(e.target.value)}}>
      <option value="local">Browser rules</option><option value="gateway" disabled={!['localhost','127.0.0.1','[::1]'].includes(location.hostname)}>Jev via local Gateway</option>
    </NativeSelect></label><p>Run <code>npm run dev:api</code> with <code>AI_GATEWAY_API_KEY</code> to evaluate using <code>typesafe-ai/jev</code> on localhost.</p>
      {history.length>0 && <ol aria-label="Routing history">{history.map((h,i)=><li key={i}>{h.text} · {h.decision.action==='assign'?queues[h.decision.queue]:'Human review'}</li>)}</ol>}
    </details>
  </section>
}
export default function JevPreview({slug}:{slug:string}){
  const kind=slug==='jev-action-gate'?'gate':slug==='jev-confidence-router'?'router':'filter'
  return <Jev key={kind} kind={kind}/>
}
