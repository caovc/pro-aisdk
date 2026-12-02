import { Textarea } from '../ui/textarea'
import { Card } from '../ui/card'
import { Button } from '../ui/button'
import { NativeSelect } from '../ui/native-select'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { findSources } from './notebook'
import { examplePrompts, gatewayReply, notebookReply } from './field-stream'

type Mode = 'notebook' | 'gateway'
interface Exchange {
  prompt: string
  text: string
  state: 'streaming' | 'done' | 'stopped' | 'error'
  mode: Mode
  preset: 'Field desk' | 'Quick draft'
  references: ReturnType<typeof findSources>
  searched: boolean
  toolState?: 'running' | 'complete'
  error?: string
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
  const [mode,setMode] = useState<Mode>('notebook')
  const request = useRef<AbortController | null>(null)
  const localApi = ['127.0.0.1','localhost','[::1]'].includes(window.location.hostname)
  const active = exchanges.at(-1)
  const running = active?.state === 'streaming'

  useLayoutEffect(() => {
    if (follow.current && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [exchanges])

  useEffect(() => () => request.current?.abort(), [])

  function run(exchange: Exchange, previous: Exchange[], resume = false) {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    follow.current = true
    setExchanges([...previous, exchange])
    function patch(update: (last: Exchange) => Exchange) {
      if (request.current !== controller) return
      setExchanges(items => items.length ? [...items.slice(0,-1),update(items[items.length-1])] : items)
    }
    const onText = (delta: string) => patch(last => ({...last, text: last.text + delta}))
    const task = exchange.mode === 'gateway'
      ? gatewayReply(previous, exchange.prompt, resume ? exchange.text : '', controller.signal, onText)
      : notebookReply(exchange.prompt, exchange.preset === 'Quick draft', exchange.searched, exchange.text.length, controller.signal, onText,
        (references, done) => patch(last => ({...last, references, toolState: done ? 'complete' : 'running'})))
    void task.then(() => patch(last => ({...last,state:'done'})), (error: unknown) => {
      if (!controller.signal.aborted) patch(last => ({...last,state:'error',error: error instanceof Error ? error.message : 'Unable to stream a response.'}))
    }).finally(() => { if (request.current === controller) request.current = null })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!prompt.trim() || running || request.current) return
    run({prompt:prompt.trim(),text:'',state:'streaming',mode,preset,references:[],searched:mode === 'notebook' && search}, exchanges)
    setPrompt('')
  }

  function stop() {
    request.current?.abort()
    request.current = null
    setExchanges(items => {
      const latest = items.at(-1)
      return latest?.state === 'streaming' ? [...items.slice(0,-1),{...latest,state:'stopped'}] : items
    })
  }

  function retry() {
    if (active && !running) run({...active,text:'',state:'streaming',error:undefined,references:[],toolState:undefined},exchanges.slice(0,-1))
  }

  function resume() {
    if (active?.state === 'stopped') run({...active,state:'streaming'},exchanges.slice(0,-1),true)
  }

  return <Card role="region" className="fw-block fwb-chat-desk" aria-label="Streaming chat demo">
    <header className={exchanges.length ? "fwb-head" : "fwb-chat-hidden"}><h3>Field desk</h3><span>{mode === 'gateway' ? 'Gateway API' : 'Local SDK transport'}</span></header>
    <div className="fwb-body fwb-chat-body">
      <div className="fwb-chat-stage">
      {exchanges.length === 0 ? <div className="fwb-empty">
        <span className="fwb-notebook-symbols" aria-hidden="true"><i>✦</i><i>◌</i><i>≋</i></span>
        <h4>What are you working on?</h4>
        <p>Draft a note or ask the local notebook for references.</p>
        <div className="fwb-prompt-suggestions" aria-label="Example fieldwork prompts">{examplePrompts.map(label => <Button type="button" key={label} onClick={() => {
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
            {exchange.toolState === 'running' ? <p className="fwb-meta">Consulting the local notebook…</p> : null}
            <p>{exchange.text || (exchange.state === 'error' ? 'No further text received.' : exchange.state === 'stopped' ? 'Stopped before the response arrived.' : 'Preparing response…')}</p>
            {exchange.state === 'error' && <p role="alert">{exchange.error}</p>}
            {exchange.state === 'done' && exchange.searched ? exchange.references.length ? <details className="fwb-evidence">
              <summary>Notebook sources · {exchange.references.length}</summary>
              <ul>{exchange.references.map(source => <li key={source.id}><strong>{source.title}</strong><p>{source.excerpt}</p></li>)}</ul>
            </details> : <p className="fwb-meta">No notebook passages matched this message.</p> : null}
          </div>
        </li>)}
      </ol>}
      </div>
      <form className="fwb-form fwb-chat-composer" onSubmit={submit} ref={composer}>
        <label className="fwb-chat-hidden" htmlFor={promptId}>Message</label>
        <Textarea ref={input} id={promptId} rows={2} maxLength={500} placeholder="Enter a prompt" value={prompt} onChange={event => setPrompt(event.target.value)}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return
            event.preventDefault()
            composer.current?.requestSubmit()
          }} />
        <div className="fwb-actions">
          <label className="fwb-control"><input type="checkbox" disabled={mode !== 'notebook'} checked={mode === 'notebook' && search} onChange={event => setSearch(event.target.checked)} /> Search notebook</label>
          <label className="fwb-control">Reply preset
            <NativeSelect aria-label="Reply preset" disabled={mode !== 'notebook'} value={preset} onChange={event => setPreset(event.target.value as Exchange['preset'])}>
              <option>Field desk</option><option>Quick draft</option>
            </NativeSelect>
          </label>
          <Button type="submit" className="fwb-primary fwb-send-arrow" aria-label="Send message" title="Send message" disabled={!prompt.trim() || running}>↵</Button>
          {running ? <Button type="button" onClick={stop}>Stop response</Button> : active ? <Button type="button" onClick={retry}>Retry response</Button> : null}
          {active?.state === 'stopped' ? <Button type="button" onClick={resume}>Resume response</Button> : null}
          {active && !running ? <Button type="button" onClick={() => setExchanges([])}>Clear chat</Button> : null}
        </div>
      </form>
      <details className="fwb-evidence"><summary>Model connection</summary>
        <p>Start the local API with <code>npm run dev:api</code>, then run <code>npm run dev</code> to use the server’s Gateway model.</p>
        {localApi && <label className="fwb-control">Transport<NativeSelect aria-label="Transport" value={mode} disabled={running} onChange={event => setMode(event.target.value as Mode)}>
          <option value="notebook">Browser notebook</option><option value="gateway">Local Gateway API</option></NativeSelect></label>}
      </details>
      <p className="fwb-status" role="status">{running ? 'Response streaming' : active?.state === 'stopped' ? 'Response stopped' : active?.state === 'error' ? 'Response failed' : active ? 'Response complete' : ''}</p>
    </div>
  </Card>
}

export { BranchHistory } from './branch-history'
