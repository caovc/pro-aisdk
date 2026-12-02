import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Textarea } from '../ui/textarea'
import { AssistantDraft } from './assistant-draft'
import { saveFile } from './files'
import { Artifact } from './surface'

type Comment = { quote: string; offset: number; comment: string }
type Revision = { title: string; body: string; comments: Comment[] }
type Journal = { draft: Revision; history: Revision[] }
const original: Revision = {
  title: 'Seed exchange briefing',
  body: 'This Saturday, the reading room will host a seed exchange for neighborhood gardeners. Bring extra packets and share what has worked in your garden.\n\n## Before opening\n- Set up the sorting table and sign-in desk by 10 am.\n- Label each packet with its variety and collection date.\n- Set aside a tray for first-time growers.\n\n## At the desk\nRecord incoming packets in the **exchange log** and invite growers to leave a short planting note.',
  comments: [],
}
const journalKey = 'fieldwork.artifact.document-journal.v1'
function validPage(value: Revision | undefined) {
  return value && typeof value.title === 'string' && typeof value.body === 'string' && value.body.length <= 24000 &&
    Array.isArray(value.comments) && value.comments.length <= 100 && value.comments.every(c => c && typeof c.quote === 'string' && Number.isInteger(c.offset) && typeof c.comment === 'string')
}
function load(): Journal {
  try {
    const stored = JSON.parse(localStorage.getItem(journalKey) || 'null')
    if (validPage(stored?.draft) && Array.isArray(stored.history) && stored.history.length && stored.history.length <= 50 && stored.history.every(validPage)) return stored
  } catch { /* Start with the workshop sample if the browser cannot restore it. */ }
  return { draft: original, history: [original] }
}
function anchor(body: string, note: Comment) {
  if (body.slice(note.offset, note.offset + note.quote.length) === note.quote) return note.offset
  let nearest = -1
  for (let i = body.indexOf(note.quote); i !== -1; i = body.indexOf(note.quote, i + Math.max(1, note.quote.length))) {
    if (nearest === -1 || Math.abs(i - note.offset) < Math.abs(nearest - note.offset)) nearest = i
  }
  return nearest
}
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong>
    : part.length > 2 && part.startsWith('*') && part.endsWith('*') ? <em key={i}>{part.slice(1, -1)}</em> : part)
}
function preview(body: string) {
  const blocks: ReactNode[] = [], lines = body.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    if (/^#{1,2}\s/.test(line)) blocks.push(<h5 key={i}>{inline(line.replace(/^#{1,2}\s+/, ''))}</h5>)
    else if (/^[-*]\s/.test(line)) {
      const items = [line.slice(2)]
      while (/^[-*]\s/.test(lines[i + 1] ?? '')) items.push(lines[++i].slice(2))
      blocks.push(<ul key={i}>{items.map((item, j) => <li key={j}>{inline(item)}</li>)}</ul>)
    } else blocks.push(<p key={i}>{inline(line)}</p>)
  }
  return blocks
}

