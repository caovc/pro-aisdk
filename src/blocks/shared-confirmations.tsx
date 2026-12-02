import type { EditedArguments, SavedDraft } from '../../server/review-draft.mjs'
import { DraftContent, type Proposal } from './edited-drafts'
import { useEffect, useRef, useState } from 'react'
import { ServerAccount, workspaceRequest, workspaceService } from '../templates/ServerAccount'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Input } from '../ui/input'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'

type Role = 'owner' | 'editor' | 'reader'
type Tool = 'save_review_draft' | 'archive_sample_draft'
interface Request {
  id: string
  tool: Tool
  subject: string
  arguments?: EditedArguments
  requester: string
  created: number
  deadline: number | null
  outcome: 'pending' | 'approved' | 'denied' | 'expired'
  reviewer: string | null
  reason: string
  decided: number | null
}
interface Queue {
  name: string
  owner: string
  role: Role
  requests: Request[]
  documents: { id: string; title: string; archived: number; content?: SavedDraft }[]
}
interface Library { owner: string; role: Role }
const title = (tool: Tool) => tool === 'archive_sample_draft' ? 'Archive sample draft' : 'Save review draft'
const time = (date: number) => <time dateTime={new Date(date).toISOString()}>{new Date(date).toLocaleString()}</time>

function Review({ request, canDecide, decide }: {
  request: Request
  canDecide: boolean
  decide: (outcome: 'approved' | 'denied', reason: string, acknowledged: boolean) => void
}) {
  const [reason, setReason] = useState('')
  const [acknowledged, setAcknowledged] = useState(false)
  const impact = request.tool === 'archive_sample_draft'
  return <Card className="fwb-approval-card" role="article" aria-label={request.subject}>
    <header className="fwb-approval-head"><div><h4>{request.subject}</h4><span>{title(request.tool)}</span></div>
      <Badge variant="outline">{request.outcome}</Badge></header>
    <p className="fwb-meta">Requested by {request.requester} · {time(request.created)}</p>
    {request.arguments && <DraftContent args={request.arguments}/>}
    {request.outcome === 'pending' ? <>
      {request.deadline && <p>Review by {time(request.deadline)}</p>}
      {canDecide && <div className="fwb-form">
        {impact && <label><input type="checkbox" checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} /> Confirm archiving the shared sample</label>}
        <label>Decline reason<Textarea rows={2} maxLength={160} value={reason} onChange={event => setReason(event.target.value)} /></label>
        <div className="fwb-actions"><Button variant="outline" disabled={!reason.trim()} onClick={() => decide('denied', reason, acknowledged)}>Decline request</Button>
          <Button disabled={impact && !acknowledged} onClick={() => decide('approved', '', acknowledged)}>Approve request</Button></div>
      </div>}
    </> : <div>{request.decided && <p className="fwb-meta">{request.reviewer ? 'Reviewed by ' + request.reviewer : 'Review window expired'} · {time(request.decided)}</p>}
      {request.reason && <p>Reason: {request.reason}</p>}</div>}
  </Card>
}

