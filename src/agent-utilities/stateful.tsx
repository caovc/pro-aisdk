import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import {useState} from 'react'
import './pattern-view.css'
import type {DemoEntry} from '../catalog-types'
import {Panel,Prompt} from './shared'
import {VerificationWorkbench, type VerificationSpec} from './eve-workbench'

const memoryProfiles={'eve-memory-agent':'Tenant memory notebook','tool-memory-supermemory':'Remember and recall','jev-memory':'Memory review board'} as const
type MemoryMode=keyof typeof memoryProfiles
type Fact={id:string;tenant:string;text:string;approved:boolean}
function loadFacts(key:string):Fact[]{
 try{const rows:unknown=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows.filter(row=>row&&typeof row.id==='string'&&typeof row.text==='string'&&typeof row.tenant==='string'&&typeof row.approved==='boolean'):[]}catch{return []}
}
function saveFacts(key:string, facts:Fact[]) {
 localStorage.setItem(key, JSON.stringify(facts))
}
function factsForWorkspace(facts:Fact[], tenant:string, query:string|null = null) {
 return facts.filter(row => row.tenant === tenant && (query === null || row.text.toLowerCase().includes(query.toLowerCase())))
}

const memoryVerification: VerificationSpec = {
 description:'Keep studio facts available across visits and recall them only in their workspace.',
 listTitle:'Memory capabilities',
 items:[
  {name:'Durable facts',description:'Saved in this browser for later visits'},
  {name:'Scoped recall',description:'Find matching context in the active workspace'},
  {name:'Forget a fact',description:'Remove a saved note from the local store'},
 ],
 command:'verify workspace recall',
 checks:['Write and reload a sample fact','Check workspace boundaries','Verify the fact is forgotten'],
 verify(){
  const key = 'fieldwork:verification:memory:' + crypto.randomUUID()
  const note: Fact = {id:'proof-sample', tenant:'Studio A', text:'The proof uses ivory stock.', approved:true}
  try {
   saveFacts(key, [note])
   const reloaded = loadFacts(key)
   const recalled = factsForWorkspace(reloaded, 'Studio A', 'proof')
   const excluded = factsForWorkspace(reloaded, 'Studio B', 'proof')
   saveFacts(key, reloaded.filter(fact => fact.id !== note.id))
   return [
    {label:'Recall survives reload',passed:recalled[0]?.text === note.text,detail:recalled[0]?.text},
    {label:'Workspace separation',passed:excluded.length === 0,detail:'Studio B matches: ' + excluded.length},
    {label:'Forgotten fact removed',passed:loadFacts(key).length === 0},
   ]
  } finally {
   localStorage.removeItem(key)
  }
 },
}

