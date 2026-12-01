import { useState, type ReactNode } from 'react'
import {routeRequest,scorecard,judgeCandidates,verifyOutput,detectLoop,tagEmail,matchEntities,queryTable} from './rules'
import './decision.css'

function Sheet({children}:{children:ReactNode}) {return <div className="decision-sheet">{children}</div>}
function Scale({label,value,set,min=0,max=100}:{label:string;value:number;set:(value:number)=>void;min?:number;max?:number}) {
  return <label>{label} · {value}<input aria-label={label} type="range" min={min} max={max} value={value} onChange={e=>set(Number(e.target.value))}/></label>
}

export function ConfidenceRouter() {
  const [request,setRequest]=useState('Please check the parcel tracking and delivery date.')
  const [threshold,setThreshold]=useState(60)
  const result=routeRequest(request,threshold)
  return <Sheet><label>Incoming request<textarea value={request} onChange={e=>setRequest(e.target.value)}/></label>
    <Scale label="Minimum routing score" value={threshold} set={setThreshold}/>
    <output><b>{result.desk}</b> · evidence score {result.score}/100</output>
    <ul>{result.ranked.map(r=><li key={r.desk}>{r.desk} · {r.hits.join(', ') || 'no vocabulary matches'}</li>)}</ul>
  </Sheet>
}
const dimensions=['Grounding','Clarity','Coverage']
export function CompositeScorecard() {
  const [scores,setScores]=useState([76,88,64]), [weights,setWeights]=useState([3,1,2])
  const change=(list:number[],i:number,v:number)=>list.map((n,j)=>j===i?v:n)
  const value=scorecard(scores.map((v,i)=>({value:v,weight:weights[i]})))
  return <Sheet>{dimensions.map((d,i)=><fieldset key={d}><legend>{d}</legend>
    <Scale label={d+' score'} value={scores[i]} set={v=>setScores(change(scores,i,v))}/>
    <Scale label={d+' weight'} value={weights[i]} max={5} set={v=>setWeights(change(weights,i,v))}/>
  </fieldset>)}<output>{value===null?'Choose at least one positive weight.':'Weighted assessment · '+value+' / 100'}</output></Sheet>
}
export function CandidateJudge() {
  const [brief,setBrief]=useState('fold paper corners'),[drafts,setDrafts]=useState('Fold the paper corners.\nCut the paper into squares.\nFold corners.')
  const ranked=judgeCandidates(brief,drafts.split('\n'))
  return <Sheet><label>Required terms<input value={brief} onChange={e=>setBrief(e.target.value)}/></label>
    <label>Candidate responses · one per line<textarea value={drafts} onChange={e=>setDrafts(e.target.value)}/></label>
    <ol>{ranked.map(c=><li key={c.index}><b>{c.text}</b><br/>{c.score}/100 · {c.matched} of {c.total} required terms</li>)}</ol>
    <small>The local judge weighs coverage more heavily than brevity. Equal scores retain input order.</small></Sheet>
}
export function OutputVerifier() {
  const [json,setJson]=useState('{\n  "answer": "The studio opens at noon.",\n  "confidence": 0.9,\n  "sources": ["R3"]\n}'),[allowed,setAllowed]=useState('R1, R2')
  const issues=verifyOutput(json,allowed.split(',').map(s=>s.trim()).filter(Boolean))
  return <Sheet><label>Available source IDs<input value={allowed} onChange={e=>setAllowed(e.target.value)}/></label>
    <label>Assistant response JSON<textarea rows={6} value={json} onChange={e=>setJson(e.target.value)}/></label>
    <output>{issues.length ? 'Response needs repair' : 'Schema and references passed'}</output>
    <ul>{issues.map(issue=><li key={issue}>{issue}</li>)}</ul></Sheet>
}
export function LoopBreaker() {
  const [log,setLog]=useState('search atlas\nread atlas'),[next,setNext]=useState('search atlas'),[budget,setBudget]=useState(6)
  const result=detectLoop(log.split('\n'),budget)
  return <Sheet><label>Tool call trace · one invocation per line<textarea value={log} onChange={e=>setLog(e.target.value)}/></label>
    <Scale label="Step budget" min={1} max={20} value={budget} set={setBudget}/>
    <form onSubmit={e=>{e.preventDefault();if(result.action==='Continue' && next.trim()) setLog(v=>[v.trim(),next.trim()].filter(Boolean).join('\n'))}}>
      <label>Next tool and arguments<input value={next} onChange={e=>setNext(e.target.value)}/></label><button disabled={result.action==='Pause' || !next.trim()}>Append call</button>
    </form><output><b>{result.action}</b> · {result.reason}</output>{result.cycle.length>0 && <p>{result.cycle.join(' → ')}</p>}</Sheet>
}
export function EmailTags() {
  const [subject,setSubject]=useState('Invoice correction'),[body,setBody]=useState('Please review the duplicate charge today.')
  const tags=tagEmail(subject,body)
  return <Sheet><label>Subject<input value={subject} onChange={e=>setSubject(e.target.value)}/></label>
    <label>Email body<textarea value={body} onChange={e=>setBody(e.target.value)}/></label>
    <output>{tags.length ? tags.map(t=>t.tag).join(' · ') : 'Unclassified'}</output>
    <ul>{tags.map(t=><li key={t.tag}><b>{t.tag}</b> · matched {t.evidence.join(', ')} · weight {t.weight}</li>)}</ul></Sheet>
}
export function EntityResolution() {
  const [records,setRecords]=useState('East Café\nCafe East\nEastern Cafe\nWest Bindery'),[threshold,setThreshold]=useState(65)
  const pairs=matchEntities(records.split('\n'),threshold)
  return <Sheet><label>Organization names · one per line<textarea value={records} onChange={e=>setRecords(e.target.value)}/></label>
    <Scale label="Minimum similarity" min={1} value={threshold} set={setThreshold}/>
    <output>{pairs.length} candidate {pairs.length===1?'pair':'pairs'} for review</output>
    <ul>{pairs.map((p,i)=><li key={i}>{p.left} ↔ {p.right} · {p.similarity}%</li>)}</ul><small>Scores measure overlap between normalized character trigrams.</small></Sheet>
}
export function TableQuery() {
  const [site,setSite]=useState('All'),[minimum,setMinimum]=useState(0),[order,setOrder]=useState<'quantity'|'value'>('value')
  const result=queryTable(site,minimum,order)
  return <Sheet><fieldset><legend>Stock query</legend><label>Site<select aria-label="Site" value={site} onChange={e=>setSite(e.target.value)}>{['All','North','South','West'].map(s=><option key={s}>{s}</option>)}</select></label>
    <Scale label="Minimum units" max={40} value={minimum} set={setMinimum}/>
    <label>Sort by<select aria-label="Sort by" value={order} onChange={e=>setOrder(e.target.value as typeof order)}><option value="value">Stock value</option><option value="quantity">Unit count</option></select></label></fieldset>
    <div className="decision-scroll"><table><thead><tr>{['Item','Site','Units','Value'].map(s=><th scope="col" key={s}>{s}</th>)}</tr></thead>
    <tbody>{result.rows.map(r=><tr key={r.item}><td>{r.item}</td><td>{r.site}</td><td>{r.quantity}</td><td>${r.value}</td></tr>)}</tbody></table></div>
    <output>{result.rows.length} rows · total stock value ${result.total}</output></Sheet>
}
