import { Button } from '../ui/button'
import { useId, useRef, useState } from 'react'
import { Field, Workbench, Download } from './ui'

export function DocumentExtract() {
  const [text, setText] = useState(
    'Workspace A1\nThe studio opens at 08:30.\nContact studio@example.com for access.\nA second session begins at 14:15.',
  )
  const [mode, setMode] = useState('times')
  const [message, setMessage] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const sequence = useRef(0)
  const id = useId()
  const results = [
    ...new Set(
      text.match(
        mode === 'email' ? /[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}/g : /\b(?:[01]\d|2[0-3]):[0-5]\d\b/g,
      ) ?? [],
    ),
  ]

  async function load(file?: File) {
    const ticket = ++sequence.current
    if (!file) return
    if (file.size > 24000) {
      setMessage('Choose a text file under 24 KB.')
      return
    }
    try {
      const value = await file.text()
      if (ticket !== sequence.current) return
      if (value.includes('\u0000') || value.length > 12000) {
        setMessage('Use a text document of up to 12,000 characters.')
        return
      }
      setText(value)
      setMessage(file.name)
    } catch {
      if (ticket === sequence.current) setMessage('Could not read this file.')
    }
  }

  return (
    <Workbench>
      <div className="art-compare">
        <section className="art-pane" aria-label="Source document">
          <h2>Source document</h2>
          <label>
            Open a text or Markdown file
            <input
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              onChange={(event) => void load(event.currentTarget.files?.[0])}
            />
          </label>
          {message ? <small role="status">{message}</small> : null}
          <Field
            title="Document"
            value={text}
            onChange={(next) => {
              sequence.current += 1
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
              <option value="email">Email addresses</option>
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
                    <small>Line {i + 1}</small>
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
          <Download label="Download matches" text={results.join('\n')} name="matches.txt" />
        </section>
      </div>
    </Workbench>
  )
}
