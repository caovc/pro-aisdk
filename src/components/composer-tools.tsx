import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Button } from '../ui/button'
import { Card } from '../ui/card'
import { Textarea } from '../ui/textarea'
import { Input } from '../ui/input'
import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { TokenMeter } from './conversation'
import './composer-menus.css'

export interface ComposerChoice {
  id: string
  label: string
  insert: string
  description: string
  unavailable?: boolean
  group?: string
  symbol?: string
}

export function ComposerMenu({ choices, trigger, label, initial = '', onSubmit, placement = 'above', trackRecent = false, recentStorageKey }: {
  choices: readonly ComposerChoice[]
  trigger: '@' | '/'
  label: string
  initial?: string
  placement?: 'above' | 'below'
  trackRecent?: boolean
  recentStorageKey?: string
  onSubmit?: (draft: string) => {title:string; text:string}
}) {
  const id = useId()
  const input = useRef<HTMLTextAreaElement>(null)
  const [draft, setDraft] = useState(initial)
  const [caret, setCaret] = useState(initial.length)
  const [dismissed, setDismissed] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const [recent, setRecent] = useState<string[]>(() => {
    if (!trackRecent || !recentStorageKey) return []
    try {
      const stored = JSON.parse(localStorage.getItem(recentStorageKey) || '[]')
      return Array.isArray(stored) ? stored.filter(id => choices.some(choice => choice.id === id)).slice(0, 3) : []
    } catch { return [] }
  })
  const [receipt,setReceipt] = useState<{title:string; text:string}>()
  const list = useRef<HTMLDivElement>(null)
  const preceding = draft.slice(0, caret)
  const word = preceding.split(/\s/).at(-1) ?? ''
  const open = word.startsWith(trigger) && !dismissed
  const query = word.slice(1).toLowerCase()
  const matches = open ? choices.filter(choice =>
    [choice.label,choice.insert,choice.group].some(term => term?.toLowerCase().includes(query))) : []
  const groups = new Map<string,ComposerChoice[]>()
  for (const id of recent) {
    const choice = matches.find(item=>item.id === id)
    if (choice) groups.set('Recent', [...(groups.get('Recent') ?? []),choice])
  }
  for (const choice of matches) {
    if (recent.includes(choice.id)) continue
    const name = choice.group ?? 'Choices'
    groups.set(name,[...(groups.get(name) ?? []),choice])
  }
  const selectable = [...groups.values()].flat().filter(choice => !choice.unavailable)
  const active = selectable.length ? selectable[highlight % selectable.length] : undefined

  useEffect(()=>{
    const current = list.current?.querySelector<HTMLElement>('[aria-current=true]')
    const menu = list.current
    if (!current || !menu) return
    const distance = current.getBoundingClientRect().bottom - menu.getBoundingClientRect().bottom
    const above = current.getBoundingClientRect().top - menu.getBoundingClientRect().top
    if (distance > 0) menu.scrollTop += distance
    else if (above < 0) menu.scrollTop += above
  },[active?.id])

  function insertChoice(choice: ComposerChoice) {
    if (trackRecent) {
      const next = [choice.id, ...recent.filter(id => id !== choice.id)].slice(0, 3)
      setRecent(next)
      if (recentStorageKey) {
        try { localStorage.setItem(recentStorageKey, JSON.stringify(next)) } catch { /* Session recents stay available. */ }
      }
    }
    const end = caret + (draft.slice(caret).match(/^\S*/)?.[0].length ?? 0)
    const before = draft.slice(0, caret - word.length)
    const insertion = before + choice.insert.trimEnd() + ' '
    setDraft(insertion + draft.slice(end).trimStart())
    setCaret(insertion.length)
    setHighlight(0)
    setDismissed(true)
    requestAnimationFrame(() => {
      input.current?.focus()
      input.current?.setSelectionRange(insertion.length, insertion.length)
    })
  }

  function navigate(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && onSubmit) {
      event.preventDefault()
      submit()
      return
    }
    if (!open) return
    if (event.key === 'Escape') {
      event.preventDefault()
      setDismissed(true)
    }
    if (event.key === 'ArrowDown' && selectable.length) {
      event.preventDefault()
      setHighlight((index) => (index + 1) % selectable.length)
    }
    if (event.key === 'ArrowUp' && selectable.length) {
      event.preventDefault()
      setHighlight((index) => (index + selectable.length - 1) % selectable.length)
    }
    if (event.key === 'Enter' && active && !event.shiftKey) {
      event.preventDefault()
      insertChoice(active)
    }
  }

  function submit() {
    if (!draft.trim() || !onSubmit) return
    setReceipt(onSubmit(draft.trim()))
    setDismissed(true)
  }

  const menu = open && <div ref={list} id={`${id}-choices`} className="cm-menu" role="group" aria-label="Matching choices">
    {[...groups].map(([group,items])=><section key={group} aria-label={group}>
      <h4>{group}</h4>
      {items.map(choice=><Button variant="outline" key={choice.id} type="button" disabled={choice.unavailable}
        className="aui-choice" aria-current={choice.id === active?.id ? 'true' : undefined}
        onClick={()=>insertChoice(choice)}>
        <span aria-hidden="true" className="cm-symbol">{choice.symbol ?? trigger}</span>
        <strong>{choice.label}</strong><small>{choice.description}</small>
        {choice.id === active?.id && <span className="cm-enter" aria-hidden="true">↵</span>}
      </Button>)}
    </section>)}
    {!matches.length && <p role="status">No matching choices.</p>}
    {active && <span className="aui-visually-hidden" role="status">{active.label} selected.</span>}
  </div>

  return <Card className="aui-panel aui-stack cm-surface">
    <label htmlFor={id}>{label}</label>
    {placement === 'above' && menu}
    <form className="cm-draft" onSubmit={event=>{event.preventDefault();submit()}}>
      <Textarea ref={input} id={id} rows={2} value={draft} aria-describedby={`${id}-instructions`}
        aria-controls={open ? `${id}-choices` : undefined}
        onChange={event=>{
          setDraft(event.currentTarget.value)
          setCaret(event.currentTarget.selectionStart)
          setHighlight(0)
          setDismissed(false)
        }}
        onSelect={event=>setCaret(event.currentTarget.selectionStart)}
        onKeyDown={navigate}/>
      <div className="cm-footer"><small id={`${id}-instructions`}>{trigger} choices · ↑ ↓ select · Enter inserts</small>
      {onSubmit && <Button variant="outline" type="submit" disabled={!draft.trim()} aria-label="Submit draft">↑</Button>}</div>
    </form>
    {placement === 'below' && menu}
    {receipt && <div className="cm-receipt" role="status"><strong>{receipt.title}</strong><p>{receipt.text}</p></div>}
  </Card>
}