export function Memory({kind}:{kind:MemoryMode}){
 const key='fieldwork:'+kind+':facts-v1'
 const [facts,setFacts]=useState(()=>loadFacts(key))
 const [tenant,setTenant]=useState('Studio A')
 const [text,setText]=useState('The next proof uses recycled paper.')
 const [query,setQuery]=useState('proof')
 const [filter,setFilter]=useState<string|null>(null)
 const [notice,setNotice]=useState('')
 const board=kind==='jev-memory'
 const eve=kind==='eve-memory-agent'
 function save(next:Fact[]){setFacts(next);try{saveFacts(key,next)}catch{setNotice('Only this tab can retain the notes.')}}
 function add(){
  if(!text.trim())return
  save([...facts,{id:crypto.randomUUID(),tenant,text:text.trim(),approved:!board}]);setFilter(null);setNotice(board?'Statement waiting for review.':'Fact saved.')
 }
 const local=factsForWorkspace(facts,tenant)
 const visible=filter===null ? local : factsForWorkspace(facts,tenant,filter)
 return <Panel title={memoryProfiles[kind]} subtitle={eve?undefined:'Local browser storage · scoped records'}>
 {eve&&<VerificationWorkbench spec={memoryVerification}/>}
 {eve&&<label>Workspace<select value={tenant} onChange={e=>{setTenant(e.target.value);setFilter(null);setNotice('')}}><option>Studio A</option><option>Studio B</option></select></label>}
 <Prompt label={board?'Candidate statement':'Fact to remember'} value={text} set={setText} action={board?'Propose':'Remember'} onRun={add}/>
 <div className={board?'au-pair':'au-result'}>{board&&<section className="au-record"><h4>Review statements</h4>{local.filter(row=>!row.approved).map(row=><article key={row.id}><p>{row.text}</p>
 <Button variant="outline" onClick={()=>{save(facts.map(item=>item.id===row.id?{...item,approved:true}:item));setNotice('Approved memory.')}}>Approve memory</Button></article>)}</section>}
 <section className="au-record"><h4>{board?'Saved memories':'Workspace facts'}</h4>
 <Prompt label="Recall query" value={query} set={setQuery} action="Recall" onRun={()=>setFilter(query.trim())}/>
 <Button variant="outline" onClick={()=>setFilter(null)}>Show all</Button>
 {visible.filter(row=>row.approved).map(row=><article key={row.id} className="au-hit"><p>{row.text}</p><Button variant="outline" onClick={()=>{save(facts.filter(item=>item.id!==row.id));setNotice('Fact forgotten.')}}>Forget</Button></article>)}
 {!visible.some(row=>row.approved)&&<small>No matching saved facts.</small>}</section></div>
 <small role="status">{notice}</small></Panel>
}
export function Cache({anthropic}:{anthropic:boolean}){
 const initialPrefix='Studio catalog. Ivory proof paper is supplied in A4 and A5 packs.'
 const initialQuestion='What sizes can we order?'
 const [prefix,setPrefix]=useState(initialPrefix)
 const [question,setQuestion]=useState(initialQuestion)
 const [enabled,setEnabled]=useState(true)
 const [cache,setCache]=useState<string[]>([])
 const [runs,setRuns]=useState<{hit:boolean;read:number;write:number;total:number;answer:string}[]>([])
 const tokens=(value:string)=>value.trim().split(/\s+/).filter(Boolean).length
 function evaluate(context:string,query:string,active:boolean,hit:boolean){
  const answer=context.split(/[.!?]/).map(s=>s.trim()).filter(Boolean).find(line=>query.toLowerCase().split(/\W+/).some(word=>word.length>3&&line.toLowerCase().includes(word)))||context.trim().split(/[.!?]/).filter(Boolean).at(-1)?.trim()||'No context'
  return {hit,read:hit?tokens(context):0,write:!hit&&active?tokens(context):0,total:tokens(context)+tokens(query),answer}
 }
 function run(){
  const active=!anthropic||enabled,hit=active&&cache.includes(prefix)
  setRuns(old=>[...old,evaluate(prefix,question,active,hit)])
  if(active&&!hit)setCache(old=>[...old,prefix])
 }
 const latest=runs.at(-1)||evaluate(initialPrefix,initialQuestion,true,true)
 const measures=[['Input estimate',latest.total],['Cached reads',latest.read],['Cached writes',latest.write]]
 return <Panel title={anthropic?'Explicit cache breakpoint':'Shared prompt prefix cache'} subtitle="Local cache simulation · whitespace token estimates">
 <div className="au-cache-stages"><div><b>1</b><span><strong>Warm the prefix</strong><small>Record the first context write.</small></span></div>
 <div><b>2</b><span><strong>Repeat the request</strong><small>{anthropic?'Reuse the marked cache boundary.':'Look up the same shared context.'}</small></span></div></div>
 <label>Cacheable system context<Textarea rows={2} value={prefix} onChange={e=>setPrefix(e.target.value)}/></label>
 {anthropic&&<label className="au-check"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>Set cache-control breakpoint</label>}
 <Prompt label="Question after the prefix" value={question} set={setQuestion} action={runs.length?'Repeat request':'Warm cache'} onRun={run} disabled={!prefix.trim()}/>
 <Button variant="outline" onClick={()=>{setCache([]);setRuns([])}} disabled={!runs.length}>Reset cache</Button>
 <section className="au-result"><strong>{runs.length?'Latest run':'Example snapshot'} · {latest.hit?'Cache hit':'Cache miss'}</strong>
 <div className="au-cache-metrics">{measures.map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>)}</div>
 <small>Latest reply</small><p>{latest.answer}</p></section>
 {runs.map((r,i)=><details key={i}><summary>Turn {i+1} · {r.hit?'Cache hit':'Cache miss'}</summary>
 <small>{r.total} input · {r.read} cached reads · {r.write} cached writes</small><p>{r.answer}</p></details>)}</Panel>
}
const feed=['New proof arrived','Cover was approved','Delivery label printed']
type DigestState = {clock:number;items:string[];history:{hour:number;events:string[]}[]}
function advanceDigest(state:DigestState, slot:number):DigestState {
 const hour=state.clock+1
 return hour%24===slot && state.items.length
  ? {clock:hour,items:[],history:[...state.history,{hour,events:state.items}]}
  : {...state,clock:hour}
}
const digestVerification: VerificationSpec = {
 description:'Batch unread studio events into a digest and deliver it at the chosen local hour.',
 listTitle:'Schedule capabilities',
 items:[
  {name:'Daily delivery slot',description:'Select the hour when the digest is due'},
  {name:'Unread event queue',description:'Collect changes since the last delivery'},
  {name:'Delivery history',description:'Inspect previously delivered sample digests'},
 ],
 command:'verify a 09:00 delivery',
 checks:['Advance the studio clock before the deadline','Deliver the queued proof event','Confirm that the queue is cleared'],
 verify(){
  const early=advanceDigest({clock:7,items:[feed[0]],history:[]},9)
  const delivered=advanceDigest(early,9)
  const entry=delivered.history[0]
  return [
   {label:'No delivery before the scheduled hour',passed:early.history.length===0},
   {label:'Delivered at 09:00',passed:entry?.hour===9&&entry?.events[0]===feed[0],detail:entry?.events[0]},
   {label:'Unread queue cleared',passed:delivered.items.length===0},
  ]
 },
}
export function Digest(){
 const [slot,setSlot]=useState(9)
 const [state,setState]=useState<DigestState>({clock:8,items:[feed[0]],history:[]})
 const {clock,items,history}=state
 return <Panel title="Scheduled studio digest">
 <VerificationWorkbench spec={digestVerification}/>
 <div className="au-pair"><label>Delivery hour<select value={slot} onChange={e=>setSlot(+e.target.value)}>{Array.from({length:24},(_,i)=><option key={i} value={i}>{String(i).padStart(2,'0')}:00</option>)}</select></label>
 <div className="au-record"><small>Studio time</small><strong>Day {Math.floor(clock/24)+1} · {String(clock%24).padStart(2,'0')}:00</strong></div></div>
 <div className="au-presets"><Button variant="outline" onClick={()=>setState(previous=>({...previous,items:[...previous.items,feed[(previous.items.length+previous.history.length)%feed.length]]}))}>Add studio event</Button><Button variant="outline" onClick={()=>setState(previous=>advanceDigest(previous,slot))}>Advance one hour</Button></div>
 <small>Unread events · {items.length}</small>{history.map((digest,i)=><article className="au-result" key={i}><strong>Digest {i+1}</strong><ul>{digest.events.map((e,i)=><li key={i}>{e}</li>)}</ul></article>)}</Panel>
}
export const stateEntries:DemoEntry[]=[
 ...Object.entries(memoryProfiles).map(([id,title])=>({id,title,description:'Store and retrieve workspace facts in local browser storage.',Demo:()=> <Memory kind={id as MemoryMode}/>,usage:'<Memory kind="'+id+'" />'})),
 {id:'eve-scheduled-digest-agent',title:'Scheduled digest operations',description:'Advance a local clock and deliver unread studio events on schedule.',Demo:Digest,usage:'<Digest />'},
 {id:'agent-gateway-cache-openai',title:'Shared prompt prefix cache',description:'Inspect cold and reused prefixes over multiple requests.',Demo:()=> <Cache anthropic={false}/>,usage:'<Cache anthropic={false} />'},
 {id:'agent-gateway-cache-anthropic',title:'Explicit cache control',description:'Set an explicit cache breakpoint and compare read/write estimates.',Demo:()=> <Cache anthropic/>,usage:'<Cache anthropic />'},
]
