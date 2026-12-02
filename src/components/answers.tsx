import type { UIMessage } from 'ai'
import { reportedMessages, type ReportMessage } from './reply-actions'
import { SourceReader } from './source-reader'
import { NativeSelect, NativeSelectOption } from '../ui/native-select'
import { Card } from '../ui/card'
import { Textarea } from '../ui/textarea'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Citation } from './conversation'
import './answers.css'

export interface AnswerPart {
  id: string
  text: string
  source?: Citation
}

export function CitedAnswer({ parts }: { parts: readonly AnswerPart[] }) {
  const sources = [...new Map(parts.flatMap(part => part.source ? [[part.source.id, part.source] as const] : [])).values()]
  const documentCount = new Set(sources.map(source => source.documentId ?? source.id)).size
  const [selected, setSelected] = useState('')
  const citation = sources.find(source => source.id === selected)
  const toggle = (id: string) => setSelected(value => value === id ? '' : id)
  let href: URL | undefined
  if (citation) {
    try { href = new URL(citation.href) } catch { /* A citation can be a local note. */ }
  }
  return <article className="aui-stack ar-answer">
    <div className="aui-row aui-between"><strong>Answer</strong><Badge variant="outline">{documentCount} {documentCount === 1 ? 'source' : 'sources'}</Badge></div>
    {sources.length > 0 && <div className="ar-source-rail" role="group" aria-label="Answer sources">
      {sources.map((source, index) => <Button variant="ghost" size="sm" key={source.id} aria-pressed={selected === source.id} onClick={() => toggle(source.id)}>
        <small>{source.location ? 'Passage ' : 'Source '}{index + 1}</small><strong>{source.title}</strong>
      </Button>)}
    </div>}
    {citation && <aside className="ar-citation-detail" aria-label="Selected citation"><strong>{citation.title}</strong><p>{citation.excerpt}</p>
      {citation.location && <SourceReader name={citation.title} location={citation.location} />}
      {href && ['https:', 'http:'].includes(href.protocol) && <a href={href.href} target="_blank" rel="noreferrer">Open source ↗</a>}
    </aside>}
    {parts.map(part => <p key={part.id}>{part.text}{part.source && <Button variant="ghost" size="sm" type="button" className="aui-citation aui-compact"
      aria-label={'Source: ' + part.source.title} aria-pressed={selected === part.source.id}
      onClick={() => toggle(part.source!.id)}>{sources.findIndex(source => source.id === part.source?.id) + 1}</Button>}</p>)}
  </article>
}

export interface ResponseBranch {
  id: string
  label: string
  content: ReactNode
  parent?: string
  model?: string
}

export function MessageBranches({ branches, selected, onSelect }: {
  branches: readonly ResponseBranch[]; selected: string; onSelect: (id: string) => void
}) {
  const active = branches.find(branch => branch.id === selected) ?? branches[0]
  const [showTree, setShowTree] = useState(true)
  const tree = useId()
  if (!active) return <p>No response versions yet.</p>
  const siblings = branches.filter(item => item.parent === active.parent)
  const index = siblings.indexOf(active)
  function rows(parent: string | undefined, prefix: string, path: Set<string>): ReactNode {
    const children = branches.filter(item => item.parent === parent && !path.has(item.id))
    if (!children.length) return null
    return <ol>{children.map((item, n) => {
      const number = prefix + (n + 1)
      return <li key={item.id}><Button variant="ghost" size="sm" type="button" aria-current={item.id === active.id} onClick={() => onSelect(item.id)}>
        <span>{number}</span><strong>{item.label}</strong>{item.model && <small>{item.model}</small>}
      </Button>{rows(item.id, number + '.', new Set([...path, item.id]))}</li>
    })}</ol>
  }
  return <section className="aui-stack ar-branches">
    <div className="aui-row aui-between aui-wrap"><strong>{active.label}</strong>{active.model && <Badge variant="outline">{active.model}</Badge>}</div>
    <div>{active.content}</div>
    <div className="aui-row aui-wrap ar-toolbar" role="group" aria-label="Response versions">
      <Button variant="ghost" size="sm" type="button" aria-label="Previous version" disabled={index === 0} onClick={() => onSelect(siblings[index - 1].id)}>‹</Button>
      <span role="status">{index + 1} / {siblings.length}</span>
      <Button variant="ghost" size="sm" type="button" aria-label="Next version" disabled={index === siblings.length - 1} onClick={() => onSelect(siblings[index + 1].id)}>›</Button>
      <Button variant="ghost" size="sm" type="button" aria-expanded={showTree} aria-controls={tree} onClick={() => setShowTree(!showTree)}>Version history</Button>
    </div>
    {showTree && <nav className="ar-tree" id={tree} aria-label="Version history">{rows(undefined, '', new Set())}</nav>}
  </section>
}

