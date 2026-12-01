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

  return <section className="sdk-stream" aria-label="SDK stream console">
    <header><strong>Stream console</strong><span role="status">{busy ? 'Streaming' : 'Local transport'}</span></header>
    {messages.length === 0 && <div className="sdk-stream-empty">
      <p>Stream a local reply</p>
      <div>{suggestions.map(text => <button key={text} type="button" onClick={() => submit(text)}>{text}</button>)}</div>
    </div>}
    {messages.length > 0 && <ol aria-label="Conversation">{messages.map(message =>
      <li key={message.id}><b>{message.role === 'user' ? 'You' : 'Local assistant'}</b>
        {message.parts.map((part, index) => part.type === 'text' && <span key={index}>{part.text}</span>)}
      </li>)}</ol>}
    {error && <p role="alert">{error.message}</p>}
    <form onSubmit={event => { event.preventDefault(); submit(draft) }}>
      <label htmlFor={inputId}>Message</label>
      <textarea id={inputId} rows={3} value={draft} maxLength={maxPrompt} onChange={event => setDraft(event.target.value)}
        onKeyDown={event=>{if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {event.preventDefault();submit(draft)}}}
        placeholder="Ask about streaming or retries…" />
      <div><small>{draft.length}/{maxPrompt}</small>
        {busy ? <button key="stop" type="button" onClick={() => void stop()}>Stop</button>
          : <button key="send" type="submit" disabled={!draft.trim()}>Send</button>}</div>
    </form>
    {!busy && messages.length > 0 && <button className="sdk-stream-retry" type="button" onClick={() => void regenerate()}>Regenerate reply</button>}
  </section>
}
