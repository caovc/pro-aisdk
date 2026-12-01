import { useState } from 'react'
import { Field, Workbench } from './ui'
import { chunkText } from './data'

const seed = 'At the edge of the orchard, a narrow bridge crosses the stream.\n\nThe workshop opens every morning at eight.\n\nVolunteers take turns recording the water level and planting herbs along the path.'
const querySamples = ['Workshop opening', 'Water level', 'Narrow bridge']

function words(text: string) {
  return new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
}

export function ChunkInspector() {
  const [text, setText] = useState(seed)
  const [width, setWidth] = useState(72)
  const [query, setQuery] = useState('')
  const terms = [...words(query)]
  const strategies = [
    { name: 'Fixed width', chunks: chunkText(text, width, false) },
    { name: 'Word boundaries', chunks: chunkText(text, width, true) },
    { name: 'Paragraph breaks', chunks: text.split(/\n\s*\n/).filter((paragraph) => paragraph.trim()) },
  ]
  return <Workbench>
    <section className="art-pane" aria-label="Chunking inputs">
      <h2>Document and query</h2>
      <Field title="Source text" value={text} onChange={setText} />
      <label>Maximum characters per chunk · {width}<input type="range" min="32" max="180" value={width} onChange={(event) => setWidth(event.currentTarget.valueAsNumber)} /></label>
      <label>Search terms<input value={query} onChange={(event) => setQuery(event.currentTarget.value)} /></label>
      <div className="art-actions" role="group" aria-label="Example searches">
        {querySamples.map((sample) => <button key={sample} aria-pressed={query === sample} onClick={() => setQuery(sample)}>{sample}</button>)}
      </div>
      <small>Search ranks each strategy by shared words.</small>
    </section>
    <div className="art-compare art-compare-chunks">
      {strategies.map(({ name, chunks }) => {
        const ranked = chunks.map((chunk, index) => {
          const available = words(chunk)
          return { chunk, index, matches: terms.filter((term) => available.has(term)).length }
        }).sort((left, right) => right.matches - left.matches || left.index - right.index)
        return <section className="art-pane art-chunks" key={name} aria-label={name}>
          <h2>{name}</h2><small>{chunks.length} chunks</small>
          {ranked.length ? <ol>{ranked.map(({ chunk, index, matches }) => <li key={index}>
            {terms.length ? <small>{matches} / {terms.length} terms · Chunk {index + 1}</small> : null}
            {chunk}
          </li>)}</ol> : <p>No source text.</p>}
        </section>
      })}
    </div>
  </Workbench>
}
