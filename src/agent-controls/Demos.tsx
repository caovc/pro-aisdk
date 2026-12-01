import { useEffect, useState, type ReactNode } from 'react'
import { customers, destinations, rooms, runArray, runChoice, runCustomer, runHistoryWindow, runStopLoop, runToolContext } from './controls'
import './controls.css'

function Surface({title, api, children}: { title:string; api:string; children:ReactNode }) {
  return <section className="agent-control"><header><h3>{title}</h3><code>{api}</code></header>{children}</section>
}

type State<T> = {status:'working'} | {status:'failed'} | {status:'ready'; data:T}

function Execution<T>({run, children, failure}: {run:()=>Promise<T>; children:(result:T)=>ReactNode; failure?:string}) {
  const [state,setState] = useState<State<T>>({status:'working'})
  useEffect(() => {
    let current = true
    setState({status:'working'})
    run().then(data => { if (current) setState({status:'ready',data}) },
      () => { if (current) setState({status:'failed'}) })
    return () => { current = false }
  },[run])
  return <div className="agent-result" aria-live="polite" aria-busy={state.status === 'working'}>
    {state.status === 'working' ? <small>Running local model…</small> : state.status === 'failed'
      ? <p role="alert">{failure || 'This run failed. Change the input and try again.'}</p> : children(state.data)}
  </div>
}

function SelectCount({label,value,set}: {label:string;value:number;set:(n:number)=>void}) {
  return <label>{label}<select value={value} onChange={e=>set(Number(e.target.value))}>
    {[1,2,3,4].map(n=><option key={n} value={n}>{n}</option>)}
  </select></label>
}

export function StopRules() {
  const [steps,setSteps] = useState(4)
  const [early,setEarly] = useState(true)
  return <Surface title="Print review loop" api="stopWhen">
    <div className="agent-inputs"><SelectCount label="Step budget" value={steps} set={setSteps}/>
      <label className="agent-check"><input type="checkbox" checked={early} onChange={e=>setEarly(e.target.checked)}/>Stop when a card is marked</label></div>
    <Execution run={()=>runStopLoop(steps,early)}>{rows=><>
      <h4>{rows.length} executed {rows.length === 1 ? 'step' : 'steps'}</h4>
      <ol className="agent-timeline">{rows.map((row,i)=><li key={i}><code>{row.tool}</code><span>{row.result}</span></li>)}</ol>
      <small>{early && rows.at(-1)?.tool === 'markReview' ? 'The review mark satisfied the stop condition.' : 'The step budget was reached.'}</small>
    </>}</Execution>
  </Surface>
}

export function HistoryWindow() {
  const [turns,setTurns] = useState(2)
  const [step,setStep] = useState(1)
  return <Surface title="Model input inspector" api="prepareStep">
    <div className="agent-inputs"><SelectCount label="Keep recent turns" value={turns} set={setTurns}/>
      <label>Inspect call<select value={step} onChange={e=>setStep(Number(e.target.value))}><option value={0}>Before the tool</option><option value={1}>After the tool</option></select></label></div>
    <Execution run={()=>runHistoryWindow(turns)}>{calls=><>
      <h4>{calls[step].length} {calls[step].length === 1 ? 'message' : 'messages'} received by the model</h4>
      <ol className="agent-timeline">{calls[step].map((row,i)=><li key={i}><code>{row.role}</code><span>{row.text}</span></li>)}</ol>
    </>}</Execution>
  </Surface>
}

export function CustomerContext() {
  const [customer,setCustomer] = useState<keyof typeof customers>('studio')
  const [request,setRequest] = useState('Confirm the next proof review.')
  return <Surface title="Account handoff" api="prepareCall">
    <label>Customer<select value={customer} onChange={e=>setCustomer(e.target.value as keyof typeof customers)}>
      {Object.entries(customers).map(([id,c])=><option key={id} value={id}>{c.name}</option>)}</select></label>
    <label>Service request<input value={request} maxLength={240} onChange={e=>setRequest(e.target.value)}/></label>
    {request.trim() ? <Execution run={()=>runCustomer(customer,request)}>{text=><><h4>Request received by the model</h4><pre>{text}</pre></>}</Execution>
      : <small>Enter a service request to run the handoff.</small>}
  </Surface>
}

function InvalidSample({value,set}: {value:boolean;set:(v:boolean)=>void}) {
  return <label className="agent-check"><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>Test an invalid model response</label>
}

export function ChoiceOutput() {
  const [request,setRequest] = useState('Ship the proofs by Friday.')
  const [invalid,setInvalid] = useState(false)
  return <Surface title="Request routing" api="Output.choice">
    <label>Intake note<input value={request} maxLength={240} onChange={e=>setRequest(e.target.value)}/></label>
    <div className="agent-lanes">{destinations.map(lane=><span key={lane}>{lane}</span>)}</div>
    <InvalidSample value={invalid} set={setInvalid}/>
    {request.trim() ? <Execution run={()=>runChoice(request,invalid)} failure="The SDK rejected the response because its destination was outside the three allowed choices.">
      {choice=><><h4>Validated destination</h4><strong>{choice}</strong></>}
    </Execution> : <small>Enter a note to choose its destination.</small>}
  </Surface>
}

export function ArrayOutput() {
  const [brief,setBrief] = useState('Cut the cover stock\nFold the test sheet\nMount the proof')
  const [invalid,setInvalid] = useState(false)
  return <Surface title="Edition checklist" api="Output.array">
    <label>One work item per line<textarea rows={3} value={brief} maxLength={640} onChange={e=>setBrief(e.target.value)}/></label>
    <InvalidSample value={invalid} set={setInvalid}/>
    {brief.trim() ? <Execution run={()=>runArray(brief,invalid)} failure="The SDK rejected the array because the first work item contained a numeric task.">
      {jobs=><><h4>{jobs.length} validated {jobs.length === 1 ? 'item' : 'items'}</h4><ol className="agent-timeline">{jobs.map(job=><li key={job.position}>
        <code>{String(job.position).padStart(2,'0')}</code><span>{job.task}</span></li>)}</ol></>}
    </Execution> : <small>Enter a work item to generate a checklist.</small>}
  </Surface>
}

export function ToolContext() {
  const [room,setRoom] = useState<keyof typeof rooms>('press')
  return <Surface title="Workspace schedule" api="experimental_context">
    <label>Tool execution context<select value={room} onChange={e=>setRoom(e.target.value as keyof typeof rooms)}>
      {Object.entries(rooms).map(([id,record])=><option key={id} value={id}>{record.name}</option>)}</select></label>
    <Execution run={()=>runToolContext(room)}>{result=><>
      <h4>Model requested</h4><code>readSchedule({JSON.stringify(result.input)})</code>
      <h4>{result.output.room} availability</h4>
      <div className="agent-lanes">{result.output.slots.map(slot=><span key={slot}>{slot}</span>)}</div>
    </>}</Execution>
  </Surface>
}
