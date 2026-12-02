import { Add01Icon,BookOpen01Icon,Folder01Icon,Message01Icon,PanelLeftIcon,Search01Icon,UserCircleIcon,UserGroupIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Button } from '../ui/button'
import { NativeSelect } from '../ui/native-select'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { DemoEntry } from '../catalog-types'
import { Card, Segments, useLocal } from './ui'
import { createSession, openSession, useSessionsStore } from '../sessions-ui/store'

const agentNames = ['Release steward', 'Proof reader', 'Notebook editor']
const agents = [
  { task: 'Validate repeat imports', mode: 'Needs review', cost: '$0.02', span: '8.6s', trace: ['Load sample rows', 'Run duplicate check', 'Record review findings'] },
  { task: 'Verify labels in print proof', mode: 'Complete', cost: '$0.01', span: '5.1s', trace: ['Read proof checklist', 'Check annotation labels', 'Write proof summary'] },
  { task: 'Review citations in interview notes', mode: 'Paused', cost: '$0.03', span: '12.4s', trace: ['Read notes', 'Group claims', 'Wait for citation review'] },
] as const

function AgentsScreen() {
  const [chosen, setChosen] = useState(0)
  const [run, setRun] = useState(0)
  const [retried, setRetried] = useState<string[]>([])
  const sorted = [chosen, ...agentNames.map((_, i) => i).filter((i) => i !== chosen)]
  const detail = agents[run]
  return <Card title="Agent runs" wide tools={<small>Local run ledger</small>}>
    <div className="fww-three">
      <nav className="fww-rail fww-stack" aria-label="Agents">
        {agentNames.map((name, index) => <Button variant="ghost" key={name} type="button" aria-pressed={chosen === index} onClick={() => { setChosen(index); setRun(index) }}>{name}</Button>)}
      </nav>
      <div className="fww-stack fww-table-scroll" tabIndex={0}>
        <table className="fww-table"><thead><tr><th>Run</th><th>Duration</th><th>Cost</th></tr></thead>
          <tbody>{sorted.map((index) => <tr key={index} data-selected={run === index}><td><Button variant="ghost" type="button" aria-pressed={run === index} onClick={() => setRun(index)}>{agents[index].task}</Button></td><td>{agents[index].span}</td><td>{agents[index].cost}</td></tr>)}</tbody>
        </table>
      </div>
      <article className="fww-panel fww-stack" aria-label="Run trace"><strong>{detail.task}</strong><small>{retried.includes(detail.task) ? 'Retried · Complete' : detail.mode} · {detail.span}</small>
        <ol className="fww-track">{detail.trace.map((step, index) => <li key={step}><span>{step}</span><i aria-hidden="true" style={{ width: (42 + index * 21) + '%' }} /></li>)}</ol>
        {detail.mode !== 'Complete' && !retried.includes(detail.task) ? <Button variant="outline" type="button" onClick={() => setRetried((previous) => [...previous, detail.task])}>Replay run</Button> : null}
      </article>
    </div>
  </Card>
}

const boardChannels = ['Delivery', 'Studio', 'Operations'] as const
const boardSamples = {
  Delivery: 'Move the remaining import cases into the release checklist.',
  Studio: 'Compare the proof colors with the press calibration card.',
  Operations: 'Group the access review notes by workspace.',
}

