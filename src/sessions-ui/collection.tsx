import { NativeSelect } from '../ui/native-select'
import { jumpKey, matchedText, matchingTurns } from './message-search'
import { AccountThreads } from './share-tools'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useId, useRef, useState } from 'react'
import {
  closeSessionTab, createSession, openSession, reorderSessionTab, selectSession,
  selectVisibleSessions, sessionAge, sessionGroup, sessionModels, sessionTranscript,
  updateSession, useSessionsStore,
} from './store'
import type { Session, SessionsState } from './store'

function SessionMeta({ session }: { session: Session }) {
  return <small className="fws-meta">{session.model} · {session.workspace} · {sessionAge(session.updatedAt)}</small>
}

function Match({text,query}:{text:string;query:string}){
  return <>{matchedText(text,query).map((part,index)=>part.matched?<mark key={index}>{part.text}</mark>:part.text)}</>
}

export function ThreadSearch() {
  const { state, update } = useSessionsStore()
  const [query, setQuery] = useState('')
  const [model, setModel] = useState('')
  const [workspace, setWorkspace] = useState('')
  const [since, setSince] = useState('')
  const [artifacts, setArtifacts] = useState(false)
  const [matchIndex,setMatchIndex]=useState(0)
  const [selected, setSelected] = useState('')
  const [notice, setNotice] = useState('')
  const header = useId()
  const matches = selectVisibleSessions(state.sessions, { query, model, workspace, since, artifacts })
  const preview = matches.find((session) => session.id === selected) ?? matches[0]
  const hits=preview?matchingTurns(preview.messages,query):[]
  const chosen=hits[Math.min(matchIndex,hits.length-1)]
  const start=chosen===undefined ? Math.max(0,(preview?.messages.length??0)-4) : Math.max(0,chosen-1)
  const context=preview?.messages.slice(start,chosen===undefined?undefined:chosen+2)??[]
  const spaces = [...new Set(state.sessions.map((session) => session.workspace))]
  const options = ['release', 'proof', 'invitation', 'budget']

  function move(offset: number) {
    if (!matches.length) return
    const current = matches.findIndex((session) => session.id === preview?.id)
    const next = (current + offset + matches.length) % matches.length
    setMatchIndex(0)
    setSelected(matches[next].id)
    setNotice('')
  }

  function open() {
    if (!preview) return
    try{
      sessionStorage.removeItem(jumpKey)
      if(chosen!==undefined)sessionStorage.setItem(jumpKey,JSON.stringify({session:preview.id,message:preview.messages[chosen].id}))
    }catch{ /* Storage can be disabled in private browsing. */ }
    update((previous) => openSession(previous, preview.id))
    location.hash = 'chat-screen'
  }

  return <section className="fws-surface fws-stack" aria-label="Conversation search">
    <div className="fws-search-head fws-row">
      <label className="fws-sr" htmlFor={header}>Search threads</label>
      <Input id={header} type="search" value={query} placeholder="Search messages, topics, or artifacts…" onChange={(event) => {
        setMatchIndex(0)
        setQuery(event.currentTarget.value)
        setNotice('')
      }} onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault()
          move(event.key === 'ArrowDown' ? 1 : -1)
        }
        if (event.key === 'Enter') { event.preventDefault(); open() }
      }} aria-describedby={`${header}-keys`} />
      <small role="status">{matches.length} {matches.length === 1 ? 'thread' : 'threads'}</small>
    </div>
    <div className="fws-row fws-filters">
      <div className="fws-row" role="group" aria-label="Model filter">
        {sessionModels.map((entry) => <Button variant="ghost" key={entry} type="button" aria-pressed={model === entry} onClick={() => setModel(model === entry ? '' : entry)}>{entry}</Button>)}
      </div>
      <label>Updated <NativeSelect aria-label="Updated" value={since} onChange={(event) => setSince(event.currentTarget.value)}>
        <option value="">Any time</option><option value="1">Past day</option><option value="7">Past week</option>
      </NativeSelect></label>
      <label>Workspace <NativeSelect aria-label="Workspace" value={workspace} onChange={(event) => setWorkspace(event.currentTarget.value)}>
        <option value="">All</option>{spaces.map((entry) => <option key={entry}>{entry}</option>)}
      </NativeSelect></label>
      <Button variant="ghost" type="button" aria-pressed={artifacts} onClick={() => setArtifacts(!artifacts)}>Artifacts only</Button>
    </div>
    <div className="fws-split fws-search-results">
      <ul className="fws-row-list" aria-label="Matching threads">
        {matches.map((session) => <li key={session.id}><Button variant="ghost" type="button" aria-pressed={preview?.id === session.id} onClick={() => {
          setMatchIndex(0)
          setSelected(session.id)
          setNotice('')
        }}>
          <span className="fws-row fws-between"><strong><Match text={session.title} query={query}/></strong><small>{sessionAge(session.updatedAt)}</small></span>
          <span className="fws-snippet"><Match query={query} text={session.messages[matchingTurns(session.messages,query)[0]]?.text || session.messages.at(-1)?.text || 'Empty conversation'}/></span>
          <small>{session.workspace}{session.artifacts[0] ? ' · ' + session.artifacts[0] : ''}</small>
        </Button></li>)}
        {!matches.length ? <li className="fws-empty">No threads match these filters.</li> : null}
      </ul>
      {preview ? <article className="fws-thread-preview fws-stack" aria-label="Thread preview">
        <div><h3>{preview.title}</h3><SessionMeta session={preview} /></div>
        {hits.length>1 && <div className="fws-row"><small>Match {hits.indexOf(chosen)+1} of {hits.length}</small>
          <Button variant="ghost" aria-label="Previous matching turn" onClick={()=>setMatchIndex((hits.indexOf(chosen)+hits.length-1)%hits.length)}>↑</Button>
          <Button variant="ghost" aria-label="Next matching turn" onClick={()=>setMatchIndex((hits.indexOf(chosen)+1)%hits.length)}>↓</Button></div>}
        <div className="fws-message-list">
          {start>0 && <small>{start} earlier {start===1?'message':'messages'}</small>}
          {context.map((message,i) => <p key={message.id} data-role={message.role} data-match={start+i===chosen}><Match text={message.text} query={query}/></p>)}
          {!preview.messages.length ? <p className="fws-meta">No messages yet.</p> : null}
        </div>
        {preview.artifacts.length ? <ul className="fws-file-tags" aria-label="Artifacts">{preview.artifacts.map((artifact) => <li key={artifact}>{artifact}</li>)}</ul> : null}
        <div className="fws-row fws-between">
          <Button variant="outline" type="button" onClick={async () => {
            try { await navigator.clipboard.writeText(sessionTranscript(preview)); setNotice('Transcript copied.') }
            catch { setNotice('Clipboard unavailable.') }
          }}>Copy transcript</Button>
          <Button variant="outline" type="button" className="fws-primary" onClick={open}>Open thread</Button>
        </div>
        {notice ? <small role="status">{notice}</small> : null}
      </article> : null}
    </div>
    <footer className="fws-row fws-between">
      <div className="fws-row" role="group" aria-label="Example searches">{options.map((topic) => (
        <Button variant="outline" key={topic} type="button" onClick={() => {setMatchIndex(0);setQuery(topic)}}>{topic}</Button>
      ))}</div>
      <small id={`${header}-keys`}>Use ↑ and ↓ to browse, Enter to open.</small>
    </footer>
  </section>
}

