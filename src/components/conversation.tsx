import { useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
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

export function PromptInput({
  onSubmit,
  pending = false,
  onStop,
  label = 'Prompt',
  placeholder = 'What would you like to work on?',
}: {
  onSubmit: (prompt: string) => void
  pending?: boolean
  onStop?: () => void
  label?: string
  placeholder?: string
}) {
  const [value, setValue] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const id = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const prompt = value.trim()
    if (!prompt || pending) return
    onSubmit(prompt)
    setValue('')
  }

  return (
    <form ref={form} aria-label={label} className="aui-panel aui-composer" onSubmit={submit}>
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        value={value}
        placeholder={placeholder}
        rows={3}
        onChange={(event) => setValue(event.currentTarget.value)}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault()
            form.current?.requestSubmit()
          }
        }}
      />
      <div className="aui-row aui-between">
        <small>Ctrl or ⌘ + Enter to send</small>
        {pending && onStop ? (
          <button type="button" className="aui-button" onClick={onStop}>Stop</button>
        ) : (
          <button type="submit" className="aui-button aui-primary" disabled={!value.trim() || pending}>Send</button>
        )}
      </div>
    </form>
  )
}

export interface ModelOption {
  id: string
  name: string
  description: string
}

export function ModelPicker({
  models, selected, onChange, disabled = false,
}: {
  models: readonly ModelOption[]
  selected: string
  onChange: (id: string) => void
  disabled?: boolean
}) {
  const id = useId()
  const model = models.find((item) => item.id === selected)
  return (
    <div className="aui-stack">
      <label htmlFor={id}>Model</label>
      <select
        id={id}
        aria-describedby={`${id}-description`}
        value={selected}
        onChange={(event) => onChange(event.currentTarget.value)}
        disabled={disabled || models.length === 0}
      >
        {models.length ? models.map((item) => <option key={item.id} value={item.id}>{item.name}</option>) : (
          <option value="">No models available</option>
        )}
      </select>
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
        <li key={prompt}><button type="button" className="aui-button" onClick={() => onSelect(prompt)}>{prompt}</button></li>
      ))}
    </ul>
  )
}

export function ReasoningDisclosure({ title = 'How this answer was produced', children }: {
  title?: string
  children: ReactNode
}) {
  return <details className="aui-panel aui-details"><summary>{title}</summary><div>{children}</div></details>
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
  files, onChange, accept, limit = 5,
}: {
  files: readonly File[]
  onChange: (files: File[]) => void
  accept?: string
  limit?: number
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
        <button type="button" className="aui-button" onClick={() => input.current?.click()}>Add files</button>
        <small>{files.length} / {limit} attached</small>
      </div>
      <input ref={input} type="file" hidden multiple accept={accept} onChange={addFiles} />
      {notice ? <p role="status">{notice}</p> : null}
      {files.length ? (
        <ul className="aui-file-list">
          {files.map((file) => (
            <li key={fileKey(file)}>
              <span title={file.name}>{file.name}</span>
              <button
                type="button"
                className="aui-button aui-compact"
                aria-label={`Remove ${file.name}`}
                onClick={() => {
                  onChange(files.filter((other) => fileKey(other) !== fileKey(file)))
                  setNotice('')
                }}
              >Remove</button>
            </li>
          ))}
        </ul>
      ) : <small>Nothing attached.</small>}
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
        <button className="aui-button" type="button" aria-pressed={value === 'helpful'} onClick={() => onChange(value === 'helpful' ? null : 'helpful')}>Helpful</button>
        <button className="aui-button" type="button" aria-pressed={value === 'unhelpful'} onClick={() => onChange(value === 'unhelpful' ? null : 'unhelpful')}>Needs work</button>
      </div>
      <small role="status">{value ? 'Feedback recorded.' : 'Was this response useful?'}</small>
    </div>
  )
}

export interface TokenSegment {
  label: string
  tokens: number
}

const numberFormat = new Intl.NumberFormat('en')

export function TokenMeter({ segments, limit }: {
  segments: readonly TokenSegment[]
  limit: number
}) {
  const parts = segments.map((segment) => ({ ...segment, tokens: Math.max(0, segment.tokens) }))
  const total = parts.reduce((sum, part) => sum + part.tokens, 0)
  const budget = Math.max(0, limit)
  const range = Math.max(1, budget, total)
  const percent = budget ? Math.round(100 * total / budget) : 0
  const overBudget = total > budget
  const valueText = budget ? `${percent}% of context window` : 'No context window configured'

  return (
    <div className="aui-stack">
      <div className="aui-row aui-between aui-wrap">
        <strong>Context usage</strong>
        <small>{numberFormat.format(total)} / {numberFormat.format(budget)} tokens</small>
      </div>
      <div
        className="aui-meter"
        role="meter"
        aria-label="Context usage"
        aria-valuemin={0}
        aria-valuemax={range}
        aria-valuenow={total}
        aria-valuetext={valueText}
        data-over={overBudget}
      >
        {parts.map((part) => <span key={part.label} style={{ width: `${100 * part.tokens / range}%` }} />)}
      </div>
      <ul className="aui-legend">
        {parts.map((part) => <li key={part.label}>{part.label} · {numberFormat.format(part.tokens)}</li>)}
      </ul>
      {overBudget ? <p className="aui-warning" role="status">Over budget by {numberFormat.format(total - budget)} tokens.</p> : null}
    </div>
  )
}
