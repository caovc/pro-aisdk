import { useEffect, useRef, useState } from 'react'

export type EntryRole = 'user' | 'assistant'
export interface SessionMessage {
  id: string
  role: EntryRole
  text: string
}

export interface Session {
  id: string
  title: string
  workspace: string
  model: string
  updatedAt: number
  pinned: boolean
  unread: boolean
  artifacts: string[]
  messages: SessionMessage[]
  approval?: 'approved' | 'declined'
}

export interface SessionsState {
  sessions: Session[]
  tabs: string[]
  active: string
}

const hour = 60 * 60 * 1000
const day = 24 * hour
const storageKey = 'fieldwork:sessions:v1'
export const sessionModels = ['Swift', 'Focus', 'Vista'] as const
export const releaseId = 'release-checks'

const seedRows = [
  [releaseId, 'Import release checks', 'Delivery', 'Focus', 2 * hour, true, false, ['release-checklist.md'], 'Which import checks remain open?', 'Two duplicate handling checks are still open. The keyboard and basic validation tests passed.'],
  ['press-proof', 'Print proof handoff', 'Studio', 'Swift', 4 * hour, false, true, ['proof-summary.csv'], 'What should the next shift review?', 'Inspect the small print run before publishing the proof. Note any wrong colors or missing annotations.'],
  ['member-guide', 'Workspace invitation guide', 'Operations', 'Vista', day, false, false, [], 'Can we write a note for new team members?', 'Guide new team members to the operations handbook and note how to request help.'],
  ['source-audit', 'Source notes audit', 'Studio', 'Focus', 3 * day, false, false, ['annotations.txt'], 'What needs a source in the notebook?', 'Review the recent studio claims and add citations for storage conditions and editing permissions.'],
  ['budget-review', 'Run budget review', 'Operations', 'Swift', 5 * day, false, true, ['budget-review.csv'], 'Where did local run costs change?', 'Review batch sizes before raising the run budget. Most repeated runs began from the same input.'],
  ['weekly-summary', 'Weekly delivery summary', 'Delivery', 'Focus', 17 * day, false, false, [], 'Summarize the delivery team milestones.', 'Delivery completed the consent screen, resolved the draft regression and identified two remaining import tests.'],
] as const

export function seedSessions(now = Date.now()): SessionsState {
  const sessions = seedRows.map(([id, title, workspace, model, age, pinned, unread, artifacts, request, reply]): Session => ({
    id, title, workspace, model, updatedAt: now - age, pinned, unread, artifacts: [...artifacts],
    messages: [
      { id: id + '-question', role: 'user', text: request },
      { id: id + '-answer', role: 'assistant', text: reply },
    ],
  }))
  return { sessions, tabs: [releaseId, 'press-proof', 'budget-review', 'member-guide'], active: releaseId }
}

function isMessage(value: unknown): value is SessionMessage {
  if (!value || typeof value !== 'object') return false
  const message = value as Partial<SessionMessage>
  return typeof message.id === 'string' && (message.role === 'user' || message.role === 'assistant') && typeof message.text === 'string'
}

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false
  const session = value as Partial<Session>
  return typeof session.id === 'string' && typeof session.title === 'string' && typeof session.workspace === 'string'
    && typeof session.model === 'string' && typeof session.updatedAt === 'number' && Number.isFinite(session.updatedAt)
    && typeof session.pinned === 'boolean' && typeof session.unread === 'boolean'
    && Array.isArray(session.artifacts) && session.artifacts.every((artifact) => typeof artifact === 'string')
    && Array.isArray(session.messages) && session.messages.every(isMessage)
    && (session.approval === undefined || ['approved', 'declined'].includes(session.approval))
}

function decodeState(raw: string | null): SessionsState | undefined {
  if (!raw) return
  try {
    const value: Partial<SessionsState> = JSON.parse(raw)
    if (!value || !Array.isArray(value.sessions) || !value.sessions.length || !value.sessions.every(isSession)) return
    const sessions = [...new Map(value.sessions.map((item) => [item.id, item])).values()]
    const ids = new Set(sessions.map((item) => item.id))
    const tabs = Array.isArray(value.tabs) ? [...new Set(value.tabs.filter((id) => ids.has(id)))] : []
    const active = value.active && ids.has(value.active) ? value.active : sessions[0].id
    return { sessions, tabs, active }
  } catch {
    return
  }
}

