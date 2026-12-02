import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { useEffect, useState, type ReactNode } from 'react'
import type { ChatStatus, UIMessage } from 'ai'
import { HugeiconsIcon } from '@hugeicons/react'
import Copy01Icon from '@hugeicons/core-free-icons/Copy01Icon'
import Tick02Icon from '@hugeicons/core-free-icons/Tick02Icon'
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
  const [markdown, setMarkdown] = useState(report)
  const [length, setLength] = useState(report.length)
  const streaming = length < markdown.length
  useEffect(() => {
    if (!streaming) return
    const timer = window.setInterval(() => setLength(count => Math.min(markdown.length, count + 10)), 30)
    return () => window.clearInterval(timer)
  }, [streaming, markdown.length])
  function edit(value: string) {
    setMarkdown(value)
    setLength(value.length)
  }
  return <div className="registry-stage">
    <article className="registry-paper"><Markdown text={markdown.slice(0, length)} streaming={streaming}/></article>
    <Button variant="outline" className="registry-pill" disabled={!markdown} onClick={() => setLength(streaming ? markdown.length : 0)}>
      {streaming ? 'Finish now' : 'Replay writing'}
    </Button>
    <details className="registry-options"><summary>Edit Markdown</summary>
      <Textarea aria-label="Markdown source" value={markdown} onChange={event => edit(event.target.value)}/>
      <Button variant="outline" onClick={() => edit(report)}>Restore sample</Button>
    </details>
  </div>
}

const startingMessages: UIMessage[] = [
  {id:'intake', role:'user', parts:[{type:'text', text:'What came with the studio shipment?'}]},
  {id:'reply', role:'assistant', parts:[
    {type:'dynamic-tool', toolName:'read_delivery', toolCallId:'intake-1', state:'output-available', input:{shelf:'A4'}, output:{proofs:12,samples:10}},
    {type:'text', text:'We received **12 proofs** and **10 paper samples**.\n\n| Item | Ordered | Received |\n| --- | ---: | ---: |\n| Proofs | 12 | 12 |\n| Samples | 8 | 10 |\n\nThe two extra samples can be used for the binding test.'},
  ]},
]
const deliveryAnswer = 'The current delivery record lists 12 proofs and 10 samples. Two spare samples are reserved for binding.'
const deliveryError = 'The delivery record could not be read.'
function textMessage(role: 'user' | 'assistant', text: string): UIMessage {
  return { id: crypto.randomUUID(), role, parts: [{ type: 'text', text }] }
}
function ReplyCopy({message}:{message:UIMessage}) {
  const [result, setResult] = useState<'idle'|'copied'|'error'>('idle')
  useEffect(() => {
    if (result === 'idle') return
    const timer = window.setTimeout(() => setResult('idle'), 1600)
    return () => window.clearTimeout(timer)
  }, [result])
  const label = result === 'copied' ? 'Reply copied' : result === 'error' ? 'Copy failed' : 'Copy reply'
  return <Button variant="ghost" className="registry-copy" aria-label={label} title={label} onClick={async () => {
    try {
      await navigator.clipboard.writeText(message.parts.flatMap(p => p.type === 'text' ? [p.text] : []).join('\n'))
      setResult('copied')
    } catch { setResult('error') }
  }}><HugeiconsIcon icon={result === 'copied' ? Tick02Icon : Copy01Icon} size={14}/></Button>
}
function withCopy(body:ReactNode, message:UIMessage) {
  return message.role === 'assistant' ? <div>{body}<ReplyCopy message={message}/></div> : body
}
function Thread() {
  const [messages, setMessages] = useState(startingMessages)
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState<ChatStatus>('ready')
  const [failNext, setFailNext] = useState(false)
  const busy = status === 'submitted' || status === 'streaming'
  useEffect(() => {
    if (status === 'submitted') {
      const timer = window.setTimeout(() => {
        if (failNext) {
          setFailNext(false)
          setStatus('error')
        } else {
          const answer = textMessage('assistant', deliveryAnswer.slice(0, 12))
          setMessages(current => [...current, answer])
          setStatus('streaming')
        }
      }, 550)
      return () => window.clearTimeout(timer)
    }
    if (status !== 'streaming') return
    let length = 12
    const timer = window.setInterval(() => {
      length = Math.min(length + 12, deliveryAnswer.length)
      const text = deliveryAnswer.slice(0, length)
      setMessages(current => current.map((message,index) => index === current.length - 1
        ? {...message, parts: [{type:'text', text}]} : message))
      if (length === deliveryAnswer.length) setStatus('ready')
    }, 85)
    return () => window.clearInterval(timer)
  }, [status, failNext])
  return <div className="registry-stage"><div className="registry-chat">
    <ChatThread label="Studio conversation" messages={messages} status={status} wrapMessage={withCopy} empty="Start a studio conversation."
      error={status === 'error' ? deliveryError : undefined} onRetry={() => setStatus('submitted')}/>
    <form onSubmit={event => {
      event.preventDefault()
      if (!draft.trim() || busy) return
      const question = textMessage('user', draft.trim())
      setMessages(current => [...current, question])
      setDraft('')
      setStatus('submitted')
    }}>
      <Input aria-label="Ask about the shipment" placeholder="Ask about the shipment…" value={draft} onChange={e=>setDraft(e.target.value)}/>
      <Button type="submit" disabled={!draft.trim() || busy}>Send</Button>
    </form></div>
    <details className="registry-options"><summary>Thread options</summary>
      <label><input type="checkbox" checked={failNext} disabled={busy} onChange={e=>setFailNext(e.target.checked)}/> Fail next reply</label>
      <Button variant="outline" onClick={() => {setStatus('ready'); setFailNext(false); setDraft(''); setMessages([])}}>Clear conversation</Button>
    </details>
  </div>
}