export function ReplyRecovery({ draft, title, explanation, pending, onResume, resumeLabel = 'Continue reply' }: {
  draft?: ReactNode; title: string; explanation: string; pending: boolean; onResume: () => void; resumeLabel?: string
}) {
  return <div className="aui-stack ar-recovery" aria-busy={pending}>
    {draft && <div>{draft}</div>}
    <div className="aui-row aui-between aui-wrap ar-recovery-actions">
      <div><strong>{title}</strong><p role="status">{explanation}</p></div>
      <Button variant="ghost" size="sm" type="button" disabled={pending} onClick={onResume}>{pending ? 'Working…' : resumeLabel}</Button>
    </div>
  </div>
}

const highlightedToken = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\/\/[^\n]*|\b(?:return|const|let|export|function|import|if|from|async|await|type|number|string)\b|\b\d+(?:\.\d+)?\b)/g

export function CodeSnippet({ code, language, filename, markedLines = [], previewLines }: {
  code: string; language: string; filename?: string; markedLines?: readonly number[]; previewLines?: number
}) {
  const [notice, setNotice] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [wholeVisible, setWholeVisible] = useState(true)
  const [wrap, setWrap] = useState(false)
  const id = useId()
  const lines = code.split('\n')
  const limit = Math.max(1, previewLines ?? lines.length)
  const hidden = Math.max(0, lines.length - limit)
  const visible = expanded ? lines : lines.slice(0, limit)
  return <Card className="aui-panel aui-stack ar-code">
    <div className="aui-row aui-between aui-wrap">
      <strong>{filename ?? language}</strong>
      <div className="aui-row ar-toolbar">{filename && <small>{language}</small>}
        <Button variant="ghost" size="sm" type="button" aria-pressed={wrap} onClick={() => setWrap(!wrap)}>Wrap</Button>
        <Button variant="ghost" size="sm" type="button" onClick={async () => {
          try { await navigator.clipboard.writeText(code); setNotice('Code copied.') }
          catch { setNotice('Clipboard unavailable. Select the code to copy it.') }
        }}>Copy code</Button>
      </div>
    </div>
    {wholeVisible && <pre id={id} className="ar-code-body" data-wrap={wrap} tabIndex={0}><code>
      {visible.map((line, i) => {
        const tokens = /^(tsx?|jsx?|javascript|typescript)$/i.test(language) ? line.split(highlightedToken) : [line]
        return <span className="ar-line" key={i} data-marked={markedLines.includes(i + 1)}>
          <span className="ar-ln" aria-hidden="true">{i + 1}</span><span>{tokens.map((token, n) => n % 2
            ? <span className={'ar-token ' + (/^['"]/.test(token) ? 'ar-string' : /^\d/.test(token) ? 'ar-number' : '')} key={n}>{token}</span> : token)}{'\n'}</span>
        </span>
      })}
    </code></pre>}
    <div className="aui-row aui-wrap ar-toolbar">
      {wholeVisible && hidden > 0 && <Button variant="ghost" size="sm" type="button" aria-expanded={expanded} aria-controls={id}
        onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer lines' : 'Show ' + hidden + ' more lines'}</Button>}
      <Button variant="ghost" size="sm" type="button" aria-expanded={wholeVisible} aria-controls={id} onClick={() => setWholeVisible(!wholeVisible)}>{wholeVisible ? 'Fold code' : 'Show code'}</Button>
    </div>
    {notice && <small role="status">{notice}</small>}
  </Card>
}

export interface OutputReport { reason: string; notes: string; detail?: string; includeChat?: boolean; messages?: ReportMessage[]; hidden?: boolean }

export function ReportOutput({ reasons, onSubmit, details = {}, excerpt, inline = false, conversation, targetId, urgentLinks = {}, reasonHints = {} }: {
  reasons: readonly string[]; onSubmit: (report: OutputReport) => void
  details?: Readonly<Record<string, readonly string[]>>; excerpt?: string; inline?: boolean
  conversation?: readonly UIMessage[]; targetId?: string
  reasonHints?: Readonly<Record<string,string>>
  urgentLinks?: Readonly<Record<string,{text:string;href:string}>>
}) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [reason, setReason] = useState('')
  const [detail, setDetail] = useState('')
  const [notes, setNotes] = useState('')
  const [open, setOpen] = useState(false)
  const [includeChat, setIncludeChat] = useState(false)
  const [hidden, setHidden] = useState(false)
  const context = conversation && targetId ? reportedMessages(conversation,targetId,includeChat) : undefined
  useEffect(() => { if (open && !dialog.current?.open) dialog.current?.showModal() }, [open])
  const reset = () => { setReason(''); setDetail(''); setNotes(''); setIncludeChat(false); setHidden(false) }
  const form = <form className="aui-stack" onSubmit={event => {
        event.preventDefault()
        if (!reasons.includes(reason)) return
        onSubmit({ reason, notes: notes.trim(), ...(detail && { detail }), ...(context && { includeChat, messages:context, hidden }) })
        reset(); dialog.current?.close()
      }}>
        <div className="aui-row aui-between"><strong className="ar-report-title" id={id}><span aria-hidden="true">⚑</span>Report this response</strong>
          {open && <Button variant="ghost" size="sm" type="button" onClick={() => dialog.current?.close()} aria-label="Close report form">×</Button>}
        </div>
        {excerpt && <blockquote>{excerpt}</blockquote>}
        <fieldset><legend>Reason</legend>
          {reasons.map(item => <label key={item}><input type="radio" name={id} checked={reason === item}
            onChange={() => { setReason(item); setDetail('') }} />{item}{reasonHints[item] && <small className="ar-reason-hint" aria-hidden="true">{reasonHints[item]}</small>}</label>)}
        </fieldset>
        {details[reason]?.length > 0 && <label>Specific issue<NativeSelect value={detail} onChange={event => setDetail(event.target.value)}>
          <NativeSelectOption value="">Choose a detail (optional)</NativeSelectOption>{details[reason].map(item => <NativeSelectOption key={item}>{item}</NativeSelectOption>)}
        </NativeSelect></label>}
        {urgentLinks[reason] && <aside role="note"><strong>Need immediate support?</strong><p>If anyone is in immediate danger, contact local emergency services.</p>
          <a href={urgentLinks[reason].href} target="_blank" rel="noreferrer">{urgentLinks[reason].text}</a></aside>}
        {context && reason && <fieldset><legend>What to include</legend>
          <label><input type="checkbox" checked={includeChat} onChange={e=>setIncludeChat(e.target.checked)}/> Include conversation through this reply</label>
          <label><input type="checkbox" checked={hidden} onChange={e=>setHidden(e.target.checked)}/> Hide this reply after reporting</label>
          <details><summary>Preview report evidence ({context.length})</summary><ol>{context.map(m=><li key={m.id}><strong>{m.role}</strong> {m.text}</li>)}</ol></details>
        </fieldset>}
        {reason && <label>Notes (optional)<Textarea value={notes} onChange={event => setNotes(event.target.value)} maxLength={500} rows={2} /></label>}
        <div className="aui-row aui-between"><Button variant="ghost" size="sm" type="button" onClick={reset}>Start over</Button>
          <Button size="sm" type="submit" className="aui-primary" disabled={!reason}>Submit report</Button></div>
      </form>
  return <div className="aui-stack ar-report">
    {inline && !open && form}
    <Button variant="ghost" size="sm" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>{inline ? 'Open as a dialog' : 'Report this response'}</Button>
    <dialog ref={dialog} className="ar-dialog" aria-labelledby={id} onClose={() => setOpen(false)}>
      {open && form}
    </dialog>
  </div>
}

export interface ResultComparison {
  id: string; model: string; response: string; timeMs: number; cost?: number; state?: 'streaming' | 'failed' | 'complete'
}

export function ModelComparison({ results, selected, onSelect, onRetry }: {
  results: readonly ResultComparison[]; selected?: string; onSelect: (id: string) => void; onRetry?: (id: string) => void
}) {
  const complete = results.filter(row => !row.state || row.state === 'complete')
  const fastest = Math.min(...complete.map(row=>row.timeMs))
  const cheapest = Math.min(...complete.flatMap(row=>row.cost === undefined ? [] : [row.cost]))
  return <div className="aui-compare ar-compare">{results.map(result => <article key={result.id} className="aui-stack">
    <strong>{result.model}</strong><p>{result.response}</p>
    {complete.includes(result) && <div className="aui-row aui-wrap">
      {result.timeMs===fastest && <Badge variant="outline">Fastest</Badge>}{result.cost===cheapest && <Badge variant="outline">Lowest cost</Badge>}
    </div>}
    <div className="aui-row aui-between aui-wrap ar-toolbar">
      <small>{result.state === 'failed' ? 'Request failed' : result.state === 'streaming' ? 'Streaming…' :
        [result.timeMs.toLocaleString('en') + ' ms', result.cost === undefined ? '' : '$' + result.cost.toFixed(4)].filter(Boolean).join(' · ')}</small>
      {result.state === 'failed' && onRetry ? <Button variant="ghost" size="sm" type="button" onClick={() => onRetry(result.id)}>Retry {result.model}</Button> :
        <Button variant="ghost" size="sm" type="button" aria-pressed={selected === result.id} disabled={result.state === 'streaming' || result.state === 'failed'} onClick={() => onSelect(result.id)}>Prefer {result.model}</Button>}
    </div>
  </article>)}</div>
}
