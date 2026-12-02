import { Card, CardHeader, CardTitle } from '../ui/card'
import { NativeSelect } from '../ui/native-select'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { useState, type ReactNode } from 'react'
import { conversation, customers, destinations, rooms, runArray, runChoice, runCustomerHandoff, compareHistory, runStopReport, runToolContext } from './controls'
import { Execution } from './Execution'
import './controls.css'

function Surface({title, api, children}: { title:string; api:string; children:ReactNode }) {
  return <Card asChild><section className="agent-control"><CardHeader asChild><header><CardTitle asChild><h3>{title}</h3></CardTitle><code>{api}</code></header></CardHeader>{children}</section></Card>
}

function SelectCount({label,value,set}: {label:string;value:number;set:(n:number)=>void}) {
  return <label>{label}<NativeSelect value={value} onChange={e=>set(Number(e.target.value))}>
    {[1,2,3,4].map(n=><option key={n} value={n}>{n}</option>)}
  </NativeSelect></label>
}

export function StopRules() {
  const [steps,setSteps] = useState(4)
  const [prompt,setPrompt] = useState('Read the proof cards in order.')
  const [early,setEarly] = useState(true)
  const [swatches,setSwatches] = useState(false)
  return <Surface title="Print review loop" api="stopWhen">
    <div className="agent-inputs"><SelectCount label="Step budget" value={steps} set={setSteps}/>
      <label className="agent-check"><input type="checkbox" checked={early} onChange={e=>setEarly(e.target.checked)}/>Stop when a card is marked</label>
      <label className="agent-check"><input type="checkbox" checked={swatches} onChange={e=>setSwatches(e.target.checked)}/>Stop on the ink swatch result</label></div>
    <label>Review request<Input value={prompt} maxLength={240} onChange={e=>setPrompt(e.target.value)}/></label>
    {prompt.trim() && <Execution scenario="stop" values={{steps,early,swatches,prompt}} run={signal=>runStopReport(steps,early,swatches,prompt,{signal})}>{({rows,steps:count,reason})=><>
      <h4>{count} executed {count === 1 ? 'step' : 'steps'}</h4>
      <ol className="agent-timeline">{rows.map((row,i)=><li key={i}><code>{row.tool}</code><span>{row.result}</span></li>)}</ol>
      <small>{reason}</small>
    </>}</Execution>}
  </Surface>
}

export function HistoryWindow() {
  const [turns,setTurns] = useState(2)
  const [step,setStep] = useState(1)
  const [followUp,setFollowUp] = useState('')
  const [compare,setCompare] = useState(false)
  return <Surface title="Model input inspector" api="prepareStep">
    <div className="agent-inputs"><SelectCount label="Keep recent turns" value={turns} set={setTurns}/>
      <label>Inspect call<NativeSelect value={step} onChange={e=>setStep(Number(e.target.value))}><option value={0}>Before the tool</option><option value={1}>After the tool</option></NativeSelect></label></div>
    <details className="agent-inspector"><summary>Preview {conversation.length} seeded messages</summary><ol className="agent-timeline">{conversation.map((row,i)=><li key={i}><code>{row.role}</code><span>{String(row.content)}</span></li>)}</ol></details>
    <label>Follow-up turn<Input value={followUp} maxLength={240} placeholder="Ask another proof question" onChange={e=>setFollowUp(e.target.value)}/></label>
    <label className="agent-check"><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/>Compare with an untrimmed run</label>
    <Execution scenario="history" values={{turns,followUp,compare}} run={signal=>compareHistory(turns,followUp,compare,{signal})}>{({trimmed,baseline,sizes})=>{
      const call=trimmed[step]
      if (!call) return <small>The model ended before this step.</small>
      return <>
        <small>{sizes[step]} before trimming · {sizes[step] - call.length} removed</small>
        <h4>{call.length} {call.length === 1 ? 'message' : 'messages'} received by the model</h4>
        <ol className="agent-timeline">{call.map((row,i)=><li key={i}><code>{row.role}</code><span>{row.text}</span></li>)}</ol>
        {baseline?.[step] && <details className="agent-inspector"><summary>Untrimmed run · {baseline[step].length} messages</summary><ol className="agent-timeline">
          {baseline[step].map((row,i)=><li key={i}><code>{row.role}</code><span>{row.text}</span></li>)}</ol></details>}
      </>
    }}</Execution>
  </Surface>
}

export function CustomerContext() {
  const [customer,setCustomer] = useState<keyof typeof customers>('studio')
  const [request,setRequest] = useState('Confirm the next proof review.')
  const [priority,setPriority] = useState<'routine'|'urgent'>('routine')
  return <Surface title="Account handoff" api="prepareCall">
    <label>Customer<NativeSelect value={customer} onChange={e=>setCustomer(e.target.value as keyof typeof customers)}>
      {Object.entries(customers).map(([id,c])=><option key={id} value={id}>{c.name}</option>)}</NativeSelect></label>
    <label>Priority<NativeSelect value={priority} onChange={e=>setPriority(e.target.value as typeof priority)}><option value="routine">Routine</option><option value="urgent">Urgent</option></NativeSelect></label>
    <label>Service request<Input value={request} maxLength={240} onChange={e=>setRequest(e.target.value)}/></label>
    {request.trim() ? <Execution scenario="customer" values={{customer,priority,request}} run={signal=>runCustomerHandoff(customer,request,priority,{signal})}>{handoff=><>
      <h4>Account handoff</h4><pre>{handoff.answer}</pre>
      <ul className="agent-timeline">{handoff.executed.map((item,index)=><li key={index}><code>{item.tool}</code><span>{item.output}</span></li>)}</ul>
    </>}</Execution>
      : <small>Enter a service request to run the handoff.</small>}
  </Surface>
}

