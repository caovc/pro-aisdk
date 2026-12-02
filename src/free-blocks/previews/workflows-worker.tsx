import { useEffect, useRef, useState } from 'react'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { Card } from '../../ui/card'
import { Input } from '../../ui/input'
import type { RunOptions, StageState, WorkflowNode } from './workflow-model'

type Ticket = { id: string; options?: RunOptions }
type Run = {
  id: string; slug: string; options: RunOptions; revision: number
  state: 'running' | 'complete' | 'paused' | 'failed' | 'cancelled'
  error: string | null; output: string | null
  receipts: { key: string; node: string; state: StageState; detail: string | null }[]
}
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const endpoint = '/api/workflow-runs/wdk'
const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
const storageKey = (slug: string) => 'fieldwork:workflow-worker:' + slug

function linkId(slug: string) {
  const url = new URL(location.href)
  return url.searchParams.get('wdkPattern') === slug && uuid.test(url.searchParams.get('wdkRun') ?? '') ? url.searchParams.get('wdkRun') : null
}
function initialTicket(slug: string): Ticket | null {
  const linked = linkId(slug)
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(slug)) ?? 'null')
    if (saved && uuid.test(saved.id) && (!linked || saved.id === linked)) return saved
  } catch { /* A run can still be opened by ID when browser storage is unavailable. */ }
  return linked ? { id: linked } : null
}
function resumeUrl(slug: string, id: string) {
  const url = new URL(location.href)
  url.searchParams.set('wdkRun', id)
  url.searchParams.set('wdkPattern', slug)
  url.hash = 'free-' + slug
  return url.href
}
async function requestRun(id?: string, body?: unknown, signal?: AbortSignal): Promise<Run> {
  const response = await fetch(endpoint + (id ? '/' + id : ''), {
    method: body ? 'POST' : 'GET', signal, cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Start the local workflow service and reconnect.')
  const result = await response.json()
  if (!response.ok) throw new Error(result.error ?? 'The worker could not read this checkpoint.')
  return result
}
export function WorkflowWorker({ slug, options, nodes }: { slug: string; options: RunOptions; nodes: Map<string, WorkflowNode> }) {
  const [ticket, setTicket] = useState(() => initialTicket(slug))
  const [open, setOpen] = useState(() => Boolean(linkId(slug)))
  const [run, setRun] = useState<Run | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [restoreId, setRestoreId] = useState('')
  const [refresh, setRefresh] = useState(0)
  const operation = useRef(0)

  function remember(value: Ticket) {
    setTicket(value)
    try { localStorage.setItem(storageKey(slug), JSON.stringify(value)) } catch { /* The run link still works. */ }
    if (linkId(slug)) history.replaceState(history.state, '', resumeUrl(slug, value.id))
  }
  function accept(result: Run) {
    if (result.slug !== slug) throw new Error('This run belongs to a different workflow pattern.')
    setRun(prior => prior?.id === result.id && prior.revision > result.revision ? prior : result)
    setError('')
  }
  useEffect(() => () => { operation.current++ }, [])
  useEffect(() => {
    if (!open || !local || busy || !ticket) return
    const controller = new AbortController()
    const version = operation.current
    let timer: number
    async function poll() {
      try {
        const result = await requestRun(ticket!.id, undefined, controller.signal)
        if (controller.signal.aborted || version !== operation.current) return
        accept(result)
        if (result.state === 'running' || result.state === 'paused' || result.state === 'failed') timer = window.setTimeout(poll, result.state === 'running' ? 450 : 1200)
      } catch (issue) {
        if (!controller.signal.aborted && version === operation.current) setError(issue instanceof Error ? issue.message : 'Connection lost. Reconnect to the worker.')
      }
    }
    void poll()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [open, busy, ticket, slug, refresh])

  async function mutate(value: Ticket, action: 'start' | 'restore' | 'pause' | 'resume' | 'retry' | 'cancel') {
    const version = ++operation.current
    setBusy(true)
    setError('')
    if (action === 'start') {
      remember(value)
      setRun(null)
    }
    try {
      const result = action === 'start'
        ? await requestRun(undefined, { id: value.id, slug, options: value.options })
        : await requestRun(value.id, action === 'restore' ? undefined : { action })
      if (version !== operation.current) return
      accept(result)
      if (action === 'restore') { remember(value); setRestoreId('') }
    } catch (issue) {
      if (version === operation.current) setError(issue instanceof Error ? issue.message : 'Cannot reach the workflow service.')
    } finally { if (version === operation.current) setBusy(false) }
  }
  const canStart = !ticket || run?.state === 'complete' || run?.state === 'cancelled'
  return <details className="fwk-worker" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Self-hosted workflow worker</summary>
    <Card size="sm" className="fwk-worker-body">
      <p>Run <code>node server/workflow-runs.mjs</code> alongside <code>npm run dev</code> to keep working after the browser closes.</p>
      {local ? <>
        <div className="fwk-worker-actions">
          {canStart && <Button size="sm" disabled={busy || !options.input.trim()} onClick={() => void mutate({ id: crypto.randomUUID(), options: { ...options } }, 'start')}>{ticket ? 'Start new worker run' : 'Start worker run'}</Button>}
          {run?.state === 'running' && <Button size="sm" variant="outline" disabled={busy} onClick={() => void mutate(ticket!, 'pause')}>Pause worker</Button>}
          {run?.state === 'paused' && <Button size="sm" disabled={busy} onClick={() => void mutate(ticket!, 'resume')}>Resume worker</Button>}
          {run?.state === 'failed' && <Button size="sm" disabled={busy} onClick={() => void mutate(ticket!, 'retry')}>Retry stage</Button>}
          {run && ['running', 'paused', 'failed'].includes(run.state) && <Button size="sm" variant="outline" disabled={busy} onClick={() => void mutate(ticket!, 'cancel')}>Cancel worker</Button>}
          {ticket && error && <Button size="sm" variant="outline" disabled={busy} onClick={() => { setError(''); setRefresh(value => value + 1) }}>Reconnect</Button>}
          {ticket?.options && !run && error && <Button size="sm" variant="outline" disabled={busy} onClick={() => void mutate(ticket, 'start')}>Retry submission</Button>}
        </div>
        <form className="fwk-worker-restore" onSubmit={e => { e.preventDefault(); if (uuid.test(restoreId.trim())) void mutate({ id: restoreId.trim() }, 'restore') }}>
          <label>Restore a run by ID<Input placeholder="Run ID" value={restoreId} onChange={e => setRestoreId(e.target.value)} /></label>
          <Button size="sm" type="submit" variant="outline" disabled={busy || !uuid.test(restoreId.trim())}>Restore run</Button>
        </form>
        {error && <p role="alert">{error}</p>}
        {run && <section className="fwk-worker-checkpoint" aria-label="Worker checkpoint">
          <header><strong>Worker checkpoint</strong><Badge variant={run.state === 'complete' ? 'success' : 'secondary'}>Worker {run.state}</Badge></header>
          <a href={resumeUrl(slug, run.id)}>Open this run in another browser</a>
          <code aria-label="Worker run ID">{run.id}</code>
          <details><summary>Submitted input</summary><p>{run.options.input}</p>
            {slug.includes('evaluator') && <p>{run.options.language === 'fr' ? 'French' : 'Spanish'} · {run.options.completeGlossary ? 'Full glossary' : 'Partial glossary'}</p>}
            {slug.includes('sequential') && <p>{run.options.firstDraftAction ? 'Registration included' : 'Registration omitted'}</p>}
          </details>
          {run.error && <p role="alert">{run.error}</p>}
          {run.receipts.length > 0 && <ol aria-label="Worker stage receipts">{run.receipts.map(step => <li key={step.key} data-key={step.key} data-state={step.state}>
            <details><summary>{nodes.get(step.node)?.title ?? step.node} · {step.state}</summary><p>{step.detail ?? 'Waiting for a committed result.'}</p></details>
          </li>)}</ol>}
          {run.output && <section aria-label="Worker handoff"><strong>Worker handoff</strong><p>{run.output}</p></section>}
        </section>}
      </> : <p>Open the local development site to start a background run. The browser workflow above runs here on Pages.</p>}
    </Card>
  </details>
}
