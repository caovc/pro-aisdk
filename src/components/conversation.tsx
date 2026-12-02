import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { useId, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import './components.css'

export interface MessageData {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: ReactNode
}

export function Message({ role, children }: { role: MessageData['role']; children: ReactNode }) {
  const authors = { user: 'You', assistant: 'Assistant', system: 'System' }

  return (
    <article className="aui-message" data-role={role} aria-label={authors[role]}>
      <strong>{authors[role]}</strong>
      <div className="aui-message-content">{children}</div>
    </article>
  )
}

export function MessageThread({ messages }: { messages: readonly MessageData[] }) {
  return (
    <div className="aui-stack aui-thread" role="log" aria-label="Conversation">
      {messages.map(({ id, role, content }) => <Message key={id} role={role}>{content}</Message>)}
    </div>
  )
}

interface ComposerSuggestion {
  trigger: '@' | '/'
  title: string
  insert: string
}

export function PromptInput({
  onSubmit,
  pending = false,
  onStop,
  label = 'Prompt',
  placeholder = 'What would you like to work on?',
  suggestions = [],
  tools,
  density,
}: {
  onSubmit: (prompt: string) => void
  pending?: boolean
  onStop?: () => void
  label?: string
  placeholder?: string
  suggestions?: readonly ComposerSuggestion[]
  tools?: ReactNode
  density?: 'compact' | 'roomy'
}) {
  const [value, setValue] = useState('')
  const [caret, setCaret] = useState(0)
  const [dismissed, setDismissed] = useState(false)
  const [cursor, setCursor] = useState(0)
  const form = useRef<HTMLFormElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const token = dismissed || !suggestions.length ? null : /(?:^|\s)([@/])(\S*)$/.exec(value.slice(0, caret))
  const matching = token ? suggestions.filter((item) => (
    item.trigger === token[1] && (item.title + ' ' + item.insert).toLowerCase().includes(token[2].toLowerCase())
  )) : []
  const selected = matching[cursor]

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const prompt = value.trim()
    if (!prompt || pending) return
    onSubmit(prompt)
    setValue('')
    setCaret(0)
    setCursor(0)
  }

  function choose(suggestion: ComposerSuggestion) {
    if (!token) return
    const start = caret - token[1].length - token[2].length
    const end = caret + (value.slice(caret).match(/^\S*/)?.[0].length ?? 0)
    const inserted = value.slice(0, start) + suggestion.insert + ' '
    setValue(inserted + value.slice(end).trimStart())
    setCaret(inserted.length)
    setDismissed(true)
    setCursor(0)
    requestAnimationFrame(() => {
      input.current?.focus()
      input.current?.setSelectionRange(inserted.length, inserted.length)
    })
  }

  function handleKeys(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      form.current?.requestSubmit()
      return
    }
    if (token && event.key === 'Escape') {
      event.preventDefault()
      setDismissed(true)
    }
    if (!matching.length) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const offset = event.key === 'ArrowDown' ? 1 : matching.length - 1
      setCursor((previous) => (previous + offset) % matching.length)
    }
    if (event.key === 'Enter' && !event.shiftKey && selected) {
      event.preventDefault()
      choose(selected)
    }
  }

  return (
    <form ref={form} aria-label={label} className="aui-panel aui-composer" data-density={density} onSubmit={submit}>
      <label className={density ? 'aui-visually-hidden' : undefined} htmlFor={id}>{label}</label>
      <Textarea
        ref={input}
        id={id}
        value={value}
        placeholder={placeholder}
        rows={density === 'compact' ? 2 : density === 'roomy' ? 4 : 3}
        aria-describedby={`${id}-shortcut`}
        aria-controls={matching.length ? `${id}-suggestions` : undefined}
        onChange={(event) => {
          setValue(event.currentTarget.value)
          setCaret(event.currentTarget.selectionStart)
          setDismissed(false)
          setCursor(0)
        }}
        onSelect={(event) => {
          const nextCaret = event.currentTarget.selectionStart
          if (nextCaret === caret) return
          setCaret(nextCaret)
          setCursor(0)
        }}
        onKeyDown={handleKeys}
      />
      {matching.length ? (
        <div id={`${id}-suggestions`} className="aui-composer-options aui-stack" role="group" aria-label="Prompt suggestions">
          {matching.map((suggestion, index) => (
            <Button variant="outline"
              type="button"
              key={suggestion.insert}
              className="aui-choice"
              aria-current={index === cursor ? 'true' : undefined}
              onClick={() => choose(suggestion)}
            ><span>{suggestion.title}</span><small>{suggestion.insert}</small></Button>
          ))}
          {selected ? <span className="aui-visually-hidden" role="status">{selected.title} selected.</span> : null}
        </div>
      ) : null}
      <div className="aui-row aui-between aui-wrap aui-composer-toolbar">
        <div className="aui-composer-tools">{tools}<small id={`${id}-shortcut`}>Ctrl or ⌘ + Enter to send</small></div>
        {pending && onStop ? (
          <Button variant="outline" type="button" className="aui-button" onClick={onStop}>Stop</Button>
        ) : (
          <Button type="submit" className="aui-button aui-primary" disabled={!value.trim() || pending}>Send</Button>
        )}
      </div>
    </form>
  )
}