function BoardScreen() {
  const [channel, setChannel] = useState<typeof boardChannels[number]>('Delivery')
  const [view, setView] = useState<'Work queue' | 'Decisions'>('Work queue')
  const [choice, setChoice] = useLocal('board-review', '')
  const [notes, setNotes] = useLocal<Record<string, string[]>>('board-notes', {})
  const [draft, setDraft] = useState('')
  return <Card title="Coordination board" wide tools={<small>{channel} board</small>}>
    <div className="fww-three">
      <nav className="fww-rail fww-stack" aria-label="Board channels">
        {boardChannels.map((name) => <Button variant="ghost" key={name} type="button" aria-pressed={channel === name} onClick={() => { setChannel(name); setDraft('') }}>{name}</Button>)}
      </nav>
      <section className="fww-stack fww-panel" aria-label="Channel thread"><strong>{boardSamples[channel]}</strong>
        <ul className="fww-list"><li><b>June</b><p>Confirm the first change before updating the board.</p></li>
          {(notes[channel] ?? []).map((note, index) => <li key={index}><b>You</b><p>{note}</p></li>)}</ul>
        <form className="fww-row fww-input-row" onSubmit={(event) => {
          event.preventDefault()
          if (!draft.trim()) return
          setNotes((previous) => ({ ...previous, [channel]: [...(previous[channel] ?? []), draft.trim()] }))
          setDraft('')
        }}>
          <Input aria-label="Board reply" placeholder="Reply in this thread…" value={draft} onChange={(event) => setDraft(event.target.value)} />
          <Button className="fww-primary" type="submit" disabled={!draft.trim()}>Post</Button>
        </form>
      </section>
      <section className="fww-stack" aria-label="Board activity">
        <Segments label="Activity view" items={['Work queue', 'Decisions']} selected={view} onSelect={setView} />
        {view === 'Work queue' ? <div className="fww-panel fww-stack">
          <strong>Waiting for your review</strong><p>Should the studio review move to tomorrow?</p>
          {choice ? <small role="status">{choice}</small> : <div className="fww-row">
            <Button variant="outline" type="button" onClick={() => setChoice('Keep today’s review')}>Keep today</Button>
            <Button variant="outline" type="button" className="fww-primary" onClick={() => setChoice('Moved to tomorrow')}>Move it</Button>
          </div>}
        </div> : <p>{choice || 'No decision recorded yet.'}</p>}
      </section>
    </div>
  </Card>
}

const dockFiles = ['Release checklist', 'Proof plan', 'Run options', 'Browser preview'] as const
type DockFile = typeof dockFiles[number]

function PanelDock() {
  const [opened, setOpened] = useLocal<DockFile[]>('dock-open', [...dockFiles.slice(0,3)])
  const [selected, setSelected] = useState<DockFile>('Release checklist')
  const [completed, setCompleted] = useLocal<string[]>('dock-checks', [])
  const current = opened.includes(selected) ? selected : opened[0]
  return <Card title="Workspace dock" tools={<NativeSelect aria-label="Open a panel" value="" onChange={(event) => {
    const file = event.target.value as DockFile
    if (!file) return
    setOpened((previous) => previous.includes(file)?previous:[...previous,file])
    setSelected(file)
  }}><option value="">Open a panel</option>{dockFiles.filter((file) => !opened.includes(file)).map((file) => <option key={file}>{file}</option>)}</NativeSelect>}>
    <div className="fww-tabs" role="group" aria-label="Dock tabs">
      {opened.map((file) => <div key={file} className="fww-row fww-nowrap"><Button variant="ghost" type="button" aria-pressed={current === file} onClick={() => setSelected(file)}>{file}</Button><Button variant="ghost" type="button" aria-label={'Close ' + file} onClick={() => setOpened((previous) => previous.filter((item) => item !== file))}>×</Button></div>)}
    </div>
    {opened.map(file=><article className="fww-panel fww-stack fww-document" key={file} hidden={current!==file} aria-label="Active dock panel">
      <h4>{file}</h4>
      {file==='Release checklist'?['Confirm repeated rows','Review keyboard navigation','Send handoff notes'].map(item=>
        <label className="fww-row" key={item}><input type="checkbox" checked={completed.includes(item)} onChange={()=>setCompleted(previous=>
          previous.includes(item)?previous.filter(entry=>entry!==item):[...previous,item])}/>{item}</label>):
        file==='Proof plan'?<><p>Review the first and final press sheets. Compare margins and note any changed spot colors.</p><a href="#knowledge-sources">View a source record</a></>:
        file==='Run options'?<pre>{JSON.stringify({review:'required',batchSize:50},null,2)}</pre>:
        <iframe title="Local proof page" sandbox="allow-forms" srcDoc={'<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><style>body{font:14px/1.5 system-ui;color:#212126}label{display:grid;gap:4px}input{max-width:100%;border:1px solid #ccc;padding:5px}</style><body><strong>Press proof</strong><p>Record a margin to check before sign-off.</p><label>Proof margin<input></label></body></html>'}/>}
    </article>)}
    {!current&&<article className="fww-panel"><h4>No panel open</h4><p>Choose a panel to continue.</p></article>}
  </Card>
}