export function SessionSidebar({ state, update }: {
  state: SessionsState
  update: (transform: (state: SessionsState) => SessionsState) => void
}) {
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState('')
  const search = useId()
  const edit = useId()
  const selected = state.sessions.find((session) => session.id === state.active)
  const [pageSize,setPageSize]=useState(8)
  const results = selectVisibleSessions(state.sessions,{query})
  const entries=results.slice(0,pageSize)
  const groups = ['Pinned', 'Today', 'Yesterday', 'Past week', 'Older']

  return <aside className="fws-session-sidebar fws-stack" aria-label="Sessions">
    <div className="fws-row fws-sidebar-search">
      <label htmlFor={search} className="fws-sr">Search sessions</label>
      <Input id={search} type="search" placeholder="Search sessions" value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
      <Button variant="outline" type="button" className="fws-primary" onClick={() => {
        setQuery('')
        setEditing(false)
        update(createSession)
      }} aria-label="New thread">＋</Button>
    </div>
    <div className="fws-groups">
      {groups.map((group) => {
        const rows = entries.filter((session) => sessionGroup(session) === group)
        if (!rows.length) return null
        return <section key={group} className="fws-group" aria-label={group}>
          <h4>{group}</h4>
          {rows.map((session) => <Button variant="ghost" key={session.id} type="button" aria-pressed={session.id === state.active} onClick={() => {
            setEditing(false)
            update((previous) => selectSession(previous, session.id))
          }}><span>{session.title}</span>{session.unread ? <i aria-label="Unread" /> : null}</Button>)}
        </section>
      })}
      {results.length>entries.length&&<Button variant="ghost" size="sm" onClick={()=>setPageSize(pageSize+8)}>Show older conversations ({results.length-entries.length})</Button>}
      {!entries.length ? <p className="fws-empty">No matching sessions.</p> : null}
    </div>
    {selected && entries.some((session) => session.id === selected.id) ? <div className="fws-session-actions fws-stack">
      {editing ? <form className="fws-stack" onSubmit={(event) => {
        event.preventDefault()
        if (!title.trim()) return
        update((previous) => updateSession(previous, selected.id, (session) => ({ ...session, title: title.trim() })))
        setEditing(false)
      }}>
        <label htmlFor={edit}>Thread title</label><Input id={edit} value={title} maxLength={80} onChange={(event) => setTitle(event.currentTarget.value)} />
        <div className="fws-row"><Button type="submit" className="fws-primary" disabled={!title.trim()}>Save title</Button><Button variant="outline" type="button" onClick={() => setEditing(false)}>Cancel</Button></div>
      </form> : <div className="fws-row">
        <Button variant="outline" type="button" onClick={() => update((previous) => updateSession(previous, selected.id, (session) => ({ ...session, pinned: !session.pinned })))}>
          {selected.pinned ? 'Unpin' : 'Pin'} selected
        </Button>
        <Button variant="outline" type="button" onClick={() => { setTitle(selected.title); setEditing(true) }}>Rename</Button>
      </div>}
    </div> : null}
    <AccountThreads/>
  </aside>
}

