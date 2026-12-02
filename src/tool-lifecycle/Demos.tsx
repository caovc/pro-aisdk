import {Button} from '../ui/button'
import {Input} from '../ui/input'
import {Textarea} from '../ui/textarea'
import {NativeSelect} from '../ui/native-select'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {dynamicDefinition,formats,runDynamic,runInputHooks,runPreliminary,runRepairJson,type Format} from './operations'
import {localLifecycle,type StreamFault} from './transport'
import '../agent-controls/controls.css'
import './lifecycle.css'

type Row={label:string;value:string}
type Run=(record:(row:Row)=>void,signal:AbortSignal)=>Promise<void>
type Phase='Running'|'Complete'|'Failed'|'Cancelled'|'Paused'
const serviceAvailable=typeof location!=='undefined'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)

function ToolLab({title,api,children,run,resultLabel,revision,initiallyPaused=false}:{
  title:string;api:string;children:ReactNode;run:Run;resultLabel:string;revision:string;initiallyPaused?:boolean
}){
  const [rows,setRows]=useState<Row[]>([]),[phase,setPhase]=useState<Phase>(initiallyPaused?'Paused':'Running')
  const [iteration,setIteration]=useState(0),[history,setHistory]=useState<{phase:Phase;rows:Row[]}[]>([])
  const active=useRef<AbortController|null>(null),latest=useRef(run),pauseOnLoad=useRef(initiallyPaused)
  latest.current=run
  useEffect(()=>{
    if(pauseOnLoad.current && !iteration){setPhase('Paused');return}
    const controller=new AbortController()
    active.current=controller;setRows([]);setPhase('Running')
    const record=(row:Row)=>{if(!controller.signal.aborted)setRows(s=>[...s,row])}
    latest.current(record,controller.signal).then(()=>{
      if(!controller.signal.aborted)setPhase('Complete')
    }).catch(error=>{
      if(!controller.signal.aborted){record({label:'Error',value:error instanceof Error?error.message:String(error)});setPhase('Failed')}
    })
    return ()=>{controller.abort();active.current=null}
  },[revision,iteration])
  function replay(){pauseOnLoad.current=false;setHistory(prev=>[{phase,rows},...prev].slice(0,4));setIteration(v=>v+1)}
  return <section className="agent-control lifecycle-lab"><header><h3>{title}</h3><code>{api}</code></header>{children}
    <details className="agent-result agent-inspector" open><summary>{resultLabel}</summary>
      <p role="status">{phase}</p><ol className="agent-timeline" aria-label="Current attempt">{rows.map((r,i)=><li key={i}><code>{r.label}</code><span>{r.value}</span></li>)}</ol>
    </details><div className="agent-presets lifecycle-actions">
    {phase==='Running'&&<Button variant="outline" onClick={()=>{active.current?.abort();setPhase('Cancelled');setRows(s=>[...s,{label:'Abort',value:'Stopped before completion.'}])}}>Cancel run</Button>}
    <Button variant="outline" onClick={replay}>{phase==='Paused'?'Resume from checkpoint':phase==='Failed'||phase==='Cancelled'?'Retry run':'Replay run'}</Button></div>
    {history.length>0&&<details className="agent-inspector"><summary>Previous attempts</summary><ol>{history.map((h,i)=><li key={i}>{h.phase} · {h.rows.length} events{h.rows.length?' · '+h.rows.at(-1)?.value:''}</li>)}</ol></details>}
  </section>
}

export function InputHooks(){
  const [label,setLabel]=useState('Proof A'),[size,setSize]=useState(8),[remote,setRemote]=useState(false),[fault,setFault]=useState<StreamFault>('none')
  const injected=useRef('')
  const runKey=JSON.stringify([label,size,remote,fault])
  return <ToolLab title="Label input trace" api="onInputDelta" resultLabel="SDK callback order" revision={runKey} run={async(record,signal)=>{
    if(!label.trim()){record({label:'Idle',value:'Enter a label to stream.'});return}
    const condition=injected.current===runKey?'none':fault
    await runInputHooks(label,size,event=>{
      if(event.hook==='onInputDelta')injected.current=runKey
      record({label:event.hook,value:event.detail})
    },70,{signal,url:remote?localLifecycle:undefined,fault:condition})
  }}>
    <div className="agent-presets">{['Proof A','Blue foil','Cover stamp'].map(sample=><Button variant="outline" key={sample} onClick={()=>setLabel(sample)}>{sample}</Button>)}</div>
    <label>Label text<Input maxLength={80} value={label} onChange={e=>setLabel(e.target.value)}/></label>
    <label>Characters per delta<NativeSelect value={size} onChange={e=>setSize(Number(e.target.value))}>{[4,8,16].map(n=><option key={n} value={n}>{n} characters</option>)}</NativeSelect></label>
    {serviceAvailable&&<details className="agent-inspector"><summary>HTTP transport</summary><label className="agent-check"><input type="checkbox" checked={remote} onChange={e=>setRemote(e.target.checked)}/>Stream from local HTTP service</label>
    {remote&&<label>HTTP stream condition<NativeSelect value={fault} onChange={e=>setFault(e.target.value as StreamFault)}><option value="none">Complete response</option><option value="truncate">Disconnect once after first delta</option><option value="malformed">Send one invalid JSON frame</option></NativeSelect></label>}</details>}
  </ToolLab>
}

