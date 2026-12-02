import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useEffect, useState } from 'react'
import type { UIMessage } from 'ai'
import { Markdown } from './licensed/markdown'
import { ChatThread } from './licensed/chat-thread'
import { ToolCallCard, ToolCallGroup, type ToolCall } from './licensed/tool-call-card'
import { StarterPromptsHorizontal } from './licensed/starter-prompts-horizontal'
import { StarterPromptsVertical } from './StarterPromptsVertical'
import './utilities.css'

const report = [
  '### Studio delivery notes',
  'The print run is ready for review. **Proofs** and paper samples arrived in the same shipment.',
  '1. Check the cover stock against the approved proof.\n2. Confirm the number of copies in the delivery.',
  '| Item | Requested | Delivered |\n| --- | ---: | ---: |\n| Proof sets | 12 | 12 |\n| Paper samples | 8 | 10 |',
  'Keep the count with the rest of the delivery record.',
  '\u0060\u0060\u0060json\n{"proofs": 12, "samples": 10}\n\u0060\u0060\u0060',
  '> Two extra samples are available for the binding test.',
].join('\n\n')

function Report() {
  const [length, setLength] = useState(report.length)
  const streaming = length < report.length
  useEffect(() => {
    if (!streaming) return
    const timer = window.setInterval(() => setLength(count => Math.min(report.length, count + 10)), 30)
    return () => window.clearInterval(timer)
  }, [streaming])
  return <div className="registry-stage"><article className="registry-paper"><Markdown text={report.slice(0, length)} streaming={streaming}/></article>
    <Button variant="outline" className="registry-pill" onClick={() => setLength(streaming ? report.length : 0)}>{streaming ? 'Finish now' : 'Replay writing'}</Button></div>
}

const startingMessages: UIMessage[] = [
  {id:'intake', role:'user', parts:[{type:'text', text:'What came with the studio shipment?'}]},
  {id:'reply', role:'assistant', parts:[
    {type:'dynamic-tool', toolName:'read_delivery', toolCallId:'intake-1', state:'output-available', input:{shelf:'A4'}, output:{proofs:12,samples:10}},
    {type:'text', text:'We received **12 proofs** and **10 paper samples**.\n\n| Item | Ordered | Received |\n| --- | ---: | ---: |\n| Proofs | 12 | 12 |\n| Samples | 8 | 10 |\n\nThe two extra samples can be used for the binding test.'},
  ]},
]
function Thread() {
  const [messages, setMessages] = useState(startingMessages)
  const [draft, setDraft] = useState('')
  return <div className="registry-stage"><div className="registry-chat"><ChatThread label="Studio conversation" messages={messages}/>
    <form onSubmit={event => {
      event.preventDefault()
      if (!draft.trim()) return
      setMessages(current => [...current, {id:crypto.randomUUID(),role:'user',parts:[{type:'text',text:draft.trim()}]},
        {id:crypto.randomUUID(),role:'assistant',parts:[{type:'text',text:'The current delivery record lists 12 proofs and 10 samples. Two spare samples are reserved for binding.'}]}])
      setDraft('')
    }}><Input aria-label="Ask about the shipment" placeholder="Ask about the shipment…" value={draft} onChange={e=>setDraft(e.target.value)}/>
      <Button type="submit" disabled={!draft.trim()}>Send</Button></form></div></div>
}

const searchCall: ToolCall = {id:'a',name:'find_proofs',status:'done',input:{shelf:'A4'},output:{matches:12},durationMs:850}
const writeCall: ToolCall = {id:'b',name:'reserve_samples',status:'approval',input:{count:2},reason:'This reserves two samples for the binding team.'}
const modes = ['In progress','Single call','Review','Completed'] as const
type Mode = typeof modes[number]
function ToolRuns() {
  const [mode,setMode] = useState<Mode>('In progress')
  const [decision,setDecision] = useState<ToolCall['status']>('approval')
  const [elapsed, setElapsed] = useState(false)
  useEffect(() => {
    if (mode !== 'In progress' || elapsed) return
    const timer = window.setTimeout(() => setElapsed(true), 5000)
    return () => window.clearTimeout(timer)
  }, [mode, elapsed])
  const active: ToolCall = {...writeCall, status:(mode==='Completed' || (mode==='In progress' && elapsed)) ? 'done' : mode==='Review' ? decision : 'running'}
  if (active.status === 'done') { active.output = {reserved:2}; active.durationMs = 1300 }
  return <div className="registry-stage">
    <div role="group" aria-label="Tool example" className="registry-modes">{modes.map(item=><Button variant="ghost" key={item} aria-pressed={mode===item}
      onClick={()=>{setMode(item); setDecision('approval'); setElapsed(false)}}>{item}</Button>)}</div>
    <div className="registry-thread-context">Find the proofs and reserve two binding samples.</div>
    <div className="registry-tool" key={mode}>{mode==='Single call' ? <ToolCallCard call={searchCall} defaultOpen/> :
      <ToolCallGroup calls={mode==='Review' ? [active] : [searchCall,active]} defaultOpen
        onApprove={()=>setDecision('done')} onDeny={()=>setDecision('denied')}/>}</div>
  </div>
}

const suggestions = [
  {id:'notes', text:'Summarize the last proof review.', recent:true, hint:'Recent'},
  {id:'find', text:'Find the delivery record.', requires:'search', hint:'Search'},
  {id:'outline', text:'Draft an editorial outline.'},
  {id:'schedule', text:'Schedule the next studio check.'},
  {id:'review', text:'Review the paper samples.'},
  {id:'owner', text:'Find the owner of the binding test.',requires:'search'},
]
function Suggestions({variant}:{variant:string}) {
  const [scenario,setScenario] = useState('Usual')
  const connected = scenario === 'Usual'
  const [picked,setPicked] = useState('')
  const List = variant === 'horizontal' ? StarterPromptsHorizontal : StarterPromptsVertical
  return <div className="registry-stage"><div className="registry-modes" role="group" aria-label="Suggestion state">
    {['Usual','Offline','New session'].map(label=><Button variant="ghost" key={label} aria-pressed={scenario===label} onClick={()=>{setScenario(label); setPicked('')}}>{label}</Button>)}</div>
    <div className="registry-suggestions"><List prompts={scenario === 'New session' ? [] : suggestions} tools={connected?['search']:[]} max={4}
    title="Where shall we start?" description="Pick a task for this studio session." onSelect={item=>setPicked(item.text)}/></div>
    {scenario === 'New session' && <p>No suggestions for this session yet.</p>}
    {picked && <output>{picked}</output>}</div>
}

export default function LiveExamples({item,variant}:{item:string;variant:string}) {
  if (item === 'starter-prompts') return <Suggestions variant={variant}/>
  if (item === 'markdown') return <Report/>
  if (item === 'chat-thread') return <Thread/>
  return <ToolRuns/>
}
