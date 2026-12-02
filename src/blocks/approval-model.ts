export type ApprovalOutcome = 'approved' | 'denied' | 'expired'
export type ApprovalView = 'pending' | ApprovalOutcome
export type ReviewScenario = 'request' | 'high-impact' | 'timed'

interface Draft {
  subject: string
  reason: string
  deadline: number | null
  scenario?: Exclude<ReviewScenario, 'request'>
  acknowledged?: boolean
}

export interface ApprovalRecord {
  id: number
  subject: string
  outcome: ApprovalOutcome
  reason: string
  scenario?: Exclude<ReviewScenario, 'request'>
}

export interface ApprovalState {
  view: ApprovalView
  draft: Draft | null
  records: ApprovalRecord[]
  now: number
}

const initialSubject = 'Request a second review of the North Dock notes'
export const reviewSeconds = 15

function newDraft(scenario: ReviewScenario = 'request', now = 0): Draft {
  if (scenario === 'high-impact') return { subject: 'Retire the sample North Dock draft', reason: '', deadline: null, scenario, acknowledged: false }
  if (scenario === 'timed') return { subject: initialSubject, reason: '', deadline: now + reviewSeconds * 1000, scenario }
  return { subject: initialSubject, reason: '', deadline: null }
}

export const initialApproval: ApprovalState = { view: 'pending', draft: newDraft(), records: [], now: 0 }

export type ApprovalAction =
  | { type: 'view'; view: ApprovalView }
  | { type: 'restart' }
  | { type: 'scenario'; scenario: ReviewScenario; now: number }
  | { type: 'acknowledge'; value: boolean }
  | { type: 'edit'; field: 'subject' | 'reason'; value: string }
  | { type: 'timer'; now: number }
  | { type: 'tick'; now: number }
  | { type: 'decide'; outcome: Exclude<ApprovalOutcome, 'expired'>; now: number }

function recordDecision(state: ApprovalState, draft: Draft, outcome: ApprovalOutcome): ApprovalState {
  const subject = draft.subject.trim()
  if (outcome === 'approved' && (!subject || (draft.scenario === 'high-impact' && !draft.acknowledged))) return state
  const record: ApprovalRecord = { id: state.records.length + 1, subject, outcome, reason: outcome === 'denied' ? draft.reason.trim() : '' }
  if (draft.scenario) record.scenario = draft.scenario
  return { ...state, view: state.view === 'pending' ? outcome : state.view, draft: null, records: [...state.records, record] }
}

export function updateApproval(state: ApprovalState, action: ApprovalAction): ApprovalState {
  if (action.type === 'view') return { ...state, view: action.view }
  if (action.type === 'restart') return { ...state, view: 'pending', draft: state.draft ?? newDraft() }
  if (action.type === 'scenario') {
    const draft = state.draft && (state.draft.scenario ?? 'request') === action.scenario ? state.draft : newDraft(action.scenario, action.now)
    if (draft.deadline !== null && draft.deadline <= action.now) return recordDecision({ ...state, view: 'pending', now: action.now }, draft, 'expired')
    return { ...state, view: 'pending', now: action.now, draft }
  }
  const draft = state.draft
  if (!draft) return state

  if (action.type === 'edit') return { ...state, draft: { ...draft, [action.field]: action.value } }
  if (action.type === 'acknowledge') return draft.scenario === 'high-impact' ? { ...state, draft: { ...draft, acknowledged: action.value } } : state
  if (draft.deadline !== null && action.now >= draft.deadline) return recordDecision(state, draft, 'expired')
  if (action.type === 'timer') {
    const deadline = draft.deadline === null ? action.now + reviewSeconds * 1000 : null
    return { ...state, now: action.now, draft: { ...draft, deadline } }
  }
  if (action.type === 'tick') return { ...state, now: action.now }
  return recordDecision(state, draft, action.outcome)
}
