import { jumpKey } from './message-search'
import { Badge } from '../ui/badge'
import { ShareTools } from './share-tools'
import { GatewayDraft } from '../templates/GatewayDraft'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { useEffect, useId, useRef, useState } from 'react'
import { SessionSidebar } from './collection'
import { releaseId, sessionModels, sessionTranscript, updateSession, useSessionsStore } from './store'
import type { Session, SessionsState } from './store'

type Update = (transform: (state: SessionsState) => SessionsState) => void

function ThreadHeading({ session, update }: { session: Session; update: Update }) {
  const [sharing, setSharing] = useState(false)
  const [details, setDetails] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const id = useId()

  return <>
    <header className="fws-row fws-between fws-thread-header">
      <div className="fws-heading-info"><h3>{session.title}</h3><Badge variant="outline">{session.model}</Badge><small className="fws-meta">{session.workspace}</small></div>
      <div className="fws-row">
        <Button variant="outline" type="button" aria-expanded={sharing} aria-controls={`${id}-share`} onClick={() => { setSharing(!sharing); setCopyStatus('') }}>Share</Button>
        <Button variant="outline" type="button" aria-expanded={details} aria-controls={`${id}-details`} onClick={() => setDetails(!details)}>Details</Button>
      </div>
    </header>
    {sharing ? <section id={`${id}-share`} className="fws-panel fws-stack" aria-label="Share transcript">
      <label htmlFor={`${id}-transcript`}>Shareable transcript</label>
      <Textarea id={`${id}-transcript`} rows={3} readOnly value={sessionTranscript(session)} />
      <div className="fws-row">
        <Button variant="outline" type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(sessionTranscript(session)); setCopyStatus('Transcript copied.') }
          catch { setCopyStatus('Clipboard unavailable. Select the transcript to copy it.') }
        }}>Copy transcript</Button><small role="status">{copyStatus}</small>
      </div>
      <ShareTools thread={session}/>
    </section> : null}
    {details ? <section id={`${id}-details`} className="fws-panel fws-stack" aria-label="Thread details">
      <div className="fws-row fws-between">
        <label htmlFor={`${id}-model`}>Model</label>
        <select id={`${id}-model`} value={session.model} onChange={(event) => {
          const model = event.currentTarget.value
          update((previous) => updateSession(previous, session.id, (item) => ({ ...item, model })))
        }}>
          {sessionModels.map((model) => <option key={model}>{model}</option>)}
        </select>
      </div>
      <div><small className="fws-meta">Artifacts</small>
        {session.artifacts.length ? <ul className="fws-file-tags" aria-label="Thread artifacts">
          {session.artifacts.map((artifact) => <li key={artifact}>{artifact}</li>)}
        </ul> : <p>No artifacts on this thread.</p>}
      </div>
    </section> : null}
  </>
}

export function ThreadHeader() {
  const { state, update } = useSessionsStore()
  const session = state.sessions.find((item) => item.id === state.active) ?? state.sessions[0]
  return <section className="fws-surface fws-stack fws-header-example" aria-label="Thread header example">
    <ThreadHeading key={session.id} session={session} update={update} />
    <article className="fws-header-excerpt" aria-label="Thread excerpt">
      {session.messages.slice(-2).map((message) => <p key={message.id} data-role={message.role}>{message.text}</p>)}
      {!session.messages.length ? <p>No messages in this thread yet.</p> : null}
    </article>
  </section>
}

function replyFor(prompt: string, session: Session, useNotes: boolean) {
  const question = prompt.toLowerCase()
  const basis = /check|release|review|duplicate/.test(question)
    ? 'Start with a concrete check, record the outcome, and bring any unresolved case to the next review.'
    : 'Start by describing the outcome you need. Keep the next step small enough for one teammate to verify.'
  return basis + (useNotes && session.artifacts.length
    ? ` This fixture refers to ${session.artifacts[0]} as the current thread’s working note.`
    : '')
}

