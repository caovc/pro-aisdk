/// <reference types="vite/client" />
import { useEffect, useState } from 'react'
import { DefaultChatTransport } from 'ai'
import { useChat } from '@ai-sdk/react'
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
      <label htmlFor="gateway-message">Message</label><div><input id="gateway-message" value={draft} maxLength={4000} onChange={e => setDraft(e.target.value)} />
      {busy ? <button key="stop" type="button" onClick={() => void stop()}>Stop</button> : <button key="send" disabled={!draft.trim()}>Send</button>}</div>
    </form>
    {messages.length > 0 && <button className="sdk-stream-retry" disabled={busy} onClick={() => { setMessages([]); clearError() }}>Clear conversation</button>}
  </section>
}

export function GatewayChat() {
  if (import.meta.env.DEV) return <DevelopmentChat/>
  return <section className="sdk-stream"><header><strong>Run model chat locally</strong></header>
    <p>This example connects a local API to Vercel AI Gateway. Set AI_GATEWAY_API_KEY in your server environment, then run each command in its own terminal.</p>
    <pre>npm run dev:api{'\n'}npm run dev</pre><p>Open the local development site and choose Gateway chat.</p>
    <a href="#sdk-stream">Try the in-browser stream console →</a>
  </section>
}
