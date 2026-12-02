import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { useEffect, useRef, useState } from 'react'
import { Markdown } from '../free/licensed/markdown'
import { AssistantDraft } from '../artifact-patterns/assistant-draft'
import { Workbench, Field, Download } from './ui'

type Brief = { title: string; summary: string; actions: string; markdown?: string }
const initial: Brief = {
  title: 'Field brief: a quieter studio handoff',
  summary:
    'The print and binding teams meet at the same workbench each morning. A shared handoff sheet will make the first proof easier to find and keep open questions in one place.\n\nFor the first week, the duty editor will collect observations before the press starts. The team will review the results together on Friday.',
  actions:
    'Place the latest proof in the marked tray before opening.\nRecord one unresolved question beside each edition.\nReview the pilot with the incoming shift on Friday.',
}
function asMarkdown(brief: Brief) {
  if (brief.markdown !== undefined) return brief.markdown
  const items = brief.actions
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
  return (
    '# ' +
    (brief.title.trim() || 'Untitled brief') +
    '\n\n' +
    brief.summary.trim() +
    (items.length ? '\n\n## Next steps\n\n' + items.map((x) => '- [ ] ' + x).join('\n') : '') +
    '\n'
  )
}
const storageKey = 'fieldwork.artifacts.markdown-brief.v1'
function loadHistory(): { entries: Brief[]; cursor: number } {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (Array.isArray(value?.entries) && value.entries.length && value.entries.length <= 30 && Number.isInteger(value.cursor) && value.cursor >= 0 && value.cursor < value.entries.length &&
      value.entries.every((item: Brief) => item && [item.title, item.summary, item.actions].every(s => typeof s === 'string') && (item.markdown === undefined || typeof item.markdown === 'string'))) return value
  } catch { /* Start with the original brief when the device has no saved history. */ }
  return { entries: [initial], cursor: 0 }
}
function fromMarkdown(markdown: string): Brief {
  return { title: markdown.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? 'Untitled brief', summary: '', actions: '', markdown }
}
export function MarkdownBrief() {
  const [saved, setSaved] = useState(loadHistory)
  const { entries: history, cursor } = saved, brief = history[cursor]
  const [draft, setDraft] = useState(brief), [open, setOpen] = useState(true), [edit, setEdit] = useState(false),
    [notice, setNotice] = useState('')
  const readTicket = useRef(0)
  useEffect(() => () => { readTicket.current++ }, [])
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(saved)) } catch { /* Storage may be unavailable. */ } }, [saved])
  function restore(index: number) {
    readTicket.current++
    setSaved({ entries: history, cursor: index }); setEdit(false); setNotice('Revision ' + (index + 1) + ' restored.')
  }
  async function importMarkdown(file?: File) {
    const ticket = ++readTicket.current
    if (!file) return
    try {
      if (file.size > 96000) throw new Error('Use a Markdown file under 96 KB.')
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      if (ticket !== readTicket.current) return
      if (!text.trim() || text.includes('\0') || text.length > 24000) throw new Error('Use a Markdown document of 1 to 24,000 characters.')
      setDraft(fromMarkdown(text)); setEdit(true); setNotice('Review the imported Markdown, then save a revision.')
    } catch (failure) { if (ticket === readTicket.current) setNotice((failure as Error).message) }
  }
  const markdown = asMarkdown(brief),
    items = brief.actions
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)
  function start() {
    setOpen(true)
    setEdit(false)
    setNotice('')
  }
  function save() {
    if (!draft.title.trim() || (draft.markdown !== undefined && !draft.markdown.trim())) return
    const entries = [...history.slice(-29), draft]
    readTicket.current++
    setSaved({ entries, cursor: entries.length - 1 }); setEdit(false); setNotice('Revision ' + entries.length + ' saved locally.')
  }
  return (
    <Workbench>
      <div className={'art-paper-stage ' + (open ? 'is-open' : '')}>
        <aside className="art-paper-context">
          <small>Studio conversation</small>
          <p>Prepare a field brief for the incoming print shift.</p>
          <Button variant="outline" onClick={start}>Open brief</Button>
        </aside>
        {open && (
          <section className="art-artifact" aria-label="Document preview">
            <header className="art-artifact-head">
              <div>
                <strong>Text artifact</strong>
                <small>Revision {cursor + 1} · Markdown</small>
              </div>
              <Button variant="ghost"
                onClick={() => {
                  setOpen(false)
                  setEdit(false)
                }}
                aria-label="Close brief"
              >
                ×
              </Button>
            </header>
            {edit ? (
              <section className="art-brief-editor">
                <h2>Edit brief</h2>
                {draft.markdown !== undefined ? <Field title="Markdown document" maxLength={24000} value={draft.markdown} rows={12}
                  onChange={value => { readTicket.current++; setDraft(fromMarkdown(value)) }} /> : <><label>
                  Document title
                  <Input
                    value={draft.title}
                    maxLength={160}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  />
                </label>
                <Field
                  title="Summary"
                  value={draft.summary}
                  onChange={(summary) => setDraft({ ...draft, summary })}
                />
                <Field
                  title="Next steps, one per line"
                  value={draft.actions}
                  onChange={(actions) => setDraft({ ...draft, actions })}
                />
                </>}
                <div className="art-actions">
                  <Button variant="outline" className="art-primary" disabled={!draft.title.trim() || (draft.markdown !== undefined && !draft.markdown.trim())} onClick={save}>
                    Save revision
                  </Button>
                  <Button variant="outline" onClick={() => { readTicket.current++; setEdit(false); setNotice('') }}>Cancel edits</Button>
                </div>
              </section>
            ) : (
              <article className="art-paper">
                {brief.markdown !== undefined ? <Markdown text={brief.markdown} /> : <><h2>{brief.title}</h2>
                {items.length > 0 && (
                  <ul>
                    {items.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}
                {brief.summary.split(/\n\s*\n/).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}</>}
              </article>
            )}
            {!edit && (
              <div className="art-paper-tools">
                <div className="art-actions">
                  <Button variant="outline"
                    onClick={() => {
                      setDraft(brief)
                      setEdit(true)
                      setNotice('')
                    }}
                  >
                    Edit brief
                  </Button>
                  {brief.markdown === undefined ? <Button variant="outline" onClick={() => { setDraft(fromMarkdown(markdown)); setEdit(true); setNotice('') }}>Edit Markdown</Button> : null}
                  <Download
                    label="Download Markdown"
                    name="field-notes.md"
                    text={markdown}
                    mime="text/markdown"
                  />
                  {cursor > 0 && (
                    <Button variant="outline"
                      onClick={() => restore(cursor - 1)}
                    >
                      Restore previous
                    </Button>
                  )}
                </div>
                <details><summary>Import and revision history</summary><div className="art-brief-history">
                  <label>Open Markdown file<input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void importMarkdown(file) }} /></label>
                  <label>Saved revision<select value={cursor} onChange={event => restore(Number(event.target.value))}>{history.map((item, i) => <option key={i} value={i}>{i + 1}. {item.title}</option>)}</select></label>
                  <AssistantDraft instruction="Write a field brief as Markdown with a # title, short paragraphs and actionable bullet points. Respond with the Markdown document only."
                    apply={value => { setDraft(fromMarkdown(value)); setEdit(true); setNotice('Review the model draft, then save a revision.') }} />
                </div></details>
                <details>
                  <summary>Markdown source</summary>
                  <pre>{markdown}</pre>
                </details>

              </div>
            )}
            {notice && <small role="status" className="art-brief-notice">{notice}</small>}
          </section>
        )}
      </div>
    </Workbench>
  )
}