function ChatPane({ session, update }: { session: Session; update: Update }) {
  const [draft, setDraft] = useState('')
  const [useNotes, setUseNotes] = useState(true)
  const input = useId()
  const body = useRef<HTMLDivElement>(null)

  useEffect(()=>{
    try{
      const target=JSON.parse(sessionStorage.getItem(jumpKey) || 'null')
      if(target?.session!==session.id)return
      sessionStorage.removeItem(jumpKey)
      const item=Array.from(body.current?.querySelectorAll<HTMLElement>('[data-message-id]')??[]).find(el=>el.dataset.messageId===target.message)
      if(item){item.dataset.searchTarget='true';item.scrollIntoView({block:'nearest'});item.focus({preventScroll:true})}
    }catch{ /* A saved handoff can be absent or expired. */ }
  },[session.id])

  function send() {
    const prompt = draft.trim()
    if (!prompt) return
    const time = Date.now()
    update((previous) => updateSession(previous, session.id, (item) => {
      const sequence = item.messages.length
      return {
        ...item,
        title: sequence ? item.title : prompt.slice(0, 65),
        updatedAt: time,
        messages: [...item.messages,
          { id: `${session.id}-user-${sequence}`, role: 'user', text: prompt },
          { id: `${session.id}-answer-${sequence}`, role: 'assistant', text: replyFor(prompt, item, useNotes) },
        ],
      }
    }))
    setDraft('')
    requestAnimationFrame(() => {
      const conversation = body.current
      if (conversation) conversation.scrollTop = conversation.scrollHeight
    })
  }

  function decide(outcome: NonNullable<Session['approval']>) {
    update((previous) => updateSession(previous, session.id, (item) => ({ ...item, approval: outcome,approvalAt:Date.now() })))
  }

  return <section className="fws-chat-pane fws-stack" aria-label="Active conversation">
    <ThreadHeading session={session} update={update} />
    <div ref={body} className="fws-chat-body fws-stack">
      {session.id === releaseId ? <>
        <div className="fws-message-list">
          {session.messages.slice(0, 2).map((message, index) => (
            <div className="fws-chat-message" tabIndex={-1} data-message-id={message.id} key={message.id} data-role={message.role}>
              {index === 1 ? <details className="fws-tool">
                <summary><span aria-hidden="true">✓</span> Read release checklist</summary>
                <p>Used the three local checklist categories. No external source was queried.</p>
              </details> : null}
              <p>{message.text}</p>
            </div>
          ))}
        </div>
        <section className="fws-panel fws-stack" aria-label="Approval sample">
          <strong>Mark the release handoff reviewed</strong>
          <p>This local approval records your decision for the current sample.</p>
          {session.approval ? <p className="fws-decision" role="status">{session.approval === 'approved' ? 'Review approved' : 'Review declined'}</p> :
            <div className="fws-row"><Button variant="outline" type="button" onClick={() => decide('declined')}>Decline</Button><Button variant="outline" className="fws-primary" type="button" onClick={() => decide('approved')}>Approve review</Button></div>}
        </section>
      </> : null}
      <ol className="fws-message-list fws-live-messages" aria-label="Conversation turns" aria-live="polite">
        {(session.id === releaseId ? session.messages.slice(2) : session.messages).map((message) => (
          <li key={message.id} tabIndex={-1} data-message-id={message.id} className="fws-chat-message" data-role={message.role}><p>{message.text}</p></li>
        ))}
      </ol>
      {!session.messages.length ? <p className="fws-meta">Start a local conversation about a project task.</p> : null}
    </div>
    {session.approvalAt&&<small className="fws-meta">Handoff decision · <time dateTime={new Date(session.approvalAt).toISOString()}>{new Date(session.approvalAt).toLocaleString()}</time></small>}
    {session.messages.some(m=>m.role==='user')&&<GatewayDraft label="Model follow-up" prompt={session.messages.slice(-6).map(m=>m.role+': '+m.text).join('\n').slice(-3200)+'\nGive a concise next step for this conversation.'}
      accept={text=>update(previous=>updateSession(previous,session.id,item=>({...item,updatedAt:Date.now(),messages:[...item.messages,{id:crypto.randomUUID(),role:'assistant',text}]})))}/>}
    <form className="fws-chat-composer fws-stack" onSubmit={(event) => { event.preventDefault(); send() }}>
      <div className="fws-row">
        <label htmlFor={input} className="fws-sr">Prompt</label>
        <Input id={input} value={draft} maxLength={4000} placeholder="Ask a follow-up…" onChange={(event) => setDraft(event.currentTarget.value)} />
        <Button className="fws-primary" type="submit" disabled={!draft.trim()}>Send</Button>
      </div>
      <label className="fws-checkbox"><input type="checkbox" checked={useNotes} onChange={(event) => setUseNotes(event.currentTarget.checked)} /> Include local thread notes</label>
    </form>
  </section>
}

export function ChatScreen() {
  const { state, update } = useSessionsStore()
  const [sidebar, setSidebar] = useState(false)
  const session = state.sessions.find((item) => item.id === state.active) ?? state.sessions[0]
  const detached=typeof location==='undefined'?null:new URLSearchParams(location.search).get('detachedThread')
  if(detached){const item=state.sessions.find(row=>row.id===detached);return <section className="fws-surface" aria-label="Detached conversation">
    {item?<ChatPane key={item.id} session={item} update={update}/>:<p>This conversation is unavailable in this browser.</p>}
  </section>}
  return <section className="fws-chat-screen fws-surface" aria-label="Chat workspace" data-sidebar={sidebar}>
    <Button variant="outline" className="fws-sidebar-toggle" type="button" aria-expanded={sidebar} onClick={() => setSidebar(!sidebar)}>Sessions</Button>
    <SessionSidebar state={state} update={(transform) => {
      update(transform)
      setSidebar(false)
    }} />
    <ChatPane key={session.id} session={session} update={update} />
  </section>
}