const commands = [
  { title: 'Import release checks', group: 'Threads', detail: 'Delivery · active', route: 'thread-search' },
  { title: 'Proof review assistant', group: 'Agents', detail: 'Studio · reviewer', route: 'agents-screen' },
  { title: 'Start a thread', group: 'Actions', detail: 'Create a local conversation', route: 'session-list' },
  { title: 'Release checklist', group: 'Files', detail: 'Workspace note', route: 'panel-dock' },
]
const commandTypes = ['All', 'Threads', 'Agents', 'Actions', 'Files'] as const

function CommandBar() {
  const [filter, setFilter] = useState<typeof commandTypes[number]>('All')
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const [modal, setModal] = useState(false)
  const sessions = useSessionsStore()
  const dialog = useRef<HTMLDialogElement>(null)
  const rows = commands.filter((row) => (filter === 'All' || row.group === filter) && row.title.toLowerCase().includes(query.trim().toLowerCase()))
  const selected = rows[Math.min(index, rows.length - 1)]
  function execute(row: typeof commands[number]) {
    if (row.group === 'Actions') {
      sessions.update(createSession)
      location.hash = 'chat-screen'
      return
    }
    location.hash = row.route
  }
  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal()
  }, [modal])
  const body = <div className="fww-stack">
    <Input type="search" aria-label="Search workspace commands" placeholder="Search threads, agents, actions or files" value={query} onChange={(event) => { setQuery(event.target.value); setIndex(0) }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || !rows.length) return
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setIndex((Math.min(index, rows.length - 1) + rows.length + (event.key === 'ArrowDown' ? 1 : -1)) % rows.length) }
        if (event.key === 'Enter' && selected) execute(selected)
      }} />
    <Segments label="Command type" items={commandTypes} selected={filter} onSelect={(kind) => { setFilter(kind); setIndex(0) }} />
    <ul className="fww-list">{rows.map((row) => <li key={row.title}>
      <Button variant="ghost" className="fww-list-button" type="button" aria-pressed={row === selected} onClick={() => execute(row)}><b>{row.title}</b><small>{row.group} · {row.detail}</small></Button>
    </li>)}</ul>
    {!rows.length ? <p>No results for this filter.</p> : <small>{rows.length} results · ↑ ↓ to move, Enter to open</small>}
  </div>
  return <Card title="Workspace command bar" tools={<Button variant="outline" type="button" onClick={() => setModal(true)}>Open as dialog</Button>}>
    {modal ? <dialog ref={dialog} className="fww-dialog fww-stack" aria-label="Workspace commands" onClose={() => setModal(false)}>
      <div className="fww-row fww-between"><strong>Workspace commands</strong><Button variant="outline" onClick={() => dialog.current?.close()}>Close</Button></div>{body}
    </dialog> : body}
  </Card>
}

const channelTree = [
  { group: 'Delivery', children: ['release', 'imports', 'handoffs'] },
  { group: 'Studio', children: ['proofs', 'field-notes'] },
  { group: 'Operations', children: ['access', 'meetings'] },
]
function ChannelTree() {
  const [folded, setFolded] = useLocal<string[]>('channel-fold', [])
  const [unread, setUnread] = useLocal<Record<string, number>>('channel-unread', { imports: 3, proofs: 2, access: 1 })
  const [active, setActive] = useState('imports')
  const [query, setQuery] = useState('')
  return <Card title="Channels" tools={<small>{Object.values(unread).reduce((sum, value) => sum + value, 0)} unread</small>}>
    <Input type="search" aria-label="Find a channel" placeholder="Find a channel" value={query} onChange={(event) => setQuery(event.target.value)} />
    <nav className="fww-stack fww-channel-tree" aria-label="Workspace channels">
      {channelTree.map(({ group, children }) => {
        const shown = children.filter((channel) => channel.includes(query.trim().toLowerCase()))
        if (!shown.length) return null
        const closed = folded.includes(group) && !query
        return <div className="fww-stack" key={group}><Button variant="outline" type="button" className="fww-list-button" aria-expanded={!closed} onClick={() => setFolded((previous) => (
          previous.includes(group) ? previous.filter((item) => item !== group) : [...previous, group]
        ))}>{group}</Button>
          {!closed ? <ul className="fww-list">{shown.map((channel) => <li key={channel}><Button variant="ghost" className="fww-list-button" type="button" aria-pressed={active === channel} onClick={() => setActive(channel)}>
            <span>#{channel}</span>{unread[channel] ? <small>{unread[channel]} unread</small> : null}
          </Button></li>)}</ul> : null}
        </div>
      })}
    </nav>
    <div className="fww-row fww-between"><strong>#{active}</strong><Button variant="outline" type="button" disabled={!unread[active]} onClick={() => setUnread((previous) => ({ ...previous, [active]: 0 }))}>Mark channel read</Button></div>
  </Card>
}

