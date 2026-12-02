import {useState} from 'react'
import type {DemoEntry} from '../catalog-types'
import {Panel,Prompt} from './shared'

const memoryProfiles={'eve-memory-agent':'Tenant memory notebook','tool-memory-supermemory':'Remember and recall','jev-memory':'Memory review board'} as const
type MemoryMode=keyof typeof memoryProfiles
type Fact={id:string;tenant:string;text:string;approved:boolean}
function loadFacts(key:string):Fact[]{
 try{const rows:unknown=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows.filter(row=>row&&typeof row.id==='string'&&typeof row.text==='string'&&typeof row.tenant==='string'&&typeof row.approved==='boolean'):[]}catch{return []}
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
 function save(next:Fact[]){setFacts(next);try{localStorage.setItem(key,JSON.stringify(next))}catch{setNotice('Only this tab can retain the notes.')}}
 function add(){
  if(!text.trim())return
  save([...facts,{id:crypto.randomUUID(),tenant,text:text.trim(),approved:!board}]);setFilter(null);setNotice(board?'Statement waiting for review.':'Fact saved.')
 }
 const local=facts.filter(row=>row.tenant===tenant)
 const visible=local.filter(row=>filter===null||row.text.toLowerCase().includes(filter.toLowerCase()))
 return <Panel title={memoryProfiles[kind]} subtitle="Local browser storage · scoped records">
 {kind==='eve-memory-agent'&&<label>Workspace<select value={tenant} onChange={e=>{setTenant(e.target.value);setFilter(null);setNotice('')}}><option>Studio A</option><option>Studio B</option></select></label>}
 <Prompt label={board?'Candidate statement':'Fact to remember'} value={text} set={setText} action={board?'Propose':'Remember'} onRun={add}/>
 <div className={board?'au-pair':'au-result'}>{board&&<section className="au-record"><h4>Review statements</h4>{local.filter(row=>!row.approved).map(row=><article key={row.id}><p>{row.text}</p>
 <button onClick={()=>{save(facts.map(item=>item.id===row.id?{...item,approved:true}:item));setNotice('Approved memory.')}}>Approve memory</button></article>)}</section>}
 <section className="au-record"><h4>{board?'Saved memories':'Workspace facts'}</h4>
 <Prompt label="Recall query" value={query} set={setQuery} action="Recall" onRun={()=>setFilter(query.trim())}/>
 <button onClick={()=>setFilter(null)}>Show all</button>
 {visible.filter(row=>row.approved).map(row=><article key={row.id} className="au-hit"><p>{row.text}</p><button onClick={()=>{save(facts.filter(item=>item.id!==row.id));setNotice('Fact forgotten.')}}>Forget</button></article>)}
 {!visible.some(row=>row.approved)&&<small>No matching saved facts.</small>}</section></div>
 <small role="status">{notice}</small></Panel>
}
export function Cache({anthropic}:{anthropic:boolean}){
 const [prefix,setPrefix]=useState('Studio catalog. Ivory proof paper is supplied in A4 and A5 packs.')
 const [question,setQuestion]=useState('What sizes can we order?')
 const [enabled,setEnabled]=useState(true)
 const [cache,setCache]=useState<string[]>([])
 const [runs,setRuns]=useState<{hit:boolean;read:number;write:number;total:number;answer:string}[]>([])
 const tokens=(value:string)=>value.trim().split(/\s+/).filter(Boolean).length
 function run(){
  const active=!anthropic||enabled,hit=active&&cache.includes(prefix)
  const answer=prefix.split(/[.!?]/).map(s=>s.trim()).filter(Boolean).find(line=>question.toLowerCase().split(/\W+/).some(word=>word.length>3&&line.toLowerCase().includes(word)))||prefix.trim().split(/[.!?]/).filter(Boolean).at(-1)||'No context'
  setRuns(old=>[...old,{hit,read:hit?tokens(prefix):0,write:!hit&&active?tokens(prefix):0,total:tokens(prefix)+tokens(question),answer}])
  if(active&&!hit)setCache(old=>[...old,prefix])
 }
 return <Panel title={anthropic?'Explicit cache breakpoint':'Shared prompt prefix cache'} subtitle="Local cache simulation · whitespace token estimates">
 <label>Cacheable system context<textarea rows={2} value={prefix} onChange={e=>setPrefix(e.target.value)}/></label>
 {anthropic&&<label className="au-check"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>Set cache-control breakpoint</label>}
 <Prompt label="Question after the prefix" value={question} set={setQuestion} action={runs.length?'Repeat request':'Warm cache'} onRun={run} disabled={!prefix.trim()}/>
 <button onClick={()=>{setCache([]);setRuns([])}} disabled={!runs.length}>Reset cache</button>
 {runs.map((r,i)=><article className="au-result" key={i}><strong>Turn {i+1} · {r.hit?'Cache hit':'Cache miss'}</strong>
 <small>{r.total} input · {r.read} cached reads · {r.write} cached writes</small><p>{r.answer}</p></article>)}</Panel>
}
const feed=['New proof arrived','Cover was approved','Delivery label printed']
export function Digest(){
 const [clock,setClock]=useState(8)
 const [slot,setSlot]=useState(9)
 const [items,setItems]=useState<string[]>([feed[0]])
 const [history,setHistory]=useState<{hour:number;events:string[]}[]>([])
 function tick(){
  const next=clock+1
  setClock(next)
  if(next%24===slot && items.length){setHistory(values=>[...values,{hour:next,events:[...items]}]);setItems([])}
 }
 return <Panel title="Scheduled studio digest" subtitle="Simulated hourly clock · unread events are consumed on delivery">
 <div className="au-pair"><label>Delivery hour<select value={slot} onChange={e=>setSlot(+e.target.value)}>{Array.from({length:24},(_,i)=><option key={i} value={i}>{String(i).padStart(2,'0')}:00</option>)}</select></label>
 <div className="au-record"><small>Studio time</small><strong>Day {Math.floor(clock/24)+1} · {String(clock%24).padStart(2,'0')}:00</strong></div></div>
 <div className="au-presets"><button onClick={()=>setItems(old=>[...old,feed[(old.length+history.length)%feed.length]])}>Add studio event</button><button onClick={tick}>Advance one hour</button></div>
 <small>Unread events · {items.length}</small>{history.map((digest,i)=><article className="au-result" key={i}><strong>Digest {i+1}</strong><ul>{digest.events.map((e,i)=><li key={i}>{e}</li>)}</ul></article>)}</Panel>
}
export const stateEntries:DemoEntry[]=[
 ...Object.entries(memoryProfiles).map(([id,title])=>({id,title,description:'Store and retrieve workspace facts in local browser storage.',Demo:()=> <Memory kind={id as MemoryMode}/>,usage:'<Memory kind="'+id+'" />'})),
 {id:'eve-scheduled-digest-agent',title:'Scheduled digest operations',description:'Advance a local clock and deliver unread studio events on schedule.',Demo:Digest,usage:'<Digest />'},
 {id:'agent-gateway-cache-openai',title:'Shared prompt prefix cache',description:'Inspect cold and reused prefixes over multiple requests.',Demo:()=> <Cache anthropic={false}/>,usage:'<Cache anthropic={false} />'},
 {id:'agent-gateway-cache-anthropic',title:'Explicit cache control',description:'Set an explicit cache breakpoint and compare read/write estimates.',Demo:()=> <Cache anthropic/>,usage:'<Cache anthropic />'},
]