function initialState() {
  try { return decodeState(localStorage.getItem(storageKey)) ?? seedSessions() } catch { return seedSessions() }
}

export function useSessionsStore() {
  const [state, setState] = useState(initialState)
  const current = useRef(state)

  useEffect(() => {
    function accept(event: StorageEvent) {
      if (event.key !== storageKey) return
      const next = decodeState(event.newValue)
      if (!next) return
      current.current = next
      setState(next)
    }
    window.addEventListener('storage', accept)
    return () => window.removeEventListener('storage', accept)
  }, [])

  function update(transform: (state: SessionsState) => SessionsState) {
    const next = transform(current.current)
    current.current = next
    try { localStorage.setItem(storageKey, JSON.stringify(next)) } catch { /* Session remains usable in this view. */ }
    setState(next)
  }

  return { state, update }
}

export function updateSession(state: SessionsState, id: string, transform: (session: Session) => Session): SessionsState {
  return { ...state, sessions: state.sessions.map((session) => session.id === id ? transform(session) : session) }
}

export function selectSession(state: SessionsState, id: string): SessionsState {
  if (!state.sessions.some((session) => session.id === id)) return state
  const seen = updateSession(state, id, (session) => ({ ...session, unread: false }))
  return { ...seen, active: id }
}

export function openSession(state: SessionsState, id: string): SessionsState {
  const active = selectSession(state, id)
  if (active === state || active.tabs.includes(id)) return active
  return { ...active, tabs: [...active.tabs, id] }
}

export function createSession(state: SessionsState, now = Date.now()): SessionsState {
  let number = state.sessions.length + 1
  while (state.sessions.some((session) => session.id === 'draft-' + number)) number += 1
  const id = 'draft-' + number
  const session: Session = {
    id, title: 'Untitled conversation', model: 'Swift', workspace: 'Delivery', updatedAt: now,
    pinned: false, unread: false, artifacts: [], messages: [],
  }
  return { sessions: [session, ...state.sessions], tabs: [...state.tabs, id], active: id }
}

export function closeSessionTab(state: SessionsState, id: string): SessionsState {
  const index = state.tabs.indexOf(id)
  if (index === -1) return state
  const tabs = state.tabs.filter((tab) => tab !== id)
  const next = tabs[Math.min(index, tabs.length - 1)]
  return { ...state, tabs, active: state.active === id && next ? next : state.active }
}

export function reorderSessionTab(state: SessionsState, from: string, to: string): SessionsState {
  const previous = state.tabs.indexOf(from)
  const destination = state.tabs.indexOf(to)
  if (previous < 0 || destination < 0 || previous === destination) return state
  const tabs = [...state.tabs]
  const [item] = tabs.splice(previous, 1)
  tabs.splice(destination, 0, item)
  return { ...state, tabs }
}

export function sessionAge(timestamp: number, now = Date.now()) {
  const age = Math.max(0, now - timestamp)
  if (age < hour) return 'Just now'
  if (age < day) return Math.floor(age / hour) + 'h ago'
  if (age < 2 * day) return 'Yesterday'
  return Math.floor(age / day) + 'd ago'
}

export function sessionGroup(session: Session, now = Date.now()) {
  if (session.pinned) return 'Pinned'
  const age = now - session.updatedAt
  if (age < day) return 'Today'
  if (age < 2 * day) return 'Yesterday'
  if (age < 8 * day) return 'Past week'
  return 'Older'
}

export function selectVisibleSessions(sessions: readonly Session[], state: {
  query: string; model?: string; workspace?: string; since?: string; artifacts?: boolean
}, now = Date.now()) {
  const terms = state.query.toLocaleLowerCase('en').trim().split(/\s+/).filter(Boolean)
  return [...sessions].filter((session) => {
    const text = [session.title, session.workspace, session.model, ...session.artifacts, ...session.messages.map((item) => item.text)].join(' ').toLocaleLowerCase('en')
    return terms.every((term) => text.includes(term))
      && (!state.model || state.model === session.model)
      && (!state.workspace || state.workspace === session.workspace)
      && (!state.since || now - session.updatedAt <= day * Number(state.since))
      && (!state.artifacts || session.artifacts.length > 0)
  }).sort((left, right) => right.updatedAt - left.updatedAt)
}

export function sessionTranscript(session: Session) {
  return [session.title, ...session.messages.map((message) => `${message.role === 'user' ? 'You' : 'Assistant'}: ${message.text}`)].join('\n\n')
}