const sidebarLinks = [
  ['New chat','chat-screen',Add01Icon],['Search','command-bar',Search01Icon],['Chats','chat-screen',Message01Icon],
  ['Projects','board-screen',Folder01Icon],['Agents','agents-screen',UserGroupIcon],['Library','prompt-library',BookOpen01Icon],
] as const

export function AppSidebar({recentChats}:{recentChats?:ReactNode}={}) {
  const [compact,setCompact]=useLocal('app-sidebar-compact',false)
  const sessions=useSessionsStore()
  const recent=[...sessions.state.sessions].sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,2)
  function link(name:string,route:string,icon:typeof Add01Icon){
    return <a className="fww-icon-link" href={'#'+route} key={name} aria-label={name} title={compact?name:undefined}
      onClick={()=>{if(name==='New chat')sessions.update(createSession)}}>
      <HugeiconsIcon icon={icon} size={16} aria-hidden="true"/><span hidden={compact}>{name}</span>
    </a>
  }
  return <div className="fww-sidebar-frame" data-compact={compact}><Card title="Fieldwork" tools={<Button variant="ghost" size="icon-sm" aria-label={compact?'Expand sidebar':'Collapse sidebar'} aria-pressed={compact} onClick={()=>setCompact(!compact)}>{compact?<span aria-hidden="true" className="fww-product-mark">F</span>:<HugeiconsIcon icon={PanelLeftIcon} size={16}/>}</Button>} className="fww-sidebar-example">
    <nav className="fww-rail fww-stack" aria-label="Workspace navigation">{sidebarLinks.map(([name,route,icon])=>link(name,route,icon))}</nav>
    {!compact&&<div className="fww-recent fww-stack"><small>Recent</small>{recentChats??recent.map(session=><a key={session.id} href="#chat-screen" onClick={()=>sessions.update(state=>openSession(state,session.id))}>{session.title}</a>)}</div>}
    <footer>{!compact&&<div className="fww-stack"><small>Weekly messages · 32 / 50</small><meter aria-label="Weekly messages" min={0} max={50} value={32}/></div>}
      {link('Account','profile-settings',UserCircleIcon)}</footer>
  </Card></div>
}

