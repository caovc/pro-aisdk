import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { findSources, sources } from './notebook'

const prompts = ['When is orientation?', 'What should I bring to a field visit?', 'How are notes handed off?']

export function RetrievalNotebook() {
  const queryId = useId()
  const [query, setQuery] = useState('volunteer')
  const [search, setSearch] = useState('volunteer')
  const [selected, setSelected] = useState<string | null>(sources[0].id)
  const matches = findSources(search)
  const selectedSource = matches.find(source => source.id === selected) ?? matches[0]

  function runSearch(value: string) {
    setQuery(value)
    setSearch(value.trim())
    setSelected(null)
  }

  function retrieve(event: FormEvent) {
    event.preventDefault()
    runSearch(query)
  }

  return <section className="fw-block" aria-label="Retrieval notebook demo">
    <header className="fwb-head"><h3>Intake notebook</h3><span>3 local documents</span></header>
    <div className="fwb-body fwb-inquiry">
      {search ? <div className="fwb-message fwb-user"><strong>Notebook query</strong><p>{search}</p></div> : null}
      <p className="fwb-status" role="status">{matches.length} {matches.length === 1 ? 'source' : 'sources'} found{search ? ` for “${search}”` : ''}.</p>
      {selectedSource ? <>
        <article className="fwb-message" aria-live="polite">
          <strong>{selectedSource.title}</strong>
          <p className="fwb-meta">{selectedSource.section}</p>
          <p>{selectedSource.excerpt}</p>
        </article>
        <details className="fwb-evidence" key={search} open>
          <summary>Sources used · {matches.length}</summary>
          <ol className="fwb-sources">
            {matches.map((source, index) => <li key={source.id}>
              <button type="button" aria-pressed={source.id === selectedSource.id} onClick={() => setSelected(source.id)}>
                <span className="fwb-meta">{index + 1}</span> {source.title}
              </button>
            </li>)}
          </ol>
        </details>
      </> : <p className="fwb-empty">No notebook excerpt matched this query. Try a different word, or clear the search to browse every note.</p>}
      <form className="fwb-form" onSubmit={retrieve}>
        <div className="fwb-actions" aria-label="Example notebook queries">
          {prompts.map(prompt => <button type="button" key={prompt} onClick={() => runSearch(prompt)}>{prompt}</button>)}
        </div>
        <label htmlFor={queryId}>Search notebook</label>
        <div className="fwb-inline">
          <input id={queryId} value={query} onChange={event => setQuery(event.target.value)} />
          <button className="fwb-primary">Retrieve</button>
        </div>
      </form>
    </div>
  </section>
}
