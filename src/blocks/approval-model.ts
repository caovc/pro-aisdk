export type ApprovalOutcome = 'approved' | 'denied' | 'expired'
export type ApprovalView = 'pending' | ApprovalOutcome

interface Draft {
  subject: string
  reason: string
  deadline: number | null
}

export interface ApprovalRecord {
  id: number
  subject: string
  outcome: ApprovalOutcome
  reason: string
}

export interface ApprovalState {
  view: ApprovalView
  draft: Draft | null
  records: ApprovalRecord[]
  now: number
}

const initialSubject = 'Request a second review of the North Dock notes'
export const reviewSeconds = 15

function newDraft(): Draft {
  return { subject: initialSubject, reason: '', deadline: null }
}

export const initialApproval: ApprovalState = { view: 'pending', draft: newDraft(), records: [], now: 0 }

export type ApprovalAction =
  | { type: 'view'; view: ApprovalView }
  | { type: 'restart' }
  | { type: 'edit'; field: 'subject' | 'reason'; value: string }
  | { type: 'timer'; now: number }
  | { type: 'tick'; now: number }
  | { type: 'decide'; outcome: Exclude<ApprovalOutcome, 'expired'>; now: number }

function recordDecision(state: ApprovalState, draft: Draft, outcome: ApprovalOutcome): ApprovalState {
  const subject = draft.subject.trim()
  if (outcome === 'approved' && !subject) return state
  const record = { id: state.records.length + 1, subject, outcome, reason: outcome === 'denied' ? draft.reason.trim() : '' }
  return { ...state, view: state.view === 'pending' ? outcome : state.view, draft: null, records: [...state.records, record] }
}

export function updateApproval(state: ApprovalState, action: ApprovalAction): ApprovalState {
  if (action.type === 'view') return { ...state, view: action.view }
  if (action.type === 'restart') return { ...state, view: 'pending', draft: state.draft ?? newDraft() }
  const draft = state.draft
  if (!draft) return state

  if (action.type === 'edit') return { ...state, draft: { ...draft, [action.field]: action.value } }
  if (draft.deadline !== null && action.now >= draft.deadline) return recordDecision(state, draft, 'expired')
  if (action.type === 'timer') {
    const deadline = draft.deadline === null ? action.now + reviewSeconds * 1000 : null
    return { ...state, now: action.now, draft: { ...draft, deadline } }
  }
  if (action.type === 'tick') return { ...state, now: action.now }
  return recordDecision(state, draft, action.outcome)
}
