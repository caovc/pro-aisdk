import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { usePlanningRecord } from '../planning/record'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { WorkflowPanel } from './pipeline'

const titles = {
  notice: 'Activate workshop notice',
  organizer: 'Update organizer name',
  deposit: 'Return room deposit',
}
type Kind = keyof typeof titles
const workspace = 'Library'
const key = 'fieldwork.operation-review.v1'
type Action = { requestedBy?:string; requestId?: string; kind: Kind; target: string; amount: number; note: string }
type Decision = { at?: string; id: number; action: Action; decision: 'approved' | 'denied' | 'automatic' }
type ReviewState = { pending: Action | null; records: Decision[]; organizerApproved: boolean; sessions?: string[] }

const initial: ReviewState = { pending: { kind: 'deposit', target: workspace, amount: 250, note: 'The workshop room booking was cancelled.' }, records: [], organizerApproved: false }
const depositFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

function isAction(raw: unknown): raw is Action {
  if (typeof raw !== 'object' || !raw) return false
  const value = raw as Partial<Action>
  return !!value.kind && Object.hasOwn(titles, value.kind) && value.target === workspace &&
    typeof value.amount === 'number' && Number.isFinite(value.amount) && value.amount >= 0 &&
    typeof value.note === 'string' && value.note.length <= 140
}

function restore(): ReviewState {
  try {
    const stored = sessionStorage.getItem(key)
    if (!stored) return initial
    const value = JSON.parse(stored) as ReviewState
    const pending = isAction(value.pending) ? value.pending : null
    const records = Array.isArray(value.records) ? value.records.filter(record =>
      record && Number.isInteger(record.id) && isAction(record.action) && ['approved', 'denied', 'automatic'].includes(record.decision),
    ).slice(-20) : []
    return { pending, records, organizerApproved: value.organizerApproved === true || records.some(record => record.action.kind === 'organizer' && record.decision === 'approved') }
  } catch {
    return initial
  }
}

function saveDecision(state: ReviewState, action: Action, decision: Decision['decision'], session:string, at:string) {
  const id = (state.records.at(-1)?.id ?? 0) + 1
  const record = { id, action, decision, at }
  const sessions=state.sessions || []
  const requester=action.requestedBy || session
  const grant=action.kind==='organizer' && decision==='approved' && !sessions.includes(requester)
  return { pending:null, records:[...state.records,record], organizerApproved:false, sessions:grant?[...sessions,requester]:sessions }
}

function requiresReview(action: Action, organizerApproved: boolean) {
  if (action.kind === 'notice') return true
  if (action.kind === 'organizer') return !organizerApproved
  return action.amount >= 100
}

