import { LiveContext } from './live-context'
import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { useState } from 'react'
import { ComposerMenu, ContextPicker, ModeSwitcher, PromptEnhancer } from './composer-tools'

const mentionChoices = [
  { id:'brief', group:'Files', symbol:'F', label:'Project brief', description:'Studio / planning', insert:'@project-brief' },
  { id:'index', group:'Files', symbol:'F', label:'Proof index', description:'Studio / proofs', insert:'@proof-index' },
  { id:'handoff', group:'Pages', symbol:'¶', label:'Handoff notes', description:'Team handbook', insert:'@handoff-notes' },
  { id:'lena', group:'People', symbol:'LI', label:'Lena Ito', description:'Project owner', insert:'@lena-ito' },
  { id:'tracker', group:'Tools', symbol:'T', label:'Issue tracker', description:'Connected · workspace tickets', insert:'@issue-tracker' },
]
const commandChoices = [
  { id:'summarize', group:'Writing', symbol:'≡', label:'Summarize', description:'/summarize <text>', insert:'/summarize' },
  { id:'checklist', group:'Planning', symbol:'✓', label:'Checklist', description:'/checklist <items>', insert:'/checklist' },
  { id:'compare', group:'Planning', symbol:'⇄', label:'Compare', description:'/compare <first> | <second>', insert:'/compare' },
]
const agentChoices = [
  { id:'research', group:'Agents', symbol:'R', label:'Researcher', description:'Available · project sources', insert:'@researcher' },
  { id:'editor', group:'Agents', symbol:'E', label:'Editor', description:'Busy · weekly digest', insert:'@editor', unavailable:true },
  { id:'planner', group:'Agents', symbol:'P', label:'Planner', description:'Available · milestones', insert:'@planner' },
  { id:'lee', group:'People', symbol:'JL', label:'Jules Lee', description:'Online · production', insert:'@jules-lee' },
]

function readMentions(draft:string, choices:typeof mentionChoices) {
  const tokens = new Set(draft.match(/@[\w-]+/g))
  return choices.filter(choice=>tokens.has(choice.insert))
}

function runCommand(draft:string) {
  const [command,...rest] = draft.split(/\s+/)
  const input = rest.join(' ')
  if (!input) return {title:'Arguments needed',text:'Add text after the command and submit it again.'}
  switch(command.toLowerCase()) {
    case '/summarize': return {title:'Summary',text:input.split(/(?<=[.!?])\s+/)[0]}
    case '/checklist': return {title:'Checklist',text:input.split(/[,;]/).map(item=>item.trim()).filter(Boolean).map(item=>'□ '+item).join('\n')}
    case '/compare': {
      const [first,second] = input.split('|').map(item=>item.trim())
      if (!first || !second) return {title:'Two entries needed',text:'Separate the two entries with a vertical bar.'}
      const firstWords = new Set(first.toLowerCase().match(/[\p{L}\p{N}]+/gu))
      const secondWords = new Set(second.toLowerCase().match(/[\p{L}\p{N}]+/gu))
      const shared = [...firstWords].filter(word=>secondWords.has(word))
      return {title:'Comparison',text:shared.length ? 'Shared terms · '+shared.join(', ') : 'The entries share no terms.'}
    }
    default: return {title:'Unknown command',text:'Choose Summarize, Checklist or Compare.'}
  }
}
const contextItems = [
  { id: 'brief', label: 'Product brief', type: 'Document', tokens: 1700 },
  { id: 'notes', label: 'Interview notes', type: 'Document', tokens: 5700 },
  { id: 'issues', label: 'Open issues', type: 'Page', tokens: 3400 },
  { id: 'budget', label: 'Budget notes', type: 'Document', tokens: 760 },
  { id: 'shipping', label: 'Shipping checklist', type: 'Page', tokens: 920 },
  { id: 'changes', label: 'Release changelog', type: 'Document', tokens: 1250 },
]
const workModes = [
  { id: 'explain', label: 'Explain', description: 'Capture a read-only note for this conversation.', capabilities: ['Read context'], tools:['readContext'] },
  { id: 'research', label: 'Research', description: 'Search the studio source index and return matching records.', capabilities: ['Read context', 'Search sources'], tools:['readContext','searchIndex'] },
  { id: 'review', label: 'Review', description: 'Prepare a change for a teammate to approve.', capabilities: ['Read context', 'Propose changes'], tools:['readContext','proposeChange'] },
]

export function MentionDemo() {
  return <ComposerMenu choices={mentionChoices} trigger="@" label="Mention workspace context" initial="Review @" onSubmit={draft=>{
    const mentions = readMentions(draft,mentionChoices)
    return {title:'Draft context',text:mentions.length ? mentions.map(choice=>choice.group+' · '+choice.label).join('\n') : 'No workspace sources referenced.'}
  }}/>
}
export function SlashCommandDemo() {
  return <ComposerMenu choices={commandChoices} trigger="/" label="Run a prompt command" initial="/" trackRecent recentStorageKey="fieldwork.commands.recent.v1" onSubmit={runCommand}/>
}
export function AgentMentionDemo() {
  return <ComposerMenu choices={agentChoices} trigger="@" label="Choose a teammate" initial="Ask @" placement="below" onSubmit={draft=>{
    const mentions = readMentions(draft,agentChoices.filter(agent=>!agent.unavailable))
    return {title:'Local assignment',text:mentions.length ? mentions.map(entry=>entry.label).join(', ')+' · '+draft : 'Mention an available teammate to assign this draft.'}
  }}/>
}
export function PromptEnhancerDemo() {
  return <PromptEnhancer initial="Help me summarize the launch feedback." enhance={async (draft,signal) => {
    await new Promise<void>((resolve,reject)=>{
      const timer = setTimeout(resolve,450)
      signal.addEventListener('abort',()=>{clearTimeout(timer);reject(signal.reason)},{once:true})
    })
    return (
    `Task: ${draft}\n\nContext: use the launch feedback provided in the conversation.\nDeliverable: list three insights and two next actions.\nCheck: cite the feedback behind each insight.`
    )
  }} />
}

