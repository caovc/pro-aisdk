import { useEffect, useRef, useState } from 'react'
import { DefaultChatTransport } from 'ai'
import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'

const transport = new DefaultChatTransport({
  api: '/api/chat',
  prepareSendMessagesRequest: ({ messages }) => ({ body: { messages: messages.map(m => ({
    role: m.role, text: m.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join(''),
  })) } }),
})

export function AssistantDraft({ instruction, apply }: { instruction: string; apply: (text: string) => void }) {
  const [brief, setBrief] = useState('')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
  async function generate() {
    if (!brief.trim() || busy) return
    const controller = new AbortController()
    current.current = controller
    setBusy(true); setDraft(''); setError('')
    try {
      const text = instruction + '\n\nRequest:\n' + brief.trim()
      const stream = await transport.sendMessages({ trigger: 'submit-message', chatId: 'artifact-draft', messageId: undefined,
        messages: [{ role: 'user', id: 'brief', parts: [{ type: 'text', text }] }], abortSignal: controller.signal })
      const reader = stream.getReader()
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          if (value.type === 'error') throw new Error(value.errorText)
          if (value.type === 'text-delta') setDraft(existing => existing + value.delta)
        }
      } finally { reader.releaseLock() }
    } catch (failure) {
      setDraft('')
      setError(controller.signal.aborted ? 'Draft stopped.' : failure instanceof Error ? failure.message.slice(0, 300) : 'Model request failed.')
    } finally { current.current = null; setBusy(false) }
  }
  return <details className="fwt-assistant"><summary>Draft with a model</summary>
    {local ? <div className="fwt-form">
      <label>Brief for the model<Textarea maxLength={3000} rows={3} value={brief} onChange={event => setBrief(event.target.value)} /></label>
      <div className="fwt-actions"><Button variant="outline" size="sm" disabled={!brief.trim() || busy} onClick={generate}>Generate draft</Button>
        {busy ? <Button variant="outline" size="sm" onClick={() => current.current?.abort()}>Stop drafting</Button> : null}</div>
      {draft ? <p aria-label="Model draft" className="fwt-prose">{draft}</p> : null}
      {draft && !busy ? <Button variant="outline" size="sm" onClick={() => {
        try { apply(draft.trim()); setDraft(''); setError('') } catch (failure) { setError((failure as Error).message) }
      }}>Use draft</Button> : null}
      {error ? <p role="alert">{error}</p> : null}
    </div> : <p>To generate drafts, run the local site and Gateway API with a server-side model key. <a href="#gateway-chat">Gateway setup</a></p>}
  </details>
}