const searchCall: ToolCall = {id:'a',name:'find_proofs',status:'done',input:{shelf:'A4'},output:{matches:12},durationMs:850}
const writeCall: ToolCall = {id:'b',name:'reserve_samples',status:'approval',input:{count:2},reason:'This reserves two samples for the binding team.'}
const modes = ['In progress','Single call','Review','Completed'] as const
type Mode = typeof modes[number] | 'Preparing' | 'Failed'
function ToolRuns() {
  const [mode,setMode] = useState<Mode>('In progress')
  const [decision,setDecision] = useState<ToolCall['status']>('approval')
  const [retried, setRetried] = useState(false)
  const [elapsed, setElapsed] = useState(false)
  useEffect(() => {
    if (mode !== 'In progress' || elapsed) return
    const timer = window.setTimeout(() => setElapsed(true), 5000)
    return () => window.clearTimeout(timer)
  }, [mode, elapsed])
  const active: ToolCall = {...writeCall, status:(mode==='Completed' || (mode==='In progress' && elapsed)) ? 'done' : mode==='Review' ? decision : 'running'}
  if (mode === 'Preparing') { active.status = 'streaming'; active.input = {count: null} }
  if (mode === 'Failed') {
    active.status = retried ? 'done' : 'error'
    active.errorText = 'The sample cabinet did not respond.'
  }
  if (active.status === 'done') { active.output = {reserved:2}; active.durationMs = 1300 }
  function select(item: Mode) {
    setMode(item)
    setDecision('approval')
    setElapsed(false)
    setRetried(false)
  }
  return <div className="registry-stage">
    <div role="group" aria-label="Tool example" className="registry-modes">{modes.map(item=><Button variant="ghost" key={item} aria-pressed={mode===item}
      onClick={()=>select(item)}>{item}</Button>)}</div>
    <div className="registry-thread-context">Find the proofs and reserve two binding samples.</div>
    <div className="registry-tool" key={mode}>{mode==='Single call' ? <ToolCallCard call={searchCall} defaultOpen/> :
      mode==='Failed' || mode==='Preparing' ? <ToolCallCard call={active} defaultOpen onRetry={()=>setRetried(true)}/> :
      <ToolCallGroup calls={mode==='Review' ? [active] : [searchCall,active]} defaultOpen
        onApprove={()=>setDecision('done')} onDeny={()=>setDecision('denied')}/>}</div>
    <details className="registry-options"><summary>More tool states</summary>
      <div className="registry-modes">{(['Preparing','Failed'] as const).map(item=>
        <Button variant="ghost" key={item} aria-pressed={mode===item} onClick={()=>select(item)}>{item}</Button>)}</div>
    </details>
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
  const connected = scenario !== 'Offline'
  const [picked,setPicked] = useState('')
  const List = variant === 'horizontal' ? StarterPromptsHorizontal : StarterPromptsVertical
  const option = (label: string) => <Button variant="ghost" key={label} aria-pressed={scenario===label}
    onClick={() => {setScenario(label); setPicked('')}}>{label}</Button>
  return <div className="registry-stage"><div className="registry-modes" role="group" aria-label="Suggestion state">
    {['Usual','Offline','New session'].map(option)}</div>
    <div className="registry-suggestions"><List prompts={scenario === 'New session' ? [] : suggestions} tools={connected?['search']:[]} max={4}
    disabled={scenario === 'Disabled'} loading={scenario === 'Loading'} title="Where shall we start?" onSelect={item=>setPicked(item.text)}/></div>
    {scenario === 'New session' && <p>No suggestions for this session yet.</p>}
    {picked && <output>{picked}</output>}
    <details className="registry-options"><summary>More suggestion states</summary>
      <div className="registry-modes">{['Loading','Disabled'].map(option)}</div>
    </details></div>
}

export default function LiveExamples({item,variant}:{item:string;variant:string}) {
  if (item === 'starter-prompts') return <Suggestions variant={variant}/>
  if (item === 'markdown') return <Report/>
  if (item === 'chat-thread') return <Thread/>
  return <ToolRuns/>
}
