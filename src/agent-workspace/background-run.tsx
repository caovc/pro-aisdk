import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import { useEffect, useState } from 'react'
import { isCheckpoint, isWorkflow, type Checkpoint, type Workflow } from './graph-runtime'

async function request(endpoint: string, action?: object) {
  const options: RequestInit = action ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action) } : {}
  const response = await fetch(endpoint, { ...options, cache: 'no-store', signal: AbortSignal.timeout(8000) })
  let value
  try { value = await response.json() } catch { throw new Error('Start the local workflow service to run this graph in the background.') }
  if (!response.ok) throw new Error(value.error || 'The workflow service could not accept the request.')
  if (!isWorkflow(value.graph) || !isCheckpoint(value.run, value.graph)) throw new Error('The server returned an invalid checkpoint.')
  return value.run as Checkpoint
}

export function BackgroundRun({ graph, storage }: { graph: Workflow; storage: string }) {
  const [id, setId] = useState(() => {
    try { return localStorage.getItem(storage) || '' } catch { return '' }
  })
  const [run, setRun] = useState<Checkpoint | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const base = '/api/workflow-runs'
  useEffect(() => {
    if (!id || busy) return
    let current = true
    let timer: ReturnType<typeof setTimeout> | undefined
    async function poll() {
      try {
        const checkpoint = await request(base + '/' + id)
        if (!current) return
        setRun(checkpoint)
        setError('')
        if (checkpoint.state === 'running') timer = setTimeout(poll, 450)
      } catch (e) { if (current) setError((e as Error).message) }
    }
    void poll()
    return () => { current = false; clearTimeout(timer) }
  }, [id, busy, refresh])
  async function change(action: 'start'|'pause'|'resume'|'step') {
    setBusy(true)
    setError('')
    try {
      const target = action === 'start' ? crypto.randomUUID() : id
      const checkpoint = await request(action === 'start' ? base : base + '/' + id,
        action === 'start' ? { id: target, graph } : { action })
      try { localStorage.setItem(storage, target) } catch { /* The current tab still has the job ID. */ }
      setId(target)
      setRun(checkpoint)
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  return <details className="aw-graph-config">
    <summary>Background execution</summary>
    <p>Runs on your local workflow service and continues when this tab is closed.</p>
    <div className="aw-tools">
      <Button size="sm" variant="outline" disabled={busy || run?.state === 'running'} onClick={() => void change('start')}>Start background run</Button>
      {run?.state === 'running' && <Button size="sm" variant="outline" disabled={busy} onClick={() => void change('pause')}>Pause background run</Button>}
      {run?.state === 'paused' && <Button size="sm" variant="outline" disabled={busy} onClick={() => void change('step')}>Advance background node</Button>}
      {run?.state === 'paused' && <Button size="sm" variant="outline" disabled={busy} onClick={() => void change('resume')}>Resume background run</Button>}
      {error && id && <Button size="sm" variant="outline" disabled={busy} onClick={() => setRefresh(n=>n+1)}>Refresh job</Button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {run && <section aria-label="Background job">
      <Badge role="status" variant={run.state === 'complete' ? 'success-light' : 'secondary'}>Background job {run.state}</Badge>
      <ol className="aw-run-log">{run.trace.map((e,i)=><li key={i}><strong>{e.name}</strong> · {e.detail}</li>)}</ol>
      <pre aria-label="Background output">{JSON.stringify(run.fields, null, 2)}</pre>
    </section>}
  </details>
}