export interface ModelOption {
  id: string
  name: string
  description: string
  context?: string
  price?: string
  capabilities?: readonly string[]
}

export function ModelPicker({
  models, selected, onChange, disabled = false, variant = 'select',
}: {
  models: readonly ModelOption[]
  selected: string
  onChange: (id: string) => void
  disabled?: boolean
  variant?: 'select' | 'list'
}) {
  const id = useId()
  const model = models.find((item) => item.id === selected)

  if (variant === 'list') {
    return (
      <fieldset className="fw-model-list" disabled={disabled}>
        <legend>Available models</legend>
        {models.length ? models.map((item, index) => (
          <label key={item.id} data-selected={selected === item.id} className="fw-model-row">
            <input
              className="aui-visually-hidden"
              type="radio"
              name={id}
              checked={selected === item.id}
              aria-label={item.name}
              aria-describedby={`${id}-facts-${index}`}
              onChange={() => onChange(item.id)}
            />
            <strong>{item.name}</strong>
            <span id={`${id}-facts-${index}`} className="fw-model-facts">
              {item.context ? <small>{item.context} context</small> : null}
              {item.price ? <small>{item.price}</small> : null}
            </span>
          </label>
        )) : <p>No models available.</p>}
        {model ? <div className="fw-model-profile aui-stack">
          <p>{model.description}</p>
          {model.capabilities?.length ? <ul aria-label="Selected model capabilities" className="fw-profile-tags">
            {model.capabilities.map((capability) => <li key={capability}>{capability}</li>)}
          </ul> : null}
        </div> : null}
      </fieldset>
    )
  }

  return (
    <div className="aui-stack">
      <label htmlFor={id}>Model</label>
      <NativeSelect
        id={id}
        aria-describedby={`${id}-description`}
        value={selected}
        onChange={(event) => onChange(event.currentTarget.value)}
        disabled={disabled || models.length === 0}
      >
        {models.length ? models.map((item) => <NativeSelectOption key={item.id} value={item.id}>{item.name}</NativeSelectOption>) : (
          <NativeSelectOption value="">No models available</NativeSelectOption>
        )}
      </NativeSelect>
      <small id={`${id}-description`}>{model?.description ?? 'Load a model to continue.'}</small>
    </div>
  )
}

export function PromptSuggestions({
  prompts, onSelect,
}: { prompts: readonly string[]; onSelect: (prompt: string) => void }) {
  return (
    <ul className="aui-suggestions" aria-label="Suggested prompts">
      {prompts.map((prompt) => (
        <li key={prompt}><Button variant="outline" type="button" className="aui-button" onClick={() => onSelect(prompt)}>{prompt}</Button></li>
      ))}
    </ul>
  )
}

