import { EditedDeviceQueue } from './edited-drafts'
import { SharedConfirmations } from './shared-confirmations'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { Card } from '../ui/card'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { useReviewDesk } from './approval-desk'
import { ShieldKeyIcon, Tick02Icon, AlertCircleIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useEffect, useId, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { reviewSeconds } from './approval-model'
import type { ApprovalOutcome, ApprovalView, ReviewScenario } from './approval-model'

const scenarios = [
  { value: 'request', label: 'Request' }, { value: 'high-impact', label: 'High impact' }, { value: 'timed', label: 'Timed' },
] as const satisfies ReadonlyArray<{ value: ReviewScenario; label: string }>

const tabs: { value: ApprovalView; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'denied', label: 'Declined' },
  { value: 'expired', label: 'Expired' },
]

const stateLabels: Record<ApprovalView, string> = {
  pending: 'Awaiting review',
  approved: 'Draft approved',
  denied: 'Draft declined',
  expired: 'Review expired',
}

export function ApprovalQueue() {
  const instanceId = useId()
  const [intro, setIntro] = useState(false)
  const { state, dispatch, archive, error, refresh } = useReviewDesk()
  const { draft, view, records } = state
  const impact = draft?.scenario === 'high-impact'
  const canApprove = Boolean(draft?.subject.trim() && (!impact || draft.acknowledged))
  const deadline = draft?.deadline
  const latest = records.filter(record => record.outcome === view).at(-1)
  const remaining = deadline != null ? Math.max(0, Math.ceil((deadline - state.now) / 1000)) : null

  useEffect(() => {
    if (deadline == null) return
    const timer = window.setInterval(() => dispatch({ type: 'tick', now: Date.now() }), 250)
    return () => window.clearInterval(timer)
  }, [deadline])

  function decide(outcome: Exclude<ApprovalOutcome, 'expired'>) {
    dispatch({ type: 'decide', outcome, now: Date.now() })
  }

  function approve(event: FormEvent) {
    event.preventDefault()
    decide('approved')
  }

  function keyboardDecision(event: KeyboardEvent<HTMLElement>) {
    if (intro || view !== 'pending' || !draft || event.defaultPrevented || event.repeat || event.nativeEvent.isComposing) return
    const target = event.target
    if (!(target instanceof HTMLElement) || target.closest('input, textarea, select, [contenteditable], summary, [role="tab"]')) return
    if (event.altKey || event.shiftKey) return
    if (event.key === 'Escape' && !event.ctrlKey && !event.metaKey) {
      event.preventDefault()
      event.stopPropagation()
      decide('denied')
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && canApprove) {
      event.preventDefault()
      event.stopPropagation()
      decide('approved')
    }
  }

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number
    if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length
    else if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    else return
    event.preventDefault()
    const target = tabs[next].value
    dispatch({ type: 'view', view: target })
    document.getElementById(instanceId + '-' + target)?.focus()
  }

  return <Card role="region" className="fw-block fwb-approval" aria-label="Tool approval queue demo" onKeyDown={keyboardDecision}>
    <div className="fwb-actions fwb-review-scenarios" role="group" aria-label="Review scenarios">
      {scenarios.map(scenario => <Button key={scenario.value} type="button" aria-pressed={!intro && view === 'pending' && (draft?.scenario ?? 'request') === scenario.value}
        onClick={() => { setIntro(false); dispatch({ type: 'scenario', scenario: scenario.value, now: Date.now() }) }}>{scenario.label}</Button>)}
      <Button type="button" aria-pressed={intro} onClick={() => setIntro(true)}>Confirmation</Button>
      <Button type="button" aria-pressed={!intro && view !== 'pending'} onClick={() => { setIntro(false); dispatch({ type: 'view', view: records.at(-1)?.outcome ?? 'approved' }) }}>Records</Button>
    </div>
    {intro && <section className="fwb-confirm-start" aria-label="Confirmation example">
      <div aria-hidden="true">{[ShieldKeyIcon, AlertCircleIcon, Tick02Icon].map((icon, index) => <span key={index}><HugeiconsIcon icon={icon} size={16}/></span>)}</div>
      <h3>Review a file operation</h3>
      <p>The North Dock sample can be archived after you review the request. Open the proposed action to inspect its destination and decide.</p>
      <Button onClick={() => { setIntro(false); dispatch({ type: 'scenario', scenario: 'high-impact', now: Date.now() }) }}>Request sample archive</Button>
    </section>}
    <div hidden={intro || view === 'pending'} className="fwb-approval-tabs" role="tablist" aria-label="Review states">
      {tabs.map(({ value, label }, index) => <Button type="button" role="tab"
        key={value} id={instanceId + '-' + value} aria-selected={value === view}
        aria-controls={instanceId + '-panel'} tabIndex={value === view ? 0 : -1}
        onClick={() => dispatch({ type: 'view', view: value })} onKeyDown={event => moveTab(event, index)}>
        {label}
        <span className="fwb-approval-count">{value === 'pending' ? Number(!!draft) : records.filter(record => record.outcome === value).length}</span>
      </Button>)}
    </div>

    <div hidden={intro} className="fwb-body" role="tabpanel" id={instanceId + '-panel'} aria-labelledby={instanceId + '-' + view} tabIndex={0}>
      {view === 'pending' && draft ? <>
        <div className="fwb-request">
          <strong>Request from you</strong>
          <p>{impact ? 'Retire the previous sample for this review.' : 'Prepare a draft for the next review of the dock notes.'}</p>
        </div>
        <div className="fwb-approval-card" data-impact={impact}>
          <header className="fwb-approval-head">
            <div><h3>{impact ? 'Archive sample draft' : 'Save review draft'}</h3><p>{impact ? 'Moves the North Dock sample to the device archive.' : 'Saves a review note on this device.'}</p></div>
            <Badge role="status" className="fwb-approval-state" data-decision={view}>{stateLabels[view]}</Badge>
          </header>

          <form className="fwb-form" onSubmit={approve}>
            <div className="fwb-arguments">
              <div className="fwb-argument-preview"><span>Destination</span><strong>{impact ? 'Local demo archive' : 'Device notes'}</strong></div>
              <label htmlFor={instanceId + '-subject'}>Draft subject</label>
              <Input id={instanceId + '-subject'} value={draft.subject} maxLength={100}
                onChange={event => dispatch({ type: 'edit', field: 'subject', value: event.target.value })}
                onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) event.preventDefault() }} />
              <details>
                <summary>Tool arguments</summary>
                <dl>
                  <dt>Tool</dt><dd><code>{impact ? 'archive_sample_draft' : 'save_review_draft'}</code></dd>
                  <dt>Destination</dt><dd>{impact ? 'Local demo archive' : 'Device notes'}</dd>
                  <dt>Subject</dt><dd>{draft.subject.trim() || 'Subject required'}</dd>
                </dl>
              </details>
              <details>
                <summary>Add a decline reason</summary>
                <label className="fwb-reason">Reason for declining
                  <Textarea rows={2} maxLength={160} value={draft.reason}
                    onChange={event => dispatch({ type: 'edit', field: 'reason', value: event.target.value })} />
                </label>
              </details>
            </div>

            {impact ? <label className="fwb-control fwb-impact-confirm"><input type="checkbox" checked={draft.acknowledged === true}
              onChange={event => dispatch({ type: 'acknowledge', value: event.currentTarget.checked })} /> Confirm this local archive decision</label> : null}

            <div className="fwb-actions fwb-timing">
              <Button type="button" aria-pressed={remaining !== null} onClick={() => dispatch({ type: 'timer', now: Date.now() })}>
                {remaining === null ? `Start ${reviewSeconds}-second timer` : 'Remove time limit'}
              </Button>
              {remaining !== null ? <span role="timer">{remaining}s left</span> : null}
            </div>

            <div className="fwb-actions fwb-decision-actions">
              <Button type="button" aria-keyshortcuts="Escape" onClick={() => decide('denied')}>Decline draft <kbd aria-hidden="true">Esc</kbd></Button>
              <Button type="submit" className="fwb-primary" aria-keyshortcuts="Control+Enter Meta+Enter" disabled={!canApprove}>
                Approve draft <kbd aria-hidden="true">Ctrl/⌘ Enter</kbd>
              </Button>
            </div>
          </form>
        </div>
      </> : <div className="fwb-approval-card">
        {latest ? <>
          <header className="fwb-approval-head">
            <div><h3>{latest.scenario === 'high-impact' ? 'Archive sample draft' : 'Save review draft'}</h3><p>Review {latest.id}</p></div>
            <Badge role="status" className="fwb-approval-state" data-decision={view}>{stateLabels[view]}</Badge>
          </header>
          <div className="fwb-approval-receipt">
            <div>
              <p>{latest.subject || 'Untitled draft'}</p>
              {latest.outcome === 'denied' && latest.reason ? <p className="fwb-receipt-reason">Reason: {latest.reason}</p> : null}
              {latest.outcome === 'expired' ? <p className="fwb-receipt-reason">The review window closed before a decision.</p> : null}
            </div>
            <Button type="button" onClick={() => dispatch({ type: 'restart' })}>{draft ? 'Back to current draft' : 'Review another draft'}</Button>
          </div>
        </> : <div className="fwb-actions fwb-approval-empty">
          <p>{view === 'pending' ? 'No draft is waiting for review.' : 'No reviews have reached this state.'}</p>
          <Button type="button" onClick={() => dispatch({ type: 'restart' })}>{draft ? 'Back to current draft' : 'Review another draft'}</Button>
        </div>}
      </div>}

      {view !== 'pending' && <details className="fwb-evidence fwb-device-records" onToggle={e => { if (e.currentTarget.open) refresh() }}>
        <summary>Device records · {archive.decisions.length}</summary>
        <div><h4>Local documents</h4><ul>{archive.documents.map(document =>
          <li key={document.key}>{document.title} · {document.archived ? 'Archived' : 'Saved'}</li>)}</ul>
          <h4>Decision history</h4><ol>{archive.decisions.map(decision =>
            <li key={decision.key}><strong>{decision.subject || 'Untitled draft'}</strong> · {decision.outcome}
              <span className="fwb-meta"> · {new Date(decision.decidedAt).toLocaleString()}</span></li>)}</ol>
        </div>
      </details>}
      {error && <p role="alert">{error} <Button type="button" onClick={refresh}>Retry archive</Button></p>}
      {records.length ? <section className="fwb-log"><h4>Review log</h4><ol>{records.map(record => <li key={record.id}>
        {record.outcome === 'approved' ? `Approved draft: ${record.subject}` : record.outcome === 'denied' ? 'Declined draft request' : 'Draft review expired'}{record.reason ? <span> · {record.reason}</span> : null}
      </li>)}</ol></section> : null}
    </div>
    <EditedDeviceQueue />
    <SharedConfirmations />
  </Card>
}