export function DocumentEditor() {
  const [state, setState] = useState(load)
  const [editing, setEditing] = useState(false)
  const [find, setFind] = useState(''), [replacement, setReplacement] = useState('')
  const [comment, setComment] = useState(''), [message, setMessage] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const { draft, history } = state
  const last = history[history.length - 1]
  const changed = draft.title !== last.title || draft.body !== last.body || JSON.stringify(draft.comments) !== JSON.stringify(last.comments)
  useEffect(() => {
    try { localStorage.setItem(journalKey, JSON.stringify(state)) } catch { /* The in-memory journal remains usable. */ }
  }, [state])
  function update(patch: Partial<Revision>) { setState(s => ({ ...s, draft: { ...s.draft, ...patch } })) }
  function focusRange(start: number, end: number) {
    requestAnimationFrame(() => { field.current?.focus(); field.current?.setSelectionRange(start, end) })
  }
  function format(prefix: string, suffix = '') {
    if (!field.current) return
    let start = field.current.selectionStart, end = field.current.selectionEnd
    if (!suffix) { start = draft.body.lastIndexOf('\n', start - 1) + 1; end = start }
    const selected = draft.body.slice(start, end) || (suffix ? 'text' : '')
    const next = draft.body.slice(0, start) + prefix + selected + suffix + draft.body.slice(end)
    if (next.length > 24000) return
    update({ body: next }); focusRange(start + prefix.length, start + prefix.length + selected.length)
  }
  function annotate() {
    if (!field.current || !comment.trim()) return
    const { selectionStart: start, selectionEnd: end } = field.current
    if (end <= start) { setMessage('Select the passage to annotate in Document text.'); return }
    update({ comments: [...draft.comments, { quote: draft.body.slice(start, end), offset: start, comment: comment.trim() }] })
    setComment(''); setMessage('Annotation added.')
  }
  return <Artifact title="Document revision desk" workspace>
    <div className="fwt-actions"><Button variant="outline" size="sm" aria-pressed={!editing} onClick={() => setEditing(false)}>Read</Button>
      <Button variant="outline" size="sm" aria-pressed={editing} onClick={() => setEditing(true)}>Edit document</Button>
      <Button variant="outline" size="sm" onClick={() => saveFile('workshop-notes.md', '# ' + draft.title + '\n\n' + draft.body, 'text/markdown')}>Download Markdown</Button></div>
    {editing ? <>
      <label>Title<Input value={draft.title} maxLength={150} onChange={e => update({ title: e.target.value })} /></label>
      <div className="fwt-actions" role="group" aria-label="Text formatting">{[['Bold', '**', '**'], ['Italic', '*', '*'], ['Heading', '## ', ''], ['List item', '- ', '']].map(([label, prefix, suffix]) =>
        <Button key={label} variant="outline" size="sm" onMouseDown={e => e.preventDefault()} onClick={() => format(prefix, suffix)}>{label}</Button>)}</div>
      <label>Document text<Textarea ref={field} value={draft.body} rows={11} maxLength={24000} onChange={e => update({ body: e.target.value })} /></label>
      <form className="fwt-split" onSubmit={event => {
        event.preventDefault()
        if (!find) return
        const replaced = draft.body.replaceAll(find, () => replacement)
        if (replaced.length > 24000) { setMessage('The edited document would exceed 24,000 characters.'); return }
        const count = draft.body.split(find).length - 1
        update({ body: replaced }); setMessage(`Replaced ${count} ${count === 1 ? 'match' : 'matches'}.`)
      }}>
        <label>Find text<Input value={find} maxLength={500} onChange={event => setFind(event.target.value)} /></label>
        <label>Replace with<Input value={replacement} maxLength={500} onChange={event => setReplacement(event.target.value)} /></label>
        <Button variant="outline" size="sm" type="submit" disabled={!find}>Replace in document</Button>
      </form>
      <label>Annotation<Input value={comment} maxLength={500} placeholder="Comment on the selected passage" onChange={e => setComment(e.target.value)} /></label>
      <Button variant="outline" size="sm" disabled={!comment.trim() || draft.comments.length >= 100} onClick={annotate}>Add annotation</Button>
      <AssistantDraft instruction="Draft a concise document in Markdown with short headings and bullet lists. Respond with only the document body." apply={body => update({ body: body.slice(0, 24000) })} />
    </> : <article className="fwt-reading" aria-label="Document preview"><h4>{draft.title || 'Untitled'}</h4>{preview(draft.body)}</article>}
    {draft.comments.length ? <section className="fwt-box" aria-label="Document annotations">{draft.comments.map((note, i) => {
      const offset = anchor(draft.body, note)
      return <div key={i} className="fwt-annotation"><blockquote>{note.quote}</blockquote><p>{note.comment}</p>
        <div className="fwt-actions"><Button variant="outline" size="sm" disabled={offset < 0} onClick={() => { setEditing(true); focusRange(offset, offset + note.quote.length) }}>{offset < 0 ? 'Passage was edited' : 'Locate passage'}</Button>
          <Button variant="outline" size="sm" onClick={() => update({ comments: draft.comments.filter((_, j) => j !== i) })}>Resolve annotation</Button></div></div>
    })}</section> : null}
    <div className="fwt-actions"><Button variant="outline" size="sm" disabled={!changed} onClick={() => { setState(s => ({ ...s, history: [...s.history.slice(-49), s.draft] })); setMessage('Revision saved.') }}>Save revision</Button></div>
    <details className="fwt-box"><summary>History · {history.length} {history.length === 1 ? 'revision' : 'revisions'}</summary>
      <ol>{history.map((item, i) => <li key={i}><Button variant="outline" size="sm" onClick={() => { setState(s => ({ ...s, draft: item })); setMessage(`Restored revision ${i + 1}.`) }}>Restore revision {i + 1}</Button></li>)}</ol>
    </details>
    <p role="status">{message}</p>
  </Artifact>
}