const checkpointKey='fieldwork.tool-proof.v1'
function checkpoint(count:number){
  try{const data=JSON.parse(sessionStorage.getItem(checkpointKey)||'null');return data?.count===count&&Number.isInteger(data.done)&&data.done>0&&data.done<count?data.done:0}catch{return 0}
}
function storedCount(){try{const n=JSON.parse(sessionStorage.getItem(checkpointKey)||'null')?.count;return [1,2,3,4].includes(n)?n as number:3}catch{return 3}}
export function PreliminaryResults(){
  const [count,setCount]=useState(storedCount)
  const [resumeAtLoad]=useState(()=>checkpoint(count)>0)
  return <ToolLab key={count} initiallyPaused={resumeAtLoad&&checkpoint(count)>0} title="Progressive proof checks" api="tool-result" resultLabel="SDK result stream" revision={String(count)} run={async(record,signal)=>{
    const after=checkpoint(count)
    if(after)record({label:'Checkpoint',value:after+' / '+count+' checks already saved'})
    await runPreliminary(count,event=>{
      if(signal.aborted)return
      // The generator's last preliminary value is followed by its single final result.
      try{
        if(!event.preliminary)sessionStorage.removeItem(checkpointKey)
        else if(event.done<count)sessionStorage.setItem(checkpointKey,JSON.stringify({count,done:event.done}))
      }catch{ /* The current stream still functions when browser storage is unavailable. */ }
      record({label:event.preliminary?'Preliminary':'Final',value:event.done+' / '+event.total+' · '+event.label})
    },350,signal,after)
  }}>
    <div className="agent-presets"><Button variant="outline" onClick={()=>setCount(1)}>Inspect trim</Button><Button variant="outline" onClick={()=>setCount(4)}>Inspect complete proof</Button></div>
    <label>Proof checks<NativeSelect value={count} onChange={e=>setCount(Number(e.target.value))}>{[1,2,3,4].map(n=><option key={n}>{n}</option>)}</NativeSelect></label>
  </ToolLab>
}

export function RepairCall(){
  const [raw,setRaw]=useState('12'),[enabled,setEnabled]=useState(true),[mode,setMode]=useState<'number'|'string'|'json'>('string')
  const input=mode==='json'?raw:JSON.stringify({copies:mode==='number'?Number(raw):raw})
  return <ToolLab title="Print reservation repair" api="experimental_repairToolCall" resultLabel="Reservation trace" revision={JSON.stringify([input,enabled])} run={async(record,signal)=>{
    record({label:'Requested',value:input})
    const result=await runRepairJson(input,enabled,signal)
    record({label:'Repairs',value:String(result.attempts)})
    for(const event of result.events)record({label:'Tool event',value:event})
    if(result.attempts&&result.accepted!==undefined)record({label:'Repaired input',value:JSON.stringify({copies:result.accepted})})
    record({label:'Executions',value:String(result.calls)});record({label:'Outcome',value:result.accepted?result.accepted+' copies reserved':'Rejected before execution'})
  }}>
    <div className="agent-presets">{([['Valid number','number','12'],['Numeric string','string','12'],['Invalid text','string','many'],['Malformed JSON','json','{"copies":"8",}']] as const).map(([title,kind,value])=><Button key={title} variant="outline" onClick={()=>{setMode(kind);setRaw(value)}}>{title}</Button>)}</div>
    {mode==='json'?<label>Raw model arguments<Textarea rows={2} value={raw} maxLength={200} onChange={e=>setRaw(e.target.value)}/></label>:<label>Copies from model ({mode})<Input type={mode==='number'?'number':'text'} value={raw} maxLength={12} onChange={e=>setRaw(e.target.value)}/></label>}
    <label className="agent-check"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>Repair numeric strings from 1 to 99</label>
  </ToolLab>
}

export function DynamicRegistration(){
  const [name,setName]=useState<Format>('initials'),[label,setLabel]=useState('Quiet paper studio'),[remote,setRemote]=useState(false)
  return <ToolLab title="Runtime label tools" api="dynamicTool" resultLabel="Executed registration" revision={JSON.stringify([name,label,remote])} run={async(record,signal)=>{
    if(!label.trim()){record({label:'Idle',value:'Enter a label to transform.'});return}
    const result=await runDynamic(name,label,remote?{url:localLifecycle,signal}:undefined)
    record({label:'Tool name',value:result.name});record({label:'Dynamic result',value:String(result.dynamic)});record({label:'Output',value:String(result.output)})
  }}>
    <div className="agent-inputs"><label>Registered tool<NativeSelect value={name} onChange={e=>setName(e.target.value as Format)}>{formats.map(id=><option key={id}>{id}</option>)}</NativeSelect></label>
    <label>Source label<Input value={label} maxLength={100} onChange={e=>setLabel(e.target.value)}/></label></div>
    {serviceAvailable&&<label className="agent-check"><input type="checkbox" checked={remote} onChange={e=>setRemote(e.target.checked)}/>Discover and execute via HTTP</label>}
    <details className="agent-inspector" open><summary>Registered input schema</summary><pre>{JSON.stringify(dynamicDefinition(name).schema,null,2)}</pre></details>
  </ToolLab>
}
