import { useEffect, useState } from 'react'
import { initialApproval, updateApproval } from './approval-model'
import type { ApprovalAction, ApprovalState } from './approval-model'
import { reviewArchive } from './approval-archive'
import type { ArchiveContents, SavedDecision } from './approval-archive'

interface ReviewDesk { state: ApprovalState; draftKey: string; pending: SavedDecision[] }
const sessionKey = 'fieldwork-review-desk-v1'
const freshKey = () => crypto.randomUUID()
function loadDesk(): ReviewDesk {
  try {
    const desk = JSON.parse(sessionStorage.getItem(sessionKey) ?? 'null') as ReviewDesk | null
    if (desk && typeof desk.draftKey === 'string' && Array.isArray(desk.state?.records) && Array.isArray(desk.pending)
      && ['pending','approved','denied','expired'].includes(desk.state.view) &&
      (desk.state.draft === null || typeof desk.state.draft?.subject === 'string' && typeof desk.state.draft.reason === 'string')) return desk
  } catch { /* Start a new tab desk if persistence is unavailable. */ }
  return {state: initialApproval, draftKey: freshKey(), pending: []}
}

export function useReviewDesk() {
  const [desk,setDesk] = useState(loadDesk)
  const [archive,setArchive] = useState<ArchiveContents>({decisions: [], documents: []})
  const [error,setError] = useState('')
  const [refresh,setRefresh] = useState(0)
  const pending = desk.pending
  useEffect(() => {
    try { sessionStorage.setItem(sessionKey, JSON.stringify(desk)) }
    catch { /* The device archive still accepts decisions when tab storage is unavailable. */ }
  }, [desk])
  useEffect(() => {
    let active = true
    void reviewArchive(pending).then(value => {
      if (!active) return
      setArchive(value)
      setError('')
      if (pending.length) {
        const written = new Set(pending.map(record => record.key))
        setDesk(current => ({...current, pending: current.pending.filter(record => !written.has(record.key))}))
      }
    }, () => { if (active) setError('Device archive unavailable. Decisions in this tab can be retried.') })
    return () => { active = false }
  }, [pending,refresh])
  useEffect(() => {
    const onFocus = () => setRefresh(n => n + 1)
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [])

  function dispatch(action: ApprovalAction) {
    const key = freshKey()
    const decidedAt = Date.now()
    setDesk(current => {
      const state = updateApproval(current.state, action)
      if (state === current.state) return current
      const next = state.records.length > current.state.records.length ? state.records.at(-1) : undefined
      const newDraft = state.draft && (!current.state.draft || current.state.draft.scenario !== state.draft.scenario)
      return {
        state, draftKey: newDraft ? key : current.draftKey,
        pending: next ? [...current.pending, {...next, key: current.draftKey, decidedAt}] : current.pending,
      }
    })
  }
  return {state: desk.state, dispatch, archive, error, refresh: () => setRefresh(n => n + 1)}
}
