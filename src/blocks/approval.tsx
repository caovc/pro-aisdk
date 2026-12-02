import { useEffect, useId, useReducer } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { initialApproval, reviewSeconds, updateApproval } from './approval-model'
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
  const [state, dispatch] = useReducer(updateApproval, initialApproval)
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
    if (view !== 'pending' || !draft || event.defaultPrevented || event.repeat || event.nativeEvent.isComposing) return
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

  return <section className="fw-block fwb-approval" aria-label="Tool approval queue demo" onKeyDown={keyboardDecision}>
    <div className="fwb-actions fwb-review-scenarios" role="group" aria-label="Review scenarios">
      {scenarios.map(scenario => <button key={scenario.value} type="button" aria-pressed={view === 'pending' && (draft?.scenario ?? 'request') === scenario.value}
        onClick={() => dispatch({ type: 'scenario', scenario: scenario.value, now: Date.now() })}>{scenario.label}</button>)}
      <button type="button" aria-pressed={view !== 'pending'} onClick={() => dispatch({ type: 'view', view: records.at(-1)?.outcome ?? 'approved' })}>Records</button>
    </div>
    <div className="fwb-approval-tabs" role="tablist" aria-label="Review states">
      {tabs.map(({ value, label }, index) => <button type="button" role="tab"
        key={value} id={instanceId + '-' + value} aria-selected={value === view}
        aria-controls={instanceId + '-panel'} tabIndex={value === view ? 0 : -1}
        onClick={() => dispatch({ type: 'view', view: value })} onKeyDown={event => moveTab(event, index)}>
        {label}
        <span className="fwb-approval-count">{value === 'pending' ? Number(!!draft) : records.filter(record => record.outcome === value).length}</span>
      </button>)}
    </div>

    <div className="fwb-body" role="tabpanel" id={instanceId + '-panel'} aria-labelledby={instanceId + '-' + view} tabIndex={0}>
      {view === 'pending' && draft ? <>
        <div className="fwb-request">
          <strong>Request from you</strong>
          <p>{impact ? 'Retire the previous sample for this review.' : 'Prepare a draft for the next review of the dock notes.'}</p>
        </div>
        <div className="fwb-approval-card" data-impact={impact}>
          <header className="fwb-approval-head">
            <div><h3>{impact ? 'Archive sample draft' : 'Save review draft'}</h3><p>{impact ? 'Records an archive decision in this demo session.' : 'Stores a draft for this demo session.'}</p></div>
            <span role="status" className="fwb-approval-state" data-decision={view}>{stateLabels[view]}</span>
          </header>

          <form className="fwb-form" onSubmit={approve}>
            <div className="fwb-arguments">
              <div className="fwb-argument-preview"><span>Destination</span><strong>{impact ? 'Local demo archive' : 'Session notes'}</strong></div>
              <label htmlFor={instanceId + '-subject'}>Draft subject</label>
              <input id={instanceId + '-subject'} value={draft.subject} maxLength={100}
                onChange={event => dispatch({ type: 'edit', field: 'subject', value: event.target.value })}
                onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) event.preventDefault() }} />
              <details>
                <summary>Tool arguments</summary>
                <dl>
                  <dt>Tool</dt><dd><code>{impact ? 'archive_sample_draft' : 'save_review_draft'}</code></dd>
                  <dt>Destination</dt><dd>{impact ? 'Local demo archive' : 'Session notes'}</dd>
                  <dt>Subject</dt><dd>{draft.subject.trim() || 'Subject required'}</dd>
                </dl>
              </details>
              <details>
                <summary>Add a decline reason</summary>
                <label className="fwb-reason">Reason for declining
                  <textarea rows={2} maxLength={160} value={draft.reason}
                    onChange={event => dispatch({ type: 'edit', field: 'reason', value: event.target.value })} />
                </label>
              </details>
            </div>

            {impact ? <label className="fwb-control fwb-impact-confirm"><input type="checkbox" checked={draft.acknowledged === true}
              onChange={event => dispatch({ type: 'acknowledge', value: event.currentTarget.checked })} /> Confirm this local archive decision</label> : null}

            <div className="fwb-actions fwb-timing">
              <button type="button" aria-pressed={remaining !== null} onClick={() => dispatch({ type: 'timer', now: Date.now() })}>
                {remaining === null ? `Start ${reviewSeconds}-second timer` : 'Remove time limit'}
              </button>
              {remaining !== null ? <span role="timer">{remaining}s left</span> : null}
            </div>

            <div className="fwb-actions fwb-decision-actions">
              <button type="button" aria-keyshortcuts="Escape" onClick={() => decide('denied')}>Decline draft <kbd aria-hidden="true">Esc</kbd></button>
              <button type="submit" className="fwb-primary" aria-keyshortcuts="Control+Enter Meta+Enter" disabled={!canApprove}>
                Approve draft <kbd aria-hidden="true">Ctrl/⌘ Enter</kbd>
              </button>
            </div>
          </form>
        </div>
      </> : <div className="fwb-approval-card">
        {latest ? <>
          <header className="fwb-approval-head">
            <div><h3>{latest.scenario === 'high-impact' ? 'Archive sample draft' : 'Save review draft'}</h3><p>Review {latest.id}</p></div>
            <span role="status" className="fwb-approval-state" data-decision={view}>{stateLabels[view]}</span>
          </header>
          <div className="fwb-approval-receipt">
            <div>
              <p>{latest.subject || 'Untitled draft'}</p>
              {latest.outcome === 'denied' && latest.reason ? <p className="fwb-receipt-reason">Reason: {latest.reason}</p> : null}
              {latest.outcome === 'expired' ? <p className="fwb-receipt-reason">The review window closed before a decision.</p> : null}
            </div>
            <button type="button" onClick={() => dispatch({ type: 'restart' })}>{draft ? 'Back to current draft' : 'Review another draft'}</button>
          </div>
        </> : <div className="fwb-actions fwb-approval-empty">
          <p>{view === 'pending' ? 'No draft is waiting for review.' : 'No reviews have reached this state.'}</p>
          <button type="button" onClick={() => dispatch({ type: 'restart' })}>{draft ? 'Back to current draft' : 'Review another draft'}</button>
        </div>}
      </div>}

      {records.length ? <section className="fwb-log"><h4>Review log</h4><ol>{records.map(record => <li key={record.id}>
        {record.outcome === 'approved' ? `Approved draft: ${record.subject}` : record.outcome === 'denied' ? 'Declined draft request' : 'Draft review expired'}{record.reason ? <span> · {record.reason}</span> : null}
      </li>)}</ol></section> : null}
    </div>
  </section>
}
