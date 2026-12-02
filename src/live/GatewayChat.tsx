/// <reference types="vite/client" />
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useEffect, useState } from 'react'
import { DefaultChatTransport } from 'ai'
import { useChat } from '@ai-sdk/react'
import { BasicText } from '../free-blocks/previews/chat'
import '../sdk/stream.css'

const transport = new DefaultChatTransport({
  api: '/api/chat',
  prepareSendMessagesRequest: ({ messages }) => ({
    body: { messages: messages.map(message => ({
      role: message.role, text: message.parts.flatMap(part => part.type === 'text' ? [part.text] : []).join(''),
    })) },
  }),
})

function DevelopmentChat() {
  const [draft, setDraft] = useState('')
  const { messages, sendMessage, stop, setMessages, clearError, status, error } = useChat({ transport })
  const busy = status === 'streaming' || status === 'submitted'
  useEffect(() => () => { void stop() }, [stop])
  return <section className="sdk-stream"><header><strong>Gateway chat</strong><span>{busy ? 'Streaming' : 'Local API'}</span></header>
    <p>Your local server sends this conversation to its configured model.</p>
    <ol>{messages.map(message => <li key={message.id}><b>{message.role === 'user' ? 'You' : 'Model'}</b>
      {message.parts.map((part, i) => part.type === 'text' && <span key={i}>{part.text}</span>)}</li>)}</ol>
    {error && <p role="alert">{error.message.trim() || 'Start the local API with npm run dev:api, then try again.'}</p>}
    <form onSubmit={event => { event.preventDefault(); if (!draft.trim() || busy) return; void sendMessage({ text: draft.trim() }); setDraft('') }}>
      <label htmlFor="gateway-message">Message</label><div><Input id="gateway-message" value={draft} maxLength={4000} onChange={e => setDraft(e.target.value)} />
      {busy ? <Button variant="outline" key="stop" type="button" onClick={() => void stop()}>Stop</Button> : <Button type="submit" key="send" disabled={!draft.trim()}>Send</Button>}</div>
    </form>
    {messages.length > 0 && <Button variant="outline" className="sdk-stream-retry" disabled={busy} onClick={() => { setMessages([]); clearError() }}>Clear conversation</Button>}
  </section>
}

export function GatewayChat() {
  const [mode, setMode] = useState<'sample' | 'server'>(import.meta.env.DEV ? 'server' : 'sample')
  return <section className="sdk-gateway" aria-label="Gateway chat">
    {import.meta.env.DEV && <div className="gateway-mode" role="group" aria-label="Chat transport">
      <Button variant="ghost" aria-pressed={mode === 'sample'} onClick={() => setMode('sample')}>Browser sample</Button>
      <Button variant="ghost" aria-pressed={mode === 'server'} onClick={() => setMode('server')}>Local Gateway API</Button>
    </div>}
    {mode === 'server' ? <DevelopmentChat /> : <BasicText stream={false} examplePrompts={['Summarize the release plan', 'Find open checks', 'Draft a handoff note']} />}
    <details className="gateway-setup">
      <summary>Connect a Gateway model locally</summary>
      <p>The browser sample uses a local fixture. To call a model, set <code>AI_GATEWAY_API_KEY</code> on your server, then start the API and frontend in separate terminals.</p>
      <pre>npm run dev:api{'\n'}npm run dev</pre>
      <p>Open Gateway chat on the local development site and select <strong>Local Gateway API</strong>.</p>
      <a href="#sdk-stream">Try the streaming transport →</a>
    </details>
  </section>
}
