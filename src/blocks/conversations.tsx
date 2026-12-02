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

  return <section className="fw-block fwb-chat-desk" aria-label="Streaming chat demo">
    <header className="fwb-head"><h3>Field desk</h3><span>Local simulation</span></header>
    <div className="fwb-body fwb-chat-body">
      <div className="fwb-chat-stage">
      {exchanges.length === 0 ? <div className="fwb-empty">
        <span className="fwb-desk-mark" aria-hidden="true" />
        <h4>What are you working on?</h4>
        <p>Draft a note or ask the local notebook for references.</p>
        <div className="fwb-actions" aria-label="Example fieldwork prompts">{examplePrompts.map(label => <button type="button" key={label} onClick={() => {
          setPrompt(label)
          input.current?.focus()
        }}>{label}</button>)}</div>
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
        <textarea ref={input} id={promptId} rows={2} maxLength={500} placeholder="Enter a prompt" value={prompt} onChange={event => setPrompt(event.target.value)}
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
          <button className="fwb-primary" disabled={!prompt.trim() || running}>Send message</button>
          {running ? <button type="button" onClick={stop}>Stop response</button> : active ? <button type="button" onClick={retry}>Retry response</button> : null}
          {active?.state === 'stopped' ? <button type="button" onClick={resume}>Resume response</button> : null}
          {active && !running ? <button type="button" onClick={() => setExchanges([])}>Clear chat</button> : null}
        </div>
      </form>
      <p className="fwb-status" role="status">{running ? 'Response streaming' : active?.state === 'stopped' ? 'Response stopped' : active ? 'Response complete' : ''}</p>
    </div>
  </section>
}

interface Branch {
  id: number
  label: string
  body: string
  parentId?: number
}

const branchSeed: Branch[] = [
  { id: 1, label: 'Short pilot', body: 'Start with a single location and collect notes from three visits. Review the first day’s results before expanding.' },
  { id: 2, label: 'Parallel review', body: 'Give two reviewers the same field notebook. Compare where their notes differ before changing the form.' },
]

function BranchIndex({ items, parentId, selected, onSelect }: {
  items: Branch[]
  parentId?: number
  selected: number
  onSelect: (id: number) => void
}) {
  const siblings = items.filter(item => item.parentId === parentId)
  return siblings.length ? <ol className="fwb-branch-index">{siblings.map((item, index) => <li key={item.id}>
    <button type="button" aria-label={`Open branch: ${item.label}`} aria-current={selected === item.id ? 'true' : undefined}
      onClick={() => onSelect(item.id)}><small>{index + 1}</small><span>{item.label}</span></button>
    <BranchIndex items={items} parentId={item.id} selected={selected} onSelect={onSelect} />
  </li>)}</ol> : null
}

export function BranchHistory() {
  const ideaId = useId()
  const [branches, setBranches] = useState(branchSeed)
  const [selected, setSelected] = useState(1)
  const [idea, setIdea] = useState('')
  const branch = branches.find(item => item.id === selected)!
  const parent = branches.find(item => item.id === branch.parentId)
  const siblings = branches.filter(item => item.parentId === branch.parentId)
  const childCount = branches.filter(item => item.parentId === selected).length
  const position = branches.indexOf(branch)

  function add(label: string, body: string, parentId?: number) {
    const id = branches.length + 1
    setBranches([...branches, { id, parentId, label, body }])
    setSelected(id)
  }

  function addBranch(event: FormEvent) {
    event.preventDefault()
    const label = idea.trim()
    if (!label) return
    add(label, `For “${label}”, write a brief proposal and bring it to the next field review. Ask one teammate to identify the first assumption to test.`, selected)
    setIdea('')
  }

  return <section className="fw-block fwb-branch-desk" aria-label="Conversation branches demo">
    <header className="fwb-head"><h3>Alternative replies</h3><span>{branches.length} versions</span></header>
    <div className="fwb-body">
      <div className="fwb-message fwb-user"><strong>Shared prompt</strong><p>How should we run the first field pilot?</p></div>
      <div className="fwb-branch-layout">
      <div className="fwb-branch-reply">
      <div className="fwb-actions fwb-tab-row" aria-label="Reply versions">
        {siblings.map(item => <button type="button" key={item.id} aria-pressed={item.id === selected} onClick={() => setSelected(item.id)}>{item.label}</button>)}
      </div>
      <div className="fwb-message" aria-live="polite"><strong>{branch.label}</strong><p>{branch.body}</p></div>
      <div className="fwb-actions fwb-tab-row" aria-label="Branch navigation">
        <button type="button" disabled={position === 0} onClick={() => setSelected(branches[position - 1].id)}>Previous</button>
        <span className="fwb-meta">{position + 1} / {branches.length}</span>
        <button type="button" disabled={position + 1 === branches.length} onClick={() => setSelected(branches[position + 1].id)}>Next</button>
        {parent ? <button type="button" onClick={() => setSelected(parent.id)}>Back to {parent.label}</button> : null}
        <button type="button" onClick={() => add(`Another reply ${branches.length + 1}`,
          `An alternative to “${branch.label}”: choose one observation from the first visit and review it with a teammate before expanding.`, branch.parentId)}>Regenerate reply</button>
      </div>
      <p className="fwb-meta">{parent ? `Forked from ${parent.label} · ` : ''}{childCount} {childCount === 1 ? 'child branch' : 'child branches'}</p>
      </div>
      <details className="fwb-evidence fwb-branch-tree" open><summary>Branch history</summary>
        <BranchIndex items={branches} selected={selected} onSelect={setSelected} />
      </details>
      </div>
      <form className="fwb-form" onSubmit={addBranch}>
        <label htmlFor={ideaId}>New direction</label>
        <input id={ideaId} placeholder="e.g. Remote walkthrough" maxLength={60} value={idea} onChange={event => setIdea(event.target.value)} />
        <div className="fwb-actions"><button className="fwb-primary" disabled={!idea.trim()}>Create branch</button></div>
      </form>
    </div>
  </section>
}
