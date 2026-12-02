import { useEffect, useRef, useState } from 'react'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '../ui/card'
import { Input } from '../ui/input'
import { Segments } from './ui'
import { changeRecovery, type Recovery } from './recovery-store'
import './recovery.css'

// Keep the focused tab's uncommitted input through an immediate reload.
const channelDraftKey = (id: string) => 'fieldwork.dispatch.draft.' + id
function savedDraft(id: string) {
  try { return sessionStorage.getItem(channelDraftKey(id)) } catch { return null }
}
function saveDraft(id: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(channelDraftKey(id))
    else sessionStorage.setItem(channelDraftKey(id), value)
  } catch { /* An IndexedDB edit still commits on blur. */ }
}

export function RunRecovery() {
  const [run, setRun] = useState<Recovery | null>(null)
  const [channel, setChannel] = useState('press-updates')
  const [error, setError] = useState('')
  const [changingRun, setChangingRun] = useState(false)
  const sync = useRef<BroadcastChannel | null>(null)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let active = true
    const load = () => changeRecovery({type:'load'}).then(async stored => {
      if (!active) return
      let record = stored
      const draft = savedDraft(stored.id)
      if (stored.state !== 'complete' && draft?.trim() && draft.trim() !== stored.channel && document.activeElement !== field.current) {
        record = await changeRecovery({type:'edit',id:stored.id,channel:draft})
        if (!active) return
        if (savedDraft(stored.id) === draft && record.channel === draft.trim()) saveDraft(stored.id,null)
        sync.current?.postMessage('updated')
      }
      setRun(record)
      if (record.state === 'complete') {
        saveDraft(record.id, null)
        setChannel(record.channel)
      } else if (document.activeElement !== field.current) {
        setChannel(savedDraft(record.id) ?? record.channel)
      }
    }).catch(() => { if (active) setError('Browser storage is unavailable for this dispatch.') })
    void load()
    const bus = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('fieldwork.dispatch.recovery')
    if (bus) bus.onmessage = load
    sync.current = bus
    window.addEventListener('focus', load)
    return () => { active=false; bus?.close(); window.removeEventListener('focus',load) }
  },[])
  async function apply(action: Parameters<typeof changeRecovery>[0]) {
    if (action.type === 'mode') setChangingRun(true)
    setError('')
    try {
      const next=await changeRecovery(action)
      setRun(next)
      if (action.type === 'edit' && savedDraft(action.id) === action.channel && next.channel === action.channel.trim()) saveDraft(action.id, null)
      if (action.type === 'mode' || action.type === 'deliver') {
        saveDraft(action.id, null)
        setChannel(next.channel)
      }
      sync.current?.postMessage('updated')
    } catch { setError('The checkpoint could not be saved. Try again.') }
    finally { if (action.type === 'mode') setChangingRun(false) }
  }
  const done = run?.state === 'complete'
  return <div className="aw-demo aw-recovery">
    <Segments disabled={!run || changingRun} label="Checkpoint state" values={['Can resume','Expired'] as const} value={run?.mode ?? 'Can resume'} onChange={mode=>{
      if (run && !changingRun && mode !== run.mode) void apply({type:'mode',id:run.id,mode})
    }}/>
    <Card className="aw-recovery-card">
      <CardHeader className="aw-recovery-header">
        <CardTitle>Weekly dispatch summary</CardTitle>
        <Badge variant={done ? 'success-light':'secondary'}>{done ? 'Completed' : 'Stopped at step 4 of 5'}</Badge>
      </CardHeader>
      <CardContent>
        <div className="aw-recovery-steps">
          <details><summary>3 completed steps</summary><ol><li>Load notes</li><li>Sort delivery dates</li><li>Write summary</li></ol></details>
          <strong>{done ? 'Delivered' : 'Send to channel failed'}</strong>
          <p>{done ? 'The summary was delivered to '+run.channel+'.' : run?.mode === 'Expired' ?
            'The checkpoint expired. Restart to prepare the dispatch again.' : 'The worker is missing from the original channel.'}</p>
          <details><summary>{done ? 'Delivery receipt' : 'Show response'}</summary>
            <pre>{JSON.stringify(done ? run.receipt : {code:'channel_unavailable', retryFrom:'dispatch', preservedSteps:3},null,2)}</pre>
          </details>
          <small>{done ? 'Dispatch filed in the local outbox.' : 'Next · File dispatch receipt'}</small>
        </div>
        {!done && <label>Destination channel<Input ref={field} disabled={!run || changingRun} value={channel} onChange={e=>{
          setChannel(e.target.value)
          if (run) saveDraft(run.id,e.target.value)
        }}
          onBlur={()=>{ if(run && channel.trim() && channel.trim() !== run.channel) void apply({type:'edit',id:run.id,channel}) }} /></label>}
        {error && <p role="alert">{error}</p>}
      </CardContent>
      <CardFooter className="aw-recovery-footer">
        {done ? <Button size="sm" variant="outline" disabled={changingRun} onClick={()=>void apply({type:'mode',id:run.id,mode:run.mode})}>Start another run</Button> :
        <Button size="sm" className="aw-primary" disabled={!run || changingRun || !channel.trim()} onClick={()=>{ if(run) void apply({type:'deliver', id:run.id,channel}) }}>
          {run?.mode === 'Expired' ? 'Restart run' : 'Resume from step 4'}
        </Button>}
      </CardFooter>
    </Card>
  </div>
}
