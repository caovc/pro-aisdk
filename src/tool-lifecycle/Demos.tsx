import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useEffect, useState, type ReactNode } from 'react'
import { dynamicDefinition, formats, runDynamic, runInputHooks, runPreliminary, runRepair, type Format } from './operations'
import '../agent-controls/controls.css'

type Row = {label:string; value:string}
type Run = (record:(row:Row)=>void, signal:AbortSignal)=>Promise<void>

function ToolLab({title, api, children, run, resultLabel}: {title:string;api:string;children:ReactNode;run:Run;resultLabel:string}) {
  const [rows,setRows] = useState<Row[]>([])
  const [failed,setFailed] = useState(false)
  const [iteration,setIteration] = useState(0)
  useEffect(()=>{
    const abort = new AbortController()
    setRows([])
    setFailed(false)
    run(row=>{if (!abort.signal.aborted) setRows(previous=>[...previous,row])}, abort.signal)
      .catch(()=>{if (!abort.signal.aborted) setFailed(true)})
    return ()=>abort.abort()
  },[run,iteration])
  return <section className="agent-control"><header><h3>{title}</h3><code>{api}</code></header>
    {children}
    <details className="agent-result agent-inspector" open><summary>{resultLabel}</summary>
      <div aria-live="polite">
      {failed ? <p role="alert">The tool input could not be processed.</p> : rows.length ?
        <ol className="agent-timeline">{rows.map((row,i)=><li key={i}><code>{row.label}</code><span>{row.value}</span></li>)}</ol> :
        <small>Preparing the local tool call…</small>}
    </div></details><Button variant="outline" type="button" onClick={()=>setIteration(n=>n+1)}>Replay run</Button>
  </section>
}

export function InputHooks() {
  const [label,setLabel] = useState('Proof A')
  const [size,setSize] = useState(8)
  return <ToolLab title="Label input trace" api="onInputDelta" resultLabel="SDK callback order" run={async record=>{
    if (!label.trim()) {record({label:'Idle',value:'Enter a label to stream.'});return}
    await runInputHooks(label,size,event=>record({label:event.hook,value:event.detail}),70)
  }}>
    <label>Label text<Input value={label} maxLength={80} onChange={e=>setLabel(e.target.value)}/></label>
    <div className="agent-presets">{['Proof A','Blue foil','Cover stamp'].map(sample=><Button variant="outline" type="button" key={sample} onClick={()=>setLabel(sample)}>{sample}</Button>)}</div>
    <label>Characters per delta<select value={size} onChange={e=>setSize(Number(e.target.value))}>
      {[4,8,16].map(n=><option key={n} value={n}>{n} characters</option>)}</select></label>
  </ToolLab>
}

export function PreliminaryResults() {
  const [count,setCount] = useState(3)
  return <ToolLab title="Progressive proof checks" api="tool-result" resultLabel="SDK result stream" run={async (record,signal)=>{
    await runPreliminary(count,event=>record({
      label:event.preliminary ? 'Preliminary' : 'Final',
      value:event.done + ' / ' + event.total + ' · ' + event.label,
    }),180,signal)
  }}>
    <div className="agent-presets"><Button variant="outline" type="button" onClick={()=>setCount(1)}>Inspect trim</Button><Button variant="outline" type="button" onClick={()=>setCount(4)}>Inspect complete proof</Button></div>
    <label>Proof checks<select value={count} onChange={e=>setCount(Number(e.target.value))}>
      {[1,2,3,4].map(n=><option key={n}>{n}</option>)}</select></label>
  </ToolLab>
}

export function RepairCall() {
  const [raw,setRaw] = useState('12')
  const [enabled,setEnabled] = useState(true)
  const [numeric,setNumeric] = useState(false)
  return <ToolLab title="Print reservation repair" api="experimental_repairToolCall" resultLabel="Reservation trace" run={async record=>{
    const result = await runRepair(numeric ? Number(raw) : raw,enabled)
    record({label:'Requested',value:JSON.stringify({copies:result.original})})
    record({label:'Repairs',value:String(result.attempts)})
    if (result.attempts && result.accepted !== undefined) record({label:'Repaired input',value:JSON.stringify({copies:result.accepted})})
    record({label:'Executions',value:String(result.calls)})
    record({label:'Outcome',value:result.accepted ? result.accepted + ' copies reserved' : 'Rejected before execution'})
  }}>
    <div className="agent-presets"><Button variant="outline" type="button" onClick={()=>{setNumeric(true);setRaw('12')}}>Valid number</Button><Button variant="outline" type="button" onClick={()=>{setNumeric(false);setRaw('12')}}>Numeric string</Button><Button variant="outline" type="button" onClick={()=>{setNumeric(false);setRaw('many')}}>Invalid text</Button></div>
    <label>Copies from model ({numeric ? 'number' : 'string'})<input type={numeric ? 'number' : 'text'} value={raw} maxLength={12} onChange={e=>setRaw(e.target.value)}/></label>
    <label className="agent-check"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>Repair numeric strings from 1 to 99</label>
  </ToolLab>
}

export function DynamicRegistration() {
  const [name,setName] = useState<Format>('initials')
  const [label,setLabel] = useState('Quiet paper studio')
  return <ToolLab title="Runtime label tools" api="dynamicTool" resultLabel="Executed registration" run={async record=>{
    if (!label.trim()) {record({label:'Idle',value:'Enter a label to transform.'});return}
    const result = await runDynamic(name,label)
    record({label:'Tool name',value:result.name})
    record({label:'Dynamic result',value:String(result.dynamic)})
    record({label:'Output',value:String(result.output)})
  }}>
    <div className="agent-inputs"><label>Registered tool<select value={name} onChange={e=>setName(e.target.value as Format)}>
      {formats.map(id=><option key={id} value={id}>{id}</option>)}</select></label>
      <label>Source label<Input value={label} maxLength={100} onChange={e=>setLabel(e.target.value)}/></label></div>
    <details className="agent-inspector" open><summary>Registered input schema</summary><pre>{JSON.stringify(dynamicDefinition(name).schema,null,2)}</pre></details>
  </ToolLab>
}
