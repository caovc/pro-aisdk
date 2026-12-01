import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { catalog, groups, type CatalogEntry } from './library'
import Gallery from './Gallery'
import references from 'virtual:gallery-references'
import publicPreviews from 'virtual:public-previews'
import './site.css'

const repo = 'https://github.com/caovc/pro-aisdk'
const notesRoute = 'project-notes'
const ProjectNotes = lazy(() => import('./ProjectNotes'))
const readRoute = () => location.hash.slice(1) || 'library'

function LibraryIndex({ route, open, close }: { route: string; open: boolean; close: () => void }) {
  const [query, setQuery] = useState('')
  const pane = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const selected = pane.current?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!pane.current || !selected || pane.current.clientHeight === 0) return
    const box = pane.current.getBoundingClientRect()
    const item = selected.getBoundingClientRect()
    if (item.top < box.top || item.bottom > box.bottom) pane.current.scrollTop += item.top - box.top - 72
  }, [route, open])
  const search = query.trim().toLowerCase()
  const visible = groups.map(group => ({
    ...group, entries: group.entries.filter(entry => entry.title.toLowerCase().includes(search)),
  }))
  return <aside ref={pane} id="detail-index" className={'index ' + (open ? 'shown' : '')} aria-label="Library index">
    <label className="query-field"><i className="search-icon" aria-hidden="true"/><input type="search" aria-label="Filter library"
      placeholder="Filter library…" value={query} onChange={event => setQuery(event.target.value)} /></label>
    {visible.filter(group => group.entries.length).map(group => <section key={group.title}>
      <h2>{group.title} <small>{group.entries.length}</small></h2>
      {group.entries.map(entry => <a key={entry.id} href={'#' + entry.id}
        aria-current={route === entry.id ? 'page' : undefined} onClick={close}>{entry.title}</a>)}
    </section>)}
    {!visible.some(group => group.entries.length) && <p>No matching entries.</p>}
  </aside>
}

function Example({ entry }: { entry: CatalogEntry }) {
  const [tab, setTab] = useState('Preview')
  const referencePages = references[entry.id] ?? []
  const source = repo + '/tree/main/src/' + entry.directory
  const group = groups.find(group => group.title === entry.group)!
  const next = group.entries[group.entries.findIndex(item => item.id === entry.id) + 1]
  return <main className="detail-main">
    <div className="crumb"><a href="#library">Library</a><span aria-hidden="true">/</span>{entry.group}</div>
    <h1>{entry.title}</h1>
    <p className="lede">{entry.description}</p>
    <div className="demo-frame">
      <div className="demo-toolbar">
        <div className="view-switch">{['Preview', 'Usage'].map(name =>
          <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}</div>
        <div className="example-links">
          {referencePages.length > 0 && <details><summary>Compare</summary><div>
            {publicPreviews[entry.id] && <a href={publicPreviews[entry.id]} target="_blank" rel="noreferrer">Public catalog image ↗</a>}
            {referencePages.map(page => <a key={page.url} href={page.url} target="_blank" rel="noreferrer">{page.label} ↗</a>)}
          </div></details>}
          <a href={source}>Source ↗</a>
        </div>
      </div>
      <div className="preview" hidden={tab !== 'Preview'}><entry.Demo /></div>
      {tab === 'Usage' && <section className="use"><h2>Usage</h2>
        <pre>{entry.usage || 'Open the source directory for the implementation.'}</pre>
        <a href={source}>Browse source <i className="external-icon" aria-hidden="true"/></a></section>}
    </div>
    <div className="detail-links"><a href="#project-notes">Coverage ledger</a>{next && <a href={'#' + next.id}>{next.title} →</a>}</div>
  </main>
}

function App() {
  const [route, setRoute] = useState(readRoute)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [topic, setTopic] = useState('')
  const galleryScroll = useRef(0)
  useEffect(() => {
    function navigate(event: HashChangeEvent) {
      const previous = new URL(event.oldURL).hash
      if (!previous || previous === '#library') galleryScroll.current = window.scrollY
      setRoute(readRoute()); setOpen(false)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  useLayoutEffect(() => { window.scrollTo(0, route === 'library' ? galleryScroll.current : 0) }, [route])
  const entry = catalog.find(item => item.id === route)
  const isNotes = route === notesRoute
  const title = isNotes ? 'Coverage ledger' : route === 'library' ? 'Pattern library' : entry?.title || 'Entry unavailable'
  useEffect(() => { document.title = title + ' · Fieldwork' }, [title])
  return <>
    <header className="mast"><div className="mast-inner">
      <a href="#library" className="wordmark"><i className="brand-glyph" aria-hidden="true"/>Fieldwork <em>/</em> <span>AI SDK</span></a>
      <nav aria-label="Main navigation"><a href="#library" aria-current={isNotes ? undefined : 'page'}>Library</a>
        <a href={'#' + notesRoute} aria-current={isNotes ? 'page' : undefined}>Coverage</a></nav>
      <a className="repo-link" href={repo}>GitHub <i className="external-icon" aria-hidden="true"/></a>
    </div></header>
    {isNotes ? <Suspense fallback={<p className="loading">Loading coverage…</p>}><ProjectNotes /></Suspense> :
      route === 'library' ? <Gallery category={category} query={query} topic={topic} setTopic={setTopic}
        setCategory={value => { setCategory(value); setTopic('') }} setQuery={setQuery}/> : <>
        <button className="browse" aria-controls="detail-index" aria-expanded={open} onClick={() => setOpen(!open)}>
          Browse library <span aria-hidden="true">{open ? '−' : '+'}</span>
        </button>
        <div className="detail-layout"><LibraryIndex route={route} open={open} close={() => setOpen(false)}/>
          {entry ? <Example key={entry.id} entry={entry} /> : <main className="detail-main"><h1>Entry unavailable</h1><a href="#library">Return to the library</a></main>}
        </div>
      </>}
  </>
}
createRoot(document.getElementById('root')!).render(<App />)
