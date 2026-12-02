import { Input } from '../ui/input'
import { useState } from 'react'
import { Button } from '../ui/button'
import { isWorkflow, type Workflow } from './graph-runtime'

export function SharedDraft({ graph, replace, disabled, storage }: {
  graph: Workflow; replace: (graph: Workflow) => void; disabled: boolean; storage: string
}) {
  const [saved, setSaved] = useState(() => {
    try {
      const draft = JSON.parse(localStorage.getItem(storage) || 'null')
      if (typeof draft?.id === 'string' && Number.isInteger(draft.revision)) return { id: draft.id as string, revision: draft.revision as number }
    } catch { /* Browser-only drafts are independent. */ }
    return { id: '', revision: 0 }
  })
  const [code, setCode] = useState(saved.id)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function sync(action: 'create'|'load'|'save') {
    const id = action === 'create' ? crypto.randomUUID() : code.trim()
    if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) { setMessage('Enter a valid draft code.'); return }
    setBusy(true)
    try {
      const options: RequestInit = action === 'load' ? {} : {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ graph, revision: action === 'create' ? 0 : saved.revision }),
      }
      const response = await fetch('/api/workflow-runs/drafts/' + id, { ...options, cache: 'no-store', signal: AbortSignal.timeout(8000) })
      const draft = await response.json()
      if (!response.ok) throw new Error(draft.error)
      if (!isWorkflow(draft.graph) || !Number.isInteger(draft.revision)) throw new Error('Invalid shared draft.')
      if (action === 'load') replace(draft.graph)
      const meta = { id, revision: Number(draft.revision) }
      setSaved(meta)
      setCode(id)
      try { localStorage.setItem(storage, JSON.stringify(meta)) } catch { /* The current tab retains the revision. */ }
      setMessage((action === 'load' ? 'Loaded' : 'Published') + ' revision ' + meta.revision + '.')
    } catch (e) { setMessage(e instanceof SyntaxError ? 'Start the local workflow service to share drafts.' : (e as Error).message) }
    finally { setBusy(false) }
  }
  return <details className="aw-graph-config">
    <summary>Shared draft</summary>
    <p>Share the draft code with another editor on this service. Loading replaces the graph in this tab.</p>
    <fieldset className="aw-studio-form" disabled={busy || disabled}>
      <label className="aw-studio-full">Draft code<Input value={code} onChange={e=>setCode(e.target.value)} /></label>
      <Button variant="outline" size="sm" onClick={()=>void sync('create')}>Create shared draft</Button>
      <Button variant="outline" size="sm" disabled={!code} onClick={()=>void sync('load')}>Load draft</Button>
      <Button variant="outline" size="sm" disabled={!saved.revision || saved.id !== code.trim()} onClick={()=>void sync('save')}>Publish changes</Button>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </details>
}
