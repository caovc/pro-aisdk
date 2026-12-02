import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { useRef, useState } from 'react'
import { Download, Field, Workbench } from './ui'
import { chunkText } from './data'
import { benchmark, readVectors, scoreChunks } from './vector-search'
const seed =
  'At the edge of the orchard, a narrow bridge crosses the stream. Volunteers inspect its footings on Mondays.\n\nThe workshop opens each morning at eight. Maps and sample notebooks are stored beside the entrance.\n\nDuring the spring survey, volunteers record the water level in a field log and plant herbs along the path.'
const samples = ['Workshop opening', 'Water level', 'Narrow bridge']
export function ChunkInspector() {
  const [text, setText] = useState(seed),
    [width, setWidth] = useState(88),
    [draft, setDraft] = useState('Where is the water level recorded?'),
    [query, setQuery] = useState(''),
    [showAll, setShowAll] = useState(false)
  const [model, setModel] = useState<ReturnType<typeof readVectors> | null>(null)
  const [method, setMethod] = useState('lexical'), [fileName, setFileName] = useState(''), [error, setError] = useState('')
  const [labels, setLabels] = useState(JSON.stringify([
    { query: 'water level', passage: 'water level' }, { query: 'bridge footings', passage: 'bridge' }, { query: 'workshop opening', passage: 'workshop' },
  ], null, 2))
  const [bench, setBench] = useState<ReturnType<typeof benchmark> | null>(null)
  const importTicket = useRef(0)
  const engine = method === 'vectors' ? model : null
  async function importVectors(file?: File) {
    const ticket = ++importTicket.current
    if (!file) return
    try {
      if (file.size > 2_000_000) throw new Error('Use a word-vector text file up to 2 MB.')
      const parsed = readVectors(await file.text())
      if (ticket !== importTicket.current) return
      setModel(parsed); setFileName(file.name); setMethod('vectors'); setError(''); setBench(null)
    } catch (failure) { if (ticket === importTicket.current) setError((failure as Error).message) }
  }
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
          <small>{Math.min(...groups.map(g => g.chunks.length))}–{Math.max(...groups.map(g => g.chunks.length))} chunks · {engine ? 'word vectors' : 'TF–IDF'}</small>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run(draft)
          }}
        >
          <label>
            <span className="art-sr-only">Search terms</span>
            <Input value={draft} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <Button type="submit" aria-label="Compare chunks" title="Compare chunks" className="art-primary art-query-submit" disabled={!draft.trim() || !text.trim()}>
            <span aria-hidden="true">↑</span>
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
        <Field title="Source text" value={text} onChange={value => { setText(value); setBench(null) }} />
        <label>
          Maximum characters per chunk · {width}
          <input
            type="range"
            min={32}
            max={180}
            value={width}
            onChange={(e) => { setWidth(e.target.valueAsNumber); setBench(null) }}
          />
        </label>
        <label>Ranking method<select value={method} onChange={e => { setMethod(e.target.value); setBench(null) }}><option value="lexical">TF–IDF cosine</option><option value="vectors" disabled={!model}>Imported word vectors</option></select></label>
        <label>Import word vectors<input type="file" accept=".vec,.txt,text/plain" onChange={e => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ''; void importVectors(file) }} /></label>
        {model ? <small>{fileName} · {model.vectors.size} tokens × {model.width} dimensions</small> : null}
        <details><summary>Retrieval benchmark</summary>
          <Field title="Labeled queries (JSON)" rows={5} value={labels} onChange={value => { setLabels(value); setBench(null) }} />
          <Button variant="outline" onClick={() => { try { setBench(benchmark(groups, labels, engine)); setError('') } catch (failure) { setError((failure as Error).message); setBench(null) } }}>Score strategies</Button>
          {bench ? <div className="art-benchmark" role="region" aria-label="Benchmark results">
            {bench.map(row => <p key={row.strategy}><strong>{row.strategy}</strong> · {row.topOne}/{row.queries.length} top result · MRR {row.mrr.toFixed(2)}</p>)}
            <Download label="Export benchmark JSON" name="chunk-benchmark.json" mime="application/json" text={JSON.stringify({ method, vectors: engine ? fileName : null, results: bench }, null, 2)} />
          </div> : null}
        </details>
        {error ? <p className="art-error" role="alert">{error}</p> : null}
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
              const ranked = scoreChunks(group.chunks, query, engine)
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
