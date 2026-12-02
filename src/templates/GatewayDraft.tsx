import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/button'

export function GatewayDraft({ prompt, label, accept }: {
  prompt: string; label: string; accept: (text: string) => void
}) {
  const [text, setText] = useState('')
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => { active.current?.abort(); active.current = null }, [])
  if (typeof location === 'undefined' || !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return null
  async function generate() {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setText('')
    setError('')
    setRunning(true)
    try {
      const { DefaultChatTransport } = await import('ai')
      const transport = new DefaultChatTransport({
        api: '/api/chat',
        prepareSendMessagesRequest: () => ({ body: { messages: [{ role: 'user', text: prompt.slice(0,4000) }] } }),
      })
      const stream = await transport.sendMessages({
        chatId: crypto.randomUUID(), trigger:'submit-message', messageId:undefined, abortSignal:controller.signal,
        messages:[{id:crypto.randomUUID(), role:'user', parts:[{type:'text',text:prompt}]}],
      })
      const reader = stream.getReader()
      try {
        while (true) {
          const event = await reader.read()
          if (event.done || active.current !== controller) break
          if (event.value.type === 'error') throw new Error(event.value.errorText)
          if (event.value.type === 'text-delta') {
            const delta = event.value.delta
            setText(value => value + delta)
          }
        }
      } finally { reader.releaseLock() }
    } catch (failure) {
      if (active.current === controller && !controller.signal.aborted)
        setError(failure instanceof Error ? failure.message : 'Could not generate a draft.')
    } finally {
      if (active.current === controller) {
        setRunning(false)
        active.current = null
      }
    }
  }
  return <details className="lab-model-draft"><summary>{label}</summary>
    <p>Send this request and its selected context to the model configured on your local Gateway server.</p>
    <div className="lab-actions">
      <Button variant="outline" disabled={running} onClick={() => void generate()}>{text || error ? 'Regenerate draft' : 'Generate draft'}</Button>
      {running && <Button variant="outline" onClick={() => {
        active.current?.abort()
        active.current = null
        setRunning(false)
        setText('')
        setError('Generation stopped.')
      }}>Stop generation</Button>}
      {!running && !error && text && <Button onClick={() => { accept(text); setText('') }}>Use model draft</Button>}
    </div>
    {text && <p className="lab-model-text" aria-live="polite">{text}</p>}
    {error && <p role="alert">{error}</p>}
  </details>
}
