import { Button } from '../ui/button'
import { useEffect, useId, useRef, useState } from 'react'
import { Field, Workbench, Download } from './ui'
import { readSourceDocument } from './source-document'

export function DocumentExtract() {
  const [text, setText] = useState(
    'Workspace A1\nThe studio opens at 08:30.\nContact studio@example.com for access.\nA second session begins at 14:15.',
  )
  const [mode, setMode] = useState('times')
  const [message, setMessage] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [pages, setPages] = useState<number[]>([]), [fileLabel, setFileLabel] = useState(''), [busy, setBusy] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const sequence = useRef(0)
  useEffect(() => () => controller.current?.abort(), [])
  const id = useId()
  const patterns: Record<string, RegExp> = {
    times: /\b(?:[01]\d|2[0-3]):[0-5]\d\b/g,
    email: /[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}/g,
    dates: /\b\d{4}-\d{2}-\d{2}\b/g,
    money: /(?:[$€£]\s?\d+(?:,\d{3})*(?:\.\d{2})?)/g,
  }
  const occurrences = text.split(/\r?\n/).flatMap((line, i) =>
    [...line.matchAll(patterns[mode])].filter(match => mode !== 'dates' || (Number.isFinite(Date.parse(match[0])) && new Date(match[0]).toISOString().slice(0, 10) === match[0])).map(match =>
      ({ value: match[0], line: i + 1, column: match.index! + 1, page: pages[i] ?? null, text: line })))
  const results = [...new Set(occurrences.map(match => match.value))]
  async function load(file?: File) {
    controller.current?.abort()
    const ticket = ++sequence.current
    if (!file) { setBusy(false); return }
    const run = new AbortController(); controller.current = run
    setBusy(true); setMessage('Reading ' + file.name)
    try {
      const data = await readSourceDocument(file, run.signal, message => { if (ticket === sequence.current) setMessage(message) })
      if (ticket !== sequence.current) return
      setText(data.text); setPages(data.pages); setFileLabel(file.name); setSelected(null); setMessage(file.name + (data.scanned ? ' · OCR on ' + data.scanned + ' page(s)' : ''))
    } catch (failure) {
      if (ticket === sequence.current) setMessage(run.signal.aborted ? 'Import canceled.' : (failure as Error).message || 'Could not read this file.')
    } finally { if (ticket === sequence.current) setBusy(false) }
  }

  return (
    <Workbench>
      <div className="art-compare">
        <section className="art-pane" aria-label="Source document">
          <h2>Source document</h2>
          <label>
            Open a text, Markdown or PDF file
            <input
              type="file"
              accept=".txt,.md,.pdf,text/plain,text/markdown,application/pdf"
              onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void load(file) }}
            />
          </label>
          {busy ? <Button variant="outline" onClick={() => controller.current?.abort()}>Cancel import</Button> : null}
          {message ? <small role="status">{message}</small> : null}
          <Field
            title="Document"
            value={text}
            maxLength={60000}
            onChange={(next) => {
              sequence.current += 1; controller.current?.abort(); setBusy(false); setPages([]); setFileLabel('')
              setText(next)
              setMessage('')
            }}
          />
          <div className="art-field">
            <label htmlFor={id}>Extract</label>
            <select
              id={id}
              value={mode}
              onChange={(event) => {
                setMode(event.currentTarget.value)
                setSelected(null)
              }}
            >
              <option value="times">24-hour times</option>
              <option value="email">Email addresses</option><option value="dates">ISO dates</option><option value="money">Currency amounts</option>
            </select>
          </div>
        </section>
        <section className="art-pane" aria-label="Document matches">
          <h2>Matches</h2>
          <p role="status">{results.length} unique matches</p>
          {results.length ? (
            <ul className="art-matches">
              {results.map((value) => (
                <li key={value}>
                  <Button variant="ghost"
                    aria-label={'Inspect ' + value}
                    aria-pressed={selected === value}
                    onClick={() => setSelected(value)}
                  >
                    {value}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <small>Nothing matched this field.</small>
          )}
          {selected && results.includes(selected) && (
            <section className="art-extract-evidence" aria-label="Matching source lines">
              <h3>Source evidence</h3>
              {text.split(/\r?\n/).map((line, i) =>
                line.includes(selected) ? (
                  <p key={i}>
                    <small>{pages[i] ? 'Page ' + pages[i] + ' · ' : ''}Line {i + 1}</small>
                    {line.split(selected).map((part, j) => (
                      <span key={j}>
                        {j > 0 && <mark>{selected}</mark>}
                        {part}
                      </span>
                    ))}
                  </p>
                ) : null,
              )}
            </section>
          )}
          <Download label="Export evidence JSON" text={results.length ? JSON.stringify({ document: fileLabel || 'Edited text', mode, occurrences }, null, 2) : ''} name="source-evidence.json" mime="application/json" />
          <Download label="Download matches" text={results.join('\n')} name="matches.txt" />
        </section>
      </div>
    </Workbench>
  )
}