export function OperationsReview() {
  const [session] = useState(()=>{
    try {
      const previous=sessionStorage.getItem(key+'.session')
      if(previous)return previous
      const next=crypto.randomUUID();sessionStorage.setItem(key+'.session',next);return next
    } catch {return crypto.randomUUID()}
  })
  const [seed] = useState(()=>{
    const old=restore()
    return {...old,sessions:old.organizerApproved?[session]:[]}
  })
  const [state,setState]=usePlanningRecord<ReviewState>('approval.audit',seed)
  const [kind, setKind] = useState<Kind>('deposit')
  const [target, setTarget] = useState(workspace)
  const [amount, setAmount] = useState('250')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const recent = state.records.at(-1)

  function request(event: FormEvent) {
    event.preventDefault()
    if (state.pending) return
    const numeric = Number(amount)
    if (target !== workspace) {
      setError('This session belongs to the Library workspace. Choose that workspace to continue.')
      return
    }
    if (!note.trim() || (kind === 'deposit' && (!amount || !Number.isFinite(numeric) || numeric <= 0))) {
      setError('Enter a request note and, for a refund, a positive deposit amount.')
      return
    }
    setError('')
    const at=new Date().toISOString()
    const action = { requestId:crypto.randomUUID(),requestedBy:session,kind, target, amount: kind === 'deposit' ? numeric : 0, note: note.trim() }
    setState(current => current.pending ? current : requiresReview(action, (current.sessions||[]).includes(session))
      ? { ...current, pending: action } : saveDecision(current, action, 'automatic',session,at))
  }

  function decide(value: 'approved' | 'denied') {
    const id=state.pending?.requestId
    const at=new Date().toISOString()
    setState(current => current.pending && current.pending.requestId===id && current.pending.target === workspace ? saveDecision(current,current.pending,value,session,at) : current)
  }

  const status = state.pending ? 'Waiting for approval' : recent?.decision === 'approved' ? 'Approved and recorded'
    : recent?.decision === 'automatic' ? 'Recorded under policy' : recent?.decision === 'denied' ? 'Declined and recorded' : 'Ready for a request'

  return <WorkflowPanel title="Workshop operations review" status={status}>
    <div className="fwa-split">
      <section className="fwa-result" aria-label="Approval rules">
        <h4>Review policy</h4>
        <dl className="fwa-facts">
          <div><dt>Always</dt><dd>Activating a workshop notice requires approval each time.</dd></div>
          <div><dt>Once per session</dt><dd>The first organizer change requires approval.</dd></div>
          <div><dt>Amount threshold</dt><dd>Deposit returns of $100 or more require approval.</dd></div>
        </dl>
        <p>Session workspace · {workspace}</p>
      </section>
      {state.pending ? <section className="fwa-result" aria-label="Pending operation">
        <h4>{titles[state.pending.kind]}</h4><p>{state.pending.note}</p>
        <dl className="fwa-facts">
          <div><dt>Workspace</dt><dd>{state.pending.target}</dd></div>
          {state.pending.kind === 'deposit' ? <div><dt>Deposit</dt><dd>{depositFormat.format(state.pending.amount)}</dd></div> : null}
        </dl>
        <div className="fwa-actions">
          <Button variant="outline" type="button" className="fwa-primary" onClick={() => decide('approved')}>Approve operation</Button>
          <Button variant="outline" type="button" onClick={() => decide('denied')}>Decline operation</Button>
        </div>
      </section> : <form className="fwa-form fwa-form-panel" onSubmit={request}>
        <label>Operation<NativeSelect size="sm" value={kind} onChange={event => { setKind(event.target.value as Kind); setError('') }}>
          {Object.entries(titles).map(([value, title]) => <NativeSelectOption key={value} value={value}>{title}</NativeSelectOption>)}
        </NativeSelect></label>
        <label>Target workspace<NativeSelect size="sm" value={target} onChange={event => { setTarget(event.target.value); setError('') }}>
          <NativeSelectOption>Library</NativeSelectOption><NativeSelectOption>Garden</NativeSelectOption>
        </NativeSelect></label>
        {kind === 'deposit' ? <label>Deposit amount<Input type="number" value={amount} min="0" step="0.01" onChange={event => setAmount(event.target.value)} /></label> : null}
        <label>Request note<Textarea rows={2} value={note} maxLength={140} onChange={event => { setNote(event.target.value); setError('') }} /></label>
        {error ? <p role="alert" className="fwa-error">{error}</p> : null}
        <Button type="submit" className="fwa-primary">Submit operation</Button>
      </form>}
    </div>
    {state.records.length ? <section className="fwa-result" aria-label="Operation decisions">
      <h4>Decision log</h4>
      <ol className="fwa-decision-log">{state.records.slice(-20).map(record => <li key={record.id}>
        <strong>{titles[record.action.kind]}</strong> · {record.decision === 'automatic' ? 'Recorded under policy' : record.decision}
        <p>{record.action.note}</p>
        {record.at && <time dateTime={record.at}>{new Date(record.at).toLocaleString()}</time>}
      </li>)}</ol>
      <Button variant="outline" type="button" onClick={()=>{
        const url=URL.createObjectURL(new Blob([JSON.stringify(state.records,null,2)],{type:'application/json'}))
        const a=document.createElement('a');a.href=url;a.download='operation-audit.json';a.click()
        window.setTimeout(()=>URL.revokeObjectURL(url),1000)
      }}>Download audit log</Button>
    </section> : null}
  </WorkflowPanel>
}