export function ContextPickerDemo() {
  const [selected, setSelected] = useState(['brief'])
  const [draft,setDraft] = useState('')
  const [packet,setPacket] = useState('')
  const [measured,setMeasured] = useState(false)
  const selectedTokens = contextItems.filter(item=>selected.includes(item.id)).reduce((sum,item)=>sum+item.tokens,0)
  const tabs = <div className="aui-segmented" role="group" aria-label="Context sources">
    <Button variant="outline" aria-pressed={!measured} onClick={()=>setMeasured(false)}>Sample catalog</Button>
    <Button variant="outline" aria-pressed={measured} onClick={()=>setMeasured(true)}>My files and queue</Button></div>
  if (measured) return <div className="aui-stack">{tabs}<LiveContext/></div>
  return <div className="aui-stack">{tabs}<ContextPicker items={contextItems} selected={selected} onChange={ids=>{setSelected(ids);setPacket('')}} tokenLimit={8000}>
    <form className="cm-draft" onSubmit={event=>{
      event.preventDefault()
      if (!draft.trim() || selectedTokens>8000) return
      const included = contextItems.filter(item=>selected.includes(item.id))
      setPacket(JSON.stringify({prompt:draft.trim(),context:included.map(item=>item.id),tokens:included.reduce((total,item)=>total+item.tokens,0)},null,2))
    }}>
      <Textarea aria-label="Prompt with context" placeholder="Ask about the selected sources…" rows={2} value={draft} onChange={event=>{setDraft(event.currentTarget.value);setPacket('')}}/>
      <div className="cm-footer"><small>{selected.length} selected</small><Button variant="outline" type="submit" disabled={!draft.trim() || selectedTokens>8000}>Build request</Button></div>
    </form>
    {packet && <details className="cm-json" open><summary>Prepared request</summary><pre>{packet}</pre></details>}
  </ContextPicker></div>
}

export function ModeDemo() {
  const [mode, setMode] = useState('explain')
  const [draft,setDraft] = useState('')
  const [submitted,setSubmitted] = useState<{mode:string; result:string; parameters:string; approval:'pending'|'approved'|null}>()
  const active = workModes.find(item=>item.id===mode)!
  const request = {
    mode:active.id,
    tools:active.tools,
    permission:mode==='review' ? 'confirm-proposal' : 'read-only',
    prompt:draft.trim(),
  }
  function send() {
    if (!request.prompt) return
    const referenced = contextItems.filter(item=>request.prompt.toLowerCase().includes(item.label.split(' ')[0].toLowerCase()))
    const result = request.tools.includes('searchIndex')
      ? (referenced.length ? 'Matching records · '+referenced.map(item=>item.label).join(', ') : 'No matching records in the local source index.')
      : request.tools.includes('proposeChange') ? 'Proposed for review · '+request.prompt : 'Read-only note · '+request.prompt
    setSubmitted({mode:active.label,result,parameters:JSON.stringify(request,null,2),approval:request.permission==='confirm-proposal' ? 'pending' : null})
  }
  return <ModeSwitcher modes={workModes} value={mode} onChange={setMode}>
    <form className="cm-draft" onSubmit={event=>{event.preventDefault();send()}}>
      <label className="aui-visually-hidden" htmlFor="mode-demo-prompt">Mode prompt</label>
      <Textarea id="mode-demo-prompt" rows={2} value={draft} onChange={event=>setDraft(event.currentTarget.value)}
        placeholder={mode==='research' ? 'Find the product brief or interview notes…' : mode==='review' ? 'Describe a change to review…' : 'Add a note about the current task…'}
        onKeyDown={event=>{if((event.ctrlKey || event.metaKey) && event.key==='Enter' && !event.nativeEvent.isComposing){event.preventDefault();send()}}}/>
      <div className="cm-footer"><small>{request.permission==='read-only' ? 'Read only' : 'Review required'}</small>
        <Button variant="outline" type="submit" aria-label="Run mode request" disabled={!draft.trim()}>↑</Button></div>
    </form>
    <details className="cm-json"><summary>Inspect request parameters</summary><pre>{JSON.stringify(request,null,2)}</pre></details>
    {submitted && <div role="status" className="cm-receipt"><strong>{submitted.mode} request</strong><p>{submitted.result}</p>
      {submitted.approval==='pending' && <Button variant="outline" type="button" onClick={()=>setSubmitted({...submitted,approval:'approved'})}>Approve local proposal</Button>}
      {submitted.approval==='approved' && <small>Proposal approved for this session.</small>}
      <details className="cm-json"><summary>Submitted request</summary><pre>{submitted.parameters}</pre></details></div>}
  </ModeSwitcher>
}

export { QueueDemo } from './message-queue-demo'