export function SessionList() {
  const { state, update } = useSessionsStore()
  return <div className="fws-session-standalone fws-surface"><SessionSidebar state={state} update={update} /></div>
}

export function SessionTabs() {
  const { state, update } = useSessionsStore()
  const [dragged, setDragged] = useState('')
  const tabMime = 'application/x-fieldwork-session'
  const label = useId()
  const tabRefs = useRef(new Map<string, HTMLButtonElement>())
  const strip = useRef<HTMLDivElement>(null)
  const indexed = new Map(state.sessions.map((session) => [session.id, session]))
  const selected = indexed.get(state.tabs.includes(state.active) ? state.active : state.tabs[0])
  const selectedId = selected?.id
  const selectedIndex = selected ? state.tabs.indexOf(selected.id) : -1

  useEffect(() => {
    const host = strip.current
    const active = selectedId ? tabRefs.current.get(selectedId)?.parentElement : undefined
    if (!host || !active) return
    const bounds = host.getBoundingClientRect()
    const item = active.getBoundingClientRect()
    if (item.left < bounds.left) host.scrollLeft -= bounds.left - item.left + 4
    else if (item.right > bounds.right) host.scrollLeft += item.right - bounds.right + 4
  }, [selectedId, selectedIndex])

  function shift(target: number) {
    const id = state.tabs[target]
    if (selected && id) update((previous) => reorderSessionTab(previous, selected.id, id))
  }

  return <section className="fws-surface fws-stack fws-tabs-example" aria-label="Open conversations">
    <div className="fws-row fws-tabs-top">
      <div ref={strip} role="tablist" aria-label="Session tabs" className="fws-tab-strip">
        {state.tabs.map((id, index) => {
          const session = indexed.get(id)
          if (!session) return null
          return <div key={id} className="fws-tab-item" data-selected={id === selected?.id} data-dragging={dragged === id}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes(tabMime)) {
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
              }
            }}
            onDrop={(event) => {
              event.preventDefault()
              const moved = event.dataTransfer.getData(tabMime)
              if (moved) update((previous) => reorderSessionTab(previous, moved, id))
              setDragged('')
            }}>
            <span className="fws-tab-grip" draggable aria-hidden="true" onDragStart={(event) => {
              event.dataTransfer.setData(tabMime, id)
              event.dataTransfer.effectAllowed = 'move'
              setDragged(id)
            }} onDragEnd={() => setDragged('')}>⋮</span>
            <Button variant="outline"
              id={`${label}-${id}`} type="button" role="tab" aria-selected={id === selected?.id}
              aria-controls={`${label}-panel`} tabIndex={id === selected?.id ? 0 : -1}
              ref={(element) => { if (element) tabRefs.current.set(id, element); else tabRefs.current.delete(id) }}
              onClick={() => update((previous) => selectSession(previous, id))}
              onKeyDown={(event) => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                event.preventDefault()
                const position = event.key === 'Home' ? 0 : event.key === 'End' ? state.tabs.length - 1
                  : (index + state.tabs.length + (event.key === 'ArrowLeft' ? -1 : 1)) % state.tabs.length
                const next = state.tabs[position]
                update((previous) => selectSession(previous, next))
                tabRefs.current.get(next)?.focus()
              }}
            >{session.title}</Button>
            <Button variant="ghost" type="button" className="fws-close" aria-label={`Close ${session.title}`} onClick={() => update((previous) => closeSessionTab(previous, id))}>×</Button>
          </div>
        })}
      </div>
      <Button variant="outline" type="button" className="fws-primary" onClick={() => update(createSession)} aria-label="New tab">＋</Button>
    </div>
    {selected ? <div className="fws-tab-content fws-stack" role="tabpanel" id={`${label}-panel`} aria-labelledby={`${label}-${selected.id}`}>
      <div><h3>{selected.title}</h3><SessionMeta session={selected} /></div>
      <p>{selected.messages.at(-1)?.text || 'Ready for the first message.'}</p>
      <div className="fws-row">
        <a className="fws-popout" href={'?detachedThread='+encodeURIComponent(selected.id)+'#chat-screen'} target="_blank" rel="noreferrer">Open in new window</a>
        <Button variant="outline" type="button" disabled={selectedIndex === 0} onClick={() => shift(selectedIndex - 1)}>Move left</Button>
        <Button variant="outline" type="button" disabled={selectedIndex === state.tabs.length - 1} onClick={() => shift(selectedIndex + 1)}>Move right</Button>
      </div>
    </div> : <p className="fws-empty">All tabs are closed.</p>}
  </section>
}