function InvalidSample({value,set}: {value:boolean;set:(v:boolean)=>void}) {
  return <label className="agent-check"><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>Test an invalid model response</label>
}

function StructuredExample({kind, request}: {kind:'choice'|'array';request:string}) {
  const [copied,setCopied] = useState('')
  const output = kind === 'choice'
    ? 'Output.choice({ options: '+JSON.stringify(destinations)+' })'
    : 'Output.array({ element: jsonSchema({ type: "object", properties: { position: { type: "integer", minimum: 1 }, task: { type: "string", minLength: 1 } }, required: ["position", "task"], additionalProperties: false }) })'
  const source = 'const agent = new ToolLoopAgent({ model, output: '+output+' })\nconst { output } = await agent.generate({ prompt: '+JSON.stringify(request)+' })'
  return <details className="agent-inspector"><summary>Show SDK example</summary><pre>{source}</pre>
    <Button size="xs" variant="outline" type="button" onClick={async()=>{
      try {await navigator.clipboard.writeText(source);setCopied(source)} catch {setCopied('unavailable')}
    }}>Copy SDK example</Button>{copied === source && <small role="status">Copied</small>}
    {copied === 'unavailable' && <small role="status">Select the example to copy it.</small>}
  </details>
}

export function ChoiceOutput() {
  const [request,setRequest] = useState('Ship the proofs by Friday.')
  const [invalid,setInvalid] = useState(false)
  return <Surface title="Request routing" api="Output.choice">
    <label>Intake note<Input value={request} maxLength={240} onChange={e=>setRequest(e.target.value)}/></label>
    <div className="agent-presets">{['Sketch the jacket','Bind the proof','Ship the edition'].map(note=><Button variant="outline" key={note} type="button" aria-pressed={request===note} onClick={()=>setRequest(note)}>{note}</Button>)}</div>
    <div className="agent-lanes" aria-label="Allowed destinations">{destinations.map(lane=><span key={lane}>{lane}</span>)}</div>
    <InvalidSample value={invalid} set={setInvalid}/>
    <StructuredExample kind="choice" request={request}/>
    {request.trim() ? <Execution manual scenario="choice" values={{request,invalid}} run={signal=>runChoice(request,invalid,{signal})} failure="The SDK rejected the response because its destination was outside the three allowed choices.">
      {choice=><><h4>Validated destination</h4><strong>{choice}</strong></>}
    </Execution> : <small>Enter a note to choose its destination.</small>}
  </Surface>
}

export function ArrayOutput() {
  const [brief,setBrief] = useState('Cut the cover stock\nFold the test sheet\nMount the proof')
  const [invalid,setInvalid] = useState(false)
  return <Surface title="Edition checklist" api="Output.array">
    <label>One work item per line<Textarea rows={3} value={brief} maxLength={640} onChange={e=>setBrief(e.target.value)}/></label>
    <div className="agent-presets"><Button variant="outline" type="button" aria-pressed={brief==='Fold the sheet\nStaple the spine'} onClick={()=>setBrief('Fold the sheet\nStaple the spine')}>Binding run</Button><Button variant="outline" type="button" aria-pressed={brief==='Inspect the print\nSign the proof\nPack the edition'} onClick={()=>setBrief('Inspect the print\nSign the proof\nPack the edition')}>Dispatch run</Button></div>
    <InvalidSample value={invalid} set={setInvalid}/>
    <StructuredExample kind="array" request={brief}/>
    {brief.trim() ? <Execution manual scenario="array" values={{brief,invalid}} run={signal=>runArray(brief,invalid,{signal})} failure="The SDK rejected the array because the first work item contained a numeric task.">
      {jobs=><><h4>{jobs.length} validated {jobs.length === 1 ? 'item' : 'items'}</h4><ol className="agent-timeline">{jobs.map(job=><li key={job.position}>
        <code>{String(job.position).padStart(2,'0')}</code><span>{job.task}</span></li>)}</ol></>}
    </Execution> : <small>Enter a work item to generate a checklist.</small>}
  </Surface>
}

export function ToolContext() {
  const [room,setRoom] = useState<keyof typeof rooms>('press')
  const [explicit,setExplicit] = useState<keyof typeof rooms | ''>('')
  return <Surface title="Workspace schedule" api="experimental_context">
    <label>Tool execution context<NativeSelect value={room} onChange={e=>setRoom(e.target.value as keyof typeof rooms)}>
      {Object.entries(rooms).map(([id,record])=><option key={id} value={id}>{record.name}</option>)}</NativeSelect></label>
    <label>Tool room argument<NativeSelect value={explicit} onChange={e=>setExplicit(e.target.value as typeof explicit)}>
      <option value="">Inherit workspace</option>{Object.entries(rooms).map(([key,record])=><option key={key} value={key}>{record.name}</option>)}</NativeSelect></label>
    <Execution scenario="schedule" values={{room,explicit}} run={signal=>runToolContext(room,explicit || undefined,{signal})}>{result=><>
      <details className="agent-inspector" open><summary>readSchedule · completed</summary>
        <dl><dt>Model arguments</dt><dd><code>{JSON.stringify(result.input)}</code></dd>
        <dt>Execution context</dt><dd><code>{JSON.stringify({room})}</code></dd></dl></details>
      <h4>{result.output.room} availability</h4>
      <div className="agent-lanes">{result.output.slots.map(slot=><span key={slot}>{slot}</span>)}</div>
    </>}</Execution>
  </Surface>
}
