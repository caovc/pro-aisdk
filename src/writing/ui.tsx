import { Card, CardHeader, CardContent } from '../ui/card'
import { Textarea } from '../ui/textarea'
import { useId, useState, type ReactNode, type ComponentPropsWithRef } from 'react'
import { diffProse, draftLimit, type ProseChange, type DiffPart } from './text'
import './writing.css'

export function WritingDesk({ title, children }: { title: string; children: ReactNode }) {
  return <Card className="writing-desk" role="region" aria-label={title}>
    <CardHeader className="writing-heading"><h3>{title}</h3></CardHeader>
    <CardContent className="writing-body">{children}</CardContent>
  </Card>
}

export function TextField({ label, children, ...props }: ComponentPropsWithRef<'textarea'> & { label: string }) {
  const id = useId()
  return <div className="writing-field">
    <label htmlFor={id}>{label}</label>
    <div className="writing-textbox">
      {children}
      <Textarea id={id} maxLength={draftLimit} rows={5} spellCheck={false} {...props} />
    </div>
  </div>
}

export function ActionRow({ children }: { children: ReactNode }) {
  return <div className="writing-actions">{children}</div>
}

export function DiffReadout({ before, after, diff = diffProse(before, after), active }: {
  before: string; after: string; diff?: readonly DiffPart[]; active?: ProseChange
}) {
  if (before === after) return <p className="writing-note">{before ? 'The passages match.' : 'Add text to compare passages.'}</p>
  return <section className="writing-result" aria-label="Text changes">
    <div className="writing-legend"><span className="writing-removed">Removed</span><span className="writing-added">Added</span></div>
    <div className="writing-prose">{diff.map((part, index) => {
      if (part.kind === 'same') return <span key={index}>{part.text}</span>
      const selected = active && index >= active.firstPart && index <= active.lastPart
      return part.kind === 'removed' ?
        <del key={index} className="writing-removed" data-review={selected}>{part.text}</del> :
        <ins key={index} className="writing-added" data-review={selected}>{part.text}</ins>
    })}</div>
  </section>
}

export function useDraft(initial: string) {
  const [draft, setDraft] = useState(initial)
  const [previous, setPrevious] = useState<string | null>(null)
  function type(next: string) {
    setDraft(next)
    setPrevious(null)
  }
  function commit(next: string) {
    if (next === draft) return
    setPrevious(draft)
    setDraft(next)
  }
  function undo() {
    if (previous === null) return
    setDraft(previous)
    setPrevious(null)
  }
  return { draft, type, commit, undo, canUndo: previous !== null }
}