export function ReasoningDisclosure({ title = 'How this answer was produced', children, initiallyOpen = false }: {
  title?: string
  children: ReactNode
  initiallyOpen?: boolean
}) {
  return <details open={initiallyOpen} className="aui-panel aui-details"><summary>{title}</summary><div>{children}</div></details>
}

export interface ToolCall {
  id: string
  name: string
  status: 'queued' | 'running' | 'finished' | 'failed'
  result?: ReactNode
}

export function ToolTimeline({ calls }: { calls: readonly ToolCall[] }) {
  return (
    <ol className="aui-timeline" aria-label="Tool calls">
      {calls.map((call) => (
        <li key={call.id}>
          <div className="aui-row aui-between">
            <strong>{call.name}</strong>
            <span className="aui-status" data-state={call.status}>{call.status}</span>
          </div>
          {call.result !== undefined ? <div className="aui-tool-result">{call.result}</div> : null}
        </li>
      ))}
    </ol>
  )
}

export interface Citation {
  documentId?: string
  location?: import('./source-passages').SourceLocation
  id: string
  title: string
  href: string
  excerpt: string
}

function sourceUrl(href: string) {
  try {
    const parsed = new URL(href)
    return ['https:', 'http:'].includes(parsed.protocol) ? parsed.href : undefined
  } catch {
    return undefined
  }
}

export function SourceList({ sources }: { sources: readonly Citation[] }) {
  return (
    <ol className="aui-source-list" aria-label="Sources">
      {sources.map((source) => {
        const href = sourceUrl(source.href)

        return (
          <li key={source.id}>
            <details className="aui-panel aui-details">
              <summary>{source.title}</summary>
              <div className="aui-stack">
                <p>{source.excerpt}</p>
                {href ? <a href={href} target="_blank" rel="noreferrer">Open source <span aria-hidden="true">↗</span></a> : null}
              </div>
            </details>
          </li>
        )
      })}
    </ol>
  )
}

function fileKey(file: File) {
  return JSON.stringify([file.name, file.size, file.lastModified, file.type])
}

