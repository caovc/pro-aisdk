import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/button'

export function RecordedTranscript({ audio, insert }: { audio: string; insert: (text: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const active = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => { active.current?.abort(); active.current = undefined }, [])
  if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return null
  async function transcribe() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true); setNotice('Transcribing this recording…')
    try {
      const recording = await (await fetch(audio, { signal: controller.signal })).blob()
      if (!recording.size || recording.size > 8 * 1024 * 1024) throw new Error('Use a nonempty recording under 8 MiB.')
      const res = await fetch('/api/media/transcribe/openai', { method: 'POST', body: recording, headers: { 'Content-Type': recording.type.split(';')[0] || 'audio/webm' }, signal: controller.signal })
      if (!res.ok) throw new Error(res.headers.get('content-type')?.includes('text/plain') ? await res.text() : 'Start the local Gateway server to transcribe the recording.')
      const data = await res.json()
      if (typeof data.text !== 'string' || !data.text.trim()) throw new Error('No speech was recognized.')
      if (active.current === controller) { insert(data.text); setNotice('Transcript inserted into the draft.') }
    } catch (error) {
      if (active.current === controller) setNotice(controller.signal.aborted ? 'Transcription canceled.' : error instanceof Error ? error.message : 'Transcription failed.')
    } finally { if (active.current === controller) { active.current = undefined; setBusy(false) } }
  }
  return <details className="fwd-entity-index"><summary>Transcribe this recording</summary>
    <p className="fwd-small">Your local server sends this recording to the configured OpenAI transcription model.</p>
    {busy ? <Button variant="outline" size="sm" onClick={() => active.current?.abort()}>Cancel transcription</Button> :
      <Button size="sm" onClick={transcribe}>Transcribe recording</Button>}
    <output>{notice}</output>
  </details>
}
