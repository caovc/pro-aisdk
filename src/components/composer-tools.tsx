import { useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { TokenMeter } from './conversation'

export interface ComposerChoice {
  id: string
  label: string
  insert: string
  description: string
  unavailable?: boolean
}

export function ComposerMenu({ choices, trigger, label, initial = '' }: {
  choices: readonly ComposerChoice[]
  trigger: '@' | '/'
  label: string
  initial?: string
}) {
  const id = useId()
  const input = useRef<HTMLTextAreaElement>(null)
  const [draft, setDraft] = useState(initial)
  const [caret, setCaret] = useState(initial.length)
  const [dismissed, setDismissed] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const preceding = draft.slice(0, caret)
  const word = preceding.split(/\s/).at(-1) ?? ''
  const open = word.startsWith(trigger) && !dismissed
  const query = word.slice(1).toLowerCase()
  const matches = open ? choices.filter((choice) => choice.label.toLowerCase().includes(query)) : []
  const selectable = matches.filter((choice) => !choice.unavailable)
  const active = selectable.length ? selectable[highlight % selectable.length] : undefined

  function insertChoice(choice: ComposerChoice) {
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
    if (!open || event.nativeEvent.isComposing) return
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

  return (
    <div className="aui-panel aui-stack">
      <label htmlFor={id}>{label}</label>
      <textarea
        ref={input} id={id} rows={3} value={draft} aria-describedby={`${id}-instructions`}
        aria-controls={open ? `${id}-choices` : undefined}
        onChange={(event) => {
          setDraft(event.currentTarget.value)
          setCaret(event.currentTarget.selectionStart)
          setHighlight(0)
          setDismissed(false)
        }}
        onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
        onKeyDown={navigate}
      />
      <small id={`${id}-instructions`}>Type {trigger} to open choices. Use ↑ or ↓ and Enter to insert.</small>
      {open ? (
        <div id={`${id}-choices`} className="aui-stack" role="group" aria-label="Matching choices">
          {matches.length ? matches.map((choice) => (
            <button
              key={choice.id} type="button" className="aui-choice" disabled={choice.unavailable}
              aria-current={choice.id === active?.id ? 'true' : undefined}
              onClick={() => insertChoice(choice)}
            ><strong>{choice.label}</strong><small>{choice.description}</small></button>
          )) : <p role="status">No matching choices.</p>}
          {active ? <span className="aui-visually-hidden" role="status">{active.label} selected.</span> : null}
        </div>
      ) : null}
    </div>
  )
}

export interface QueuedPrompt {
  id: string
  content: string
}

export function MessageQueue({ items, onMove, onRemove, onDispatch, busy }: {
  items: readonly QueuedPrompt[]
  onMove: (id: string, offset: -1 | 1) => void
  onRemove: (id: string) => void
  onDispatch: () => void
  busy: boolean
}) {
  return (
    <div className="aui-stack">
      <div className="aui-row aui-between"><strong>Queued prompts</strong><small>{items.length} pending</small></div>
      {items.length ? (
        <ol className="aui-ordered-list">
          {items.map((item, index) => (
            <li key={item.id}>
              <p>{item.content}</p>
              <div className="aui-row aui-wrap">
                <button type="button" disabled={index === 0} aria-label={`Move ${item.content} up`} onClick={() => onMove(item.id, -1)}>Up</button>
                <button type="button" disabled={index === items.length - 1} aria-label={`Move ${item.content} down`} onClick={() => onMove(item.id, 1)}>Down</button>
                <button type="button" aria-label={`Remove ${item.content}`} onClick={() => onRemove(item.id)}>Remove</button>
              </div>
            </li>
          ))}
        </ol>
      ) : <p>No follow-up prompts queued.</p>}
      <button type="button" disabled={busy || !items.length} onClick={onDispatch}>Run next prompt</button>
    </div>
  )
}

export interface ContextItem {
  id: string
  label: string
  type: string
  tokens: number
}

export function ContextPicker({ items, selected, onChange, tokenLimit }: {
  items: readonly ContextItem[]
  selected: readonly string[]
  onChange: (ids: string[]) => void
  tokenLimit: number
}) {
  return (
    <fieldset className="aui-panel aui-stack">
      <legend>Include context</legend>
      {items.map((item) => (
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
      <TokenMeter limit={tokenLimit} segments={
        items.filter((item) => selected.includes(item.id)).map((item) => ({ label: item.label, tokens: item.tokens }))
      } />
    </fieldset>
  )
}

export interface WorkMode {
  id: string
  label: string
  description: string
  capabilities: readonly string[]
}

export function ModeSwitcher({ modes, value, onChange }: {
  modes: readonly WorkMode[]
  value: string
  onChange: (id: string) => void
}) {
  const mode = modes.find((item) => item.id === value)
  return (
    <div className="aui-panel aui-stack">
      <div className="aui-row aui-wrap" role="group" aria-label="Work mode">
        {modes.map((item) => (
          <button key={item.id} type="button" aria-pressed={item.id === value} onClick={() => onChange(item.id)}>{item.label}</button>
        ))}
      </div>
      {mode ? <div className="aui-stack">
        <p>{mode.description}</p>
        <ul className="aui-legend" aria-label="Mode capabilities">
          {mode.capabilities.map((capability) => <li key={capability}>{capability}</li>)}
        </ul>
      </div> : null}
    </div>
  )
}

export function PromptEnhancer({ initial, enhance, renderPreview }: {
  initial: string
  enhance: (draft: string) => string
  renderPreview?: (draft: string) => ReactNode
}) {
  const id = useId()
  const [draft, setDraft] = useState(initial)
  const [prior, setPrior] = useState<string>()
  return (
    <div className="aui-panel aui-stack">
      <label htmlFor={id}>Your draft</label>
      <textarea id={id} rows={5} value={draft} onChange={(event) => setDraft(event.currentTarget.value)} />
      <div className="aui-row aui-wrap">
        <button type="button" className="aui-primary" disabled={!draft.trim() || prior !== undefined} onClick={() => {
          setPrior(draft)
          setDraft(enhance(draft.trim()))
        }}>Add structure</button>
        <button type="button" disabled={prior === undefined} onClick={() => {
          if (prior !== undefined) setDraft(prior)
          setPrior(undefined)
        }}>Restore original</button>
      </div>
      {prior !== undefined ? <details className="aui-details"><summary>View original draft</summary><p>{prior}</p></details> : null}
      {renderPreview?.(draft)}
    </div>
  )
}
