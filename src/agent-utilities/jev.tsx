import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import {useState} from 'react'
import type {DemoEntry} from '../catalog-types'
import {Panel,Prompt} from './shared'

const agents=[
 {name:'Print desk',terms:['print','paper','proof','ink'],output:'Review the press specification and reserve the proof slot.'},
 {name:'Delivery desk',terms:['delivery','ship','parcel','carrier'],output:'Check packaging, transit window and tracking.'},
 {name:'Design desk',terms:['design','cover','layout','font'],output:'Collect the artwork and propose layout revisions.'},
]
export function Delegate(){
 const [task,setTask]=useState('Prepare a paper proof before printing.')
 const [result,setResult]=useState<{name:string;score:number;output:string}[]>([])
 function rank(){setResult(agents.map(a=>({...a,score:a.terms.filter(word=>task.toLowerCase().includes(word)).length})).sort((a,b)=>b.score-a.score))}
 return <Panel title="Sub-agent delegation" subtitle="Local specialist scoring · inspect the retained context">
 <Prompt label="Task for the agent" value={task} set={setTask} action="Delegate" onRun={rank}/>
 {result.length>0&&<div className="au-result"><strong>{result[0].score?'Delegated to '+result[0].name:'Needs human triage'}</strong>
 {result.map(row=><div className="au-rank" key={row.name}><small>{row.name}</small><meter min={0} max={4} value={row.score}/><small>{row.score}/4 terms</small></div>)}
 {result[0].score>0&&<p>{result[0].output}</p>}</div>}</Panel>
}
const faqItems=[
 {question:'When does the studio ship?',answer:'Packed editions leave the studio on Tuesday and Friday.',tags:['ship','deliver','dispatch']},
 {question:'Can I change the paper?',answer:'Ask the print desk for a stock swatch before approving the proof.',tags:['paper','stock','swatch']},
 {question:'How do I approve a proof?',answer:'Write the edition number and sign the review card attached to the proof.',tags:['approve','proof','sign']},
 {question:'Where are source files stored?',answer:'Use the studio notes folder for the public sample documents.',tags:['file','source','document']},
]
export function Faq(){
 const [rows,setRows]=useState(()=>faqItems.slice(0,3))
 const [text,setText]=useState('Where can I find source documents?')
 const [selected,setSelected]=useState('')
 function ask(){const known=faqItems.map(item=>({item,score:item.tags.filter(w=>text.toLowerCase().includes(w)).length})).sort((a,b)=>b.score-a.score)[0]
  const question=text.trim();const answer=known.score?known.item.answer:'This studio handbook has no entry for that question.'
  setRows(old=>[...old.filter(row=>row.question!==question),{question,answer,tags:[]}]);setSelected(question)}
 return <Panel title="Studio questions"><div className="au-pair"><h4>Questions</h4><div>{rows.map(row=><details key={row.question} open={selected===row.question||undefined}>
 <summary>{row.question}</summary><p>{row.answer}</p></details>)}</div></div><Prompt label="Ask another question" value={text} set={setText} action="Add answer" onRun={ask}/></Panel>
}
const permissions=[
 ['catalog.read','read search list catalog'],['proof.inspect','proof inspect verify'],['layout.edit','edit change cover layout'],['parcel.prepare','parcel ship delivery'],
 ['team.notify','notify message send'],['finance.review','invoice cost billing'],['record.archive','archive retire'],
]
export function Permissions(){
 const [text,setText]=useState('Inspect the proof and notify the team')
 const [allow,setAllow]=useState<string[]>([])
 const [checked,setChecked]=useState(false)
 function run(){setAllow(permissions.filter(([,terms])=>terms.split(' ').some(term=>text.toLowerCase().includes(term))).map(([name])=>name));setChecked(true)}
 return <Panel title="Task tool permissions" subtitle="Propose a scoped tool list for the current request"><Prompt label="Agent task" value={text} set={setText} action="Check tools" onRun={run}/>
 {checked&&<small role="status">{allow.length} of {permissions.length} tools included</small>}
 <div className="au-presets">{permissions.map(([name])=><Button variant="ghost" key={name} aria-pressed={allow.includes(name)} onClick={()=>{setAllow(old=>old.includes(name)?old.filter(x=>x!==name):[...old,name]);setChecked(true)}}>{name}</Button>)}</div>
 {checked&&<pre>{JSON.stringify({allowedTools:allow},null,2)}</pre>}</Panel>
}
const ledger=[{sku:'Folio',units:17,price:4},{sku:'Card',units:11,price:2},{sku:'Proof',units:5,price:8}]
export function CodeCompare(){
 const [method,setMethod]=useState('Revenue')
 const [result,setResult]=useState<{answer:string;calls:number;bytes:number}[]>()
 function run(){
  const value=method==='Revenue'?ledger.reduce((a,row)=>a+row.units*row.price,0):ledger.reduce((a,row)=>a+row.units,0)
  const direct=ledger.map(row=>JSON.stringify({tool:'readItem',output:row}))
  const aggregated=JSON.stringify({tool:'aggregateLedger',output:value})
  setResult([{answer:String(value),calls:direct.length,bytes:new Blob(direct).size},{answer:String(value),calls:1,bytes:new Blob([aggregated]).size}])
 }
 return <Panel title="Compare execution modes" subtitle="Identical local ledger · measured message payloads"><label>Operation<select value={method} onChange={e=>setMethod(e.target.value)}><option>Revenue</option><option>Units</option></select></label>
 <Button variant="outline" onClick={run}>Compare runs</Button>{result&&<div className="au-pair">{result.map((row,i)=><article className="au-record" key={i}><strong>{i?'Aggregated operation':'Item-by-item tools'}</strong><p>Result · {row.answer}</p><small>{row.calls} calls · {row.bytes} payload bytes</small></article>)}</div>}</Panel>
}
export function Audit(){
 const [question,setQuestion]=useState('Which paper is suitable for a folded proof?')
 const [passage,setPassage]=useState('Use 120 gsm uncoated paper for a folded proof. The studio tested 12 folded samples before choosing this stock.')
 const [rows,setRows]=useState<{name:string;ok:boolean}[]>([])
 function analyze(){const words=question.toLowerCase().match(/[a-z]{4,}/g)??[]
 setRows([{name:'Answers the query',ok:words.some(w=>passage.toLowerCase().includes(w))},{name:'Contains a concrete quantity',ok:/\b\d+\b/.test(passage)},{name:'Has an attributable source',ok:/https?:\/\/|according to|source:/i.test(passage)},{name:'States the answer early',ok:words.some(w=>passage.split(/[.!?]/)[0].toLowerCase().includes(w))}])}
 return <Panel title="Answer-engine passage audit"><label>Search question<Input value={question} onChange={e=>setQuestion(e.target.value)}/></label><label>Passage<Textarea rows={3} value={passage} onChange={e=>setPassage(e.target.value)}/></label>
 <Button variant="outline" disabled={!question.trim()||!passage.trim()} onClick={analyze}>Audit passage</Button>{!!rows.length&&<div className="au-result"><strong>{rows.filter(x=>x.ok).length} of {rows.length} checks met</strong>{rows.map(row=><div key={row.name}>{row.ok?'✓':'○'} {row.name}</div>)}</div>}</Panel>
}
const replies=['Your proof has been approved. Next, contact the delivery desk.','We received the note.','Please send the edition number to the print desk by Friday.']
export function Evals(){
 const [goal,setGoal]=useState('Include an owner and a next action')
 const [criteria,setCriteria]=useState<string[]>([])
 const [scores,setScores]=useState<number[]|null>(null)
 function build(){const list=goal.toLowerCase().split(/\band\b|,|;/).map(x=>x.trim()).filter(Boolean);setCriteria(list);setScores(null)}
 function evaluate(text:string,criterion:string){if(/owner|team/.test(criterion))return /desk|team|owner/i.test(text);if(/action|next/.test(criterion))return /next|contact|send|please/i.test(text)
 return criterion.split(/\s+/).some(term=>term.length>3&&text.toLowerCase().includes(term))}
 return <Panel title="Response evaluation rubric"><div className="au-pair"><section className="au-record"><Prompt label="Rubric goal" value={goal} set={setGoal} action="Create rubric" onRun={build}/>
 {criteria.map((c,i)=><small key={i}>{i+1}. {c}</small>)}<Button variant="outline" disabled={!criteria.length} onClick={()=>setScores(replies.map(text=>criteria.filter(c=>evaluate(text,c)).length))}>Evaluate replies</Button></section>
 <section className="au-record"><h4>Candidate replies</h4>{replies.map((r,i)=><article className="au-hit" key={r}><p>{r}</p>{scores&&<strong>{scores[i]}/{criteria.length} criteria met</strong>}</article>)}</section></div></Panel>
}
const themes={Shipping:['delivery','parcel','ship','tracking','carrier'],Print:['ink','proof','stock','paper','print'],Design:['layout','cover','font','typeset','design']}
export function Cluster(){
 const [draft,setDraft]=useState('The parcel tracking link expired.\nOur proof needs heavier paper.\nDelivery took a week.\nTry a larger cover font.')
 const [groups,setGroups]=useState<Record<string,string[]>>({})
 function run(){const output:Record<string,string[]>={}
 for(const item of draft.split('\n').map(s=>s.trim()).filter(Boolean)){
  const [name,score]=Object.entries(themes).map(([name,words])=>[name,words.filter(word=>item.toLowerCase().includes(word)).length] as const).sort((a,b)=>b[1]-a[1])[0]
  const key=score?name:'Other';(output[key]??=[]).push(item)
 }setGroups(output)}
 return <Panel title="Cluster studio feedback" subtitle="Local theme dictionary · one observation per line"><div className="au-pair"><label>Observations<Textarea rows={8} value={draft} onChange={e=>setDraft(e.target.value)}/></label>
 <div>{Object.entries(groups).map(([theme,items])=><details className="au-record" key={theme} open><summary>{theme} · {items.length}</summary><ul>{items.map((x,i)=><li key={i}>{x}</li>)}</ul></details>)}</div></div>
 <Button variant="outline" disabled={!draft.trim()} onClick={run}>Find themes</Button></Panel>
}
export const jevEntries:DemoEntry[]=[
 {id:'jev-sub-agent-delegation',title:'Sub-agent delegation',description:'Rank local specialists against a task and inspect the assignment.',Demo:Delegate,usage:'<Delegate />'},
 {id:'jev-infinite-faq',title:'Expandable studio FAQ',description:'Ask a new question and append its sourced handbook answer.',Demo:Faq,usage:'<Faq />'},
 {id:'jev-tool-permissions',title:'Task tool permissions',description:'Propose and edit tool permissions for a local task.',Demo:Permissions,usage:'<Permissions />'},
 {id:'code-mode-compare',title:'Compare execution modes',description:'Measure serialized payload sizes for two equivalent local computations.',Demo:CodeCompare,usage:'<CodeCompare />'},
 {id:'jev-aeo-audit',title:'Answer-engine passage audit',description:'Check a supplied passage for answer coverage and evidence.',Demo:Audit,usage:'<Audit />'},
 {id:'jev-evals',title:'Response evaluation rubric',description:'Turn a goal into criteria and score candidate replies.',Demo:Evals,usage:'<Evals />'},
 {id:'jev-semantic-clustering',title:'Feedback theme clustering',description:'Group free-form observations and inspect the theme members.',Demo:Cluster,usage:'<Cluster />'},
]
