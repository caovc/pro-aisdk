import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Button } from '../ui/button'
import { captureHttp, localDiagnostics, readQuota } from './http'
import type { HttpExchange, RunRecord } from './records'

const key = 'fieldwork-recorded-http-v1'
const listeners = new Set<() => void>()
let current: RunRecord[] | undefined
function readRuns() {
  if (current) return current
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || '[]')
    current = Array.isArray(value) ? value.filter(run => run?.id?.startsWith('HTTP-') && Array.isArray(run.spans) && run.spans[0]?.request?.http).slice(0, 30) : []
  } catch { current = [] }
  return current!
}
function subscribe(refresh: () => void) { listeners.add(refresh); return () => {listeners.delete(refresh)} }
function latestDiagnostics(runs: RunRecord[]) {
  return runs.map(run => run.spans[0]).find(span => span.request?.http?.target === 'diagnostics')?.request
}
export function retryDeadline(runs: RunRecord[]) {
  const request = latestDiagnostics(runs)
  if (request?.status !== 429 || !request.http) return 0
  const end = Date.parse(request.http.startedAt) + (runs.find(run => run.spans[0].request === request)?.spans[1]?.durationMs ?? 0)
  return readQuota(new Headers(request.http.headers), end).retryAt ?? 0
}
export function useRecordings() {
  const runs = useSyncExternalStore(subscribe, readRuns, readRuns)
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => { controller.current?.abort() }, [])
  async function record(target: HttpExchange['target']) {
    if (controller.current) return
    const wait = target === 'diagnostics' ? Math.ceil((retryDeadline(readRuns()) - Date.now()) / 1000) : 0
    if (wait > 0) { setMessage(`Retry after ${wait}s.`); return }
    const next = new AbortController()
    controller.current = next
    setPending(true); setMessage('Recording request…')
    try {
      const run = await captureHttp(target, AbortSignal.any([next.signal, AbortSignal.timeout(15000)]))
      if (next.signal.aborted) return
      current = [run, ...readRuns()].slice(0, 30)
      try { sessionStorage.setItem(key, JSON.stringify(current)) } catch { /* In-memory history remains available. */ }
      listeners.forEach(refresh => refresh())
      setMessage(`Recorded HTTP ${run.spans[0].request!.status} · ${run.spans[0].durationMs} ms`)
      return run
    } catch (error) {
      if (!next.signal.aborted) setMessage(error instanceof Error ? error.message : 'Could not record this request.')
    } finally {
      if (!next.signal.aborted) setPending(false)
      controller.current = null
    }
  }
  return {runs, record, pending, message}
}
export function CaptureControls({live, onRun}: {live:ReturnType<typeof useRecordings>; onRun?: (run: RunRecord) => void}) {
  async function record(target: HttpExchange['target']) {
    const run = await live.record(target)
    if (run) onRun?.(run)
  }
  return <div className="rec-capture"><div className="fwo-actions">
    <Button size="sm" variant="outline" disabled={live.pending} onClick={() => record('gallery')}>Record gallery request</Button>
    {localDiagnostics() && <Button size="sm" variant="ghost" disabled={live.pending} onClick={() => record('diagnostics')}>Record local API</Button>}
  </div>{live.message && <small role="status">{live.message}</small>}</div>
}
