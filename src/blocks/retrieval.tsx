import { useId, useState } from 'react'
import type { FormEvent } from 'react'

const sources = [
  { id: 'orientation', title: 'Volunteer orientation', section: 'Intake · Note 04', excerpt: 'New volunteers attend a 30-minute orientation on the first Tuesday of each month. A coordinator schedules a follow-up after their first visit.' },
  { id: 'visits', title: 'Field visit checklist', section: 'Operations · Note 12', excerpt: 'Bring a charged recorder, confirm participant consent, and capture location and time before taking notes. Store photos separately from participant records.' },
  { id: 'handoff', title: 'Review and handoff', section: 'Planning · Note 19', excerpt: 'Reviewers check intake notes each Friday and mark unresolved questions. The project lead carries those questions into the Monday planning session.' },
]

export function RetrievalNotebook() {
  const queryId = useId()
  const [query, setQuery] = useState('volunteer')
  const [search, setSearch] = useState('volunteer')
  const [selected, setSelected] = useState<string | null>(sources[0].id)
  const terms = search.toLowerCase().split(/\W+/).filter(Boolean)
  const matches = sources.filter(source => {
    const text = `${source.title} ${source.excerpt}`.toLowerCase()
    return terms.length === 0 || terms.some(term => text.includes(term))
  })
  const selectedSource = matches.find(source => source.id === selected) ?? matches[0]

  function retrieve(event: FormEvent) {
    event.preventDefault()
    setSearch(query.trim())
    setSelected(null)
  }

  return <section className="fw-block" aria-label="Retrieval notebook demo">
    <header className="fwb-head"><h3>Intake notebook</h3><span>3 local documents</span></header>
    <div className="fwb-body">
      <form className="fwb-form fwb-first" onSubmit={retrieve}>
        <label htmlFor={queryId}>Search notebook</label>
        <div className="fwb-inline">
          <input id={queryId} value={query} onChange={event => setQuery(event.target.value)} />
          <button className="fwb-primary">Retrieve</button>
        </div>
      </form>
      <p className="fwb-status" role="status">{matches.length} {matches.length === 1 ? 'source' : 'sources'} found{search ? ` for “${search}”` : ''}.</p>
      {selectedSource ? <div className="fwb-split">
        <div>
          <h4>Sources</h4>
          <ol className="fwb-sources">
            {matches.map((source, index) => <li key={source.id}>
              <button type="button" aria-pressed={source.id === selectedSource.id} onClick={() => setSelected(source.id)}>
                <span className="fwb-meta">{index + 1}</span> {source.title}
              </button>
            </li>)}
          </ol>
        </div>
        <article className="fwb-message" aria-live="polite">
          <strong>{selectedSource.title}</strong>
          <p className="fwb-meta">{selectedSource.section}</p>
          <p>{selectedSource.excerpt}</p>
        </article>
      </div> : <p className="fwb-empty">Try “orientation”, “checklist” or “review”. Leave the search blank to browse every note.</p>}
    </div>
  </section>
}
