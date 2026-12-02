import { useEffect, useRef, useState } from 'react'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { PendingDots } from './sdk-interruption'
import { consumeAnswer, emptyCursor, recording, restoreCursor } from './answer-stream'

const key = 'fieldwork.answer-stream.' + recording
function initial() {
  try { return restoreCursor(sessionStorage.getItem(key)) } catch { return emptyCursor }
}
export function RecordedAnswer() {
  const [cursor, setCursor] = useState(initial)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [retryOnline,setRetryOnline] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => { active.current?.abort(); active.current = null }, [])
  function save(next: typeof cursor) {
    setCursor(next)
    try { sessionStorage.setItem(key, JSON.stringify(next.rows)) } catch { /* Continue in this tab. */ }
  }
  async function read(one: boolean) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setRunning(true); setError(''); setRetryOnline(false)
    try {
      await consumeAnswer(import.meta.env.BASE_URL + 'answer-streams/' + recording + '.ndjson', cursor, one, controller.signal,
        next => { if (active.current === controller) save(next) })
    } catch (failure) {
      if (!controller.signal.aborted && active.current === controller) {
        setError(failure instanceof Error ? failure.message : 'The reply was interrupted.')
        setRetryOnline(failure instanceof Error && (failure.name === 'TypeError' && /network|fetch|failed/i.test(failure.message) || failure.message.startsWith('The connection ended')))
      }
    } finally {
      if (active.current === controller) { active.current = null; setRunning(false) }
    }
  }
  useEffect(()=>{
    if (!retryOnline) return
    const resume = () => { void read(false) }
    window.addEventListener('online',resume)
    return ()=>window.removeEventListener('online',resume)
  })
  return <Card className="aui-stack aui-panel ar-card">
    <div className="aui-row aui-between"><strong>What should happen before the rollout?</strong><Badge variant="outline">Recorded reply</Badge></div>
    {cursor.text && <p><span aria-label="Received reply">{cursor.text}</span>{!cursor.done && <PendingDots/>}</p>}
    <small role="status">{running ? 'Receiving parts…' : cursor.done ? 'Reply complete' : cursor.rows.length ? 'Checkpoint saved' : 'Ready to stream'} · {cursor.rows.length} parts · {cursor.offset} bytes</small>
    {error && <span role="alert">{error}</span>}
    <div className="aui-row aui-wrap ar-toolbar">
      {!cursor.done && !running && <>
        <Button size="sm" variant="ghost" onClick={() => void read(true)}>Read next part</Button>
        <Button size="sm" variant="outline" onClick={() => void read(false)}>{cursor.offset ? 'Resume recording' : 'Stream recording'}</Button>
      </>}
      {running && <Button size="sm" variant="outline" onClick={() => { active.current?.abort(); active.current = null; setRunning(false) }}>Pause stream</Button>}
      {!running && (cursor.offset > 0 || error) && <Button size="sm" variant="ghost" onClick={() => { save(emptyCursor); setError(''); setRetryOnline(false) }}>Reset recording</Button>}
    </div>
  </Card>
}
