import { Button } from '../ui/button'
import {useEffect,useRef,useState} from 'react'
import {jsonSchema,stepCountIs,tool,ToolLoopAgent} from 'ai'
import {fixtureModel,requestTool} from '../agent-controls/model'
import {runToolContext,rooms} from '../agent-controls/controls'
import type {DemoEntry} from '../catalog-types'
import {PatternView,hasPatternView} from './pattern-view'
import {Panel,Prompt,useNotes} from './shared'
import {searchNotes,type Note} from '../free-blocks/previews/web-corpus'
import {VerificationWorkbench, type VerificationSpec} from './eve-workbench'
const profiles={
 'eve-triage-orchestrator-agent':['Triage orchestrator','New ticket','Invoice charged twice','Triage ticket'],
 'eve-simple-agent':['Single-tool weather agent','Station','Harbor','Get reading'],
 'ai-agents-routing':['Request routing','Customer request','Track my delivery','Route request'],
 'ai-agents-parallel-processing':['Parallel review','Feature proposal','Offer next-day proof delivery with live tracking','Run parallel review'],
 'ai-chat-agent-multi-step-tool-pattern':['Multi-step source research','Research term','proof','Research notes'],
 'ai-chat-agent-orchestrater-pattern':['Orchestrator and workers','Work brief','Design the cover; print the proof; ship the parcel','Delegate work'],
 'ai-chat-agent-evaluator-optimizer-pattern':['Draft evaluator and optimizer','Draft proposal','Produce a proof of the new edition','Review and improve'],
 'sub-agent-orchestrator':['Research sub-agents','Research term','binding','Delegate research'],
} as const
type Flow=keyof typeof profiles
type RecordRow={label:string;value:string}
const schema=jsonSchema<{input:string}>({type:'object',properties:{input:{type:'string'}},required:['input'],additionalProperties:false})
async function callWorker(name:string,input:string,work:(input:string)=>string,signal:AbortSignal){
 const agent=new ToolLoopAgent({model:fixtureModel(()=>requestTool(name,0,{input})),maxRetries:0,stopWhen:stepCountIs(1),
   tools:{[name]:tool({inputSchema:schema,execute:({input})=>work(input)})}})
 const result=await agent.generate({prompt:input,abortSignal:signal})
 return String(result.toolResults[0]?.output??'No output')
}
const specialist=(text:string)=>/invoice|charge|refund/i.test(text)?'Billing':/deliver|ship|parcel/i.test(text)?'Dispatch':/design|cover|layout/i.test(text)?'Design':/bug|error|fail/i.test(text)?'Technical':'General'
function nextAction(team:string){
 return ({Billing:'Review the invoice and create an adjustment draft.',Dispatch:'Look up the parcel and send a tracking update.',Design:'Prepare the layout for a design review.',Technical:'Collect the failure details and reproduce the issue.',General:'Clarify the owner and requested outcome.'} as Record<string,string>)[team]
}
async function runFlow(kind:Flow,input:string,notes:Note[],signal:AbortSignal,log:(row:RecordRow)=>void,delay=180){
 async function stage(name:string,value:string,fn:(item:string)=>string){
   signal.throwIfAborted()
   const result=await callWorker(name,value,fn,signal)
   if(delay)await new Promise(resolve=>setTimeout(resolve,delay))
   signal.throwIfAborted();log({label:name,value:result});return result
 }
 switch(kind){
  case 'eve-simple-agent':return stage('readWeather',input,station=>/harbor/i.test(station)?'Harbor · 18 °C · light onshore wind':/hill/i.test(station)?'Hilltop · 15 °C · drizzle':'Unknown station. Try Harbor or Hilltop.')
  case 'eve-triage-orchestrator-agent':
  case 'ai-agents-routing':{
   const name=await stage('classifyRequest',input,specialist)
   return stage('dispatchToDesk',name,team=>(kind==='eve-triage-orchestrator-agent'?'Assigned specialist · ':'Route selected · ')+team+'\n'+nextAction(team))
  }
  case 'ai-agents-parallel-processing':{
   const outputs=await Promise.all([
    stage('marketReview',input,text=>/ship|delivery|track/i.test(text)?'Audience: dispatch teams and waiting customers.':'Audience: studio operators. Validate demand with a small trial.'),
    stage('productReview',input,text=>'Smallest trial: '+text.split(/[;.!?]/)[0].trim()+'.'),
    stage('operationsReview',input,text=>/live|next-day/i.test(text)?'Capacity risk: verify handoff times and data freshness.':'Capacity risk: establish the owner and a rollback plan.'),
   ]);return outputs.join('\n')
  }
  case 'ai-chat-agent-multi-step-tool-pattern':{
   const matching=searchNotes(notes,input)
   await stage('searchIndex',input,()=>matching.map(item=>item.file).join(', ')||'No matching source')
   if(!matching.length)return 'Try a topic from the corpus: edition, binding or delivery.'
   const content=await stage('readDocument',matching[0].file,()=>matching[0].markdown)
   return stage('extractFinding',content,body=>body.split('\n').map(line=>line.trim()).filter(line=>line&&!line.startsWith('#'))[0]||'No finding')
  }
  case 'ai-chat-agent-orchestrater-pattern':{
   const jobs=input.split(/[;\n]+/).map(s=>s.trim()).filter(Boolean).slice(0,8)
   await stage('planAssignments',input,()=>jobs.length+' work items')
   const results=await Promise.all(jobs.map((job,i)=>stage('worker'+(i+1),job,text=>specialist(text)+' · '+text+'\n'+nextAction(specialist(text)))))
   return results.join('\n\n')
  }
  case 'ai-chat-agent-evaluator-optimizer-pattern':{
   const tests=[['Owner',/\b(owner|lead)\b/i,'Owner: edition coordinator.'],['Deadline',/\b(by|deadline|friday|monday)\b/i,'Deadline: confirm the delivery date with the assigned owner.'],['Acceptance',/\b(accept|approve|review)\w*/i,'Acceptance: obtain one signed proof before dispatch.']] as const
   const missing=tests.filter(([,re])=>!re.test(input))
   await stage('evaluateDraft',input,()=>[...tests].map(([name,re])=>name+' · '+(re.test(input)?'present':'missing')).join('\n'))
   const revision=await stage('reviseDraft',input,text=>[text,...missing.map(row=>row[2])].join('\n'))
   await stage('verifyRevision',revision,text=>tests.filter(([,re])=>re.test(text)).length+' / '+tests.length+' requirements present')
   return revision
  }
  case 'sub-agent-orchestrator':{
   const found=searchNotes(notes,input).slice(0,2)
   await stage('selectSources',input,()=>found.map(note=>note.title).join(', ')||'No sources')
   const reports=await Promise.all(found.map((note,i)=>stage('researcher'+(i+1),note.markdown,()=>note.title+' · '+note.summary)))
   return reports.join('\n')||'No sources matched the topic.'
  }
 }
}