export function AttachmentPicker({
  files, onChange, accept, limit = 5, showFiles = true,
}: {
  files: readonly File[]
  onChange: (files: File[]) => void
  accept?: string
  limit?: number
  showFiles?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState('')

  function addFiles(event: FormEvent<HTMLInputElement>) {
    const picked = Array.from(event.currentTarget.files ?? [])
    const unique = new Map(files.map((file) => [fileKey(file), file]))
    picked.forEach((file) => unique.set(fileKey(file), file))
    const capacity = Math.max(0, Math.floor(limit))
    const next = [...unique.values()].slice(0, capacity)
    setNotice(unique.size > capacity ? `Up to ${capacity} files can be attached.` : '')
    onChange(next)
    event.currentTarget.value = ''
  }

  return (
    <div className="aui-stack">
      <div className="aui-row aui-between">
        <Button variant="outline" type="button" className="aui-button" onClick={() => input.current?.click()}>Add files</Button>
        <small>{files.length} / {limit} attached</small>
      </div>
      <input ref={input} type="file" hidden multiple accept={accept} onChange={addFiles} />
      {notice ? <p role="status">{notice}</p> : null}
      {showFiles && (files.length ? (
        <ul className="aui-file-list">
          {files.map((file) => (
            <li key={fileKey(file)}>
              <span title={file.name}>{file.name}</span>
              <Button variant="outline"
                type="button"
                className="aui-button aui-compact"
                aria-label={`Remove ${file.name}`}
                onClick={() => {
                  onChange(files.filter((other) => fileKey(other) !== fileKey(file)))
                  setNotice('')
                }}
              >Remove</Button>
            </li>
          ))}
        </ul>
      ) : <small>Nothing attached.</small>)}
    </div>
  )
}

export type ResponseVote = 'helpful' | 'unhelpful' | null
export function ResponseFeedback({ value, onChange }: {
  value: ResponseVote
  onChange: (value: ResponseVote) => void
}) {
  return (
    <div className="aui-stack">
      <div className="aui-row aui-wrap" role="group" aria-label="Rate this response">
        <Button className="aui-button" type="button" aria-pressed={value === 'helpful'} onClick={() => onChange(value === 'helpful' ? null : 'helpful')}>Helpful</Button>
        <Button className="aui-button" type="button" aria-pressed={value === 'unhelpful'} onClick={() => onChange(value === 'unhelpful' ? null : 'unhelpful')}>Needs work</Button>
      </div>
      <small role="status">{value ? 'Feedback recorded.' : 'Was this response useful?'}</small>
    </div>
  )
}

export interface TokenSegment {
  label: string
  tokens: number
  details?: readonly { label: string; tokens: number }[]
}

const numberFormat = new Intl.NumberFormat('en')
const matrixSize = 96

function tokenCount(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0
}

export function TokenMeter({ segments, limit, variant = 'bar', model }: {
  segments: readonly TokenSegment[]
  limit: number
  variant?: 'bar' | 'matrix'
  model?: string
}) {
  const parts = segments.map((segment) => ({ ...segment, tokens: tokenCount(segment.tokens) }))
  const total = parts.reduce((sum, part) => sum + part.tokens, 0)
  const budget = tokenCount(limit)
  const range = Math.max(1, budget, total)
  const percent = budget ? Math.round(100 * total / budget) : 0
  const overBudget = total > budget
  const valueText = budget ? `${percent}% of context window` : 'No context window configured'
  const meter = {
    role: 'meter',
    'aria-label': 'Context usage',
    'aria-valuemin': 0,
    'aria-valuemax': range,
    'aria-valuenow': total,
    'aria-valuetext': valueText,
    'data-over': overBudget,
  }
  const warning = overBudget ? <p className="aui-warning" role="status">Over budget by {numberFormat.format(total - budget)} {total - budget === 1 ? 'token' : 'tokens'}.</p> : null

  if (variant === 'matrix') {
    let cumulative = 0
    const thresholds = parts.map((part) => (cumulative += part.tokens))
    const cells = Array.from({ length: matrixSize }, (_, index) => {
      const position = range * (index + .5) / matrixSize
      return thresholds.findIndex((end) => position <= end)
    })
    return (
      <div className="aui-stack aui-context-meter">
        <div className="aui-row aui-between aui-wrap">
          <strong>Context usage</strong>
          {model ? <small>{model}</small> : null}
        </div>
        <div className="aui-row aui-between aui-wrap aui-context-count">
          <div><strong>{numberFormat.format(total)}</strong> <small>/ {numberFormat.format(budget)} tokens</small></div>
          <span data-high={percent >= 90} aria-hidden="true">{percent}% used</span>
        </div>
        <div className="aui-context-matrix" {...meter}>
          {cells.map((part, index) => <span key={index} aria-hidden="true" data-tone={part < 0 ? undefined : part % 5} />)}
        </div>
        <ul className="aui-context-breakdown" aria-label="Token sources">
          {parts.map((part, index) => {
            const label = <><span><i aria-hidden="true" data-tone={index % 5} />{part.label}</span><span>{numberFormat.format(part.tokens)}</span></>
            return (
              <li key={part.label}>
                {part.details?.length ? (
                  <details>
                    <summary>{label}</summary>
                    <ul>
                      {part.details.map((entry) => <li key={entry.label}><span>{entry.label}</span><span>{numberFormat.format(tokenCount(entry.tokens))}</span></li>)}
                    </ul>
                  </details>
                ) : <div>{label}</div>}
              </li>
            )
          })}
        </ul>
        {warning}
      </div>
    )
  }

  return (
    <div className="aui-stack">
      <div className="aui-row aui-between aui-wrap">
        <strong>Context usage</strong>
        <small>{numberFormat.format(total)} / {numberFormat.format(budget)} tokens</small>
      </div>
      <div className="aui-meter" {...meter}>
        {parts.map((part) => <span key={part.label} style={{ width: `${100 * part.tokens / range}%` }} />)}
      </div>
      <ul className="aui-legend">
        {parts.map((part) => <li key={part.label}>{part.label} · {numberFormat.format(part.tokens)}</li>)}
      </ul>
      {warning}
    </div>
  )
}