function ChatLayout() {
  const [show,setShow]=useLocal('chat-layout-notes',true)
  const [size,setSize]=useLocal('chat-layout-width',34)
  const [note,setNote]=useLocal('chat-layout-draft','Record the remaining duplicate cases before handoff.')
  const [narrow,setNarrow]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(max-width:760px)').matches)
  const [sheet,setSheet]=useState<'nav'|'notes'|null>(null)
  const layout=useRef<HTMLDivElement>(null)
  const navTrigger=useRef<HTMLButtonElement>(null),notesTrigger=useRef<HTMLButtonElement>(null)
  const closeNotes=useRef<HTMLButtonElement>(null),closeNav=useRef<HTMLButtonElement>(null)
  const dragging=useRef<number|null>(null)
  const notesVisible=narrow?sheet==='notes':show
  function dismiss(){const trigger=sheet==='nav'?navTrigger:notesTrigger;setSheet(null);trigger.current?.focus()}
  useEffect(()=>{
    const query=window.matchMedia('(max-width:760px)')
    const change=()=>{setNarrow(query.matches);setSheet(null)}
    query.addEventListener('change',change)
    return ()=>query.removeEventListener('change',change)
  },[])
  useEffect(()=>{if(sheet)(sheet==='nav'?closeNav:closeNotes).current?.focus()},[sheet])
  function resize(value:number){setSize(Math.min(50,Math.max(24,Math.round(value))))}
  return <Card title="Chat and notes" wide tools={<div className="fww-row">{narrow&&<Button ref={navTrigger} variant="outline" aria-expanded={sheet==='nav'} onClick={()=>setSheet(sheet==='nav'?null:'nav')}>Navigation</Button>}
    <Button ref={notesTrigger} variant="outline" aria-expanded={notesVisible} onClick={()=>narrow?setSheet(sheet==='notes'?null:'notes'):setShow(!show)}>{notesVisible?'Hide notes':'Show notes'}</Button></div>}>
    <div ref={layout} className="fww-layout fww-chat-frame" data-narrow={narrow} data-notes={notesVisible} style={{'--fww-notes-size':size+'%'} as CSSProperties}
      onKeyDown={e=>{if(narrow&&sheet&&e.key==='Escape'){e.preventDefault();dismiss()}}}>
      {narrow&&sheet&&<Button variant="ghost" type="button" className="fww-sheet-backdrop" tabIndex={-1} aria-label="Dismiss open pane" onClick={dismiss}/>}
      <nav className="fww-rail fww-stack fww-sheet" aria-label="Layout navigation" hidden={narrow&&sheet!=='nav'}>
        {narrow&&<Button ref={closeNav} variant="outline" onClick={dismiss}>Close navigation</Button>}
        <a href="#session-list">Chats</a><a href="#board-screen">Projects</a><a href="#panel-dock">Files</a>
      </nav>
      <section className="fww-panel fww-stack fww-thread" aria-label="Sample conversation" inert={narrow&&sheet!==null}><strong>Release handoff</strong><p>What still blocks the next release?</p><p>Two import-validation cases need a final review. Add the test outcome to the notes.</p></section>
      {!narrow&&show&&<div role="separator" aria-label="Resize notes" aria-orientation="vertical" aria-valuemin={24} aria-valuemax={50} aria-valuenow={size}
        className="fww-divider" tabIndex={0} onDoubleClick={()=>setSize(34)}
        onKeyDown={e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();resize(e.key==='Home'?24:e.key==='End'?50:size+(e.key==='ArrowLeft'?1:-1))}}
        onPointerDown={e=>{dragging.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId)}}
        onPointerMove={e=>{const rect=layout.current?.getBoundingClientRect();if(dragging.current===e.pointerId&&rect)resize(100*(rect.right-e.clientX)/rect.width)}}
        onLostPointerCapture={()=>{dragging.current=null}}/>}
      <section className="fww-panel fww-stack fww-sheet" aria-label="Notes panel" hidden={!notesVisible}>
        {narrow&&<Button ref={closeNotes} variant="outline" onClick={dismiss}>Close notes</Button>}
        <label>Notes<Textarea rows={5} value={note} onChange={e=>setNote(e.target.value)}/></label>
        {!narrow&&<><label>Notes width · {size}%<input aria-label="Notes width" type="range" min={24} max={50} value={size} onDoubleClick={()=>setSize(34)} onChange={e=>resize(e.currentTarget.valueAsNumber)}/></label>
        <Button variant="outline" onClick={()=>setSize(34)}>Reset width</Button></>}
      </section>
    </div>
  </Card>
}

export const shellEntries: DemoEntry[] = [
  { id:'agents-screen', title:'Agent runs workspace', description:'Select an agent run and inspect or replay its local trace.', Demo:AgentsScreen },
  { id:'board-screen', title:'Coordination board', description:'Switch channels, post a note and decide a pending work request.', Demo:BoardScreen },
  { id:'panel-dock', title:'Workspace panel dock', description:'Open and close file panels and mark checklist items.', Demo:PanelDock },
  { id:'command-bar', title:'Workspace command bar', description:'Filter commands and open related routes by pointer or keyboard.', Demo:CommandBar },
  { id:'channel-tree', title:'Channel tree', description:'Find channels, fold groups, and clear their unread counts.', Demo:ChannelTree },
  { id:'app-sidebar', title:'Workspace navigation', description:'Navigate related workspaces and collapse recent activity.', Demo:AppSidebar },
  { id:'chat-layout', title:'Chat notes layout', description:'Resize and edit a thread’s notes panel or hide it.', Demo:ChatLayout },
]
