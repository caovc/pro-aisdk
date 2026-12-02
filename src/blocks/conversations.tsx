import { Textarea } from '../ui/textarea'
import { Card } from '../ui/card'
import { Button } from '../ui/button'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { findSources } from './notebook'

const examplePrompts = ['Draft a field update', 'Outline a kickoff', 'Suggest review questions']
const sampleReplies = [
  'Field update: the pilot notebook is ready for a first review. This week we will test the capture flow on three short visits and record any missing fields. On Friday we will compare notes and decide what to simplify before the next round.',
  'Kickoff outline: agree on the outcome, list what is already known, choose one testable deliverable, and assign a reviewer. Close by confirming the next decision and when the group will make it.',
  'Ask the reviewers which steps took the most effort, what information was missing at the moment of decision, and which part of the workflow they would keep. Record one concrete example for each answer.',
]

function replyFor(prompt: string) {
  const preset = examplePrompts.indexOf(prompt)
  if (preset >= 0) return sampleReplies[preset]
  return `For “${prompt}”, start by naming the outcome and the person who will use it. Write down one small step that can be finished today, then decide what evidence would show that it helped.`
}

interface Exchange {
  prompt: string
  text: string
  visible: number
  state: 'streaming' | 'done' | 'stopped'
  preset: 'Field desk' | 'Quick draft'
  references: ReturnType<typeof findSources>
  searched: boolean
}

function startExchange(prompt: string, preset: Exchange['preset'], searched: boolean): Exchange {
  const references = searched ? findSources(prompt) : []
  const reply = references.length ? references[0].excerpt : replyFor(prompt)
  const text = preset === 'Quick draft' ? reply.split(/(?<=[.!?])\s+/)[0] : reply
  return { prompt, text, visible: 0, state: 'streaming', preset, references, searched }
}

export function StreamingChat() {
  const promptId = useId()
  const composer = useRef<HTMLFormElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const transcript = useRef<HTMLOListElement>(null)
  const follow = useRef(true)
  const [prompt, setPrompt] = useState('')
  const [preset, setPreset] = useState<Exchange['preset']>('Field desk')
  const [search, setSearch] = useState(false)
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const active = exchanges.at(-1)
  const running = active?.state === 'streaming'

  useLayoutEffect(() => {
    if (follow.current && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [exchanges])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setExchanges(items => {
        const latest = items.at(-1)
        if (!latest || latest.state !== 'streaming') return items
        const visible = Math.min(latest.visible + 7, latest.text.length)
        const state = visible === latest.text.length ? 'done' : 'streaming'
        return [...items.slice(0, -1), { ...latest, visible, state }]
      })
    }, 46)
    return () => window.clearInterval(timer)
  }, [running])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!prompt.trim() || running) return
    follow.current = true
    setExchanges(items => [...items, startExchange(prompt.trim(), preset, search)])
    setPrompt('')
  }

  function stop() {
    setExchanges(items => {
      const latest = items.at(-1)
      return latest?.state === 'streaming' ? [...items.slice(0, -1), { ...latest, state: 'stopped' }] : items
    })
  }

  function retry() {
    follow.current = true
    setExchanges(items => {
      const latest = items.at(-1)
      return latest && latest.state !== 'streaming' ? [...items.slice(0, -1), startExchange(latest.prompt, latest.preset, latest.searched)] : items
    })
  }

  function resume() {
    follow.current = true
    setExchanges(items => {
      const latest = items.at(-1)
      return latest?.state === 'stopped' ? [...items.slice(0, -1), { ...latest, state: 'streaming' }] : items
    })
  }

  return <Card role="region" className="fw-block fwb-chat-desk" aria-label="Streaming chat demo">
    <header className="fwb-head"><h3>Field desk</h3><span>Local simulation</span></header>
    <div className="fwb-body fwb-chat-body">
      <div className="fwb-chat-stage">
      {exchanges.length === 0 ? <div className="fwb-empty">
        <span className="fwb-desk-mark" aria-hidden="true" />
        <h4>What are you working on?</h4>
        <p>Draft a note or ask the local notebook for references.</p>
        <div className="fwb-actions" aria-label="Example fieldwork prompts">{examplePrompts.map(label => <Button type="button" key={label} onClick={() => {
          setPrompt(label)
          input.current?.focus()
        }}>{label}</Button>)}</div>
      </div> : <ol className="fwb-transcript" aria-label="Conversation" ref={transcript} onScroll={event => {
        const panel = event.currentTarget
        follow.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 40
      }}>
        {exchanges.map((exchange, index) => <li key={index}>
          <div className="fwb-message fwb-user"><strong>You</strong><p>{exchange.prompt}</p></div>
          <div className="fwb-message"><strong>{exchange.preset}</strong>
            {exchange.searched && exchange.state === 'streaming' ? <p className="fwb-meta">Consulting the local notebook…</p> : null}
            <p>{exchange.visible ? exchange.text.slice(0, exchange.visible) : exchange.state === 'stopped' ? 'Stopped before the response arrived.' : 'Preparing response…'}</p>
            {exchange.state === 'done' && exchange.searched ? exchange.references.length ? <details className="fwb-evidence">
              <summary>Notebook sources · {exchange.references.length}</summary>
              <ul>{exchange.references.map(source => <li key={source.id}><strong>{source.title}</strong><p>{source.excerpt}</p></li>)}</ul>
            </details> : <p className="fwb-meta">No notebook passages matched this message.</p> : null}
          </div>
        </li>)}
      </ol>}
      </div>
      <form className="fwb-form fwb-chat-composer" onSubmit={submit} ref={composer}>
        <label htmlFor={promptId}>Message</label>
        <Textarea ref={input} id={promptId} rows={2} maxLength={500} placeholder="Enter a prompt" value={prompt} onChange={event => setPrompt(event.target.value)}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return
            event.preventDefault()
            composer.current?.requestSubmit()
          }} />
        <div className="fwb-actions">
          <label className="fwb-control"><input type="checkbox" checked={search} onChange={event => setSearch(event.target.checked)} /> Search notebook</label>
          <label className="fwb-control">Reply preset
            <select value={preset} onChange={event => setPreset(event.target.value as Exchange['preset'])}>
              <option>Field desk</option><option>Quick draft</option>
            </select>
          </label>
          <Button type="submit" className="fwb-primary" disabled={!prompt.trim() || running}>Send message</Button>
          {running ? <Button type="button" onClick={stop}>Stop response</Button> : active ? <Button type="button" onClick={retry}>Retry response</Button> : null}
          {active?.state === 'stopped' ? <Button type="button" onClick={resume}>Resume response</Button> : null}
          {active && !running ? <Button type="button" onClick={() => setExchanges([])}>Clear chat</Button> : null}
        </div>
      </form>
      <p className="fwb-status" role="status">{running ? 'Response streaming' : active?.state === 'stopped' ? 'Response stopped' : active ? 'Response complete' : ''}</p>
    </div>
  </Card>
}

export { BranchHistory } from './branch-history'
