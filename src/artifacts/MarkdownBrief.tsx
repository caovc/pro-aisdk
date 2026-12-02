import { useState } from 'react'
import { Workbench, Field, Download } from './ui'

type Brief = { title: string; summary: string; actions: string }
const initial: Brief = {
  title: 'Field brief: a quieter studio handoff',
  summary:
    'The print and binding teams meet at the same workbench each morning. A shared handoff sheet will make the first proof easier to find and keep open questions in one place.\n\nFor the first week, the duty editor will collect observations before the press starts. The team will review the results together on Friday.',
  actions:
    'Place the latest proof in the marked tray before opening.\nRecord one unresolved question beside each edition.\nReview the pilot with the incoming shift on Friday.',
}
function asMarkdown(brief: Brief) {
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
export function MarkdownBrief() {
  const [brief, setBrief] = useState(initial),
    [history, setHistory] = useState<Brief[]>([initial]),
    [draft, setDraft] = useState(initial),
    [open, setOpen] = useState(true),
    [edit, setEdit] = useState(false),
    [notice, setNotice] = useState('')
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
    if (!draft.title.trim()) return
    setBrief(draft)
    setHistory([...history, draft])
    setEdit(false)
    setNotice('Revision ' + (history.length + 1) + ' saved locally.')
  }
  return (
    <Workbench>
      <div className={'art-paper-stage ' + (open ? 'is-open' : '')}>
        <aside className="art-paper-context">
          <small>Studio conversation</small>
          <p>Prepare a field brief for the incoming print shift.</p>
          <button onClick={start}>Open brief</button>
        </aside>
        {open && (
          <section className="art-artifact" aria-label="Document preview">
            <header className="art-artifact-head">
              <div>
                <strong>Text artifact</strong>
                <small>Revision {history.length} · Markdown</small>
              </div>
              <button
                onClick={() => {
                  setOpen(false)
                  setEdit(false)
                }}
                aria-label="Close brief"
              >
                ×
              </button>
            </header>
            {edit ? (
              <section className="art-brief-editor">
                <h2>Edit brief</h2>
                <label>
                  Document title
                  <input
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
                <div className="art-actions">
                  <button className="art-primary" disabled={!draft.title.trim()} onClick={save}>
                    Save revision
                  </button>
                  <button onClick={() => setEdit(false)}>Cancel edits</button>
                </div>
              </section>
            ) : (
              <article className="art-paper">
                <h2>{brief.title}</h2>
                {items.length > 0 && (
                  <ul>
                    {items.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                )}
                {brief.summary.split(/\n\s*\n/).map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </article>
            )}
            {!edit && (
              <div className="art-paper-tools">
                <div className="art-actions">
                  <button
                    onClick={() => {
                      setDraft(brief)
                      setEdit(true)
                      setNotice('')
                    }}
                  >
                    Edit brief
                  </button>
                  <Download
                    label="Download Markdown"
                    name="field-notes.md"
                    text={markdown}
                    mime="text/markdown"
                  />
                  {history.length > 1 && (
                    <button
                      onClick={() => {
                        const next = history.slice(0, -1)
                        setHistory(next)
                        setBrief(next[next.length - 1])
                        setNotice('Previous revision restored.')
                      }}
                    >
                      Restore previous
                    </button>
                  )}
                </div>
                <details>
                  <summary>Markdown source</summary>
                  <pre>{markdown}</pre>
                </details>
                {notice && <small role="status">{notice}</small>}
              </div>
            )}
          </section>
        )}
      </div>
    </Workbench>
  )
}
