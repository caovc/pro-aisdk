import { Button } from '../ui/button'
import { Textarea } from '../ui/textarea'
import { useChat } from '@ai-sdk/react'
import { useEffect, useId, useState } from 'react'
import { createLocalTransport } from './transport'
import './stream.css'

const maxPrompt = 4000
const localTransport = createLocalTransport()
const suggestions = ['Explain streaming', 'How do I stop?', 'Connect a server']

export function StreamConsole() {
  const { messages, sendMessage, status, stop, regenerate, error } = useChat({ transport: localTransport })
  const [draft, setDraft] = useState('')
  const inputId = useId()
  const busy = status === 'submitted' || status === 'streaming'
  useEffect(() => () => { void stop() }, [stop])

  function submit(text: string) {
    if (busy || !text.trim()) return
    setDraft('')
    void sendMessage({ text: text.trim() })
  }

  return <section className="sdk-stream sdk-prompt-stage" aria-label="SDK stream console">
    <header className="sdk-prompt-heading">
      <div className="sdk-prompt-tools" aria-label="Sample questions">{suggestions.map((text, index) =>
        <Button variant="ghost" key={text} aria-label={text} title={text} type="button" disabled={busy} onClick={() => submit(text)}>
          <span aria-hidden="true">{['✦', '◌', '⌁'][index]}</span>
        </Button>
      )}</div>
      <h3>Stream a reply</h3>
      <p>Watch a local SDK response arrive a few words at a time.</p>
      <span className="sdk-visually-hidden" role="status">{busy ? 'Streaming' : 'Local transport'}</span>
    </header>
    {messages.length > 0 && <ol aria-label="Conversation">{messages.map(message =>
      <li key={message.id}><b>{message.role === 'user' ? 'You' : 'Local assistant'}</b>
        {message.parts.map((part, index) => part.type === 'text' && <span key={index}>{part.text}</span>)}
      </li>)}</ol>}
    {error && <p role="alert">{error.message}</p>}
    <form onSubmit={event => { event.preventDefault(); submit(draft) }}>
      <label className="sdk-visually-hidden" htmlFor={inputId}>Message</label>
      <Textarea id={inputId} rows={3} value={draft} maxLength={maxPrompt} onChange={event => setDraft(event.target.value)}
        onKeyDown={event=>{if (!event.nativeEvent.isComposing && (event.metaKey || event.ctrlKey) && event.key === 'Enter') {event.preventDefault();submit(draft)}}}
        placeholder="Ask about streaming or retries…" />
      <div className="sdk-submit-row"><small>{draft.length}/{maxPrompt}</small>
        {busy ? <Button variant="ghost" key="stop" aria-label="Stop" title="Stop" type="button" onClick={() => void stop()}>■</Button>
          : <Button key="send" aria-label="Send" title="Send" type="submit" disabled={!draft.trim()}>↑</Button>}</div>
    </form>
    {!busy && messages.length > 0 && <Button variant="outline" className="sdk-stream-retry" type="button" onClick={() => void regenerate()}>Regenerate reply</Button>}
  </section>
}