export { MessageQueue } from './message-queue'
export type { QueuedPrompt } from './message-queue'

export interface ContextItem {
  id: string
  label: string
  type: string
  tokens: number
}

export function ContextPicker({ items, selected, onChange, tokenLimit, children }: {
  items: readonly ContextItem[]
  selected: readonly string[]
  onChange: (ids: string[]) => void
  tokenLimit: number
  children?: ReactNode
}) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const [page, setPage] = useState(1)
  const filtered = items.filter(item => `${item.label} ${item.type}`.toLowerCase().includes(term))
  const pages = Math.max(1, Math.ceil(filtered.length / 4))
  const current = Math.min(page, pages)
  const visible = filtered.slice((current - 1) * 4, current * 4)
  return (
    <fieldset className="aui-panel aui-stack cm-context">
      <legend>Include context</legend>
      <label className="aui-stack">Find context
        <Input type="search" placeholder="Search documents and pages" value={query} onChange={event => { setQuery(event.currentTarget.value); setPage(1) }} />
      </label>
      {visible.map((item) => (
        <div className="aui-row aui-between aui-wrap" key={item.id}>
          <label className="aui-toggle">
            <input
              type="checkbox" checked={selected.includes(item.id)}
              onChange={(event) => onChange(event.currentTarget.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))}
            />
            {item.label}
          </label>
          <small>{item.type} · {item.tokens.toLocaleString('en')} tokens</small>
        </div>
      ))}
      {visible.length ? null : <p role="status">No matching context.</p>}
      {pages > 1 && <div className="aui-row aui-wrap" role="group" aria-label="Source pages">
        <Button size="sm" variant="outline" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous sources</Button>
        <small role="status">Page {current} of {pages}</small>
        <Button size="sm" variant="outline" disabled={current === pages} onClick={() => setPage(current + 1)}>Next sources</Button>
      </div>}
      {!!selected.length && <div className="cm-chips" aria-label="Selected sources">{items.filter(item=>selected.includes(item.id)).map(item=>
        <Button variant="outline" type="button" key={item.id} aria-label={`Remove ${item.label}`} onClick={()=>onChange(selected.filter(id=>id!==item.id))}>
          {item.label} <span aria-hidden="true">×</span></Button>)}</div>}
      <TokenMeter limit={tokenLimit} segments={
        items.filter((item) => selected.includes(item.id)).map((item) => ({ label: item.label, tokens: item.tokens }))
      } />
      {children}
    </fieldset>
  )
}

