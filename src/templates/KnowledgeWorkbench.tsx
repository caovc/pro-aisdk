import { useState } from 'react'
import { Template } from './common'
type Source = { name: string; body: string }
type Passage = { source: string; sentence: string; index: number; matches: string[] }
const initial: Source[] = [
  {
    name: 'Studio handbook',
    body: 'The print room opens at noon on Tuesdays. Aprons hang beside the south entrance. Book the etching press at reception.',
  },
]
const ignored = new Set(['the', 'what', 'which', 'when', 'does', 'that', 'are', 'and', 'for', 'how'])
function passages(s: Source) {
  return s.body
    .split(/(?<=[.!?])\s+|\n+/)
    .map((x) => x.trim())
    .filter(Boolean)
}
function rank(sources: Source[], query: string) {
  const tokens = [...new Set(query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])].filter(
    (w) => w.length > 1 && !ignored.has(w),
  )
  return sources
    .flatMap((s) =>
      passages(s).map((sentence, index) => ({
        source: s.name,
        sentence,
        index,
        matches: tokens.filter((w) => sentence.toLowerCase().includes(w)),
      })),
    )
    .filter((p) => p.matches.length)
    .sort((a, b) => b.matches.length - a.matches.length)
    .slice(0, 3)
}
export function KnowledgeWorkbench() {
  const [sources, setSources] = useState(initial),
    [name, setName] = useState(''),
    [body, setBody] = useState(''),
    [query, setQuery] = useState('When does the print room open?')
  const [result, setResult] = useState<Passage[] | null>(null),
    [reference, setReference] = useState<{ source: string; index?: number } | null>(null),
    [error, setError] = useState('')
  const active = sources.find((s) => s.name === reference?.source)
  function add() {
    const source = { name: name.trim(), body: body.trim() }
    setSources((v) => [...v, source])
    setBody('')
    setName('')
    setResult(null)
    setReference({ source: source.name })
    setError('')
  }
  return (
    <Template title="Reference shelf" label="Knowledge workbench">
      <div className="lab-config">
        <section>
          <div className="lab-sources">
            <div className="lab-heading">
              <h4>Knowledge base</h4>
              <small>{sources.length} indexed</small>
            </div>
            {sources.map((s) => (
              <button
                key={s.name}
                className="lab-row"
                aria-pressed={active?.name === s.name}
                onClick={() => setReference({ source: s.name })}
              >
                {s.name}
                <small>{passages(s).length} passages</small>
              </button>
            ))}
            <label>
              Import text file
              <input
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  setError('')
                  if (file.size > 100000) {
                    setError('Choose a file under 100 KB.')
                    return
                  }
                  try {
                    setBody(await file.text())
                    setName(file.name)
                  } catch {
                    setError('The file could not be read.')
                  }
                }}
              />
            </label>
            {error && <p role="alert">{error}</p>}
          </div>
          <div className="lab-pane">
            <label>
              Document name
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label>
              Document text
              <textarea value={body} onChange={(e) => setBody(e.target.value)} />
            </label>
            <button
              disabled={!name.trim() || !body.trim() || sources.some((s) => s.name === name.trim())}
              onClick={add}
            >
              Index document
            </button>
          </div>
        </section>
        <aside className="lab-test">
          <h4>Test retrieval</h4>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setResult(rank(sources, query))
              setReference(null)
            }}
          >
            <label>
              Question
              <input
                aria-label="Question"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setResult(null)
                  setReference(null)
                }}
              />
            </label>
            <button className="lab-primary" disabled={!query.trim()}>
              Retrieve passages
            </button>
          </form>
          {result && (
            <div aria-live="polite">
              {result.length ? (
                result.map((r) => (
                  <blockquote key={r.source + r.index}>
                    <p>{r.sentence}</p>
                    <button
                      className="lab-cite"
                      aria-label={'Inspect citation ' + r.source + ', passage ' + (r.index + 1)}
                      onClick={() => setReference({ source: r.source, index: r.index })}
                    >
                      [{r.source}]
                    </button>
                    <small> · Passage {r.index + 1}</small>
                  </blockquote>
                ))
              ) : (
                <p>No matching passages. Try a word from the documents.</p>
              )}
            </div>
          )}
        </aside>
      </div>
      {active && (
        <section className="lab-bottom lab-source-reader" aria-label="Source reader">
          <div className="lab-heading">
            <div>
              <small>Indexed source</small>
              <h4>{active.name}</h4>
            </div>
            <button onClick={() => setReference(null)}>Close source</button>
          </div>
          <ol>
            {passages(active).map((sentence, i) => (
              <li key={i} data-cited={reference?.index === i}>
                {reference?.index === i ? <mark>{sentence}</mark> : sentence}
              </li>
            ))}
          </ol>
          {reference?.index !== undefined && (
            <small>
              Matched terms:{' '}
              {result
                ?.find((r) => r.source === active.name && r.index === reference.index)
                ?.matches.join(', ')}
            </small>
          )}
        </section>
      )}
    </Template>
  )
}