const eveVerification = {
 'eve-triage-orchestrator-agent': {
  description:'Classify a support request and hand it to a specialist with the next action.',
  listTitle:'Specialist desks',
  items:[
   {name:'Billing',description:'Invoice corrections and payment queries'},
   {name:'Dispatch',description:'Tracking and shipping handoffs'},
   {name:'Technical',description:'Error reports and reproduction details'},
  ],
  command:'verify support routing',
  checks:['Read the sample invoice request','Resolve its specialist desk','Return an actionable handoff'],
  async verify(signal) {
   const trace: RecordRow[] = []
   const answer = await runFlow('eve-triage-orchestrator-agent', profiles['eve-triage-orchestrator-agent'][2], [], signal, row => trace.push(row))
   return [
    {label:'classifyRequest → Billing',passed:trace[0]?.label === 'classifyRequest' && trace[0].value === 'Billing'},
    {label:'dispatchToDesk',passed:trace[1]?.label === 'dispatchToDesk' && trace[1].value.startsWith('Assigned specialist · Billing'),detail:trace[1]?.value},
    {label:'Adjustment draft action returned',passed:answer.includes('create an adjustment draft')},
   ]
  },
 },
 'eve-simple-agent': {
  description:'Query a studio weather station through one typed SDK tool and inspect the returned reading.',
  listTitle:'Source files',
  items:[
   {name:'agents.tsx',description:'Agent setup and the sample station readings',excerpt:'callWorker(name, input, work, signal)'},
   {name:'agent-controls/model.ts',description:'Local fixture model that emits SDK tool calls',excerpt:'fixtureModel(() => requestTool(name, 0, { input }))'},
   {name:'eve-workbench.tsx',description:'Browser sample verifier and output display',excerpt:'verify(signal: AbortSignal)'},
   {name:'browser-check.mjs',description:'Sample-run and manual request regression checks',excerpt:'eve-simple-agent → Get reading'},
  ],
  command:'verify station Harbor',
  checks:['Accept the Harbor station argument','Execute the local weather tool','Check the returned station reading'],
  async verify(signal) {
   const trace: RecordRow[] = []
   const answer = await runFlow('eve-simple-agent', profiles['eve-simple-agent'][2], [], signal, row => trace.push(row))
   return [
    {label:'readWeather',passed:trace[0]?.label === 'readWeather',detail:trace[0]?.value},
    {label:'Exactly one tool call',passed:trace.length === 1},
    {label:'Harbor reading returned',passed:answer.startsWith('Harbor · 18 °C')},
   ]
  },
 },
} satisfies Partial<Record<Flow, VerificationSpec>>

