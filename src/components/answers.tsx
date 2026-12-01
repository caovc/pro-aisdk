import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { SourceList } from './conversation'
import type { Citation } from './conversation'

export interface AnswerPart {
  id: string
  text: string
  source?: Citation
}

export function CitedAnswer({ parts }: { parts: readonly AnswerPart[] }) {
  const sources = [...new Map(parts.flatMap((part) => part.source ? [[part.source.id, part.source] as const] : [])).values()]
  const [selected, setSelected] = useState('')
  const citation = sources.find((source) => source.id === selected)
  return (
    <article className="aui-panel aui-stack">
      <p>
        {parts.map((part) => (
          <span key={part.id}>
            {part.text}
            {part.source ? (
              <button
                type="button" className="aui-citation aui-compact"
                aria-label={`Source: ${part.source.title}`}
                aria-pressed={selected === part.source.id}
                onClick={() => setSelected(selected === part.source?.id ? '' : part.source?.id ?? '')}
              >{sources.findIndex((source) => source.id === part.source?.id) + 1}</button>
            ) : null}{' '}
          </span>
        ))}
      </p>
      {citation ? <aside className="aui-stack" aria-label="Selected citation">
        <strong>{citation.title}</strong>
        <p>{citation.excerpt}</p>
        <SourceList sources={[citation]} />
      </aside> : null}
    </article>
  )
}

export interface ResponseBranch {
  id: string
  label: string
  content: ReactNode
}

export function MessageBranches({ branches, selected, onSelect }: {
  branches: readonly ResponseBranch[]
  selected: string
  onSelect: (id: string) => void
}) {
  const index = Math.max(0, branches.findIndex((branch) => branch.id === selected))
  if (!branches.length) return <p>No response versions yet.</p>
  return (
    <div className="aui-stack">
      <div className="aui-panel aui-stack"><strong>{branches[index].label}</strong><div>{branches[index].content}</div></div>
      <div className="aui-row aui-wrap" role="group" aria-label="Response versions">
        <button type="button" disabled={index === 0} onClick={() => onSelect(branches[index - 1].id)}>Previous version</button>
        <span role="status">{index + 1} of {branches.length}</span>
        <button type="button" disabled={index >= branches.length - 1} onClick={() => onSelect(branches[index + 1].id)}>Next version</button>
      </div>
    </div>
  )
}

export function ReplyRecovery({
  draft, title, explanation, pending, onResume, resumeLabel = 'Continue reply',
}: {
  draft?: ReactNode
  title: string
  explanation: string
  pending: boolean
  onResume: () => void
  resumeLabel?: string
}) {
  return (
    <div className="aui-panel aui-stack" aria-busy={pending}>
      {draft ? <div>{draft}</div> : null}
      <strong>{title}</strong>
      <p role="status">{explanation}</p>
      <button type="button" className="aui-primary" disabled={pending} onClick={onResume}>{pending ? 'Working…' : resumeLabel}</button>
    </div>
  )
}

const highlightedToken = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\/\/[^\n]*|\b(?:return|const|let|export|function|import|if|from|async|await)\b|\b\d+(?:\.\d+)?\b)/g

export function CodeSnippet({ code, language }: { code: string; language: string }) {
  const [notice, setNotice] = useState('')
  const [expanded, setExpanded] = useState(true)
  const id = useId()
  const tokens = /^(tsx?|jsx?|javascript|typescript)$/i.test(language) ? code.split(highlightedToken) : [code]
  return (
    <div className="aui-panel aui-stack">
      <div className="aui-row aui-between aui-wrap">
        <small>{language}</small>
        <div className="aui-row aui-wrap">
          <button type="button" className="aui-compact" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>{expanded ? 'Fold code' : 'Show code'}</button>
          <button type="button" className="aui-compact" onClick={async () => {
            try {
              await navigator.clipboard.writeText(code)
              setNotice('Code copied.')
            } catch {
              setNotice('Clipboard unavailable. Select the code to copy it.')
            }
          }}>Copy code</button>
        </div>
      </div>
      <pre className="aui-code" id={id} hidden={!expanded} tabIndex={expanded ? 0 : undefined}><code>
        {tokens.map((token, index) => index % 2 ? <span className="aui-highlight" key={index}>{token}</span> : token)}
      </code></pre>
      {notice ? <p role="status">{notice}</p> : null}
    </div>
  )
}

export interface OutputReport {
  reason: string
  notes: string
}

export function ReportOutput({ reasons, onSubmit }: {
  reasons: readonly string[]
  onSubmit: (report: OutputReport) => void
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')
  return (
    <div className="aui-stack">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{open ? 'Close report form' : 'Report this response'}</button>
      <form id={id} hidden={!open} className="aui-panel aui-stack aui-report-form" onSubmit={(event) => {
        event.preventDefault()
        if (!reason || !reasons.includes(reason)) return
        onSubmit({ reason, notes: notes.trim() })
        setReason('')
        setNotes('')
        setOpen(false)
      }}>
        <label htmlFor={`${id}-reason`}>Reason</label>
        <select id={`${id}-reason`} value={reason} onChange={(event) => setReason(event.currentTarget.value)} required>
          <option value="">Choose a reason</option>
          {reasons.map((item) => <option key={item}>{item}</option>)}
        </select>
        <label htmlFor={`${id}-notes`}>Notes (optional)</label>
        <textarea id={`${id}-notes`} value={notes} onChange={(event) => setNotes(event.currentTarget.value)} maxLength={500} rows={3} />
        <button type="submit" className="aui-primary" disabled={!reason}>Submit report</button>
      </form>
    </div>
  )
}

export interface ResultComparison {
  id: string
  model: string
  response: string
  timeMs: number
}

export function ModelComparison({ results, selected, onSelect }: {
  results: readonly ResultComparison[]
  selected?: string
  onSelect: (id: string) => void
}) {
  return (
    <div className="aui-compare">
      {results.map((result) => (
        <article key={result.id} className="aui-panel aui-stack">
          <div className="aui-row aui-between"><strong>{result.model}</strong><small>{result.timeMs.toLocaleString('en')} ms</small></div>
          <p>{result.response}</p>
          <button type="button" aria-pressed={selected === result.id} onClick={() => onSelect(result.id)}>Prefer {result.model}</button>
        </article>
      ))}
    </div>
  )
}
