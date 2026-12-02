import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useState } from 'react'
import { Field, Workbench } from './ui'
import { chunkText, rankChunks } from './data'
const seed =
  'At the edge of the orchard, a narrow bridge crosses the stream. Volunteers inspect its footings on Mondays.\n\nThe workshop opens each morning at eight. Maps and sample notebooks are stored beside the entrance.\n\nDuring the spring survey, volunteers record the water level in a field log and plant herbs along the path.'
const samples = ['Workshop opening', 'Water level', 'Narrow bridge']
export function ChunkInspector() {
  const [text, setText] = useState(seed),
    [width, setWidth] = useState(88),
    [draft, setDraft] = useState('Where is the water level recorded?'),
    [query, setQuery] = useState(''),
    [showAll, setShowAll] = useState(false)
  const groups = [
    { name: 'Fixed width', chunks: chunkText(text, width, false) },
    { name: 'Word boundaries', chunks: chunkText(text, width, true) },
    { name: 'Paragraph breaks', chunks: text.split(/\n\s*\n/).filter((x) => x.trim()) },
  ]
  function run(q: string) {
    setDraft(q)
    setQuery(q.trim())
    setShowAll(false)
  }
  return (
    <Workbench>
      <header className="art-lead">
        <span className="art-symbol" aria-hidden="true">
          ⌁
        </span>
        <div>
          <h2>Chunk strategy comparison</h2>
          <p>Search one field document using three chunking strategies.</p>
        </div>
      </header>
      <section className="art-query-box">
        <div className="art-pane-head">
          <strong>Orchard field notes</strong>
          <small>{Array.from(text).length} characters · local TF–IDF</small>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run(draft)
          }}
        >
          <label>
            Search terms
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <Button type="submit" className="art-primary" disabled={!draft.trim() || !text.trim()}>
            Compare chunks
          </Button>
        </form>
        <div className="art-actions" aria-label="Example searches">
          {samples.map((s) => (
            <Button variant="ghost" key={s} onClick={() => run(s)} aria-pressed={query === s}>
              {s}
            </Button>
          ))}
        </div>
      </section>
      <details className="art-settings">
        <summary>Document and chunk settings</summary>
        <Field title="Source text" value={text} onChange={setText} />
        <label>
          Maximum characters per chunk · {width}
          <input
            type="range"
            min={32}
            max={180}
            value={width}
            onChange={(e) => setWidth(e.target.valueAsNumber)}
          />
        </label>
      </details>
      {query && (
        <>
          <div className="art-pane-head">
            <h3>Retrieval results</h3>
            <Button variant="outline" onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Show top matches' : 'Show all chunks'}
            </Button>
          </div>
          <div className="art-compare art-compare-chunks">
            {groups.map((group) => {
              const ranked = rankChunks(group.chunks, query)
              return (
                <section className="art-pane art-chunks" key={group.name} aria-label={group.name}>
                  <h2>{group.name}</h2>
                  <small>{group.chunks.length} chunks</small>
                  {ranked.length ? (
                    <ol>
                      {ranked.slice(0, showAll ? ranked.length : 1).map((r) => (
                        <li key={r.index}>
                          <small>
                            Chunk {r.index + 1} · cosine {r.score.toFixed(2)}
                          </small>
                          {r.chunk}
                          <small>
                            {r.matched.length ? 'Matched ' + r.matched.join(', ') : 'No shared words'}
                          </small>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p>No source text.</p>
                  )}
                </section>
              )
            })}
          </div>
        </>
      )}
    </Workbench>
  )
}