export function AgentFlow({kind}:{kind:Flow}){
 const [title,label,initial,action]=profiles[kind]
 const {notes,notice}=useNotes()
 const [input,setInput]=useState<string>(initial)
 const [rows,setRows]=useState<RecordRow[]>([])
 const [output,setOutput]=useState('')
 const [busy,setBusy]=useState(false)
 const work=useRef<AbortController|null>(null)
 useEffect(()=>()=>work.current?.abort(),[])
 async function run(){
  if(work.current)return
  const controller=new AbortController();work.current=controller;setBusy(true);setRows([]);setOutput('')
  try{const answer=await runFlow(kind,input.trim(),notes,controller.signal,row=>setRows(old=>[...old,row]))
    if(!controller.signal.aborted)setOutput(answer)}catch{if(!controller.signal.aborted)setOutput('The local worker failed.')}
  finally{if(work.current===controller){setBusy(false);work.current=null}}
 }
 if(hasPatternView(kind))return <PatternView kind={kind} title={title} label={label} initial={initial} action={action} input={input} setInput={setInput}
  notes={notes} notice={notice} rows={rows} output={output} busy={busy} run={()=>void run()} execute={runFlow}
  stop={()=>{work.current?.abort();work.current=null;setBusy(false);setOutput('Run stopped.')}} />
 return <Panel title={title}>
 <VerificationWorkbench spec={eveVerification[kind]}/>
 <Prompt label={label} value={input} set={setInput} onRun={()=>void run()} action={action} disabled={busy}/>
 {busy&&<Button variant="outline" onClick={()=>{work.current?.abort();work.current=null;setBusy(false);setOutput('Run stopped.')}}>Stop agents</Button>}
 {rows.length>0&&<div className="au-result" aria-label="Worker trace">{rows.map((row,i)=><details key={i} open><summary>{row.label} · completed</summary><pre>{row.value}</pre></details>)}</div>}
 {output&&<output className="au-result"><strong>Run result</strong><pre>{output}</pre></output>}
 </Panel>
}
export function ScopedTool(){
 const [room,setRoom]=useState<keyof typeof rooms>('press')
 const [answer,setAnswer]=useState('')
 const [context,setContext]=useState('')
 async function read(){const result=await runToolContext(room);setContext(room);setAnswer(result.output.slots.join('\n'))}
 return <Panel title="Scoped schedule tool" subtitle="Experimental context is supplied to the SDK at execution time">
 <div className="au-presets">{(Object.keys(rooms) as (keyof typeof rooms)[]).map(key=><Button variant="ghost" key={key} aria-pressed={room===key} onClick={()=>setRoom(key)}>{rooms[key].name}</Button>)}</div>
 <Button variant="outline" onClick={()=>void read()}>Read workspace schedule</Button>{answer&&<output className="au-result"><strong>{rooms[context as keyof typeof rooms].name}</strong><small>Model input · {'{}'}</small><pre>{answer}</pre></output>}
 </Panel>
}
export function Scratch(){
 const {notes,notice}=useNotes();const [cmd,setCmd]=useState('list');const [history,setHistory]=useState<RecordRow[]>([])
 function run(){
  const [verb,arg]=cmd.trim().split(/\s+/)
  const note=notes.find(item=>item.file===arg)
  const value=verb==='list'?notes.map(item=>item.file).join('\n'):verb==='read'&&note?note.markdown:verb==='count'&&note?String(note.markdown.split(/\s+/).length)+' words':'Use list, read <sample file>, or count <sample file>.'
  setHistory(old=>[...old,{label:cmd,value}])
 }
 const records=history.length?history:notes.length?[{label:'list',value:notes.map(item=>item.file).join('\n')}]:[]
 return <Panel title="Studio skill notebook" subtitle="Three local read-only actions over bundled files">
 <div className="au-pattern-history"><div className="au-pattern-request"><small>{history.length?'Latest action':'Example action'}</small><p>{records.at(-1)?.label||'list'}</p></div>
 {records.map((row,i)=><details className="au-skill-record" key={i} open={i===records.length-1}><summary>Notebook · {row.label}</summary><pre>{row.value}</pre></details>)}</div>
 <div className="au-pattern-compose"><div className="au-presets">{['list','read binding.html','count edition.html'].map(s=><Button variant="outline" key={s} onClick={()=>setCmd(s)}>{s}</Button>)}</div>
 <Prompt label="Notebook action" value={cmd} set={setCmd} onRun={run} disabled={!notes.length}/>{notice}</div>
 </Panel>
}
export const agentFlowEntries:DemoEntry[]=[
 ...Object.entries(profiles).map(([id,[title]])=>({id,title,description:'Run a local SDK workflow and inspect its actual tool results.',Demo:()=> <AgentFlow kind={id as Flow}/>,usage:'<AgentFlow kind="'+id+'" />'})),
 {id:'agent-api-experimental-context-tools',title:'Scoped tool context',description:'Inspect the schedule returned by a tool bound to the active workspace.',Demo:ScopedTool,usage:'<ScopedTool />'},
 {id:'agent-pattern-just-bash',title:'Local skill notebook',description:'List, read and count the words in studio documents.',Demo:Scratch,usage:'<Scratch />'},
]
