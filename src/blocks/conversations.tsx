import { useEffect, useId, useState } from 'react'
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
  const [prompt, setPrompt] = useState('')
  const [preset, setPreset] = useState<Exchange['preset']>('Field desk')
  const [search, setSearch] = useState(false)
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const active = exchanges.at(-1)
  const running = active?.state === 'streaming'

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
    setExchanges(items => {
      const latest = items.at(-1)
      return latest && latest.state !== 'streaming' ? [...items.slice(0, -1), startExchange(latest.prompt, latest.preset, latest.searched)] : items
    })
  }

  return <section className="fw-block" aria-label="Streaming chat demo">
    <header className="fwb-head"><h3>Field desk</h3><span>Local simulation</span></header>
    <div className="fwb-body">
      {exchanges.length === 0 ? <div className="fwb-empty">
        <p>Try a fieldwork prompt to watch the response arrive in parts.</p>
        <div className="fwb-actions">{examplePrompts.map(label => <button type="button" key={label} onClick={() => setPrompt(label)}>{label}</button>)}</div>
      </div> : <ol className="fwb-transcript" aria-label="Conversation">
        {exchanges.map((exchange, index) => <li key={index}>
          <div className="fwb-message fwb-user"><strong>You</strong><p>{exchange.prompt}</p></div>
          <div className="fwb-message"><strong>{exchange.preset}</strong><p>{exchange.visible ? exchange.text.slice(0, exchange.visible) : exchange.state === 'stopped' ? 'Stopped before the response arrived.' : 'Preparing response…'}</p>
            {exchange.state === 'done' && exchange.searched ? exchange.references.length ? <details className="fwb-evidence">
              <summary>Notebook sources · {exchange.references.length}</summary>
              <ul>{exchange.references.map(source => <li key={source.id}><strong>{source.title}</strong><p>{source.excerpt}</p></li>)}</ul>
            </details> : <p className="fwb-meta">No notebook passages matched this message.</p> : null}
          </div>
        </li>)}
      </ol>}
      <p className="fwb-status" role="status">{running ? 'Response streaming' : active?.state === 'stopped' ? 'Response stopped' : active ? 'Response complete' : ''}</p>
      <form className="fwb-form" onSubmit={submit}>
        <label htmlFor={promptId}>Message</label>
        <textarea id={promptId} rows={2} maxLength={500} placeholder="What are you working on?" value={prompt} onChange={event => setPrompt(event.target.value)} />
        <div className="fwb-actions">
          <label className="fwb-control"><input type="checkbox" checked={search} onChange={event => setSearch(event.target.checked)} /> Search notebook</label>
          <label className="fwb-control">Reply preset
            <select value={preset} onChange={event => setPreset(event.target.value as Exchange['preset'])}>
              <option>Field desk</option><option>Quick draft</option>
            </select>
          </label>
          <button className="fwb-primary" disabled={!prompt.trim() || running}>Send message</button>
          {running ? <button type="button" onClick={stop}>Stop response</button> : active ? <button type="button" onClick={retry}>Retry response</button> : null}
          {active && !running ? <button type="button" onClick={() => setExchanges([])}>Clear chat</button> : null}
        </div>
      </form>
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
  return siblings.length ? <ol className="fwb-branch-index">{siblings.map(item => <li key={item.id}>
    <button type="button" aria-current={selected === item.id ? 'true' : undefined} onClick={() => onSelect(item.id)}>Open branch: {item.label}</button>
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
  const position = branches.indexOf(branch)

  function addBranch(event: FormEvent) {
    event.preventDefault()
    const label = idea.trim()
    if (!label) return
    const id = branches.length + 1
    setBranches([...branches, { id, parentId: selected, label, body: `For “${label}”, write a brief proposal and bring it to the next field review. Ask one teammate to identify the first assumption to test.` }])
    setSelected(id)
    setIdea('')
  }

  return <section className="fw-block" aria-label="Conversation branches demo">
    <header className="fwb-head"><h3>Alternative replies</h3><span>{branches.length} versions</span></header>
    <div className="fwb-body">
      <div className="fwb-message fwb-user"><strong>Shared prompt</strong><p>How should we run the first field pilot?</p></div>
      <div className="fwb-actions fwb-tab-row" aria-label="Reply versions">
        {branches.map(item => <button type="button" key={item.id} aria-pressed={item.id === selected} onClick={() => setSelected(item.id)}>{item.label}</button>)}
      </div>
      <div className="fwb-message" aria-live="polite"><strong>{branch.label}</strong><p>{branch.body}</p></div>
      <div className="fwb-actions fwb-tab-row" aria-label="Branch navigation">
        <button type="button" disabled={position === 0} onClick={() => setSelected(branches[position - 1].id)}>Previous</button>
        <span className="fwb-meta">{position + 1} / {branches.length}</span>
        <button type="button" disabled={position + 1 === branches.length} onClick={() => setSelected(branches[position + 1].id)}>Next</button>
        {parent ? <span className="fwb-meta">Forked from {parent.label}</span> : null}
      </div>
      <details className="fwb-evidence"><summary>Branch history</summary>
        <BranchIndex items={branches} selected={selected} onSelect={setSelected} />
      </details>
      <form className="fwb-form" onSubmit={addBranch}>
        <label htmlFor={ideaId}>New direction</label>
        <input id={ideaId} placeholder="e.g. Remote walkthrough" maxLength={60} value={idea} onChange={event => setIdea(event.target.value)} />
        <div className="fwb-actions"><button className="fwb-primary" disabled={!idea.trim()}>Create branch</button></div>
      </form>
    </div>
  </section>
}