export function SharedConfirmations({prepared}:{prepared?:Proposal}={}) {
  const [queue, setQueue] = useState<Queue | null>(null)
  const [libraries, setLibraries] = useState<Library[]>([])
  const [login, setLogin] = useState(false)
  const [expanded, setExpanded] = useState(Boolean(prepared))
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [subject, setSubject] = useState('Review the North Dock notes')
  const [tool, setTool] = useState<Tool>('save_review_draft')
  const [timed, setTimed] = useState(false)
  const [published, setPublished] = useState(false)
  const key = useRef(crypto.randomUUID())
  const active = useRef(false)

  function resetKey() { key.current = crypto.randomUUID(); setPublished(false) }
  async function run(work: () => Promise<void>) {
    if (active.current) return
    active.current = true
    setBusy(true); setNotice('')
    try { await work() }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Could not open shared approvals.') }
    finally { active.current = false; setBusy(false) }
  }
  async function load(owner: string) {
    const next: Queue = await workspaceRequest('tool-confirmations/' + encodeURIComponent(owner))
    setQueue(next)
  }
  useEffect(() => {
    if (!expanded || !queue || busy || notice) return
    const deadlines = queue.requests.filter(item => item.outcome === 'pending' && item.deadline !== null).map(item => item.deadline!)
    if (!deadlines.length) return
    const next = Math.min(...deadlines)
    const timer = window.setTimeout(() => { void run(() => load(queue.owner)) }, Math.max(100, next - Date.now() + 100))
    return () => window.clearTimeout(timer)
  }, [expanded, queue, busy, notice])
  function libraryKey(name:string){return 'fieldwork.review-library.'+name+'.'+(prepared?.id??'queue')}
  async function connect() {
    const session = await workspaceRequest('session')
    if (!session) { setQueue(null); setLogin(true); return }
    const directory = await workspaceRequest('libraries')
    setLibraries(directory.libraries)
    setLogin(false)
    let owner=session.name
    try{
      const saved=sessionStorage.getItem(libraryKey(session.name))
      if(saved&&directory.libraries.some((library:Library)=>library.owner===saved))owner=saved
    }catch{ /* Open the account's own library when tab storage is unavailable. */ }
    await load(owner)
  }
  async function submit(action: object) {
    if (!queue) return
    const result: Queue = await workspaceRequest('tool-confirmations/' + queue.owner, 'POST', { ...action, name: queue.name })
    setQueue(result)
    return result
  }

  // Programmatically open review panels may be mounted after the native toggle
  // notification. Loading follows React state so a reload always reads the receipt.
  useEffect(()=>{
    if(expanded&&workspaceService)void run(queue?()=>load(queue.owner):connect)
  },[expanded])
  return <details open={expanded} className="fwb-evidence fwb-shared-confirmations" onKeyDown={event => event.stopPropagation()}
    onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>Shared approvals</summary>
    {workspaceService ? <>
      {login && <ServerAccount onEnter={() => { void run(connect) }} back={() => setLogin(false)}/>}
      {!queue && !login && <Button variant="outline" disabled={busy} onClick={() => void run(connect)}>Connect approval account</Button>}
      {queue && <>
        <div className="fwb-actions">
          <label>Review library<NativeSelect value={queue.owner} disabled={busy} onChange={event => {
            const owner = event.target.value
            void run(async () => {
              await load(owner)
              try{sessionStorage.setItem(libraryKey(queue.name),owner)}catch{ /* Keep the selected library in this tab. */ }
              resetKey()
            })
          }}>{libraries.map(library => <NativeSelectOption key={library.owner} value={library.owner}>{library.owner} · {library.role}</NativeSelectOption>)}</NativeSelect></label>
          <Button variant="outline" disabled={busy} onClick={() => void run(() => load(queue.owner))}>Refresh requests</Button>
        </div>
        {queue.role !== 'reader' && <form className="fwb-form" onSubmit={event => { event.preventDefault(); void run(async () => {
          await submit(prepared ? { type:'request', id:prepared.id, subject:prepared.args.source,tool:'save_review_draft',timed:false,arguments:prepared.args }
            : { type: 'request', id: key.current, subject, tool, timed })
          setPublished(true)
        }) }}>
          {!prepared && <><label>Requested tool<NativeSelect value={tool} disabled={busy} onChange={event => { setTool(event.target.value as Tool); resetKey() }}>
            <NativeSelectOption value="save_review_draft">Save review draft</NativeSelectOption>
            <NativeSelectOption value="archive_sample_draft">Archive sample draft</NativeSelectOption>
          </NativeSelect></label>
          <label>Shared draft subject<Input maxLength={100} value={subject} disabled={busy} onChange={event => { setSubject(event.target.value); resetKey() }}/></label>
          <label><input type="checkbox" checked={timed} disabled={busy} onChange={event => { setTimed(event.target.checked); resetKey() }}/> Review within 15 seconds</label></>}
          {prepared ? (queue.requests.some(r=>r.id===prepared.id) ? <a href="#approval-queue">Open approval queue</a>
            : <Button type="submit" disabled={busy}>Request shared approval</Button>) : published ? <Button variant="outline" onClick={() => { setSubject(''); resetKey() }}>New request</Button>
            : <Button type="submit" disabled={busy || !subject.trim()}>Request shared approval</Button>}
        </form>}
        {prepared && queue.role==='reader' && <p>Read-only library. An editor can submit this request.</p>}
        <section aria-label="Library review history"><h4>Library review history</h4>
          {queue.requests.length ? queue.requests.map(request => <Review key={queue.owner + request.id} request={request} canDecide={queue.role !== 'reader' && !busy}
            decide={(type, reason, acknowledged) => void run(async () => { await submit({ type, id: request.id, reason, acknowledged }) })}/>)
            : <p className="fwb-meta">No shared requests yet.</p>}
        </section>
        <section aria-label="Library documents"><h4>Library documents</h4>
          {queue.documents.length ? <ul>{queue.documents.map(doc => <li key={doc.id}>{doc.title} · {doc.archived ? 'Archived' : 'Saved'}
            {doc.content && <details><summary>Open saved document</summary><DraftContent args={doc.content}/></details>}</li>)}</ul> : <p className="fwb-meta">No tool has changed a document yet.</p>}
        </section>
      </>}
    </> : <p className="fwb-meta">Start the Commonroom workspace service to share pending requests and receipts across devices.</p>}
    {notice && <p role="alert">{notice}</p>}
  </details>
}
