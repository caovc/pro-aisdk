import { useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { findSources, sources } from './notebook'

const prompts = ['When is orientation?', 'What should I bring to a field visit?', 'How are notes handed off?']

function NotebookAnswer({ query }: { query: string }) {
  const matches = findSources(query)
  const [selected, setSelected] = useState<string>()
  const sourcesPanel = useRef<HTMLDetailsElement>(null)
  const selectedSource = matches.find(source => source.id === selected) ?? matches[0]

  function inspect(id: string) {
    setSelected(id)
    if (sourcesPanel.current) sourcesPanel.current.open = true
  }

  return <article className="fwb-notebook-exchange">
    <div className="fwb-message fwb-user"><strong>Notebook query</strong><p>{query || 'Browse all notes'}</p></div>
    <div className="fwb-notebook-reply">
      {selectedSource ? <>
        <details className="fwb-evidence fwb-source-panel" ref={sourcesPanel}>
          <summary>Sources used · {matches.length}</summary>
          <ol className="fwb-sources">
            {matches.map((source, index) => <li key={source.id}>
              <button type="button" aria-pressed={source.id === selectedSource.id} onClick={() => setSelected(source.id)}>
                <span className="fwb-meta">{index + 1}</span> {source.title}
              </button>
            </li>)}
          </ol>
          <div className="fwb-source-detail" aria-live="polite"><strong>{selectedSource.title}</strong>
            <p className="fwb-meta">{selectedSource.section}</p><p>{selectedSource.excerpt}</p></div>
        </details>
        {matches.map((source, index) => <p className="fwb-cited-excerpt" key={source.id}>
          {source.excerpt}{' '}
          <button type="button" className="fwb-citation" aria-label={`Inspect source ${index + 1}: ${source.title}`}
            onClick={() => inspect(source.id)}>{index + 1}</button>
        </p>)}
      </> : <p className="fwb-empty">No notebook excerpt matched this query. Try a different word, or clear the search to browse every note.</p>}
    </div>
  </article>
}

export function RetrievalNotebook() {
  const queryId = useId()
  const [query, setQuery] = useState(prompts[0])
  const [exchanges, setExchanges] = useState([prompts[0]])
  const current = exchanges.at(-1) ?? ''
  const count = findSources(current).length

  function runSearch(value: string) {
    setQuery(value)
    setExchanges(items => [...items, value.trim()])
  }

  function retrieve(event: FormEvent) {
    event.preventDefault()
    runSearch(query)
  }

  return <section className="fw-block fwb-notebook" aria-label="Retrieval notebook demo">
    <header className="fwb-head"><h3>Intake notebook</h3><span>{sources.length} local documents</span></header>
    <div className="fwb-body fwb-inquiry">
      <div className="fwb-notebook-stage">
        {exchanges.length > 1 ? <details className="fwb-evidence fwb-past-queries"><summary>Earlier questions · {exchanges.length - 1}</summary>
          {exchanges.slice(0, -1).map((item, index) => <NotebookAnswer key={index} query={item} />)}</details> : null}
        <NotebookAnswer key={exchanges.length} query={current} />
        <p className="fwb-status" role="status">{count} {count === 1 ? 'source' : 'sources'} found{current ? ` for “${current}”` : ''}.</p>
      </div>
      <form className="fwb-form fwb-chat-composer" onSubmit={retrieve}>
        <div className="fwb-actions fwb-inquiry-prompts" aria-label="Example notebook queries">
          {prompts.map(prompt => <button type="button" key={prompt} onClick={() => runSearch(prompt)}>{prompt}</button>)}
        </div>
        <label htmlFor={queryId}>Search notebook</label>
        <div className="fwb-inline">
          <input id={queryId} value={query} maxLength={220} onChange={event => setQuery(event.target.value)} />
          <button className="fwb-primary">Retrieve</button>
        </div>
      </form>
    </div>
  </section>
}