export interface WorkMode {
  id: string
  label: string
  description: string
  capabilities: readonly string[]
}

export function ModeSwitcher({ modes, value, onChange, children }: {
  modes: readonly WorkMode[]
  value: string
  onChange: (id: string) => void
  children?: ReactNode
}) {
  const [compact,setCompact] = useState(false)
  const mode = modes.find((item) => item.id === value)
  return (
    <Card className="aui-panel aui-stack cm-mode">
      <div className="cm-layout" role="group" aria-label="Switcher style">
        <Button variant="outline" type="button" aria-pressed={!compact} onClick={()=>setCompact(false)}>Segmented</Button>
        <Button variant="outline" type="button" aria-pressed={compact} onClick={()=>setCompact(true)}>Compact</Button>
      </div>
      {compact ? <label className="cm-mode-select">Work mode<NativeSelect value={value} onChange={event=>onChange(event.currentTarget.value)}>
        {modes.map(item=><NativeSelectOption key={item.id} value={item.id}>{item.label}</NativeSelectOption>)}</NativeSelect></label>
        : <div className="aui-row aui-wrap cm-mode-options" role="group" aria-label="Work mode">
        {modes.map((item) => (
          <Button variant="outline" key={item.id} type="button" aria-pressed={item.id === value} onClick={() => onChange(item.id)}>{item.label}</Button>
        ))}
      </div>}
      {mode ? <div className="cm-mode-intro">
        <p>{mode.description}</p>
        <ul className="aui-legend" aria-label="Mode capabilities">
          {mode.capabilities.map((capability) => <li key={capability}>{capability}</li>)}
        </ul>
      </div> : null}
      {children}
    </Card>
  )
}

export function PromptEnhancer({ initial, enhance, renderPreview }: {
  initial: string
  enhance: (draft:string, signal:AbortSignal) => string | Promise<string>
  renderPreview?: (draft: string) => ReactNode
}) {
  const id = useId()
  const [draft, setDraft] = useState(initial)
  const [prior, setPrior] = useState<string>()
  const [proposal, setProposal] = useState<string>()
  const [running,setRunning] = useState(false)
  const [error,setError] = useState('')
  const pending = useRef<AbortController | null>(null)
  useEffect(()=>()=>{pending.current?.abort()},[])
  function cancel() {
    pending.current?.abort()
    pending.current=null
    setRunning(false)
  }
  async function preview() {
    if (pending.current) return
    const controller = new AbortController()
    pending.current=controller
    setRunning(true)
    setError('')
    try {
      const result = await enhance(draft.trim(),controller.signal)
      if (!controller.signal.aborted) setProposal(result)
    } catch {
      if (!controller.signal.aborted) setError('The draft could not be enhanced. Try again.')
    } finally {
      if (pending.current === controller) {
        pending.current=null
        setRunning(false)
      }
    }
  }
  return (
    <Card className="aui-panel aui-stack cm-enhancer">
      {proposal !== undefined ? <section className="aui-panel aui-stack cm-proposal" aria-label="Structured prompt proposal">
        <strong>Proposed draft</strong>
        <p className="aui-message-content">{proposal}</p>
        <div className="aui-row aui-wrap">
          <Button type="button" className="aui-primary" onClick={() => {
            setPrior(draft)
            setDraft(proposal)
            setProposal(undefined)
          }}>Use proposal</Button>
          <Button variant="outline" type="button" onClick={() => setProposal(undefined)}>Discard proposal</Button>
        </div>
      </section> : null}
      <label htmlFor={id}>Your draft</label>
      <Textarea id={id} rows={3} value={draft} onChange={(event) => {
        cancel()
        setError('')
        setDraft(event.currentTarget.value)
        setProposal(undefined)
      }} />
      <div className="aui-row aui-wrap">
        <Button type="button" className="aui-primary" disabled={running || !draft.trim() || prior !== undefined || proposal !== undefined}
          onClick={()=>void preview()}>{running ? 'Preparing proposal…' : 'Preview structure'}</Button>
        {running && <Button variant="outline" type="button" onClick={cancel}>Cancel enhancement</Button>}
        <Button variant="outline" type="button" disabled={prior === undefined} onClick={() => {
          if (prior !== undefined) setDraft(prior)
          setPrior(undefined)
        }}>Restore original</Button>
      </div>
      {prior !== undefined ? <details className="aui-details"><summary>View original draft</summary><p>{prior}</p></details> : null}
      {error && <p role="alert">{error}</p>}
      {renderPreview?.(draft)}
    </Card>
  )
}
